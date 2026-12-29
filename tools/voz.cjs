// What the voice control understands and answers. No microphone or network needed.
const assert = require("node:assert/strict");
global.ROLES = { arte: ["Arte", "Arte e gráficos"], arquitetura: ["Planta", "Arquitetura"] };
const { understand, answer } = require("../voz.js");
const agents = [
  { id: "ultron", name: "Ultron", role: "Comando" },
  { id: "a0", name: "Arte", role: "Arte e gráficos" },
  { id: "a1", name: "Arte 2", role: "Arte e gráficos" },
  { id: "a4", name: "Planta", role: "Arquitetura" },
  { id: "jarvis", name: "JARVIS", role: "Vice-presidente", provider: "GPT" },
  { id: "c3po", name: "C3PO", role: "Vice-presidente", provider: "Muse" },
];
const rooms = [["0:0", "KLEOS"], ["1:2", "Cozinha"], ["1:0", "Sala"], ["2:1", "Suíte master"], ["1:5", "Academia"]].map(
  ([value, name]) => ({ value, name }),
);
const cases = [
  ["Ultron", "hello", "ultron"],
  ["Ultron, você tá aí?", "hello", "ultron"],
  ["Ultron, quem está trabalhando?", "status", "ultron"],
  ["o que a Arte está fazendo", "status", "a0"],
  ["Arte 2, o que você está fazendo?", "status", "a1"],
  ["o que o arquiteto fez", "history", "a4"],
  ["mostra a cozinha", "room", null, { room: "1:2" }],
  ["vai para a suíte master", "room", null, { room: "2:1" }],
  ["Ultron, segue a Arte", "follow", "a0"],
  ["quero ver pelos olhos da Arte", "eyes", "a0"],
  ["mostra a fachada", "view", null, { view: "side" }],
  ["volta para a mansão", "view", null, { view: "home" }],
  ["coloca de noite", "light", null, { night: true }],
  ["bom dia Ultron", "hello", "ultron"],
  ["chega mais perto", "zoom", null, { by: 1 }],
  ["Ultron, melhora a tela de batalha do Kleos", "task", "ultron"],
  ["quero que você revise a cozinha da mansão", "task", null],
  ["o que você sabe fazer", "help", null],
  ["pode parar", "stop", null],
  ["xpto blá", "unknown", null],
  ["confirma", "yes"],
  ["não", "no"],
  ["repete", "again"],
  ["segue o JARVIS", "follow", "jarvis"],
  ["cadê o Muse", "follow", "c3po"],
  ["o que o JARVIS está fazendo", "status", "jarvis"],
  ["", "none"],
];
for (const [text, want, agent, more = {}] of cases) {
  const got = understand(text, { agents, rooms });
  assert.equal(got.do, want, text + " → " + JSON.stringify(got));
  if (agent !== undefined) assert.equal(got.agent, agent, text + " → " + JSON.stringify(got));
  for (const k in more) assert.equal(got[k], more[k], text);
}
assert.equal(understand("Arte 2, o que você está fazendo?", { agents, rooms }).speaker, "a1");
assert.equal(understand("Ultron, segue a Arte", { agents, rooms }).speaker, "ultron");
const orders = [
  ["JARVIS, revisa o código do Kleos", "task", "jarvis", "kleos"],
  ["ei jarbas melhora a tela de batalha", "task", "jarvis", null],
  ["manda o GPT testar a Clareza", "task", "jarvis", "clareza"],
  ["pede para o Muse criticar a cozinha da mansão", "task", "c3po", "mansao"],
  ["C3PO, qual a sua opinião sobre a entrada", "task", "c3po", null],
  ["pergunta pro Claude o que falta no jogo", "task", "ultron", "kleos"],
  ["Arte, melhora as cores do Kleos", "task", "ultron", "kleos"],
  ["todos, analisem o desempenho do Kleos", "task", "ultron,jarvis,c3po", "kleos"],
  ["Ultron, por que o céu é azul", "talk", "ultron", null],
  ["interrompe o JARVIS", "halt", "jarvis"],
  ["cancela a ordem do Muse", "halt", "c3po"],
];
for (const [text, want, to, project] of orders) {
  const got = understand(text, { agents, rooms });
  assert.equal(got.do, want, text + " → " + JSON.stringify(got));
  assert.equal(got.to.join(), to, text);
  if (project !== undefined) assert.equal(got.project, project, text);
}
assert.equal(understand("Arte, melhora as cores do Kleos", { agents, rooms }).member, "Arte");
const { aloud } = require("../voz.js");
assert.equal(aloud("**Pronto.** Veja [o link](https://x.y/z).\n```js\ncode\n```"), "Pronto. Veja o link.");
assert(aloud("Frase comum aqui. ".repeat(80)).length < 460);
const world = {
  agents,
  status: (a) => (a.id === "a0" ? { state: "working", project: "mansao" } : { state: "idle" }),
  project: () => "Mansão",
  history: [{ role: "arquitetura", title: "Planta nova", result: "Quatro andares." }],
};
const say = (t) => answer(understand(t, { agents, rooms }), world);
assert.equal(say("Quem está trabalhando?"), "Arte está trabalhando.");
assert.equal(say("o que a Arte está fazendo"), "Arte está trabalhando em Mansão, em Arte e gráficos.");
assert.equal(say("o que o arquiteto fez"), "Planta: Planta nova. Quatro andares.");
assert.equal(say("o que a Arte fez"), "Ainda não há registro de Arte no histórico.");
console.log("OK: " + cases.length + " frases entendidas");
