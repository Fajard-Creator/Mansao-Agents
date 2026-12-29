// Opens the page with simulated GitHub answers and lives through a day of the house:
// empty desks, a team that is created, works, rests and never disappears.
// Needs a server (ULTRON_PORT, default 8787), playwright-core and Chrome (or CHROME).
// Usage: node tools/smoke.cjs [equipe|jarvis|andares|demo]   (no argument: everything)
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:" + (process.env.ULTRON_PORT || 8787) + "/";
const only = process.argv[2];
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : "chrome",
    args: ["--enable-unsafe-swiftshader", "--force_high_performance_gpu"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1000, height: 640 } });
    p.setDefaultTimeout(150000);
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
    await p.addInitScript(() => localStorage.setItem("ultron-quality", "light"));
    // With ?teste time only moves when the test says so.
    await p.goto(base + "?teste");
    await p.waitForFunction(() => document.body.classList.contains("ready") && window.house && syncedTeam);
    const fly = (s) => p.evaluate((n) => house.fly(n, 15), s);
    const read = () =>
      p.evaluate(() => {
        const one = (v) => [v.a.name, v.dest, v.phase, house.life.seats.get(v.dest)?.room, v.p.x, v.p.z, house.life.seats.get(v.dest)?.kind];
        return { boss: one(house.ultron), crew: house.crew.filter((v) => v.a && !["jarvis", "c3po"].includes(v.a.id)).map(one) };
      });
    const sync = () => p.evaluate(() => syncRemote());
    const at = () => new Date().toISOString();
    const roles = ["arte", "arte", "interface", "combate", "personagens", "codigo", "testes", "revisao", "<img>"];

    if (!only || only === "equipe") {
      // Nobody was created yet: ULTRON, down in the arsenal, and the two vice-presidents are at home.
      await fly(2);
      let now = await read();
      assert.equal(now.boss[3], "S:arsenal");
      assert.deepEqual(now.crew, []);
      assert.equal(await p.locator(".agent-row").count(), 3);
      assert((await p.locator("#rooms option").count()) > 40);

      // A request arrives with nine agents: ULTRON goes to the throne, all nine to KLEOS.
      boss = { state: "working", project: "kleos", task: "Teste", updatedAt: at(), activity: "art" };
      team = { agents: roles.map((role, slot) => ({ slot, role, state: "working", project: "kleos", updatedAt: at() })) };
      await sync();
      await fly(1);
      assert.equal(await p.locator(".agent-row").count(), 12);
      // Nobody at the controls: the camera goes along with the first one to arrive.
      assert.match(await p.evaluate(() => selected), /^(a\d|ultron)$/);
      await p.waitForFunction(() => house.crew.slice(0, 9).every((v) => v.person));
      await fly(120);
      now = await read();
      assert.deepEqual([now.boss[3], now.boss[2]], ["T:comando", "la"]);
      assert(now.crew.every((c) => c[3] === "T:kleos" && c[2] === "la"), JSON.stringify(now.crew));
      assert(await p.evaluate(() => house.crew.slice(0, 9).every((v) => v.person.assento > 0.3)), "chegou e não sentou");
      assert.equal(new Set(now.crew.map((c) => c[1])).size, 9, "duas pessoas na mesma cadeira");
      assert.deepEqual(now.crew.slice(0, 2).map((c) => c[0]), ["Arte", "Arte 2"]);
      assert.equal(now.crew[8][0], "Apoio");

      // The work ends. Everybody stays in the house, away from the desks.
      boss = { state: "idle" };
      team = { agents: roles.map((role, slot) => ({ slot, role, state: "idle", project: null, updatedAt: at() })) };
      await sync();
      await fly(120);
      now = await read();
      assert.equal(now.crew.length, 9);
      assert(now.crew.every((c) => c[6] !== "trabalho"), JSON.stringify(now.crew)); // the armchairs of the room are for resting
      const first = now.crew.map((c) => c[1]).join();
      await fly(120);
      assert.notEqual((await read()).crew.map((c) => c[1]).join(), first, "Ninguém circula");
      console.log("OK: equipe aparece, trabalha, descansa e circula");
    }
    if (!only || only === "jarvis") {
      // JARVIS, the GPT commander, takes a desk of the project and leaves it when the work ends.
      const blue = () => p.evaluate(() => house.crew.find((v) => v.a?.id === "jarvis").dest);
      jarvis = { state: "working", project: "kleos", task: "Teste", updatedAt: at() };
      await sync();
      await fly(60);
      assert.match(await blue(), /^T:kleos:/);
      jarvis = { state: "idle", project: null, updatedAt: at() };
      await sync();
      await fly(60);
      assert.doesNotMatch(await blue(), /^T:kleos:/);
      console.log("OK: JARVIS trabalha e volta");
    }
    if (!only || only === "andares") {
      // Every storey opens, with its own rooms; the outside shows them all.
      const see = async (js) => (await p.evaluate(js), await fly(3), p.evaluate(() => ({ ...house.shown, up: ["S", "T", "1", "2", "3", "4"].filter((i) => house.home.niveis[i].grupo.visible).join("") })));
      assert.deepEqual(await see(() => $("arsenal").click()), { mode: "andar", floor: "S", up: "S" });
      assert.deepEqual(await see(() => house.nav.floor("T")), { mode: "andar", floor: "T", up: "T" });
      assert.deepEqual(await see(() => house.nav.floor("2")), { mode: "andar", floor: "2", up: "T12" });
      assert.equal((await see(() => $("commandView").click())).mode, "olhos");
      assert.equal((await see(() => $("side").click())).mode, "casa");
      assert.equal((await see(() => $("walk").click())).mode, "olhos");
      assert.equal(await p.evaluate(() => house.nav.mode), "walk");
      await see(() => $("walk").click());
      assert.equal((await see(() => seeThrough("ultron"))).mode, "olhos");
      assert.equal(await p.evaluate(() => house.nav.mode), "eyes");
      await see(() => $("home").click());
      // Nothing in the house may be out of place because of a bad number.
      assert.equal(await p.evaluate(() => { let n = 0; house.world.updateMatrixWorld(); house.world.traverse((o) => (n += o.matrixWorld.elements.some((x) => !Number.isFinite(x)))); return n; }), 0);
      // The armours change places and none disappears.
      const suits = await p.evaluate(() => { const a = house.design.armour, list = () => [a.worn(), ...Array.from({ length: 12 }, (_, i) => a.inSlot(i))].map((n) => a.names[n]).sort().join(); const before = list(), old = a.worn(); a.swap(3); return [before === list(), old !== a.worn()]; });
      assert.deepEqual(suits, [true, true]);
      console.log("custo por quadro", await p.evaluate(() => house.draw()));
      console.log("OK: andares, primeira pessoa e armaduras");
    }
    if (!only || only === "demo") {
      // Simulation and tour use a cast of their own and give the real team back.
      team = { agents: roles.map((role, slot) => ({ slot, role, state: "idle", project: null, updatedAt: at() })) };
      await sync();
      await fly(2);
      await p.evaluate(() => $("demo").click());
      assert(await p.locator("#open").isDisabled());
      await fly(30);
      assert.equal((await read()).crew.filter((c) => c[3] === "T:kleos").length, 9);
      await fly(10);
      assert.equal((await read()).crew.filter((c) => c[3] === "1:diretoria").length, 9);
      await p.evaluate(() => $("demo").click());
      await fly(15);
      let now = await read();
      assert.equal(now.crew.length, 9);
      // These rooms also have armchairs, so what counts is that nobody keeps a desk.
      assert(now.crew.every((c) => c[6] !== "trabalho"));
      // Whoever is still on the way when the work ends does not go and sit at that desk.
      await p.evaluate(() => $("demo").click());
      await fly(8);
      assert((await read()).crew.some((c) => c[2] === "indo" && c[6] === "trabalho"));
      await p.evaluate(() => $("demo").click());
      await fly(2);
      assert((await read()).crew.every((c) => c[6] !== "trabalho"));
      await p.evaluate(() => $("tour").click());
      await fly(3);
      assert(await p.evaluate(() => document.body.classList.contains("touring")));
      await fly(118);
      assert(await p.locator("#open").isEnabled());
      assert.equal(await p.evaluate(() => document.body.classList.contains("touring")), false);
      console.log("OK: demonstração e tour");
      await p.evaluate(() => $("open").click());
      assert(await p.locator("#panel").isVisible());
      assert.equal(await p.locator("#quality").inputValue(), "light");
    }
    assert.deepEqual(errors.filter((e) => !/Failed to load/.test(e)), []);
    console.log("OK: sem erros no console");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
