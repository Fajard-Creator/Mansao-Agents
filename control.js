const PROJECTS = [
  {
    id: "kleos",
    name: "KLEOS",
    repository: "Fajard-Creator/saint-seiya-idle",
    branch: "main",
    room: "lab",
    icon: "⚔",
  },
  {
    id: "clareza",
    name: "Clareza Financeira",
    repository: "Fajard-Creator/Clareza-Financeira---Teste",
    branch: "main",
    room: "studio",
    icon: "◈",
  },
];
const TEAM_LIMIT = 10;
const JARVIS = { id: "jarvis", name: "JARVIS", provider: "GPT", role: "Vice-presidente", slot: TEAM_LIMIT, color: "#44baff" };
// House hierarchy: Ultron presides; JARVIS and C3PO are vice-presidents.
// Slots: team 0-9, JARVIS 10, GPT crew 11-14, C3PO 15. C3PO is Muse: a solid golden protocol droid.
const C3PO = { id: "c3po", name: "C3PO", provider: "Muse", role: "Vice-presidente", slot: TEAM_LIMIT + 5, color: "#f2b705" };
const AGENTS = [
  {
    id: "ultron",
    name: "Ultron",
    provider: "Claude",
    role: "Presidente",
    color: "#ff3346",
  },
  JARVIS,
  C3PO,
];
// The team is whoever was really created. Each member keeps a slot, and so a body.
// Names come from this fixed list: the file never carries the text of a request.
const GPT_CREW = [
  ["arte", "Direção de arte", "#81ccfa"],
  ["combate", "Combate", "#5386cd"],
  ["desempenho", "Desempenho", "#61d2c9"],
  ["elementos", "Elementos", "#73c5ec"],
].map(([key,name,color],i)=>({id:"gpt-"+key, key, name, role:"Equipe JARVIS", provider:"GPT", slot:TEAM_LIMIT+1+i, color}));
const financialCrew = [
 ["agenda","Agenda","Programações, vencimentos e confirmação de pagamentos"],
 ["chat","Chat e documentos","Mensagens, voz e leitura de comprovantes"],
 ["simulacoes","Simulações","Comparação de cenários e cálculos compartilhados"]
];
const gameCrew = GPT_CREW.map(a=>[a.key,a.name,""]);
const TEAM_COLORS = [
  "#d8cec0", "#a13b52", "#5f7f96", "#b98048", "#7a6a9c", "#4d8a78", "#c4694a", "#8b93a6", "#9a8c3f", "#c98ba0", JARVIS.color, ...GPT_CREW.map(a=>a.color), C3PO.color,
];
const ROLES = {
  codigo: ["Código", "Programação"],
  arte: ["Arte", "Arte e gráficos"],
  interface: ["Interface", "Telas e progressão"],
  combate: ["Combate", "Golpes e batalha"],
  personagens: ["Elenco", "Personagens"],
  testes: ["Testes", "Testes"],
  revisao: ["Revisão", "Revisão"],
  pesquisa: ["Pesquisa", "Pesquisa"],
  arquitetura: ["Planta", "Arquitetura"],
  engenharia: ["Engenharia", "Engenharia e tecnologia"],
  dados: ["Dados", "Dados e balanceamento"],
  geral: ["Apoio", "Apoio geral"],
};
function setTeam(list) {
  const members = [],
    count = {};
  for (const x of Array.isArray(list) ? list : []) {
    const slot = x?.slot;
    if (!Number.isInteger(slot) || slot < 0 || slot >= TEAM_LIMIT) continue;
    if (members.some((m) => m.slot === slot)) continue;
    const role = Object.hasOwn(ROLES, x.role) ? x.role : "geral",
      n = (count[role] = (count[role] || 0) + 1);
    const id = "a" + slot;
    const old = AGENTS.find((a) => a.id === id);
    members.push(
      Object.assign(old || { id, slot, provider: "Claude", color: TEAM_COLORS[slot] }, {
        name: ROLES[role][0] + (n > 1 ? " " + n : ""),
        role: ROLES[role][1],
      }),
    );
  }
  const chief = remote.jarvis;
  for (const a of GPT_CREW) {
    const slot = GPT_CREW.indexOf(a);
    const [key,name,task] = ((chief?.project==="clareza" || chief?.roster?.includes("agenda")) && financialCrew[slot]) || gameCrew[slot];
    Object.assign(a,{key,name,role:task||"Equipe JARVIS"});
    const present = chief?.team?.includes(a.key);
    if (!present && !chief?.roster?.includes(a.key) && !AGENTS.includes(a)) continue;
    remote[a.id] = present && chief.state === "working"
      ? { state:"working", project:chief.project, task:task||chief.task, updatedAt:chief.updatedAt, activity:chief.activity }
      : { state:"idle", project:null };
    members.push(a);
  }
  AGENTS.splice(3, AGENTS.length, ...members);
}
const $ = (id) => document.getElementById(id),
  el = (tag, txt, cls) => {
    const x = document.createElement(tag);
    if (txt !== undefined) x.textContent = txt;
    if (cls) x.className = cls;
    return x;
  };
const validStatus = (s) =>
  s && ["working", "idle", "queued", "blocked", "completed"].includes(s.state);
let remote = {},
  bridge = false,
  demo = null,
  selected = null,
  view = "interior",
  activity = {},
  syncOK = false;
let tasks = [];
try {
  tasks = JSON.parse(localStorage.getItem("ultron-tasks-v1") || "[]");
  if (!Array.isArray(tasks)) tasks = [];
} catch {}
const projectBy = (id) => PROJECTS.find((p) => p.id === id);
// ULTRON may also work on the mansion itself, which is not a monitored project.
const knownProject = (id) => id === "mansao" || !!projectBy(id);
// What ULTRON is doing right now. The status file is public input, so clean every field.
const ACTIVITIES = {
  code: "Escrevendo código",
  review: "Analisando",
  test: "Testando",
  art: "Criando arte",
  publish: "Enviando ao GitHub",
};
const activityOf = (s) => (Object.hasOwn(ACTIVITIES, s?.activity) ? s.activity : "code");
const stepsOf = (s) =>
  (Array.isArray(s?.steps) ? s.steps : [])
    .filter((x) => x && typeof x.t === "string")
    .slice(0, 5)
    .map((x) => ({ t: x.t.slice(0, 60), done: x.done === true }));
const agentBy = (id) => AGENTS.find((a) => a.id === id);
const agentStatus = (a) =>
  demo
    ? {
        state: "demo",
        project: demo[a.id],
        task: demo.finance && demo[a.id] ? "Reprodução · "+(a===JARVIS?"Integração e testes":a.role) : demo[a.id] ? "Roteiro de apresentação · sem execução" : "",
      }
    : observedStatus(a);
const statusText = (s) =>
  ({
    working: "Trabalhando",
    idle: "Descansando",
    queued: "Na fila",
    blocked: "Bloqueado",
    completed: "Concluído",
    demo: "Simulação",
  })[s.state] || "Descansando";
const pName = (id) =>
  id === "executive"
    ? "Diretoria"
    : id === "mansao"
      ? "Mansão"
      : projectBy(id)?.name || "Tempo livre";
const msg = (t, me = false) => {
  const box = $("messages");
  box.append(el("div", t, "msg" + (me ? " me" : "")));
  while (box.children.length > 30) box.firstChild.remove();
  box.scrollTop = box.scrollHeight;
};
function render() {
  $("count").textContent = demo
    ? "Simulação"
    : AGENTS.filter((a) => agentStatus(a).state === "working").length +
      " trabalhando";
  const list = $("agents");
  $("team").classList.toggle("many", AGENTS.length > 6);
  $("team").classList.toggle("crowd", AGENTS.length > 11);
  list.replaceChildren();
  AGENTS.forEach((a) => {
    const s = agentStatus(a),
      b = el("button", undefined, "agent-row"),
      av = el("span", a.name[0], "avatar");
    av.style.background = a.color;
    if (a.portrait) {
      av.textContent = "";
      av.style.background = 'center/cover url("' + a.portrait + '")';
    }
    b.title = a.name + " · " + statusText(s) + " · " + a.role;
    b.dataset.state = s.state;
    b.setAttribute("aria-label", a.name + " · " + statusText(s));
    const info = el("div", undefined, "grow");
    info.append(el("b", a.name), el("div", a.provider + " · " + (s.task || a.role), "sub"));
    const st = el(
      "span",
      statusText(s),
      "state " +
        (s.state === "working" ? "work" : s.state === "queued" ? "queue" : ""),
    );
    b.append(av, info, st);
    b.onclick = () => showAgent(a);
    list.append(b);
  });
  const pl = $("projects");
  pl.replaceChildren();
  PROJECTS.forEach((p) => {
    const card = el("div", undefined, "card project"),
      top = el("div", undefined, "project-top"),
      ic = el("div", p.icon, "badge-icon"),
      title = el("div");
    title.append(
      el("h2", p.name),
      el(
        "div",
        { lab: "Laboratório de games", studio: "Estúdio financeiro" }[p.room] || "Diretoria",
        "sub",
      ),
    );
    top.append(ic, title);
    const entry = activity[p.id];
    const desc = el(
      "p",
      entry
        ? entry.kind + " · " + entry.message + " · " + entry.date
        : "Aguardando sincronização do repositório.",
    );
    const a = el("a", "Abrir GitHub ↗");
    a.href = "https://github.com/" + p.repository;
    a.target = "_blank";
    a.rel = "noopener";
    const recent = snapshots.get(p.id) || [];
    const commit = recent.find((e) => e.kind === "Commit");
    const open = recent.find((e) => e.kind.endsWith("aberta"));
    const assigned = AGENTS.filter(
      (a) => remote[a.id]?.project === p.id && remote[a.id].state !== "idle",
    );
    card.append(top);
    for (const a of assigned) {
      const status = remote[a.id];
      card.append(
        el(
          "p",
          a.name +
            " · " +
            statusText(status) +
            " — " +
            (status.task || "Sem descrição"),
        ),
      );
    }
    if (commit)
      card.append(
        el("p", "Último commit · " + commit.message + " · " + commit.date),
      );
    if (open) card.append(el("p", open.kind + " · " + open.message));
    if (!commit && !open) card.append(desc);
    if(p.id==="clareza"){
      const replay=el("button","Rever equipe no estúdio");
      replay.disabled=!!demo;
      replay.onclick=()=>{$("panel").close();window.replayFinance?.()};
      card.append(replay);
    }
    card.append(a);
    if (p.failed)
      card.append(
        el(
          "div",
          "Consulta indisponível. Os dados podem estar desatualizados.",
          "small",
        ),
      );
    pl.append(card);
  });
  const ev = $("events");
  ev.replaceChildren();
  PROJECTS.forEach((p) => {
    const line = el("div", undefined, "event");
    line.append(el("b", p.name));
    for (const c of (snapshots.get(p.id) || []).slice(0, 5)) {
      const link = el("a", c.kind + " · " + c.date + " ↗", "small");
      link.href = c.url;
      link.target = "_blank";
      link.rel = "noopener";
      line.append(el("div", c.message), link);
    }
    ev.append(line);
  });
  renderTasks();
  if (selected) showAgent(agentBy(selected));
}
function renderTasks() {
  const t = $("tasks");
  t.replaceChildren();
  tasks.slice(0, 4).forEach((item) => {
    const card = el("div", undefined, "taskitem");
    card.append(
      el(
        "b",
        pName(item.project) + " · " + (agentBy(item.agent)?.name || "Agente"),
      ),
      el("div", item.task),
      el("div", item.status, "small"),
    );
    if (
      item.status === "Fila local" &&
      projectBy(item.project) &&
      agentBy(item.agent)
    ) {
      const a = el("a", "Criar issue no GitHub ↗");
      a.href =
        "https://github.com/" +
        projectBy(item.project).repository +
        "/issues/new?title=" +
        encodeURIComponent(
          "[ULTRON / " +
            agentBy(item.agent).name +
            "] " +
            item.task.slice(0, 100),
        ) +
        "&body=" +
        encodeURIComponent(
          item.task +
            "\n\nAgente: " +
            agentBy(item.agent).name +
            " (" +
            agentBy(item.agent).provider +
            ")",
        );
      a.target = "_blank";
      a.rel = "noopener";
      card.append(a);
    }
    t.append(card);
  });
}
function showAgent(a) {
  if (!a) return;
  selected = a.id;
  const s = agentStatus(a),
    d = $("detail");
  d.replaceChildren(
    el("b", a.name + " · " + statusText(s)),
    el(
      "div",
      a.provider +
        " · " +
        (a.id === "ultron" && !s.project ? "Comando" : pName(s.project)),
      "small",
    ),
  );
  if (s.task) d.append(el("div", s.task, "small"));
  else if (a.slot !== undefined) d.append(el("div", a.role, "small"));
  if ((a.id === "ultron" || a === JARVIS || a === C3PO) && s.state === "working") {
    d.append(el("b", ACTIVITIES[activityOf(s)]));
    for (const step of stepsOf(s))
      d.append(el("div", (step.done ? "✓ " : "○ ") + step.t, "small"));
  }
  const eyes = el("button", "Ver pelos olhos");
  eyes.onclick = () => window.seeThrough?.(a.id);
  d.append(eyes);
  // The card of ULTRON also changes what he wears, once the 3D body is there.
  if (a.id === "ultron" && window.armourButton) d.append(window.armourButton());
  const b = el("button", "Fechar");
  b.onclick = () => {
    selected = null;
    d.classList.remove("show");
  };
  d.append(b);
  d.classList.add("show");
}
PROJECTS.forEach((p) => $("project").append(new Option(p.name, p.id)));
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const task = $("command").value.trim();
  if (demo || !task) return;
  const lower = task.toLowerCase();
  if (/kleos/.test(lower)) $("project").value = "kleos";
  else if (/mans[aã]o/.test(lower) && bridge) $("project").value = "mansao";
  else if (/clareza|financeir/.test(lower)) $("project").value = "clareza";
  for (const p of PROJECTS)
    if (p.extra && lower.includes(p.name.toLowerCase()))
      $("project").value = p.id;
  $("command").value = "";
  await sendOrder($("who").value, $("project").value, task);
};
$("mic").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    msg(
      "Ditado indisponível neste navegador. Use o teclado ou o ditado do sistema.",
    );
    return;
  }
  try {
    const r = new SR();
    r.lang = "pt-BR";
    r.onresult = (e) => {
      $("command").value = e.results[0][0].transcript;
    };
    r.onstart = () => msg("Ouvindo. Fale a tarefa.");
    r.onerror = (e) => msg("Não consegui ouvir: " + (Voz.REASON[e.error] || Voz.REASON.unclear));
    r.start();
  } catch {
    msg("Não foi possível iniciar o microfone.");
  }
};
// The bridge is a program on the owner's computer. Its own page talks to it directly. The public
// site needs the key that the bridge itself puts in the address when it opens the house.
const Bridge = (() => {
  const here = ["127.0.0.1", "localhost"].includes(location.hostname),
    base = here ? "" : "http://127.0.0.1:8787",
    KEY = "ultron-ponte-v1",
    waiting = new Set();
  let key = "",
    info = null,
    busy = null,
    denied = false;
  try {
    const given = /^#ponte=([a-f0-9]{48})$/.exec(location.hash);
    if (given) {
      localStorage.setItem(KEY, given[1]);
      history.replaceState(null, "", location.pathname + location.search);
    }
    key = localStorage.getItem(KEY) || "";
  } catch {}
  const paired = () => here || !!key;
  async function ask(url, data, time = 4000) {
    const r = await fetch(base + url, {
      method: data ? "POST" : "GET",
      cache: "no-store",
      headers: { ...(here ? {} : { Authorization: "Bearer " + key }), ...(data ? { "Content-Type": "application/json" } : {}) },
      body: data && JSON.stringify(data),
      signal: AbortSignal.timeout(time),
    });
    const got = await r.json();
    if (!r.ok) throw Object.assign(Error(got.error || "A ponte recusou"), { status: r.status });
    return got;
  }
  async function read() {
    try {
      // The first time the browser asks the owner whether the site may reach the computer.
      const d = await ask("/api/status", null, info || here ? 4000 : 60000);
      if (d.protocol !== "ultron-v2") throw Error();
      info = d;
      denied = false;
      for (const j of d.jobs) {
        if (!waiting.has(j.id) || ["queued", "working"].includes(j.state)) continue;
        waiting.delete(j.id);
        document.dispatchEvent(new CustomEvent("order", { detail: j }));
      }
    } catch (e) {
      denied = e.status === 401;
      info = null;
    }
    return !!info;
  }
  const sync = () => (paired() ? (busy ||= read().finally(() => (busy = null))) : Promise.resolve(false));
  setInterval(() => waiting.size && sync().then(syncBridge), 2500);
  return {
    here, paired, sync,
    get info() { return info; },
    get denied() { return denied; },
    ready: (agent) => !!info?.ready?.[agent],
    has: (project) => !!info?.projects?.includes(project),
    async send(agent, project, task) {
      const r = await ask("/api/tasks", { agent, project, task }, 8000);
      waiting.add(r.id);
      return r;
    },
    cancel: (agent) => ask("/api/cancel", { agent }, 8000),
  };
})();
async function syncBridge() {
  const on = await Bridge.sync(),
    names = ["ultron", "jarvis", "c3po"].filter(Bridge.ready).map((id) => agentBy(id).name);
  if (on || bridge) {
    bridge = on;
    for (const { id } of AGENTS) {
      local[id] = Bridge.info?.agents?.[id];
      reconcile(id);
    }
    readTeam();
    render();
  }
  $("mode").textContent = on ? "Ponte ligada · " + (names.join(", ") || "nenhuma IA instalada") : "Central de comando · fila local";
  $("hint").textContent = on
    ? "As ordens vão para as IAs do seu computador. Elas não publicam nem instalam nada sem a sua autorização."
    : Bridge.denied
      ? "A chave da ponte mudou. Abra a mansão pelo arquivo ligar-ponte.cmd."
      : "Ponte desligada. Para mandar nas IAs, abra ligar-ponte.cmd no notebook. Sem ela, a tarefa fica só neste navegador.";
  if (on && !$("project").querySelector('[value="mansao"]')) $("project").prepend(new Option("Mansão", "mansao"));
  return on;
}
// What an AI answered: the whole text stays in the Central.
document.addEventListener("order", ({ detail: j }) => {
  const item = tasks.find((t) => t.job === j.id);
  if (item) item.status = j.state === "completed" ? "Concluída" : "Parou";
  msg((agentBy(j.agent)?.name || "IA") + ": " + (j.reply || "Sem resposta."));
  saveTasks();
});
function saveTasks() {
  tasks = tasks.slice(0, 25);
  try {
    localStorage.setItem("ultron-tasks-v1", JSON.stringify(tasks));
  } catch {}
  renderTasks();
}
async function sendOrder(agent, project, task) {
  const item = { id: crypto.randomUUID?.() || String(Date.now()), project, agent, task, status: "Fila local" };
  msg(task, true);
  try {
    if (!bridge) throw Error("a ponte do notebook está desligada");
    item.job = (await Bridge.send(agent, project, task)).id;
    item.status = "Enviada";
    msg("Ordem entregue a " + agentBy(agent).name + ".");
    syncBridge();
  } catch (err) {
    item.error = err.message;
    msg("A ordem não foi entregue: " + err.message + ". Ficou guardada só neste navegador.");
  }
  tasks.unshift(item);
  saveTasks();
  return item;
}
const external = {},
  local = {};
function reconcile(id) {
  const here = bridge && local[id],
    there = external[id];
  const live = validStatus(here) && ["working", "queued"].includes(here.state);
  const localTime = Date.parse(here?.updatedAt) || 0;
  const latest =
    validStatus(here) &&
    here.state !== "idle" &&
    (live || !there || localTime >= (Date.parse(there.updatedAt) || 0))
      ? here
      : there;
  if (latest) {
    remote[id] = checked(latest);
    // An order of the bridge does not dismiss the crew that JARVIS announced.
    if (latest === here && there?.roster) remote[id] = { ...remote[id], roster: there.roster };
  }
  else delete remote[id];
}
let team = [],
  journal = [],
  syncedTeam = false;
// What each agent did, written by ULTRON when a piece of work ends. Public input: clean it.
const BOSSES = { ultron: "Ultron", jarvis: "JARVIS", c3po: "C3PO" };
const readJournal = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((x) => x && typeof x.title === "string" && (Object.hasOwn(BOSSES, x.role) || Object.hasOwn(ROLES, x.role)))
    .slice(0, 200)
    .map((x) => ({
      role: x.role,
      name: typeof x.name === "string" && x.name ? x.name.slice(0, 24) : Object.hasOwn(BOSSES, x.role) ? BOSSES[x.role] : "",
      project: knownProject(x.project) ? x.project : null,
      title: x.title.slice(0, 90),
      result: typeof x.result === "string" ? x.result.slice(0, 240) : "",
      start: Date.parse(x.start) || 0,
      end: Date.parse(x.end) || 0,
      // ULTRON's rating of the delivery.
      score: typeof x.score === "number" && x.score >= 0 && x.score <= 10 ? Math.round(x.score * 10) / 10 : null,
      verdict: typeof x.verdict === "string" ? x.verdict.slice(0, 40) : "",
      link: typeof x.link === "string" && /^https:\/\/[^\s]{4,300}$/.test(x.link) ? x.link : "",
    }))
    .sort((a, b) => b.end - a.end);
function readTeam() {
  if (demo) return;
  setTeam(team);
  const seen = new Set();
  for (const x of Array.isArray(team) ? team : []) {
    const a = agentBy("a" + x?.slot);
    if (!a || seen.has(a)) continue;
    seen.add(a);
    // Without news for 45 minutes the work is over, and the agent rests.
    const live =
      x.state === "working" &&
      knownProject(x.project) &&
      Date.now() - Date.parse(x.updatedAt) < 2700000;
    remote[a.id] = { state: live ? "working" : "idle", project: live ? x.project : null };
  }
}
// The Claude team is read as often as the two vice-presidents, so the whole
// summoned crew walks to the room together instead of arriving in waves.
let teamBusy = false;
async function syncTeam() {
  if (teamBusy) return;
  teamBusy = true;
  try {
    const r = await fetch("https://raw.githubusercontent.com/Fajard-Creator/Mansao-Agents/main/status/equipe.json?t="+Math.floor(Date.now()/5000),{cache:"no-store",signal:AbortSignal.timeout(4500)});
    if (r.ok) team = (await r.json())?.agents;
  } catch {} finally {
    teamBusy = false;
    readTeam();
    render();
  }
}
let jarvisBusy = false;
async function syncJarvis() {
  if (jarvisBusy) return;
  jarvisBusy = true;
  try {
    const r = await fetch("https://raw.githubusercontent.com/Fajard-Creator/Mansao-Agents/main/status/jarvis.json?t="+Math.floor(Date.now()/5000),{cache:"no-store",signal:AbortSignal.timeout(4500)});
    if (r.ok) acceptJarvis(await r.json());
  } catch {} finally {
    jarvisBusy = false;
    reconcile("jarvis");
    readTeam();
    render();
  }
}
let c3poBusy = false;
async function syncC3po() {
  if (c3poBusy) return;
  c3poBusy = true;
  try {
    const r = await fetch("https://raw.githubusercontent.com/Fajard-Creator/Mansao-Agents/main/status/c3po.json?t="+Math.floor(Date.now()/5000),{cache:"no-store",signal:AbortSignal.timeout(4500)});
    if (r.ok) acceptC3po(await r.json());
  } catch {} finally {
    c3poBusy = false;
    reconcile("c3po");
    readTeam();
    render();
  }
}
function acceptC3po(d) {
  if (validStatus(d)) {
    const stamp = Date.parse(d.updatedAt);
    if (Number.isFinite(stamp) && stamp <= Date.now() + 120000 &&
        stamp >= (Date.parse(external.c3po?.updatedAt) || 0)) {
      external.c3po = {
        state: d.state, updatedAt: d.updatedAt,
        project: knownProject(d.project) ? d.project : null,
        task: typeof d.task === "string" ? d.task.slice(0, 100) : "",
        activity: activityOf(d), steps: stepsOf(d),
      };
    }
  }
}
async function syncRemote() {
  // The first contact may wait for the owner to allow it: the rest of the house does not wait.
  if (Bridge.here) await syncBridge();
  else syncBridge();
  const read = async (file) => {
    const r = await fetch(
      "https://raw.githubusercontent.com/Fajard-Creator/Mansao-Agents/main/status/" +
        file +
        ".json?t=" +
        Math.floor(Date.now() / 15e3),
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    if (!r.ok) throw Error();
    return r.json();
  };
  // After a failed read, the last confirmed status stays, subject to the usual expiry.
  const [boss, crew, past] = await Promise.allSettled([
    read("ultron"),
    read("equipe"),
    read("historico"),
    syncJarvis(),
    syncC3po(),
  ]);
  if (past.status === "fulfilled") {
    journal = readJournal(past.value?.entries);
    document.dispatchEvent(new Event("journal"));
  }
  if (boss.status === "fulfilled") {
    const d = boss.value;
    if (validStatus(d) && (knownProject(d.project) || d.state !== "working")) external.ultron = d;
  }
  reconcile("ultron");
  if (crew.status === "fulfilled") team = crew.value?.agents;
  readTeam();
  syncedTeam = true;
  render();
}
function acceptJarvis(d) {
  if (validStatus(d)) {
    const stamp = Date.parse(d.updatedAt);
    if (Number.isFinite(stamp) && stamp <= Date.now() + 120000 &&
        stamp >= (Date.parse(external.jarvis?.updatedAt) || 0)) {
      external.jarvis = {
        state: d.state, updatedAt: d.updatedAt,
        project: knownProject(d.project) ? d.project : null,
        task: typeof d.task === "string" ? d.task.slice(0, 100) : "",
        activity: activityOf(d), steps: stepsOf(d),
        team: Array.isArray(d.team) ? d.team.slice(0, GPT_CREW.length) : [],
        roster: Array.isArray(d.roster) ? d.roster.slice(0, GPT_CREW.length) : [],
      };
    }
  }

}
// GitHub activity is news for the boards, never proof of a running model.
const snapshots = new Map();
const bindingsKey = "ultron-public-repos-v1";
const owner = "Fajard-Creator";
const validName = (name) =>
  typeof name === "string" &&
  /^[\w.-]{1,100}$/.test(name) &&
  !/^\.+$/.test(name);
function bind(name) {
  const repository = owner + "/" + name;
  if (
    !validName(name) ||
    PROJECTS.some(
      (p) => p.repository.toLowerCase() === repository.toLowerCase(),
    )
  )
    return;
  const id = "repo-" + name.toLowerCase();
  PROJECTS.push({
    id,
    name,
    repository,
    room: "top",
    icon: "◇",
    extra: true,
  });
  $("project").add(new Option(name, id));
}
try {
  for (const [name] of JSON.parse(localStorage.getItem(bindingsKey) || "[]"))
    bind(name);
} catch {}
const observedStatus = (a) => remote[a.id] || { state: "idle" };
async function github(path) {
  const res = await fetch("https://api.github.com/" + path, {
    headers: { Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(8500),
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
async function readProject(p) {
  const base = "repos/" + p.repository;
  const [commits, issues] = await Promise.all([
    github(
      base +
        "/commits?per_page=4" +
        (p.branch ? "&sha=" + encodeURIComponent(p.branch) : ""),
    ),
    github(base + "/issues?state=all&sort=updated&per_page=10"),
  ]);
  const entries = [];
  for (const c of commits) {
    if (!/^[a-f0-9]{40}$/i.test(c.sha)) continue;
    entries.push({
      key: c.sha,
      kind: "Commit",
      message: c.commit.message.split("\n")[0].slice(0, 150),
      time: Date.parse(c.commit.committer.date),
      url: "https://github.com/" + p.repository + "/commit/" + c.sha,
    });
  }
  for (const issue of issues) {
    if (!Number.isInteger(issue.number)) continue;
    const kind = issue.pull_request ? "PR" : "Issue";
    entries.push({
      key: issue.number + "/" + issue.updated_at,
      kind:
        kind +
        " #" +
        issue.number +
        (issue.state === "closed" ? " · encerrada" : " · aberta"),
      message: issue.title.slice(0, 150),
      time: Date.parse(issue.updated_at),
      url: "https://github.com/" + p.repository + "/issues/" + issue.number,
    });
  }
  const sorted = entries
    .filter((x) => Number.isFinite(x.time))
    .sort((a, b) => b.time - a.time);
  for (const e of sorted) e.date = new Date(e.time).toLocaleString("pt-BR");
  snapshots.set(p.id, sorted);
  activity[p.id] = sorted[0];
}
let polling = false;
async function syncGithub() {
  if (polling) return;
  $("refresh").disabled = true;
  polling = true;
  let ok = 0;
  await Promise.all(
    PROJECTS.map(async (p) => {
      try {
        await readProject(p);
        ok++;
        p.failed = false;
      } catch {
        p.failed = true;
      }
    }),
  );
  polling = false;
  $("refresh").disabled = false;
  $("lastRead").textContent =
    (ok ? "Consulta às " : "Falha às ") +
    new Date().toLocaleTimeString("pt-BR");
  const all = ok === PROJECTS.length;
  $("sync").replaceChildren(
    el("span", undefined, "dot" + (all ? "" : " off")),
    document.createTextNode(
      all
        ? "GitHub sincronizado"
        : ok
          ? "Sincronização parcial"
          : "GitHub indisponível",
    ),
  );
  render();
}
async function discover() {
  try {
    const repos = await github(
      "users/" + owner + "/repos?per_page=100&sort=updated",
    );
    for (const repo of repos) {
      if (
        repo.private !== false ||
        repo.archived ||
        !validName(repo.name) ||
        repo.name.toLowerCase() === "mansao-agents"
      )
        continue;
      if (/n[uú]cleus|(^|[-_.])(ia|ai)($|[-_.])|appia$|aiapp$/i.test(repo.name)) bind(repo.name);
      if (
        !PROJECTS.some(
          (p) => p.repository.toLowerCase() === repo.full_name.toLowerCase(),
        )
      )
        $("repository").add(new Option(repo.name, repo.name));
    }
    $("connect").hidden = $("repository").options.length === 0;
  } catch {}
}
$("connect").onsubmit = (e) => {
  e.preventDefault();
  const name = $("repository").value;
  if (!name) return;
  bind(name);
  $("repository").selectedOptions[0].remove();
  $("connect").hidden = !$("repository").options.length;
  try {
    localStorage.setItem(
      bindingsKey,
      JSON.stringify(
        PROJECTS.filter((p) => p.extra).map((p) => [p.name]),
      ),
    );
  } catch {}
  render();
  syncGithub();
};
function startPolling() {
  syncGithub().finally(() => {
    // Reserve headroom below GitHub's anonymous quota of 60 requests per hour.
    setTimeout(startPolling, Math.max(180000, PROJECTS.length * 165000));
  });
}
$("refresh").onclick = () => syncGithub();
render();
syncRemote();
discover().finally(startPolling);
setInterval(syncRemote, 15000);
setInterval(() => { if (!document.hidden) { syncJarvis(); syncC3po(); syncTeam(); } }, 5000);
$("presence").onclick = () => showAgent(JARVIS);
$("presenceC3po").onclick = () => showAgent(C3PO);
let lastInput = -Infinity;
const held = new Set();
window.addEventListener("pointerdown", e => { held.add(e.pointerId); lastInput=performance.now(); },true);
for (const name of ["pointerup","pointercancel","lostpointercapture"])
  window.addEventListener(name,e=>{held.delete(e.pointerId);lastInput=performance.now()},true);
window.addEventListener("blur",()=>held.clear());
const interacting = () => held.size || performance.now()-lastInput<12000 || document.hidden || $("panel").open || demo;
// An open page notices a new publication and reloads itself at the same address.
const buildIn = (doc) =>
  doc.querySelector('meta[name="build"]')?.getAttribute("content");
const build = buildIn(document);
async function checkBuild() {
  try {
    const url = location.origin + location.pathname;
    const r = await fetch(url + "?t=" + Date.now(), {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return;
    const next = buildIn(
      new DOMParser().parseFromString(await r.text(), "text/html"),
    );
    if (!next || next === build || interacting()) return;
    // Never interrupt an open Central or a presentation. The next check retries.
    if (
      $("panel").open ||
      $("demo").classList.contains("active") ||
      document.body.classList.contains("touring")
    )
      return;
    // An edge copy may still be old, so the same version is tried every 5 minutes.
    const last = JSON.parse(sessionStorage.getItem("ultron-reload") || "{}");
    if (last.build === next && Date.now() - last.at < 300000) return;
    await fetch(location.href, { cache: "reload" });
    if (interacting()) return;
    sessionStorage.setItem(
      "ultron-reload",
      JSON.stringify({ build: next, at: Date.now(), selected }),
    );
    location.reload();
  } catch {
    // Offline or blocked storage: keep the current page.
  }
}
if (location.protocol.startsWith("http") && build) {
  setInterval(checkBuild, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { syncJarvis(); syncC3po(); syncTeam(); checkBuild(); }
  });
  try {
    // Keep following the same agent after an automatic reload.
    const last = JSON.parse(sessionStorage.getItem("ultron-reload") || "{}");
    if (last.selected && Date.now() - last.at < 60000)
      showAgent(agentBy(last.selected));
  } catch {}
}
function checked(status) {
  if (
    status.state === "working" &&
    (!knownProject(status.project) ||
      !Number.isFinite(Date.parse(status.updatedAt)) ||
      Date.now() - Date.parse(status.updatedAt) > 1200000)
  )
    return { ...status, state: "blocked" };
  return status;
}
$("open").onclick = () => $("panel").showModal();
$("close").onclick = () => $("panel").close();
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
