// Opens the page with simulated GitHub answers and lives through a day of the house:
// empty desks, a team that is created, works, rests and never disappears.
// Needs a server (ULTRON_PORT, default 8787), playwright-core and Chrome (or CHROME).
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:" + (process.env.ULTRON_PORT || 8787) + "/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : "chrome",
    args: ["--enable-unsafe-swiftshader", "--force_high_performance_gpu"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1000, height: 640 } });
    p.setDefaultTimeout(90000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    let boss = { state: "idle" },
      jarvis = { state: "idle" },
      team = { agents: [] };
    await p.route("https://**/*", (r) => {
      const url = r.request().url();
      r.fulfill({ json: url.includes("ultron.json") ? boss : url.includes("equipe.json") ? team : url.includes("jarvis.json") ? jarvis : [] });
    });
    await p.route("**/api/status", (r) => r.fulfill({ status: 404, json: {} }).catch(() => {}));
    // Time only moves when the test says so. Drawing is skipped while it flies.
    await p.route(/\/villa\.js/, async (r) => {
      const res = await r.fetch();
      const body = (await res.text())
        .replace("fx.draw(yaw, elevation);", "if (!sim.skip) fx.draw(yaw, elevation);")
        .replace('add("ready");\n    frameRequest = requestAnimationFrame(frame);', 'add("ready");')
        .replace(
          "  let frameRequest = requestAnimationFrame(frame);\n}\nmansion",
          `  let frameRequest, now = 0;
  window.sim = { crew, commander, spots, people, renderer, choose, clock,
    shown: () => ({ cellar: cellar.visible, ground: ground.visible, upper: upper.visible, roof: roof.visible }),
    fly(s) { sim.skip = true; for (let i = 0; i < s * 30; i++) frame((now += 1000 / 30)); sim.skip = false; },
    draw() { renderer.info.autoReset = false; renderer.info.reset(); frame((now += 33)); return { ...renderer.info.render }; } };
  frame(0);
}
mansion`,
        );
      assert(body.includes("window.sim ="), "villa.js mudou: ajuste os trechos trocados aqui");
      r.fulfill({ response: res, body });
    });
    await p.goto(base);
    await p.waitForFunction(() => window.sim && syncedTeam);
    const fly = (s) => p.evaluate((n) => sim.fly(n), s);
    const read = () =>
      p.evaluate(() => ({
        boss: [sim.commander.dest, +sim.commander.sit.toFixed(2), sim.commander.path.length],
        crew: sim.crew.filter((v) => v.a && v.a.id !== "jarvis").map((v) => [v.a.name, v.dest, v.path.length, sim.spots.get(v.dest)?.kind]),
      }));
    const sync = () => p.evaluate(() => syncRemote());

    // Nobody was created yet, so only ULTRON, down in the arsenal, and JARVIS are at home.
    await fly(2);
    assert.deepEqual(await read(), { boss: ["anel", 0, 0], crew: [] });
    assert.equal(await p.locator(".agent-row").count(), 2);
    assert.equal(await p.locator("#rooms option").count(), 16);

    // A request arrives with nine agents: ULTRON goes to the desk, all nine to KLEOS.
    const at = () => new Date().toISOString();
    const roles = ["arte", "arte", "interface", "combate", "personagens", "codigo", "testes", "revisao", "<img>"];
    boss = { state: "working", project: "kleos", task: "Teste", updatedAt: at(), activity: "art" };
    team = { agents: roles.map((role, slot) => ({ slot, role, state: "working", project: "kleos", updatedAt: at() })) };
    await sync();
    await fly(1);
    assert.equal(await p.locator(".agent-row").count(), 11);
    // Nobody at the controls: the camera goes along with the first one to arrive.
    assert.equal(await p.evaluate(() => selected), "a0");
    await fly(20);
    assert.equal((await read()).boss[0] + (await read()).boss[1], "desk1");
    await fly(35);
    let now = await read();
    assert.deepEqual(now.crew.map((c) => c[1]).sort(), roles.map((_, k) => "kleos:" + k));
    assert(now.crew.every((c) => c[2] === 0));
    assert.deepEqual(now.crew.slice(0, 2).map((c) => c[0]), ["Arte", "Arte 2"]);
    assert.equal(now.crew[8][0], "Apoio");

    // The work ends. Everybody stays in the house, away from the desks.
    boss = { state: "idle" };
    team = { agents: roles.map((role, slot) => ({ slot, role, state: "idle", project: null, updatedAt: at() })) };
    await sync();
    await fly(75);
    now = await read();
    assert.equal(now.crew.length, 9);
    assert(now.crew.every((c) => c[3] === "rest"), JSON.stringify(now.crew));
    assert.notEqual(now.boss[0], "desk");
    const first = now.crew.map((c) => c[1]).join();
    await fly(60);
    assert.notEqual((await read()).crew.map((c) => c[1]).join(), first, "Ninguém circula");
    console.log("OK: equipe aparece, trabalha, descansa e circula");

    // JARVIS, the GPT commander, takes a desk of the project and leaves it when the work ends.
    const blue = () => p.evaluate(() => sim.crew.find((v) => v.a?.id === "jarvis").dest);
    jarvis = { state: "working", project: "kleos", task: "Teste", updatedAt: at() };
    await sync();
    await fly(50);
    assert.match(await blue(), /^kleos:/);
    jarvis = { state: "idle", project: null, updatedAt: at() };
    await sync();
    await fly(50);
    assert.doesNotMatch(await blue(), /^kleos:/);
    console.log("OK: JARVIS trabalha e volta");

    // Every level replaces the others when it should.
    const see = async (js) => (await p.evaluate(js), await fly(3), p.evaluate(() => sim.shown()));
    assert.deepEqual(await see(() => sim.choose(3, 0)), { cellar: true, ground: false, upper: false, roof: false });
    assert.equal((await see(() => sim.choose(1, 4))).upper, false);
    assert.equal((await see(() => sim.choose(2, 0))).upper, true);
    assert.equal((await see(() => $("side").click())).roof, true);
    await see(() => $("home").click());
    console.log("custo por quadro", await p.evaluate(() => sim.draw()));

    // Simulation and tour use a cast of their own and give the real team back.
    await p.evaluate(() => $("demo").click());
    assert(await p.locator("#open").isDisabled());
    await fly(28);
    assert.equal((await read()).crew.filter((c) => c[1].startsWith("kleos")).length, 9);
    await fly(34);
    assert.equal((await read()).crew.filter((c) => c[1].startsWith("mesa")).length, 9);
    await p.evaluate(() => $("demo").click());
    await fly(1);
    now = await read();
    assert.equal(now.crew.length, 9);
    assert(now.crew.every((c) => c[3] === "rest"));
    await p.evaluate(() => $("tour").click());
    await fly(116);
    assert(await p.locator("#open").isEnabled());
    assert.equal(await p.evaluate(() => document.body.classList.contains("touring")), false);
    console.log("OK: níveis, demonstração e tour");

    await p.evaluate(() => $("open").click());
    assert(await p.locator("#panel").isVisible());
    assert.equal(await p.locator("#quality").inputValue(), "high");
    assert.deepEqual(errors.filter((e) => !/Failed to load/.test(e)), []);
    console.log("OK: central, sem erros no console");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
