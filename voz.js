// Voice control. Everything runs in the page: it understands a fixed set of requests, answers
// with the real public status and speaks in Portuguese. It never starts an AI by itself.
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
    ultron: "ultron|ultrom|ultrao|altron|ultra",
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
    const start = text.replace(new RegExp("^((ei|oi|ola|e ai) )?(" + NICK.ultron + ") ?"), "");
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
      return { ...said, do: "task", text: String(heard).trim() };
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
    return { ...said, do: "unknown" };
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
      return "Peça para ver um cômodo, seguir um agente, saber quem está trabalhando ou o que cada um fez. Também anoto tarefas.";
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
    if (want.do === "task") return "Anotei. Confira o texto e toque em Enviar.";
    if (want.do === "follow") return want.agent === "ultron" ? "Estou aqui." : (who?.name || "O agente") + " na tela.";
    if (want.do === "room") return want.name + ".";
    if (want.do === "unknown") return "Não entendi. Diga ajuda para ouvir o que eu sei fazer.";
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
    if (!text || !synth) return then?.();
    if (synth.speaking || synth.pending) synth.cancel();
    const u = (said = new SpeechSynthesisUtterance(text)),
      voices = synth.getVoices().filter((v) => /^pt/i.test(v.lang)),
      br = voices.filter((v) => /br/i.test(v.lang)),
      pool = br.length ? br : voices,
      slot = id === "ultron" ? -1 : +id.slice(1) || 0;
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
  function hear(text) {
    const want = understand(text, { agents: AGENTS, rooms: house.rooms() });
    caption("Você:", text);
    let reply = answer(want, { agents: AGENTS, status: agentStatus, project: pName, history: house.history() });
    if (house.act(want) === false) reply = "Isso ainda não está pronto na casa.";
    if (want.do === "stop") stop(true);
    const name = agentBy(want.speaker)?.name || "Ultron";
    // What was heard stays in sight next to the answer: it shows when the browser heard wrong.
    if (reply) caption(name + ":", reply + (want.do === "unknown" ? " Ouvi: “" + text + "”." : ""));
    speak(reply, want.speaker, listen);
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
    bar = $("speech");
    window.speechSynthesis?.getVoices(); // the list of voices loads late: asked now, ready later
    $("voice").onclick = () => (on ? stop() : begin());
    document.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() !== "v" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(input|textarea|select)$/i.test(e.target.tagName) || $("panel").open) return;
      $("voice").click();
    });
  }
  return { understand, answer, mount, hear, REASON };
})();
if (typeof module !== "undefined") module.exports = Voz;
