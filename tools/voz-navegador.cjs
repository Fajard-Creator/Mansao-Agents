// The voice in a browser: a pretend microphone goes through every way it can work or fail.
const { chromium } = require("playwright"),
  assert = require("assert"),
  site = "http://127.0.0.1:" + (process.env.ULTRON_PORT || 8302) + "/";
const page = `<meta charset="utf-8"><link rel="stylesheet" href="style.css"><button id="voice">Falar</button><output id="speech" hidden></output><dialog id="panel"></dialog>
<script>
window.did=[];window.spoke=[];window.starts=0;window.plan=[];
const $=(i)=>document.getElementById(i),el=(t,x)=>{const e=document.createElement(t);e.textContent=x||"";return e},AGENTS=[{id:"ultron",name:"Ultron",role:"Comando"},{id:"jarvis",name:"JARVIS",provider:"GPT",slot:10},{id:"c3po",name:"C3PO",provider:"Muse",slot:15}],ROLES={},agentBy=(id)=>AGENTS.find(a=>a.id===id),agentStatus=()=>({state:"working",project:"mansao",task:"Voz"}),pName=()=>"Mansão";
class Ear{start(){if(this.live)throw Error("InvalidState");this.live=true;starts++;const p=plan.shift()||{};const at=(ms,f)=>setTimeout(()=>this.live&&f(),ms),end=()=>{if(!this.live)return;this.live=false;this.onend?.()};
 this.end=end;if(p.never)return;if(p.error){at(20,()=>{this.onerror({error:p.error});end()});return}
 at(10,()=>this.onstart());if(p.sound)at(20,()=>this.onsoundstart());
 if(p.say){at(30,()=>this.onresult({results:[Object.assign([{transcript:p.say}],{isFinal:true})]}))}else at(60,()=>{this.onerror({error:"no-speech"});end()})}
 stop(){setTimeout(()=>this.end?.(),15)}abort(){this.stop()}}
window.SpeechRecognition=window.webkitSpeechRecognition=Ear;
window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,"speechSynthesis",{value:{getVoices:()=>[],cancel(){},resume(){},speak(u){spoke.push(u.text);setTimeout(()=>u.onend(),30)}}});
</script><script src="voz.js"></script><script>Voz.mount({rooms:()=>[{value:"2:cozinha",name:"Cozinha"}],history:()=>[],hush:(on)=>did.push("hush "+on),orders:{on:()=>!window.off,ready:(a)=>a!=="c3po",has:(p)=>p!=="clareza",send:async(a,p,t)=>{did.push(["send",a,p,t].join("|"));setTimeout(()=>document.dispatchEvent(new CustomEvent("order",{detail:{agent:a,state:"completed",reply:"**Revisei.** Está tudo certo."}})),200);return{}},cancel:async(a)=>did.push("cancel "+a)},act:(w)=>{did.push(w.do+" "+(w.room||w.agent||""))}})</script>`;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME }), errors = [];
  try {
    const run = async (plan, wait, more) => {
      const p = await b.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route(site + "vazio", (r) => r.fulfill({ contentType: "text/html", body: page }));
      await p.goto(site + "vazio");
      await p.evaluate((x) => (window.plan = x), plan);
      await p.click("#voice");
      await p.waitForFunction(wait, null, { timeout: 9000 });
      const got = await p.evaluate(() => ({ did, spoke, starts, text: $("speech").textContent, hidden: $("speech").hidden, on: $("voice").getAttribute("aria-pressed") }));
      if (more) await more(p, got);
      await p.close();
      return got;
    };
    // Two requests in a row, each answered, with the microphone open again after the answer.
    let r = await run([{ say: "Ultron, quem está trabalhando?" }, { say: "mostra a cozinha" }], () => did.includes("room 2:cozinha") && starts >= 3);
    assert.deepEqual(r.did.slice(0, 3), ["hush true", "status ultron", "room 2:cozinha"]);
    assert.match(r.spoke[0], /^Ultron está trabalhando/);
    assert.equal(r.on, "true");
    r = await run([{ say: "xpto blá" }], () => spoke.length);
    assert.match(r.text, /Ouvi: “xpto blá”/);
    // An order is repeated, waits for "confirma", goes out once and its answer is spoken.
    r = await run([{ say: "JARVIS, revisa o código do Kleos" }, { say: "confirma" }], () => spoke.some((t) => /^Revisei/.test(t)) && starts >= 4);
    assert.match(r.spoke[0], /^Ordem para JARVIS, em .*Diga confirma ou cancela\.$/);
    assert.deepEqual(r.did.filter((d) => d.startsWith("send")), ["send|jarvis|kleos|JARVIS, revisa o código do Kleos"]);
    assert.equal(r.spoke.at(-1), "Revisei. Está tudo certo.");
    assert.equal(r.on, "true");
    // Without the word nothing goes out.
    for (const [plan, words] of [
      [[{ say: "JARVIS, revisa o código do Kleos" }, { say: "cancela" }], /não enviei/],
      [[{ say: "JARVIS, revisa o código do Kleos" }, { say: "mostra a cozinha" }, { say: "confirma" }], /nenhuma ordem esperando/],
      [[{ say: "Muse, revisa o código do Kleos" }, { say: "confirma" }], /nenhuma ordem esperando/],
      [[{ say: "JARVIS, revisa a Clareza agora" }, { say: "confirma" }], /nenhuma ordem esperando/],
    ]) {
      r = await run(plan, new Function("return spoke.some((t) => " + words + ".test(t))"));
      assert(!r.did.some((d) => d.startsWith("send")), JSON.stringify(r));
    }
    const told = async (plan, words, starts) => {
      const r = await run(plan, () => $("voice").getAttribute("aria-pressed") === "false");
      assert.match(r.text, words);
      assert.equal(r.hidden, false);
      assert.equal(r.starts, starts);
      assert.equal(r.did.at(-1), "hush false");
    };
    await Promise.all([
      told([{}, {}, {}], /não chegou som/, 3),
      told([{ sound: 1 }, { sound: 1 }, { sound: 1 }], /não entendi palavras/, 3),
      told([{ error: "not-allowed" }], /bloqueado/, 1),
      told([{ error: "audio-capture" }], /nenhum microfone/, 1),
      told([{ error: "network" }, { error: "network" }, { error: "network" }], /Chrome/, 3),
      run([{ never: 1 }], () => /Permitir/.test($("speech").textContent)),
      // One failure of the network alone does not end the conversation.
      run([{ error: "network" }, { say: "mostra a cozinha" }], () => did.includes("room 2:cozinha")),
    ]);
    assert.deepEqual(errors, []);
    console.log("OK: voz no navegador");
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
