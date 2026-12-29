// Voice control. The page itself understands the requests about the house and answers with the real
// public status. Orders to the AIs go through the bridge of the owner's computer, after a "confirma".
const Voz = (() => {
  const plain = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const has = (text, words) => new RegExp("\\b(" + words + ")\\b").test(text);
  // What people call each function when they do not remember the short name.
  const NICK = {
    ultron: "ultron|ultrom|ultrao|altron|ultra|claude|clode|claudio",
    JARVIS: "jarvis|jarves|jarvix|jarbas|djarvis|javis|gpt|chatgpt|chat gpt|codex",
    C3PO: "c 3 ?po|c 3 p o|c3 po|c3p o|ce tres po|c tres po|muse|mius|miuse",
    Planta: "arquitetura|arquiteto|arquiteta",
    Elenco: "personagens|personagem",
    Código: "programacao|programador|programadora",
    Engenharia: "engenheiro|engenheira",
    Revisão: "revisor|revisora|critico|critica",
    Pesquisa: "pesquisador|pesquisadora|garimpeiro",
  };
  const WORK =
    "cria|criar|crie|faz|fazer|faca|melhora|melhorar|melhore|corrige|corrigir|corrija|revisa|revisar|revise|" +
    "adiciona|adicionar|adicione|muda|mudar|mude|analisa|analisar|analise|testa|testar|teste|publica|publicar|" +
    "publique|atualiza|atualizar|atualize|implementa|implementar|remove|remover|remova|ajusta|ajustar|ajuste";
  const VIEWS = [
    ["side", "fachada|lado de fora|por fora"],
    ["plan", "planta|de cima|troca de andar|outro andar"],
    ["arsenal", "arsenal|subsolo|garagem|armaduras"],
    ["commandView", "comando|globo|planeta"],
    ["home", "mansao|casa toda|casa inteira|inicio|visao geral"],
  ];

  // Each member of the team answers to one of the three AIs.
  const chief = (a) => (a.id === "jarvis" || a.provider === "GPT" ? "jarvis" : a.id === "c3po" || a.provider === "Muse" ? "c3po" : "ultron");
  const EVERYONE = "todos|todas|todo mundo|as tres|os tres|equipe|pessoal";
  const TELL = "manda|mande|mandar|pede|peca|pedir|diz|diga|fala|fale|pergunta|pergunte|perguntar|ordena|ordene";
  function projectOf(text) {
    const t = plain(text);
    if (has(t, "kleos|cleos|cleus|kleus|jogo")) return "kleos";
    if (has(t, "clareza|financeira|financeiro")) return "clareza";
    if (has(t, "mansao|mansoes|predio")) return "mansao";
    return null;
  }

  // `agents`: [{id,name}], `rooms`: [{value,name}]. Returns what to do, never does it.
  function understand(heard, { agents = [], rooms = [] } = {}) {
    let text = plain(heard);
    if (!text) return { do: "none" };
    const named = (a) => {
      const own = a.id === "ultron" ? NICK.ultron : plain(a.name) + (NICK[a.name] ? "|" + NICK[a.name] : "");
      return new RegExp("\\b(" + own + ")\\b").exec(text);
    };
    // Longer names first, so that "Arte 2" is not taken for "Arte".
    const found = [...agents]
      .sort((a, b) => b.name.length - a.name.length)
      .map((a) => ({ a, at: named(a)?.index ?? -1 }))
      .filter((x) => x.at >= 0);
    const others = found.filter((x) => x.a.id !== "ultron");
    // "Ultron, segue a Arte": he is the listener and Arte is the subject.
    const agent = (others[0] || found[0])?.a.id || null;
    const speaker = others.find((x) => x.at === 0)?.a.id || "ultron";
    const said = { agent, speaker };
    // What is left after calling somebody: "Ei JARVIS, revisa o KLEOS" → "revisa o kleos".
    const calls = [EVERYONE, ...Object.values(NICK), ...agents.map((a) => plain(a.name))].join("|");
    const start = text.replace(new RegExp("^((ei|oi|ola|e ai|agora|entao) )?(" + calls + ") ?"), "");
    const all = new RegExp("^((ei|oi|ola|agora) )?((manda|mande|pede|peca|fala|fale|diz|diga) (para |pra |com |a )?)?(" + EVERYONE + ")\\b").test(text);
    const target = others[0]?.a || agents.find((a) => a.id === "ultron");
    const order = () => ({
      ...said, do: "task", text: String(heard).trim(), project: projectOf(heard),
      to: all ? ["ultron", "jarvis", "c3po"] : [target ? chief(target) : "ultron"],
      member: !all && target && !["ultron", "jarvis", "c3po"].includes(target.id) ? target.name : "",
    });
    // Short answers to "Diga confirma ou cancela".
    if (/^(ultron )?(confirma|confirmo|confirmado|confirmar|pode mandar|pode enviar|sim|isso mesmo|isso)( ultron)?$/.test(text)) return { ...said, do: "yes" };
    if (/^(ultron )?(cancela|cancelar|nao|esquece|deixa pra la)( isso| ultron)?$/.test(text)) return { ...said, do: "no" };
    if (has(text, "interrompe|interrompa|interromper") || (has(text, "cancela|cancele|para|pare") && has(text, "ordem|ordens|tarefa|tarefas|trabalho")))
      return { ...said, do: "halt", to: order().to };
    if (/^(repete|repita|fala de novo|diz de novo)/.test(start)) return { ...said, do: "again" };
    // "Manda o JARVIS…", "Pergunta para o Muse…": always for the AI, whatever comes next.
    if (new RegExp("^(" + TELL + ")\\b").test(start) && (found.length || all) && start.split(" ").length > 3) return order();
    if (has(text, "para de ouvir|pare de ouvir|desliga o microfone|pode parar|tchau")) return { ...said, do: "stop" };
    if (has(text, "primeira pessoa|pelos olhos|olhos d[aeo]|visao d[aeo]")) return { ...said, do: "eyes" };
    if (has(text, "historico") || (has(text, "que") && has(text, "fez|fizeram"))) return { ...said, do: "history" };
    if (
      has(text, "quem (esta|ta|estao)|status|como (esta|ta|vai|andam?)") ||
      (has(text, "que") && has(text, "fazendo|trabalhando|faz agora"))
    )
      return { ...said, do: "status" };
    if (has(text, "ajuda|que (voce|vc|eu|posso|da para) .*(sabe|pode|consegue|falar|pedir|fazer)")) return { ...said, do: "help" };
    if (new RegExp("^(por favor |quero que (voce )?|preciso que (voce )?)?(" + WORK + ")\\b").test(start) && start.split(" ").length > 2)
      return order();
    // More than a name and a word is a conversation with that AI, not a request to see it.
    if ((all && start.includes(" ")) || (others.length && !has(text, "segue|seguir|acompanha|cade|onde|mostra|mostrar|ver") && start.split(" ").length > 2))
      return order();
    if (has(text, "aproxima|aproximar|mais perto|chega perto")) return { ...said, do: "zoom", by: 1 };
    if (has(text, "afasta|afastar|mais longe")) return { ...said, do: "zoom", by: -1 };
    if (has(text, "noite|anoitece|escurece")) return { ...said, do: "light", night: true };
    if (has(text, "dia|entardecer|amanhece|clareia") && !has(text, "bom dia")) return { ...said, do: "light", night: false };
    if (has(text, "tour|passeio")) return { ...said, do: "tour" };
    const room = [...rooms]
      .sort((a, b) => b.name.length - a.name.length)
      .find((r) => has(text, plain(r.name)));
    if (room) return { ...said, do: "room", room: room.value, name: room.name };
    const view = VIEWS.find(([, words]) => has(text, words));
    if (view) return { ...said, do: "view", view: view[0] };
    if (others.length || has(text, "segue|seguir|acompanha|cade|onde")) return { ...said, do: "follow", agent: agent || "ultron" };
    if (has(text, "volta|voltar")) return { ...said, do: "view", view: "home" };
    if (has(text, "oi|ola|e ai|bom dia|boa tarde|boa noite|ta ai|esta ai") || start === "") return { ...said, do: "hello" };
    return start.split(" ").length > 2 ? { ...order(), do: "talk" } : { ...said, do: "unknown" };
  }

  const list = (names) =>
    names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " e " + names.at(-1);
  // Answers use only what the page already shows: status, function, project and history.
  function answer(want, { agents, status, project, history = [] }) {
    const who = agents.find((a) => a.id === want.agent),
      busy = agents.filter((a) => status(a).state === "working");
    if (want.do === "hello") return "Estou aqui. O que você quer ver?";
    if (want.do === "stop") return "Certo. É só chamar.";
    if (want.do === "help")
      return "Peça para ver um cômodo, seguir um agente ou saber quem está trabalhando. Para dar ordens, diga o nome e o pedido: JARVIS, revisa o KLEOS. Eu repito, e você diz confirma.";
    if (want.do === "status") {
      if (who) {
        const s = status(who);
        if (s.state !== "working") return who.name + " está livre pela casa.";
        return who.name + " está trabalhando em " + project(s.project) + (who.id === "ultron" && s.task ? ": " + s.task : ", em " + who.role) + ".";
      }
      if (!busy.length) return "Ninguém está trabalhando agora.";
      return list(busy.map((a) => a.name)) + (busy.length > 1 ? " estão trabalhando." : " está trabalhando.");
    }
    if (want.do === "history") {
      const mine = who && who.id !== "ultron" ? history.filter((h) => h.name === who.name || ROLES[h.role]?.[0] === who.name) : history;
      if (!mine.length) return "Ainda não há registro" + (who ? " de " + who.name : "") + " no histórico.";
      return mine.slice(0, 2).map((h) => (h.name || ROLES[h.role]?.[0] || "Apoio") + ": " + h.title + ". " + (h.result || "")).join(" ");
    }
    if (want.do === "task") return "A ponte do notebook está desligada. Anotei a tarefa na Central.";
    if (want.do === "follow") return want.agent === "ultron" ? "Estou aqui." : (who?.name || "O agente") + " na tela.";
    if (want.do === "room") return want.name + ".";
    if (want.do === "unknown" || want.do === "talk") return "Não entendi. Diga ajuda para ouvir o que eu sei fazer.";
    return "";
  }

  // --- Browser side -------------------------------------------------------------------------
  // Why the browser did not hear. The words say what to do about it.
  const REASON = {
    "not-allowed": "o microfone está bloqueado. Clique no cadeado ao lado do endereço, libere o microfone e tente de novo.",
    "service-not-allowed": "este navegador não deixa o site usar a voz. Abra a mansão no Chrome.",
    "audio-capture": "nenhum microfone foi encontrado. Confira o microfone nas configurações de som do Windows.",
    network: "o serviço de voz deste navegador não respondeu. Tente de novo ou abra a mansão no Chrome.",
    "language-not-supported": "este navegador não reconhece português. Abra a mansão no Chrome.",
    waiting: "o microfone não abriu. Se o navegador perguntar, toque em Permitir.",
    mute: "o microfone abriu, mas não chegou som nenhum. Confira qual microfone está escolhido no Windows e se ele não está mudo.",
    unclear: "ouvi som, mas não entendi palavras. Fale mais perto do microfone.",
    old: "este navegador não tem reconhecimento de voz. Use o Chrome ou o Edge, ou escreva na Central.",
  };
  let ear = null,
    on = false,
    talking = false,
    quiet = 0,
    failed = 0,
    turn = null, // what happened since the microphone was asked to open
    house = null,
    bar = null,
    said = null; // some browsers forget an utterance that nobody holds
  const caption = (me, text, stay) => {
    bar.replaceChildren(el("b", me), document.createTextNode(" " + text));
    bar.hidden = false;
    clearTimeout(caption.t);
    if (!on) caption.t = setTimeout(() => (bar.hidden = true), stay || 6000);
  };
  const opening = () => caption("Voz:", "abrindo o microfone…"),
    listening = () => caption("Ouvindo…", "diga “Ultron, quem está trabalhando?” ou “mostra a cozinha”.");
  function speak(text, id, then) {
    const synth = window.speechSynthesis;
    if (!text || !synth) {
      talking = false;
      return then?.();
    }
    if (synth.speaking || synth.pending) synth.cancel();
    const u = (said = new SpeechSynthesisUtterance(text)),
      voices = synth.getVoices().filter((v) => /^pt/i.test(v.lang)),
      br = voices.filter((v) => /br/i.test(v.lang)),
      pool = br.length ? br : voices,
      slot = id === "ultron" ? -1 : +String(id).replace(/\D/g, "") || 0;
    u.lang = "pt-BR";
    // ULTRON gets the deepest male voice there is. The others differ in voice and pitch.
    const deep = pool.find((v) => /daniel|antonio|ant\u00f4nio|ricardo|\bmale\b|masc/i.test(v.name));
    if (pool.length) u.voice = slot < 0 ? deep || pool[0] : pool[slot % pool.length];
    u.pitch = slot < 0 ? 0.25 : 0.8 + ((slot * 3) % 8) * 0.08;
    u.rate = slot < 0 ? 0.95 : 1.05;
    talking = true;
    const done = () => {
      if (said !== u || !talking) return;
      talking = false;
      then?.();
    };
    u.onend = u.onerror = done;
    setTimeout(done, 2500 + text.length * 110);
    synth.speak(u);
    synth.resume();
  }
  // --- Orders to the AIs ---------------------------------------------------------------------
  let pending = null, // the order that waits for "confirma"
    last = null, // the last answer, for "repete"
    place = "mansao";
  const WHO = { ultron: "Ultron", jarvis: "JARVIS", c3po: "C3PO" };
  // The first sentences, without the marks that make no sense aloud.
  function aloud(text, size = 420) {
    const t = String(text || "")
      .replace(/```[\s\S]*?(```|$)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/^\s*([#>|-]|\d+\.)+\s*/gm, "")
      .replace(/[*_`#|]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (t.length <= size) return t;
    const cut = t.slice(0, size),
      end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
    return (end > 80 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…") + " O resto está na Central.";
  }
  // Returns what to say, or null when the request is about the house and not an order.
  function command(want) {
    const o = house.orders;
    if (want.do === "again") return last ? aloud(last.reply) : "Ainda não recebi nenhuma resposta.";
    if (want.do === "yes" || want.do === "no") {
      const p = pending;
      pending = null;
      if (!p || Date.now() - p.at > 180000) return "Não há nenhuma ordem esperando.";
      if (want.do === "no") return "Certo, não enviei.";
      Promise.all(p.to.map((id) => o.send(id, p.project, p.text))).then((sent) => {
        const bad = sent.filter((x) => x.error);
        if (bad.length) tell(bad.map((x) => WHO[x.agent] + " não recebeu: " + x.error + ".").join(" "));
      });
      return "Enviado. Aviso quando " + (p.to.length > 1 ? "cada um responder." : "o " + WHO[p.to[0]] + " responder.");
    }
    if (want.do === "halt") {
      if (!o?.on()) return "A ponte do notebook está desligada.";
      want.to.forEach((id) => o.cancel(id).catch(() => {}));
      return "Mandei parar.";
    }
    if (!["task", "talk"].includes(want.do) || !o?.on()) return null;
    const ready = want.to.filter(o.ready),
      missing = want.to.filter((id) => !ready.includes(id));
    if (!ready.length) return "Não achei " + list(missing.map((id) => "o programa do " + WHO[id])) + " neste notebook.";
    const project = want.project || place;
    if (!o.has(project)) return "A pasta do projeto " + pName(project) + " não está neste notebook.";
    place = project;
    pending = { to: ready, project, at: Date.now(), text: (want.member ? "(Para a função " + want.member + " da equipe.) " : "") + want.text.slice(0, 1700) };
    return (
      "Ordem para " + list(ready.map((id) => WHO[id])) + ", em " + pName(project) + ": " + want.text + ". " +
      (missing.length ? "Sem " + list(missing.map((id) => WHO[id])) + ", que não está no notebook. " : "") +
      "Diga confirma ou cancela."
    );
  }
  // Something the house says on its own, such as the answer of an AI. It waits for its turn to speak.
  const later = [];
  function tell(text, id = "ultron", name = "Ultron") {
    later.push([text, id, name]);
    flush();
  }
  function flush() {
    if (talking || !later.length) return;
    const [text, id, name] = later.shift();
    caption(name + ":", text, 20000);
    // The microphone closes meanwhile, or it would hear the house itself.
    talking = true;
    try {
      ear?.abort();
    } catch {}
    speak(text, id, after);
  }
  const after = () => (later.length ? flush() : listen());
  function answered({ agent, reply, state }) {
    last = { agent, reply };
    const a = agentBy(agent);
    tell((state === "completed" ? "" : "Não terminei. ") + aloud(reply), agent === "ultron" ? "ultron" : "s" + (a?.slot ?? 1), WHO[agent]);
  }

  function hear(text) {
    const want = understand(text, { agents: AGENTS, rooms: house.rooms() });
    caption("Você:", text);
    let reply = command(want),
      name = agentBy(want.speaker)?.name || "Ultron",
      voice = want.speaker;
    if (reply === null) {
      pending = null;
      reply = answer(want, { agents: AGENTS, status: agentStatus, project: pName, history: house.history() });
      if (house.act(want) === false) reply = "Isso ainda não está pronto na casa.";
      if (want.do === "stop") stop(true);
    } else (name = "Ultron"), (voice = "ultron");
    // What was heard stays in sight next to the answer: it shows when the browser heard wrong.
    if (reply) caption(name + ":", reply + (["unknown", "talk"].includes(want.do) && !pending ? " Ouvi: “" + text + "”." : ""));
    speak(reply, voice, after);
    return want;
  }
  function listen() {
    if (!on || talking) return;
    clearTimeout(listen.t);
    turn = { open: false, sound: false, done: false };
    const mine = turn;
    // The permission question, or a microphone that never opens, is told instead of waited for.
    listen.t = setTimeout(() => on && turn === mine && !mine.open && caption("Voz:", REASON.waiting), 3500);
    try {
      ear.start();
    } catch {
      // Still closing the last turn: its "end" opens the next one.
      mine.late = true;
    }
  }
  // Closes the microphone and leaves the reason on the screen.
  function give(up) {
    stop(true);
    caption("Voz:", REASON[up] || REASON.unclear, 14000);
  }
  function stop(soft) {
    if (on) house.hush?.(false);
    on = false;
    clearTimeout(listen.t);
    $("voice").setAttribute("aria-pressed", "false");
    try {
      ear?.abort();
    } catch {}
    if (!soft) {
      talking = false;
      window.speechSynthesis?.cancel();
      bar.hidden = true;
    }
  }
  function begin() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return caption("Voz:", REASON.old, 14000);
    if (!ear) {
      ear = new SR();
      ear.lang = "pt-BR";
      ear.interimResults = true;
      ear.onstart = () => {
        if (turn) turn.open = true;
        if (on && !talking) listening();
      };
      ear.onsoundstart = ear.onspeechstart = () => turn && (turn.sound = true);
      ear.onresult = (e) => {
        const r = e.results[e.results.length - 1];
        if (!on || talking || turn?.done) return;
        quiet = failed = 0;
        if (turn) turn.open = turn.sound = true;
        if (!r.isFinal) return caption("Você:", r[0].transcript);
        if (turn) turn.done = true;
        ear.stop();
        hear(r[0].transcript);
      };
      ear.onerror = (e) => {
        if (!on || e.error === "aborted" || e.error === "no-speech") return;
        // Edge says "network" also when it was only silence: it gets two more chances.
        if (e.error === "network" && ++failed < 3) return;
        give(e.error);
      };
      // The browser ends a turn after a silence. Three silent turns close the microphone.
      ear.onend = () => {
        if (!on || talking) return;
        if (!turn?.done && !turn?.late && ++quiet > 2) return give(turn?.sound ? "unclear" : turn?.open ? "mute" : "waiting");
        setTimeout(listen, 250 + failed * 600);
      };
    }
    on = true;
    quiet = failed = 0;
    $("voice").setAttribute("aria-pressed", "true");
    // Music and sea would reach the microphone in place of the owner.
    house.hush?.(true);
    opening();
    listen();
  }
  function mount(h) {
    house = h;
    document.addEventListener("order", (e) => answered(e.detail));
    bar = $("speech");
    window.speechSynthesis?.getVoices(); // the list of voices loads late: asked now, ready later
    $("voice").onclick = () => (on ? stop() : begin());
    document.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() !== "v" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(input|textarea|select)$/i.test(e.target.tagName) || $("panel").open) return;
      $("voice").click();
    });
  }
  return { understand, answer, aloud, mount, hear, REASON };
})();
if (typeof module !== "undefined") module.exports = Voz;
