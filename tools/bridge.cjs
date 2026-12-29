// Exercise the server request handler with a simulated clock, no socket, no credentials and no CLI.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  { EventEmitter } = require("node:events");
const read = (f) => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const source = read("server.mjs");
const control = read("control.js");
let request,
  now = Date.now();
const child = new EventEmitter();
const settings = {
  enabled: true,
  agents: { ultron: { command: "test", args: ["{task}"] } },
  projects: { kleos: __dirname },
};
const mockFS = {
  readFileSync: () => JSON.stringify(settings),
  statSync: () => ({ isDirectory: () => true }),
};
const fakeDate = class extends Date {
  constructor() {
    super(now);
  }
  static now() {
    return now;
  }
};
new Function(
  "http",
  "spawn",
  "fs",
  "path",
  "process",
  "Date",
  "root",
  "const port=8787;" + source.slice(source.indexOf("const agents=")),
)(
  {
    createServer(handler) {
      request = handler;
      return { listen() {} };
    },
  },
  () => child,
  mockFS,
  path,
  { env: { ULTRON_CONFIG: "test" } },
  fakeDate,
  __dirname,
);
// Port and settings are normally initialized by the server bootstrap.
async function call(method, url) {
  let result;
  await request(
    {
      method,
      url,
      headers: {
        host: "localhost:8787",
        origin: "http://localhost:8787",
        "content-type": "application/json",
      },
      async *[Symbol.asyncIterator]() {
        yield JSON.stringify({
          agent: "ultron",
          project: "kleos",
          task: "check",
        });
      },
    },
    {
      writeHead() {},
      end(text) {
        result = JSON.parse(text);
      },
    },
  );
  return result;
}
const pick = new Function(
  "here",
  "there",
  "Date",
  `
 const bridge=true,local={ultron:here},external={ultron:there},remote={}
 const validStatus=s=>!!s?.state,projectBy=id=>id==='kleos',knownProject=projectBy
 ${control.slice(control.indexOf("function reconcile"), control.indexOf("async function syncRemote"))}
 ${control.slice(control.indexOf("function checked"), control.indexOf('$("open").onclick'))}
 reconcile("ultron");return remote.ultron
`,
);
(async () => {
  assert.equal((await call("POST", "/api/tasks")).accepted, true);
  const status = async () => (await call("GET", "/api/status")).agents.ultron;
  const initial = await status();
  now += 25 * 60 * 1000;
  const long = await status();
  assert.equal(pick(long, null, fakeDate).state, "working");
  assert.equal(pick(null, initial, fakeDate).state, "blocked");
  child.emit("exit", 0);
  const finished = await status();
  assert.equal(finished.state, "completed");
  now += 15000;
  const fresh = { ...initial, updatedAt: new fakeDate().toISOString() };
  assert.equal(pick(finished, fresh, fakeDate).state, "working");
  console.log("OK: heartbeat, expiry, exit and newer external activity");
})();
