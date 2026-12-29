const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : "chrome",
    args: ["--enable-webgl", "--force_high_performance_gpu"],
  });
  try {
    const mobile = !process.env.DESKTOP;
    const size = mobile
      ? { width: 390, height: 844 }
      : { width: 1500, height: 875 };
    const p = await browser.newPage({
      viewport: size,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1,
    });
    const errors = [];
    const packs = [];
    p.on("response", (r) => {
      if (/\/(mobile|materials)\.js$/.test(r.url()))
        packs.push(r.url().split("/").pop());
    });
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("console", (m) => {
      if (m.type() === "error" && m.text().includes("WebGL"))
        errors.push(m.text());
    });
    const url = process.env.SITE || "http://127.0.0.1:8787/";
    await p.route("**/villa.js", async (r) => {
      const res = await r.fetch();
      await r.fulfill({
        response: res,
        body: (await res.text()).replace(
          "let demoStart",
          "window.bench={renderer,choose};let demoStart",
        ),
      });
    });
    await p.goto(url);
    await p.waitForSelector("body.ready", { timeout: 60000 });
    const snap = async (label) => {
      if (process.env.CAPTURE)
        await p.screenshot({
          path:
            process.env.CAPTURE +
            "/" +
            (mobile ? "phone" : "wide") +
            label +
            ".jpg",
          scale: "css",
          quality: 94,
        });
    };
    const stats = await p.evaluate(
      async (samples) => {
        const { renderer } = bench,
          gl = renderer.getContext();
        renderer.info.autoReset = false;
        let frames = [];
        for (let i = 0; i < samples; i++) {
          const t = await new Promise(requestAnimationFrame);
          if (i > 10) frames.push(t);
          if (i !== samples - 1) renderer.info.reset();
        }
        const gaps = frames
          .slice(1)
          .map((v, i) => v - frames[i])
          .sort((a, b) => a - b);
        return {
          width: gl.drawingBufferWidth,
          height: gl.drawingBufferHeight,
          framesPerSecond: Math.round(
            (1000 * gaps.length) / (frames.at(-1) - frames[0]),
          ),
          p95: gaps[Math.floor(gaps.length * 0.95)],
          ...renderer.info.render,
        };
      },
      Number(process.env.SAMPLES) || 96,
    );
    console.log(stats);
    assert.deepEqual(packs, [mobile ? "mobile.js" : "materials.js"]);
    if (mobile) {
      assert.ok(stats.calls < 600 && stats.triangles < 400000);
      assert.ok(stats.width * stats.height <= 800000);
    }
    await snap("front");
    await p.locator("#rooms").selectOption("1:1");
    await p.waitForTimeout(1200);
    await snap("command");
    await p.locator("#home").click();
    if (mobile) await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(1450);
    await snap("landscape");
    await p.locator("#tour").click();
    await p.waitForSelector("body.touring");
    await p.locator("#exitTour").click();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
