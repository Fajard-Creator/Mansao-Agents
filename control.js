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
const AGENTS = [
  {
    id: "atlas",
    name: "Atlas",
    provider: "GPT / Codex",
    role: "Engenharia",
    color: "#7bdde5",
  },
  {
    id: "nyx",
    name: "Nyx",
    provider: "Claude",
    role: "Arquitetura de código",
    color: "#c4a1ed",
  },
  {
    id: "forge",
    name: "Forge",
    provider: "GPT / Codex",
    role: "Game dev",
    color: "#edb57c",
  },
  {
    id: "iris",
    name: "Iris",
    provider: "Claude",
    role: "Testes e revisão",
    color: "#a0dfb3",
  },
];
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
const agentBy = (id) => AGENTS.find((a) => a.id === id);
const agentStatus = (a) =>
  demo
    ? {
        state: "demo",
        project: demo[a.id],
        task: "Roteiro de apresentação · sem execução",
      }
    : remote[a.id] || { state: "idle" };
const statusText = (s) =>
  ({
    working: "Trabalhando",
    idle: "Disponível",
    queued: "Na fila",
    blocked: "Bloqueado",
    completed: "Concluído",
    demo: "Simulação",
  })[s.state] || "Disponível";
const pName = (id) =>
  id === "executive" ? "Sala executiva" : projectBy(id)?.name || "Lounge";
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
    info.append(el("b", a.name), el("div", a.provider + " · " + a.role, "sub"));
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
        p.room === "lab" ? "Laboratório de games" : "Estúdio financeiro",
        "sub",
      ),
    );
    top.append(ic, title);
    const entry = activity[p.id];
    const desc = el(
      "p",
      entry
        ? entry.message + " · " + entry.date
        : "Aguardando sincronização do repositório.",
    );
    const a = el("a", "Abrir GitHub ↗");
    a.href = "https://github.com/" + p.repository;
    a.target = "_blank";
    a.rel = "noopener";
    card.append(top, desc, a);
    pl.append(card);
  });
  const ev = $("events");
  ev.replaceChildren();
  PROJECTS.forEach((p) => {
    const c = activity[p.id];
    let line = el("div", undefined, "event");
    line.append(
      el("b", p.name),
      el("div", c ? c.message : "Sem dados atualizados", "small"),
    );
    if (c) {
      const link = el("a", c.date + " · Ver commit ↗", "small");
      link.href = c.url;
      link.target = "_blank";
      link.rel = "noopener";
      line.append(link);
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
    if (item.status === "Fila local") {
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
  $("agent").value = a.id;
  const s = agentStatus(a),
    d = $("detail");
  d.replaceChildren(
    el("b", a.name + " · " + statusText(s)),
    el("div", a.provider + " · " + pName(s.project), "small"),
  );
  if (s.task) d.append(el("div", s.task, "small"));
  const b = el("button", "Fechar");
  b.onclick = () => {
    selected = null;
    d.classList.remove("show");
  };
  d.append(b);
  d.classList.add("show");
}
PROJECTS.forEach((p) => $("project").append(new Option(p.name, p.id)));
AGENTS.forEach((a) =>
  $("agent").append(new Option(a.name + " · " + a.provider, a.id)),
);
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const task = $("command").value.trim();
  if (demo || !task) return;
  const lower = task.toLowerCase();
  if (/kleos/.test(lower)) $("project").value = "kleos";
  else if (/clareza|financeir/.test(lower)) $("project").value = "clareza";
  for (const a of AGENTS)
    if (new RegExp("\\b" + a.name.toLowerCase() + "\\b").test(lower))
      $("agent").value = a.id;
  const item = {
    id: crypto.randomUUID?.() || String(Date.now()),
    project: $("project").value,
    agent: $("agent").value,
    task,
    status: "Fila local",
  };
  msg(task, true);
  $("command").value = "";
  if (bridge) {
    try {
      const r = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Falha");
      item.status = "Enviada à ponte";
      msg(
        "Tarefa enviada a " +
          agentBy(item.agent).name +
          ". Aguardando execução confirmada.",
      );
      await syncBridge();
    } catch (err) {
      msg(
        "A ponte não aceitou a tarefa: " +
          err.message +
          ". Mantive a tarefa na fila local.",
      );
    }
  } else
    msg(
      "Tarefa registrada na fila local para " +
        agentBy(item.agent).name +
        ". Abra a issue ou conecte a ponte para realizar o trabalho. Nenhuma IA foi acionada ainda.",
    );
  tasks.unshift(item);
  tasks = tasks.slice(0, 25);
  try {
    localStorage.setItem("ultron-tasks-v1", JSON.stringify(tasks));
  } catch {}
  renderTasks();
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
    r.onerror = () =>
      msg("Não consegui ouvir. Confira a permissão do microfone.");
    r.start();
  } catch {
    msg("Não foi possível iniciar o microfone.");
  }
};
async function syncBridge() {
  if (location.protocol === "file:") return;
  try {
    const r = await fetch("/api/status", {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) throw Error();
    const data = await r.json();
    if (data.protocol !== "ultron-v1") throw Error();
    bridge = true;
    for (const a of AGENTS) {
      const status = data.agents?.[a.id];
      if (validStatus(status) && status.state !== "idle")
        remote[a.id] = checked(status);
      else if (!external.has(a.id)) delete remote[a.id];
      if (status?.state !== "idle") external.delete(a.id);
    }
    $("mode").textContent = "Ponte local conectada";
    $("hint").textContent =
      "Ponte local ativa. A execução depende da configuração dos agentes.";
    render();
    return true;
  } catch {
    if (bridge) {
      remote = {};
      bridge = false;
      render();
    }
    $("mode").textContent = "Central de comando · fila local";
    $("hint").textContent =
      "Fila local. Para executar tarefas, conecte a ponte local ou abra uma issue no repositório.";
    return false;
  }
}
const external = new Set();
async function syncRemote() {
  await syncBridge();
  await Promise.all(
    AGENTS.map(async (a) => {
      if (bridge && remote[a.id] && !external.has(a.id)) return;
      try {
        const r = await fetch(
          "https://raw.githubusercontent.com/Fajard-Creator/Mansao-Agents/main/status/" +
            a.id +
            ".json?t=" +
            Math.floor(Date.now() / 15e3),
          { cache: "no-store", signal: AbortSignal.timeout(5000) },
        );
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!validStatus(d) || (!projectBy(d.project) && d.state === "working"))
          throw Error();
        if (
          d.state === "working" &&
          (!Number.isFinite(Date.parse(d.updatedAt)) ||
            Date.now() - Date.parse(d.updatedAt) > 20 * 60e3)
        )
          d.state = "blocked";
        if (!bridge || !remote[a.id] || external.has(a.id)) {
          remote[a.id] = d;
          external.add(a.id);
        }
      } catch {
        if (external.has(a.id)) {
          delete remote[a.id];
          external.delete(a.id);
        }
      }
    }),
  );
  render();
}
async function syncGithub() {
  let ok = 0;
  await Promise.all(
    PROJECTS.map(async (p) => {
      try {
        const r = await fetch(
          "https://api.github.com/repos/" +
            p.repository +
            "/commits?sha=" +
            p.branch +
            "&per_page=1",
          {
            headers: { Accept: "application/vnd.github+json" },
            signal: AbortSignal.timeout(7000),
          },
        );
        if (!r.ok) throw Error();
        const [c] = await r.json();
        if (!c) return;
        activity[p.id] = {
          message: c.commit.message.split("\n")[0].slice(0, 110),
          date: new Date(c.commit.author.date).toLocaleString("pt-BR"),
          url: c.html_url,
        };
        ok++;
      } catch {}
    }),
  );
  syncOK = ok > 0;
  $("sync").replaceChildren(
    el("span", undefined, "dot" + (ok === 2 ? "" : " off")),
    document.createTextNode(
      ok === 2
        ? "GitHub sincronizado"
        : ok
          ? "Sincronização parcial"
          : "GitHub indisponível",
    ),
  );
  render();
}
render();
syncRemote();
syncGithub();
setInterval(syncRemote, 15000);
setInterval(syncGithub, 180000);
function checked(status) {
  if (
    status.state === "working" &&
    (!projectBy(status.project) ||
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
