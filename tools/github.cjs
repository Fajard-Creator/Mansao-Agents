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
    assert.equal(await page.evaluate(() => inbox.size), 0);
    refresh = true;
    await page.evaluate(() => syncGithub());
    assert.deepEqual(
      await page.evaluate(() => [
        agentStatus(agentBy("nyx")).state,
        agentStatus(agentBy("nyx")).project,
      ]),
      ["observing", "repo-nucleus"],
    );
    await page.locator(".agent-row").nth(1).click();
    assert.match(
      await page.locator("#detail").textContent(),
      /Rever navegação/,
    );
    await page.evaluate(() => {
      remote.nyx = { state: "working", project: "kleos" };
    });
    assert.equal(
      await page.evaluate(() => agentStatus(agentBy("nyx")).project),
      "kleos",
    );
    await page.evaluate(() => {
      delete remote.nyx;
      inbox.get("nyx").until = 0;
    });
    assert.equal(
      await page.evaluate(() => agentStatus(agentBy("nyx")).state),
      "idle",
    );
    assert.deepEqual(errors, []);
    console.log(
      "OK: discovery, baseline, issue routing, agent report, execution priority, expiry",
    );
  } finally {
    await browser.close();
  }
})();
