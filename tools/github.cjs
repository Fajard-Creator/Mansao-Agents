// Run the real dashboard against deterministic public API responses, without a GPU or credentials.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch(
    process.env.CHROME
      ? { executablePath: process.env.CHROME }
      : { channel: "chrome" },
  );
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let refresh = false;
    await page.route("**/*", (r) => {
      const url = new URL(r.request().url()),
        path = url.pathname;
      if (path === "/")
        return r.fulfill({
          contentType: "text/html",
          body: require("fs")
            .readFileSync(__dirname + "/../index.html", "utf8")
            .replace(/<script[\s\S]*$/, '<script src="control.js"></script>'),
        });
      if (path === "/control.js")
        return r.fulfill({ path: __dirname + "/../control.js" });
      if (url.hostname === "raw.githubusercontent.com")
        return r.fulfill({ json: { state: "idle" } });
      if (path.includes("/users/"))
        return r.fulfill({
          json: ["Nucleus", "App-IA", "Outro", "Privado"].map((name) => ({
            name,
            full_name: "Fajard-Creator/" + name,
            private: name === "Privado",
          })),
        });
      const date = new Date(Date.now() - 86400000).toISOString();
      if (path.endsWith("/commits"))
        return r.fulfill({
          json: [
            {
              sha: "a".repeat(40),
              commit: { message: "Versão anterior", committer: { date } },
            },
          ],
        });
      if (path.endsWith("/issues") && path.includes("Nucleus") && refresh)
        return r.fulfill({
          json: [
            {
              title: "[ULTRON / Nyx] Rever navegação",
              updated_at: new Date().toISOString(),
              number: 12,
              state: "open",
            },
          ],
        });
      return r.fulfill({ json: [] });
    });
    await page.goto("https://test.invalid/");
    await page.waitForFunction(() => snapshots.size === 4);
    assert.equal(await page.locator("#repository option").count(), 1);
    refresh = true;
    await page.evaluate(() => syncGithub());
    // News shows up in the Central. It never makes anybody look busy.
    assert.match(await page.locator("#events").textContent(), /Rever navegação/);
    assert.deepEqual(await page.evaluate(() => AGENTS.map((a) => agentStatus(a).state)), ["idle", "idle", "idle"]);
    // Only valid members of the public file become agents, and old work expires.
    const states = await page.evaluate(() => {
      const now = new Date().toISOString();
      team = [
        { slot: 0, role: "arte", state: "working", project: "kleos", updatedAt: now },
        { slot: 1, role: "constructor", state: "working", project: "kleos", updatedAt: "2020-01-01T00:00:00Z" },
        { slot: 99, role: "arte", state: "working" },
        { slot: 0, role: "testes" },
        null,
      ];
      readTeam();
      return AGENTS.map((a) => [a.name, agentStatus(a).state]);
    });
    assert.deepEqual(states, [["Ultron", "idle"], ["JARVIS", "idle"], ["C3PO", "idle"], ["Arte", "working"], ["Apoio", "idle"]]);
    assert.deepEqual(errors, []);
    console.log(
      "OK: discovery, news, team file, expiry",
    );
  } finally {
    await browser.close();
  }
})();
