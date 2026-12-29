// ULTRON's bridge: runs on the owner's computer and hands the orders given in the house to the
// programs of each AI (Claude Code, Codex, Muse Code) that are already installed and signed in.
// It listens only on this computer. Orders come from this page or, with the key, from the public site.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url)),
  port = Number(process.env.ULTRON_PORT || 8787),
  windows = process.platform === "win32",
  SITE = "https://fajard-creator.github.io",
  PAGE = SITE + "/Mansao-Agents/";
const own = ["http://127.0.0.1:" + port, "http://localhost:" + port];

let config = {};
try {
  config = JSON.parse(fs.readFileSync(process.env.ULTRON_CONFIG || path.join(root, "ultron.local.json"), "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const enabled = config.enabled === true || (config.enabled !== false && process.argv.includes("--ligar"));

// The key that ties the owner's browser to this bridge. It never leaves this computer.
const keyFile = process.env.ULTRON_KEY || path.join(root, "ponte.local.key");
let key = "";
try {
  key = fs.readFileSync(keyFile, "utf8").trim();
} catch {}
if (!/^[a-f0-9]{48}$/.test(key)) {
  key = crypto.randomBytes(24).toString("hex");
  fs.writeFileSync(keyFile, key + "\n", { mode: 0o600 });
}
const rightKey = (given) => {
  const a = Buffer.from(String(given || "")),
    b = Buffer.from("Bearer " + key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// --- Programs ------------------------------------------------------------------------------
const home = os.homedir(),
  places = [
    ...(process.env.PATH || process.env.Path || "").split(path.delimiter),
    path.join(home, ".local", "bin"),
    ...(windows ? [path.join(process.env.APPDATA || home, "npm")] : ["/usr/local/bin", "/opt/homebrew/bin"]),
  ].filter(Boolean);
function find(name) {
  if (path.isAbsolute(name)) return fs.existsSync(name) ? name : null;
  for (const dir of places)
    for (const end of windows ? [".exe", ".cmd"] : [""]) {
      const f = path.join(dir, name + end);
      try {
        if (fs.statSync(f).isFile()) return f;
      } catch {}
    }
  return null;
}
// What is asked never becomes part of a command line: it goes through the input or through a file.
const KINDS = {
  ultron: {
    program: "claude",
    args: (j) => ["-p", "--output-format", "json", "--permission-mode", "acceptEdits", ...(j.session ? ["--resume", j.session] : [])],
    read(out) {
      const r = JSON.parse(out.slice(out.indexOf("{")));
      return { reply: r.result, session: r.session_id, failed: r.is_error === true };
    },
  },
  jarvis: {
    program: "codex",
    args: (j) => ["exec", "--sandbox", "workspace-write", "--skip-git-repo-check", "--color", "never", "-o", j.file + ".out", "-"],
    read: (out, j) => ({ reply: fs.readFileSync(j.file + ".out", "utf8") }),
  },
  c3po: {
    program: "muse",
    byFile: true,
    args: (j) => ["exec", "--approval-mode", "never", "--prompt-file", j.file],
    read: (out) => ({ reply: out }),
  },
};
const NAMES = { ultron: "Claude Code", jarvis: "Codex", c3po: "Muse Code" };
const programs = Object.fromEntries(Object.keys(KINDS).map((id) => [id, find(config.agents?.[id]?.command || KINDS[id].program)]));

// The projects are the copies that sit next to this folder, unless the settings say where they are.
const folder = (list) => list.find((d) => d && path.isAbsolute(d) && fs.statSync(d, { throwIfNoEntry: false })?.isDirectory());
const near = (...names) => names.map((n) => path.join(root, "..", n));
const projects = {
  mansao: folder([config.projects?.mansao, root]),
  kleos: folder([config.projects?.kleos, ...near("saint-seiya-idle", "KLEOS", "kleos")]),
  clareza: folder([config.projects?.clareza, ...near("Clareza-Financeira---Teste", "Clareza-Financeira", "clareza")]),
};

const RULES =
  "Ordem falada pelo dono na Mansão de Agentes e transcrita pelo navegador: pode haver palavras trocadas. " +
  "Responda em português do Brasil. Comece com até duas frases curtas que façam sentido lidas em voz alta. " +
  "Se a ordem estiver ambígua, pergunte em vez de adivinhar. " +
  "Não publique, não envie ao GitHub, não instale programas, não gaste dinheiro e não apague arquivos: se precisar, diga o que falta e peça autorização.\n\nOrdem: ";

// --- Orders --------------------------------------------------------------------------------
const jobs = [],
  sessions = new Map(),
  LIMIT = Number(process.env.ULTRON_LIMIT || 60) * 60000;
const live = (j) => ["queued", "working"].includes(j.state);
function finish(job, state, reply) {
  if (!live(job)) return;
  clearTimeout(job.timer);
  Object.assign(job, { state, reply: String(reply || "").trim().slice(0, 12000), updatedAt: new Date().toISOString() });
  for (const f of [job.file, job.file + ".out"]) fs.rm(f, { force: true }, () => {});
  console.log("[" + NAMES[job.agent] + "] " + (state === "completed" ? "terminou" : "parou"));
  next();
}
function end(job) {
  const c = job.child;
  if (!c?.pid) return;
  // The program starts others: the whole family has to stop.
  if (windows) spawn("taskkill", ["/PID", String(c.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" }).on("error", () => {});
  else
    try {
      process.kill(-c.pid, "SIGTERM");
    } catch {}
}
function run(job) {
  const kind = KINDS[job.agent],
    where = job.agent + "|" + job.project,
    text = RULES + job.task;
  Object.assign(job, { state: "working", session: sessions.get(where), file: path.join(os.tmpdir(), "ultron-" + job.id + ".txt") });
  let program = programs[job.agent],
    args,
    extra = {};
  try {
    args = kind.args(job);
    if (kind.byFile) fs.writeFileSync(job.file, text, { mode: 0o600 });
    if (/\.cmd$/i.test(program)) {
      // Windows only opens a .cmd through its shell. Everything here is ours, never what was said.
      args = ["/d", "/s", "/c", '"' + [program, ...args].map((a) => '"' + a + '"').join(" ") + '"'];
      program = process.env.ComSpec || "cmd.exe";
      extra = { windowsVerbatimArguments: true };
    }
    job.child = spawn(program, args, { cwd: projects[job.project], shell: false, windowsHide: true, detached: !windows, stdio: ["pipe", "pipe", "pipe"], ...extra });
  } catch {
    return finish(job, "blocked", "Não consegui abrir o " + NAMES[job.agent] + ".");
  }
  console.log("[" + NAMES[job.agent] + "] começou em " + job.project);
  const { child } = job;
  let out = "",
    err = "";
  child.stdout.setEncoding("utf8").on("data", (d) => (out = (out + d).slice(-2e6)));
  child.stderr.setEncoding("utf8").on("data", (d) => (err = (err + d).slice(-4000)));
  child.stdin.on("error", () => {});
  child.stdin.end(kind.byFile ? "" : text);
  child.once("error", () => finish(job, "blocked", "Não consegui abrir o " + NAMES[job.agent] + "."));
  child.once("close", (code) => {
    let got = {};
    try {
      got = kind.read(out, job);
    } catch {}
    if (code === 0 && got.reply && !got.failed) {
      if (/^[\w-]{8,80}$/.test(got.session || "")) sessions.set(where, got.session);
      return finish(job, "completed", got.reply);
    }
    sessions.delete(where);
    if (err) console.error(err.trim());
    finish(job, "blocked", got.reply || "O " + NAMES[job.agent] + " parou sem responder. O motivo está na janela da ponte; pode ser login ou limite de uso.");
  });
  job.timer = setTimeout(() => {
    end(job);
    finish(job, "blocked", "Passou de uma hora e foi interrompido.");
  }, LIMIT);
}
function next() {
  // One order at a time for each AI and for each project, so that two never edit the same files.
  for (const job of jobs)
    if (job.state === "queued" && !jobs.some((o) => o.state === "working" && (o.agent === job.agent || o.project === job.project))) run(job);
}
function agentsNow() {
  return Object.fromEntries(
    Object.keys(KINDS).map((id) => {
      const mine = jobs.filter((j) => j.agent === id),
        j = mine.find((x) => x.state === "working") || mine.find(live) || mine.at(-1);
      // Only a live program can hold "working", so its time is always now.
      return [id, j ? { state: j.state, project: j.project, task: j.task.slice(0, 100), updatedAt: live(j) ? new Date().toISOString() : j.updatedAt } : { state: "idle" }];
    }),
  );
}
const about = () => ({
  protocol: "ultron-v2",
  enabled,
  ready: Object.fromEntries(Object.keys(KINDS).map((id) => [id, enabled && !!programs[id]])),
  projects: Object.keys(projects).filter((p) => projects[p]),
  agents: agentsNow(),
  jobs: jobs.slice(-20).map(({ id, agent, project, task, state, reply, updatedAt }) => ({ id, agent, project, task, state, reply, updatedAt })),
});

// --- Door ----------------------------------------------------------------------------------
const TYPES = { js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", webp: "image/webp", jpg: "image/jpeg", png: "image/png", txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8" };
const SCRIPTS = ["/three.min.js", "/voz.js", "/nomes.js", "/historico.js", "/control.js", "/villa.js", "/style.css"];
async function body(req) {
  let text = "";
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 12000) throw Object.assign(Error("Ordem muito grande"), { code: 413 });
  }
  return JSON.parse(text);
}
const server = http.createServer(async (req, res) => {
  const { origin } = req.headers,
    outside = origin === SITE;
  const send = (status, data, type = "application/json; charset=utf-8") => {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Origin",
      ...(outside ? { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Private-Network": "true" } : {}),
    });
    res.end(status === 204 ? undefined : type.startsWith("application/json") && !Buffer.isBuffer(data) ? JSON.stringify(data) : data);
  };
  const file = req.url.split("?")[0];
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host)) return send(403, { error: "Host não autorizado" });
  if (file.startsWith("/api/")) {
    if (outside && req.method === "OPTIONS") return send(204);
    if (origin && !outside && !own.includes(origin)) return send(403, { error: "Origem não autorizada" });
    if (outside && !rightKey(req.headers.authorization)) return send(401, { error: "Chave da ponte não confere. Abra a mansão pela ponte outra vez." });
    if (req.method === "GET" && file === "/api/status") return send(200, about());
    if (req.method !== "POST") return send(404, { error: "Não encontrado" });
    if (!origin) return send(403, { error: "Origem não autorizada" });
    if (!req.headers["content-type"]?.startsWith("application/json")) return send(415, { error: "JSON obrigatório" });
    let ask;
    try {
      ask = await body(req);
    } catch (e) {
      return send(e.code || 400, { error: e.code ? e.message : "Não foi possível ler a ordem" });
    }
    if (!Object.hasOwn(KINDS, ask?.agent)) return send(400, { error: "IA desconhecida" });
    if (file === "/api/cancel") {
      const mine = jobs.filter((j) => j.agent === ask.agent && live(j));
      for (const j of mine) {
        end(j);
        finish(j, "blocked", "Ordem cancelada.");
      }
      return send(200, { cancelled: mine.length });
    }
    if (file !== "/api/tasks") return send(404, { error: "Não encontrado" });
    if (typeof ask.task !== "string" || !ask.task.trim() || ask.task.length > 1800) return send(400, { error: "Ordem inválida" });
    if (!Object.hasOwn(projects, ask.project)) return send(400, { error: "Projeto desconhecido" });
    if (!enabled) return send(409, { error: "A ponte está aberta só para leitura. Ligue pelo arquivo ligar-ponte.cmd." });
    if (!programs[ask.agent]) return send(409, { error: "O " + NAMES[ask.agent] + " não está instalado neste computador" });
    if (!projects[ask.project]) return send(409, { error: "A pasta do projeto não está neste computador" });
    if (jobs.filter((j) => j.agent === ask.agent && live(j)).length >= 5) return send(409, { error: "Já há cinco ordens esperando" });
    const job = { id: crypto.randomUUID(), agent: ask.agent, project: ask.project, task: ask.task.trim(), state: "queued", reply: "", updatedAt: new Date().toISOString() };
    jobs.push(job);
    while (jobs.length > 60 && !live(jobs[0])) jobs.shift();
    next();
    return send(202, { accepted: true, id: job.id, state: job.state });
  }
  if (req.method !== "GET") return send(404, { error: "Não encontrado" });
  if (file === "/" || file === "/index.html") return send(200, fs.readFileSync(path.join(root, "index.html")), "text/html; charset=utf-8");
  // Only the files of the page: the scripts of the root and what is inside casa/ and recursos/.
  if (SCRIPTS.includes(file) || /^\/(casa|recursos)\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(js|json|glb|webp|jpg|png|txt|md|hdr|bin|ktx2)$/.test(file))
    try {
      return send(200, fs.readFileSync(path.join(root, file.slice(1))), TYPES[file.split(".").pop()] || "application/octet-stream");
    } catch {}
  return send(404, { error: "Não encontrado" });
});
server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? "A ponte já está ligada em outra janela." : e.message);
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
  console.log("\nPONTE DO ULTRON ligada" + (enabled ? "" : " só para leitura") + ". Deixe esta janela aberta.\n");
  for (const id of Object.keys(KINDS)) console.log("  " + (programs[id] ? "[ok] " : "[--] ") + { ultron: "Ultron", jarvis: "JARVIS", c3po: "C3PO" }[id] + ": " + NAMES[id] + (programs[id] ? "" : " não encontrado"));
  console.log("  Projetos: " + about().projects.join(", ") + "\n");
  if (process.argv.includes("--ligar")) {
    // The key travels after "#", which the browser never sends to any server.
    const link = PAGE + "#ponte=" + key;
    const [cmd, args] = windows ? ["cmd.exe", ["/d", "/c", "start", "", link]] : [process.platform === "darwin" ? "open" : "xdg-open", [link]];
    if (!process.env.ULTRON_QUIET) spawn(cmd, args, { stdio: "ignore", windowsHide: true }).on("error", () => console.log("Abra no navegador: " + link));
  }
});
for (const s of ["SIGINT", "SIGTERM"])
  process.on(s, () => {
    jobs.filter(live).forEach(end);
    process.exit(0);
  });
