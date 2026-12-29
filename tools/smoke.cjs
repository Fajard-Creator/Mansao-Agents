const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : "chrome",
    headless: true,
    args: ["--enable-webgl", "--force_high_performance_gpu"],
  });
  try {
    let p = await browser.newPage({ viewport: { width: 1440, height: 850 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.route("https://**/*", (route) =>
      route.fulfill({
        json: route.request().url().includes("raw.githubusercontent")
          ? { state: "idle" }
          : [],
      }),
    );
    const base = "http://127.0.0.1:" + (process.env.ULTRON_PORT || 8787);
    await p.route(base + "/api/status", (r) =>
      r.fulfill({
        json: {
          protocol: "ultron-v1",
          agents: {
            atlas: {
              state: "completed",
              updatedAt: new Date().toISOString(),
              task: "PRIVATE-MARKER",
            },
          },
        },
      }),
    );
    await p.route(base + "/villa.js", async (route) => {
      let res = await route.fetch();
      await route.fulfill({
        response: res,
        body: (await res.text()).replace(
          "let demoStart",
          "window.sim={crew,animate,renderer,world,clock};let demoStart",
        ),
      });
    });
    await p.goto(base);
    await p.waitForFunction(
      () => window.sim && document.body.classList.contains("ready"),
      null,
      { timeout: 90000 },
    );
    const snap = async (name) => {
      if (process.env.CAPTURE) {
        await p.waitForTimeout(1400);
        await p.screenshot({
          path: process.env.CAPTURE + "/" + name + ".jpg",
          quality: 90,
        });
      }
    };
    assert.deepEqual(errors, []);
    await snap("overview");
    console.log(
      await p.evaluate(async () => {
        const gl = sim.renderer.getContext();
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const start = performance.now();
        for (let i = 0; i < 100; i++) await new Promise(requestAnimationFrame);
        return {
          gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "WebGL",
          fps: Math.round(100000 / (performance.now() - start)),
        };
      }),
    );
    assert.equal(await p.locator("#rooms option").count(), 10);
    for (const automatic of [true, false]) {
      await p.locator("#demo").click();
      await p.locator(".agent-row").first().click();
      assert(
        !(await p.locator("#detail").innerText()).includes("PRIVATE-MARKER"),
      );
      if (automatic) await p.evaluate(() => (sim.clock.value += 116));
      else await p.locator("#demo").click();
      await p.waitForFunction(() => !document.querySelector("#open").disabled);
      assert(await p.locator("#detail").isHidden());
      assert.equal(await p.locator("#detail").textContent(), "");
    }
    await p.locator("#tour").click();
    await p.waitForSelector("body.touring");
    assert(await p.locator("#open").isHidden());
    assert((await p.locator("#chapter").innerText()).length > 0);
    await p.keyboard.press("Escape");
    assert(await p.locator("#open").isEnabled());
    console.log(
      await p.evaluate(() => {
        const { crew, animate, renderer } = sim;
        let out = [renderer.info.render.calls];
        for (let goal of ["go", "executive", "idle"]) {
          demo =
            goal === "idle"
              ? null
              : goal === "executive"
                ? { atlas: goal, nyx: goal, forge: goal, iris: goal }
                : {
                    atlas: "kleos",
                    nyx: "clareza",
                    forge: "kleos",
                    iris: "clareza",
                  };
          let min = 10;
          for (let n = 0; n < 2400; n++) {
            crew.forEach((v) => animate(v, n / 60, 1 / 60));
            for (let v of crew)
              for (let other of crew)
                if (v !== other)
                  min = Math.min(
                    min,
                    v.root.position.distanceTo(other.root.position),
                  );
          }
          if (
            min < 0.78 ||
            crew.some(
              (v) =>
                v.path.length ||
                v.dest !== (demo?.[v.a.id] || "idle") ||
                v.root.position.y !== 0,
            )
          )
            throw Error("Falha de rota " + goal);
          out.push(
            min,
            crew.map((v) => [
              v.dest,
              v.path.length,
              ...v.root.position.toArray(),
            ]),
          );
        }
        return JSON.stringify(out);
      }),
    );
    await p.locator("#home").click();
    await p.locator("#demo").click();
    await p.locator(".agent-row").first().click();
    assert(await p.locator("#open").isDisabled());
    assert((await p.locator("#detail").innerText()).includes("Simulação"));
    await p.locator("#sound").click();
    await p.waitForSelector("#sound[aria-pressed=true]");
    await p.locator("#sound").click();
    await p.locator("#light").click();
    await p.locator("#home").click();
    await snap("night");
    await p.setViewportSize({ width: 390, height: 844 });
    await snap("mobile");
    await p.locator("#demo").click();
    await p.locator("#open").click();
    assert(await p.locator("#panel").isVisible());
    await p.locator("#close").click();
    await p.locator("#rooms").selectOption("2:0");
    assert((await p.locator("#sceneLabel").innerText()).includes("Jardim"));
    assert.deepEqual(errors, []);
    await p.goto(
      require("node:url").pathToFileURL(
        require("node:path").resolve("index.html"),
      ).href,
    );
    await p.waitForSelector("body.ready", { timeout: 60000 });
    assert.deepEqual(errors, []);
    console.log("OK");
  } finally {
    await browser.close();
  }
})();
