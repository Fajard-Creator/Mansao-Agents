// Music panel: links, the player only after the click, and the owner's file kept in the browser.
const { chromium } = require("playwright"),
  assert = require("assert"),
  M = require("../casa/musica.js"),
  site = "http://127.0.0.1:" + (process.env.ULTRON_PORT || 8302) + "/";
const id = "pAgnJDJN4VA";
for (const u of ["https://www.youtube.com/watch?v=" + id, "https://youtu.be/" + id + "?t=3", "https://music.youtube.com/watch?v=" + id]) assert.equal(M.read(u)?.id, id, u);
assert.equal(M.read("https://open.spotify.com/intl-pt/track/08mG3Y1vljYA6bvDt4Wqkj?si=x")?.kind, "track");
for (const u of ["", "javascript:alert(1)", "https://example.com/watch?v=" + id, "https://youtube.com.example.com/watch?v=" + id, "http://youtu.be/" + id, "https://open.spotify.com/user/a"]) assert.equal(M.read(u), null, u);
// One second of silence.
const wav = Buffer.alloc(8044);
wav.write("RIFF", 0); wav.writeUInt32LE(8036, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36); wav.writeUInt32LE(8000, 40); wav.fill(128, 44);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), asked = [], errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (r) => {
      const u = r.request().url();
      if (u.startsWith(site) || /^(blob|data):/.test(u)) return u.endsWith("/vazio") ? r.fulfill({ contentType: "text/html", body: '<meta charset="utf-8"><link rel="stylesheet" href="style.css"><button id="music">♫</button><script src="casa/musica.js"></script><script>Musica.mount(document.getElementById("music"))</script>' }) : r.continue();
      asked.push(u);
      return r.fulfill({ contentType: "text/html", body: "player" });
    });
    await p.goto(site + "vazio");
    assert.deepEqual(asked, []);
    await p.click("#music");
    await p.waitForSelector(".music iframe");
    assert((await p.getAttribute(".music iframe", "src")).startsWith("https://www.youtube-nocookie.com/embed/" + id));
    await p.fill(".music input[type=url]", "https://example.com/x");
    await p.click("text=Usar link");
    assert.match(await p.textContent(".music .small"), /Cole um link/);
    await p.setInputFiles(".music input[type=file]", { name: "minha.wav", mimeType: "audio/wav", buffer: wav });
    await p.waitForFunction(() => document.querySelector(".music audio")?.currentTime > 0);
    assert.equal(await p.locator(".music iframe").count(), 0);
    await p.waitForTimeout(400);
    // Made small, the song goes on and the way back stays in sight.
    await p.click("text=Diminuir");
    assert.equal(await p.locator(".music input:visible, .music button:visible").count(), 2);
    assert.equal(await p.evaluate(() => document.querySelector(".music audio").paused), false);
    if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
    await p.click("text=Mostrar opções");
    await p.click("text=Parar e fechar");
    assert.equal(await p.locator(".music audio").count(), 0);
    const before = asked.length;
    await p.reload();
    await p.click("#music");
    await p.waitForSelector(".music audio");
    assert.match(await p.textContent(".music .small"), /minha\.wav/);
    assert.equal(asked.length, before);
    assert.deepEqual(errors, []);
    console.log("OK: música");
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
