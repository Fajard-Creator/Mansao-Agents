// The bridge for real: a socket, a key and three pretend programs. No account, network or cost.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ponte-")),
  port = 18787,
  base = "http://127.0.0.1:" + port,
  SITE = "https://fajard-creator.github.io";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Each one says what it received, so the test can see that nothing was lost or run.
const fake = (name, code) => fs.writeFileSync(path.join(dir, name), "#!/usr/bin/env node\nconst fs=require('fs'),a=process.argv.slice(2),said=()=>fs.readFileSync(0,'utf8');\n" + code, { mode: 0o755 });
fake("claude", "const t=said();if(t.includes('DEMORA')){setInterval(()=>{},1e3)}else console.log(JSON.stringify({result:'claude ouviu '+t.split('Ordem: ').pop()+' '+(a.includes('--resume')?'de novo':'primeira'),session_id:'sessao-12345',is_error:false}))");
fake("codex", "fs.writeFileSync(a[a.indexOf('-o')+1],'codex ouviu '+said().split('Ordem: ').pop())");
fake("muse", "console.log('muse ouviu '+fs.readFileSync(a[a.indexOf('--prompt-file')+1],'utf8').split('Ordem: ').pop());if(process.cwd().endsWith('nada'))process.exit(1)");
const start = (more, env) => {
  const p = spawn(process.execPath, [path.join(__dirname, "..", "server.mjs"), ...more], {
    env: { ...process.env, PATH: dir + path.delimiter + path.dirname(process.execPath), ULTRON_PORT: port, ULTRON_KEY: path.join(dir, "key"), ULTRON_CONFIG: path.join(dir, "config.json"), ULTRON_QUIET: "1", ...env },
    stdio: ["ignore", "pipe", "inherit"],
  });
  return new Promise((r) => p.stdout.on("data", (d) => /PONTE/.test(d) && r(p)));
};
(async () => {
  let p = await start(["--ligar"]);
  try {
    const key = fs.readFileSync(path.join(dir, "key"), "utf8").trim();
    const call = async (url, { origin = SITE, k = key, data, method } = {}) => {
      const r = await fetch(base + url, { method: method || (data ? "POST" : "GET"), headers: { ...(origin ? { origin } : {}), ...(k ? { authorization: "Bearer " + k } : {}), ...(data ? { "content-type": "application/json" } : {}) }, body: data && JSON.stringify(data) });
      return { status: r.status, cors: r.headers.get("access-control-allow-origin"), body: r.status === 204 ? null : await r.json() };
    };
    const until = async (id) => {
      for (let i = 0; i < 100; i++) {
        const j = (await call("/api/status")).body.jobs.find((x) => x.id === id);
        if (!["queued", "working"].includes(j.state)) return j;
        await wait(60);
      }
      throw Error("não terminou");
    };
    // Who may speak to it.
    assert.equal((await call("/api/status", { method: "OPTIONS", k: null })).status, 204);
    assert.equal((await call("/api/status", { k: null })).status, 401);
    assert.equal((await call("/api/status", { k: "0".repeat(48) })).status, 401);
    const evil = await call("/api/tasks", { origin: "https://example.com", data: { agent: "ultron", project: "mansao", task: "x" } });
    assert.deepEqual([evil.status, evil.cors], [403, null]);
    assert.equal((await call("/api/tasks", { origin: null, data: { agent: "ultron", project: "mansao", task: "x" } })).status, 403);
    const hello = await call("/api/status");
    assert.equal(hello.cors, SITE);
    assert.deepEqual(hello.body.ready, { ultron: true, jarvis: true, c3po: true });
    assert(hello.body.projects.includes("mansao"));
    assert.equal((await fetch(base + "/ponte.local.key")).status, 404);
    // Each AI receives exactly what was said, even when it looks like a command.
    const nasty = 'revise "a sala" & del * ; $(touch ' + path.join(dir, "mal") + ") %PATH% `x`";
    for (const [agent, name] of [["ultron", "claude"], ["jarvis", "codex"], ["c3po", "muse"]]) {
      const r = await call("/api/tasks", { data: { agent, project: "mansao", task: nasty } });
      assert.equal(r.status, 202);
      const j = await until(r.body.id);
      assert.equal(j.state, "completed", j.reply);
      assert(j.reply.startsWith(name + " ouviu " + nasty), j.reply);
    }
    assert.equal(fs.existsSync(path.join(dir, "mal")), false);
    // The conversation goes on, two orders wait for each other, and one can be stopped.
    const again = await call("/api/tasks", { data: { agent: "ultron", project: "mansao", task: "continua" } });
    assert.match((await until(again.body.id)).reply, /de novo/);
    const slow = await call("/api/tasks", { data: { agent: "ultron", project: "mansao", task: "DEMORA" } }),
      after = await call("/api/tasks", { data: { agent: "jarvis", project: "mansao", task: "depois" } });
    const now = (await call("/api/status")).body.agents;
    assert.deepEqual([now.ultron.state, now.jarvis.state], ["working", "queued"]);
    assert.equal((await call("/api/cancel", { data: { agent: "ultron" } })).body.cancelled, 1);
    assert.equal((await until(slow.body.id)).reply, "Ordem cancelada.");
    assert.equal((await until(after.body.id)).state, "completed");
    for (const bad of [{ agent: "x", project: "mansao", task: "a" }, { agent: "ultron", project: "x", task: "a" }, { agent: "ultron", project: "mansao", task: " " }, { agent: "ultron", project: "mansao", task: "a".repeat(1801) }])
      assert.equal((await call("/api/tasks", { data: bad })).status, 400);
    // Opened without the switch it only reads.
    p.kill();
    await wait(300);
    fs.rmSync(path.join(dir, "muse"));
    p = await start([]);
    assert.equal((await call("/api/tasks", { data: { agent: "ultron", project: "mansao", task: "a" } })).status, 409);
    p.kill();
    await wait(300);
    p = await start(["--ligar"]);
    assert.match((await call("/api/tasks", { data: { agent: "c3po", project: "mansao", task: "a" } })).body.error, /Muse Code não está instalado/);
    console.log("OK: ponte, chave, três IAs, fila e cancelamento");
  } finally {
    p.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
