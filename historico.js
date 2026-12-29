// History panel: what each agent delivered, where the project moved forward and how ULTRON rated it.
// The entries come from status/historico.json, a public file, so everything is written as plain text.
const Historico = (() => {
  // "8 min", "1 h 05". Work of more than a day is shown in days.
  function lasted(ms) {
    const min = Math.round(ms / 60000);
    if (!(ms > 0) || min < 1) return "";
    if (min < 60) return min + " min";
    if (min >= 1440) return Math.round(min / 1440) + (min < 2160 ? " dia" : " dias");
    return Math.floor(min / 60) + " h" + (min % 60 ? " " + String(min % 60).padStart(2, "0") : "");
  }
  const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
  function day(t, now = Date.now()) {
    if (!t) return "Sem data";
    // Rounding keeps "Ontem" right on the days when the clock changes.
    const gone = Math.round((midnight(now) - midnight(t)) / 864e5);
    if (gone === 0) return "Hoje";
    if (gone === 1) return "Ontem";
    const d = new Date(t),
      same = d.getFullYear() === new Date(now).getFullYear();
    return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(same ? {} : { year: "numeric" }) });
  }
  const clock = (t) => (t ? new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "");
  // The colour only repeats what the words already say.
  const mood = (verdict) =>
    /reprov|recus|refa[zç]|rejeit/i.test(verdict)
      ? "bad"
      : /ajuste|ressalva|parcial/i.test(verdict)
        ? "fix"
        : /aprov/i.test(verdict)
          ? "good"
          : "";
  const grade = (n) => String(n).replace(".", ",");
  const average = (list) => {
    const rated = list.filter((x) => typeof x.score === "number");
    return rated.length ? Math.round((rated.reduce((s, x) => s + x.score, 0) / rated.length) * 10) / 10 : null;
  };
  // Both filters together. Each list of choices ignores its own filter, so it never empties itself.
  const pick = (list, { who = "", project = "" }) =>
    list.filter((x) => (!who || x.who === who) && (!project || x.project === project));

  /* entries()    the clean entries of control.js, newest first
     who(entry)   name to show; project(id) name of the project; color(entry) colour of the dot */
  function mount({ button, entries, who, project, color }) {
    const box = el("dialog"),
      close = el("button", "×", "h-close"),
      people = el("div", undefined, "h-people"),
      works = el("select"),
      total = el("p", undefined, "h-total"),
      list = el("div", undefined, "h-list"),
      bar = el("div", undefined, "h-bar");
    box.id = "journal";
    box.setAttribute("aria-label", "Histórico");
    close.setAttribute("aria-label", "Fechar histórico");
    people.setAttribute("role", "group");
    people.setAttribute("aria-label", "Filtrar por agente");
    works.setAttribute("aria-label", "Filtrar por projeto");
    bar.append(total, works);
    box.append(close, el("h2", "Histórico"), el("p", "O que cada agente fez e onde o projeto avançou.", "h-lead"), people, bar, list);
    document.body.append(box);

    const filter = { who: "", project: "" };
    let shown = "";
    const chip = (label, count, value) => {
      const b = el("button", label, "h-chip");
      b.type = "button";
      b.append(el("span", count));
      b.setAttribute("aria-pressed", filter.who === value);
      b.onclick = () => {
        filter.who = filter.who === value ? "" : value;
        draw();
        // The chips were made again, so the keyboard goes back to where it was.
        [...people.children].find((x) => x.dataset.who === value)?.focus();
      };
      b.dataset.who = value;
      return b;
    };
    function item(x) {
      const card = el("article", undefined, "h-item"),
        top = el("div", undefined, "h-top"),
        dot = el("i"),
        time = [clock(x.end), lasted(x.end - x.start)].filter(Boolean).join(" · ");
      dot.style.background = color(x);
      top.append(dot, el("b", x.who), el("span", x.project ? project(x.project) : ""), el("time", x.start ? time : clock(x.end)));
      card.append(top, el("h3", x.title));
      if (x.result) card.append(el("p", x.result));
      const foot = el("div", undefined, "h-foot");
      if (typeof x.score === "number" || x.verdict) {
        const mark = el("div", undefined, "h-mark " + mood(x.verdict));
        mark.append(el("small", "Ultron"));
        if (typeof x.score === "number") mark.append(el("b", grade(x.score) + "/10"));
        if (x.verdict) mark.append(el("span", x.verdict));
        foot.append(mark);
      }
      if (/^https:\/\//.test(x.link || "")) {
        const a = el("a", "Ver entrega ↗");
        a.href = x.link;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        foot.append(a);
      }
      if (foot.children.length) card.append(foot);
      return card;
    }
    function draw() {
      const all = entries().map((x) => ({ ...x, who: who(x) }));
      // A filter whose agent or project left the list would hide everything without explanation.
      if (filter.who && !all.some((x) => x.who === filter.who)) filter.who = "";
      if (filter.project && !all.some((x) => x.project === filter.project)) filter.project = "";
      const mark = JSON.stringify([all, filter, midnight(Date.now())]);
      if (mark === shown) return;
      shown = mark;

      const ofWork = pick(all, { project: filter.project }),
        counts = new Map();
      for (const x of ofWork) counts.set(x.who, (counts.get(x.who) || 0) + 1);
      if (filter.who && !counts.has(filter.who)) counts.set(filter.who, 0);
      people.replaceChildren(chip("Todos", ofWork.length, ""), ...[...counts].map(([name, n]) => chip(name, n, name)));
      people.hidden = !all.length;

      const ids = [...new Set(all.map((x) => x.project).filter(Boolean))];
      works.replaceChildren(new Option("Todos os projetos", ""), ...ids.map((id) => new Option(project(id), id)));
      works.value = filter.project;
      works.hidden = ids.length < 2 && !filter.project;

      const seen = pick(all, filter),
        mean = average(seen);
      total.textContent = seen.length
        ? seen.length + (seen.length > 1 ? " entregas" : " entrega") + (mean === null ? "" : " · nota média " + grade(mean))
        : "";
      const rows = [];
      let last = null;
      for (const x of seen) {
        const d = day(x.end);
        if (d !== last) rows.push(el("div", (last = d), "h-day"));
        rows.push(item(x));
      }
      if (!rows.length)
        rows.push(
          el(
            "p",
            all.length
              ? "Nada com este filtro."
              : "Ainda não há entregas registradas. Elas aparecem aqui quando um agente termina um trabalho e o Ultron avalia.",
            "h-empty",
          ),
        );
      list.replaceChildren(...rows);
    }
    works.onchange = () => {
      filter.project = works.value;
      draw();
    };
    close.onclick = () => box.close();
    // Clicking the darkened house closes the panel.
    box.onclick = (e) => {
      if (e.target === box && e.clientX < box.getBoundingClientRect().left) box.close();
    };
    // control.js fires this after each reading of the status files.
    document.addEventListener("journal", () => box.open && draw());
    const open = (want = {}) => {
      filter.who = want.who || "";
      filter.project = want.project || "";
      draw();
      if (!box.open) box.showModal();
      box.scrollTop = 0;
    };
    button.onclick = () => open();
    return { open, close: () => box.close(), draw, has: (name) => entries().some((x) => who(x) === name) };
  }
  return { mount, lasted, day, mood, average, pick };
})();
if (typeof module !== "undefined") module.exports = Historico;
