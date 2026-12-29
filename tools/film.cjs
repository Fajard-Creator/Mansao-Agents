// Offline fixed-step capture using the same 3D tour as the dashboard.
// Needs Chrome, playwright-core, mp4-muxer and a running local server.
const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path");
const width = 2560,
  height = 1440,
  fps = 30;
const output = path.resolve("artifacts");
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-webgl",
      "--use-angle=d3d11",
      "--force_high_performance_gpu",
    ],
  });
  try {
    const p = await browser.newPage({ viewport: { width, height } });
    p.on("pageerror", (e) => console.error(e.message));
    p.on("console", (m) => {
      if (["log", "error"].includes(m.type()))
        console.log(m.text().slice(0, 320));
    });
    await p.route("https://**/*", (r) =>
      r.fulfill({
        json: r.request().url().includes("raw.githubusercontent")
          ? { state: "idle" }
          : [],
      }),
    );
    await p.route("**/villa.js", async (r) => {
      const res = await r.fetch();
      await r.fulfill({
        response: res,
        body: (await res.text()).replaceAll(
          "requestAnimationFrame(frame);",
          "window.tick=frame;",
        ),
      });
    });
    await p.goto(`http://127.0.0.1:${process.env.ULTRON_PORT || 8787}/`);
    await p.addScriptTag({ path: require.resolve("mp4-muxer") });
    await p.waitForFunction(() => !!window.tick, null, { timeout: 60000 });
    await p.exposeFunction("saveFrame", (n, data) =>
      fs.writeFileSync(
        path.join(output, "ultron-v2-" + n + ".jpg"),
        Buffer.from(data.split(",")[1], "base64"),
      ),
    );
    await p.evaluate(
      async ({ width, height, fps }) => {
        const config = {
          codec: "avc1.640033",
          width,
          height,
          bitrate: 23000000,
          framerate: fps,
          hardwareAcceleration: "prefer-hardware",
        };
        if (!(await VideoEncoder.isConfigSupported(config)).supported)
          config.hardwareAcceleration = "no-preference";
        const target = new Mp4Muxer.ArrayBufferTarget();
        const muxer = new Mp4Muxer.Muxer({
          target,
          video: { codec: "avc", width, height, frameRate: fps },
          fastStart: "in-memory",
        });
        let fail;
        const encoder = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: (e) => {
            fail = e;
          },
        });
        encoder.configure(config);
        window.tick(1);
        document.querySelector("#tour").click();
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const c = canvas.getContext("2d", { alpha: false });
        const world = document.querySelector("#world");
        const fade = c.createLinearGradient(0, height * 0.74, 0, height);
        fade.addColorStop(0, "transparent");
        fade.addColorStop(1, "rgba(4,5,9,.79)");
        for (let i = 0; i < 114 * fps; i++) {
          if (fail) throw fail;
          let ms = (i * 1000) / fps;
          if (i > 0) window.tick(1 + ((i - 0.5) * 1000) / fps);
          window.tick(1 + ms);
          c.drawImage(world, 0, 0);
          c.fillStyle = fade;
          c.fillRect(0, 0, width, height);
          c.fillStyle = "#ff4c50";
          c.fillRect(111, 1219, 62, 5);
          c.fillStyle = "#ffdfc6";
          c.font = "600 21px Segoe UI";
          c.fillText("U L T R O N      /      S I M U L A Ç Ã O", 112, 1262);
          c.fillStyle = "white";
          c.font = "500 62px Segoe UI";
          c.fillText(document.querySelector("#chapter").textContent, 108, 1344);
          c.fillStyle = "#ff4449";
          c.fillRect(0, height - 5, (i / (114 * fps)) * width, 5);
          if ([63, 838, 997, 2177].includes(i))
            await window.saveFrame(i, canvas.toDataURL("image/jpeg", 0.96));
          const frame = new VideoFrame(canvas, {
            timestamp: Math.round(ms * 1000),
            duration: Math.round(1e6 / fps),
          });
          encoder.encode(frame, { keyFrame: i % (2 * fps) === 0 });
          frame.close();
          while (encoder.encodeQueueSize > 7 && !fail)
            await new Promise((r) => setTimeout(r, 4));
          if (i % 150 === 0) console.log("frame", i);
        }
        await encoder.flush();
        encoder.close();
        muxer.finalize();
        window.filmBytes = new Uint8Array(target.buffer);
      },
      { width, height, fps },
    );
    const name = path.join(output, "ULTRON-Tour-v2-1440p.mp4");
    const size = await p.evaluate(() => filmBytes.length);
    const file = fs.openSync(name, "w");
    try {
      for (let pos = 0; pos < size; pos += 1024 * 1024) {
        const chunk = await p.evaluate(async (pos) => {
          const reader = new FileReader();
          reader.readAsDataURL(
            new Blob([filmBytes.subarray(pos, pos + 1024 * 1024)]),
          );
          return new Promise(
            (resolve) =>
              (reader.onload = () => resolve(reader.result.split(",")[1])),
          );
        }, pos);
        fs.writeSync(file, Buffer.from(chunk, "base64"));
      }
    } finally {
      fs.closeSync(file);
    }
    console.log("Movie bytes", size);
  } finally {
    await browser.close();
  }
})();
