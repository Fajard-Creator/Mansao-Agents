// Testes do painel Historico no site de verdade, com respostas simuladas (nada sai para a rede).
// Uso: NODE_PATH=$(npm root -g) node tools/historico.cjs . [foto.jpg]
const { chromium } = require("playwright"), assert = require("node:assert/strict"), fs = require("fs"), http = require("http"), path = require("path");
const site = path.resolve(process.argv[2]), photo = process.argv[3];
const H = require(path.join(site, "historico.js"));
const at = (d, h, m) => new Date(2026, 11, d, h, m).getTime();
assert.equal(H.lasted(13 * 6e4), "13 min"); assert.equal(H.lasted(65 * 6e4), "1 h 05"); assert.equal(H.lasted(120 * 6e4), "2 h"); assert.equal(H.lasted(-5), ""); assert.equal(H.lasted(NaN), "");
assert.equal(H.day(at(29, 0, 5), at(29, 23, 0)), "Hoje"); assert.equal(H.day(at(28, 23, 59), at(29, 0, 1)), "Ontem"); assert.equal(H.day(at(3, 9, 0), at(29, 9, 0)), "3 de dezembro"); assert.equal(H.day(0), "Sem data");
assert.deepEqual(["aprovado", "aprovado com ajustes", "reprovado", "refazer", "", "em análise"].map(H.mood), ["good", "fix", "bad", "bad", "", ""]);
assert.equal(H.average([{ score: 9 }, { score: 8 }, { score: null }]), 8.5); assert.equal(H.average([{}]), null);
console.log("ok  datas, duracao, veredito e media");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const f = path.join(site, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html")); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(e ? "" : b); }); });
const now = Date.now(), iso = (min) => new Date(now - min * 6e4).toISOString();
const evil = '<img src=x onerror="window.hacked=1">';
const real = JSON.parse(fs.readFileSync(path.join(site, "status/historico.json"))).entries;
const entries = [...real,
  { id: "t1", role: "arte", project: "kleos", title: evil + " título", result: evil, start: iso(1500), end: iso(1440), score: 3, verdict: "reprovado " + evil, link: "javascript:alert(1)" },
  { id: "t2", role: "ultron", project: "mansao", title: "Avaliação geral", result: "x".repeat(400), start: iso(90), end: iso(0), score: 7.5, verdict: "aprovado", link: "https://github.com/a/b/pull/1" },
  { id: "t3", role: "naoexiste", project: "mansao", title: "Função desconhecida" }, { id: "t4", role: "testes", project: "outro", title: "Sem nota nem data", score: 99, verdict: 5 }, null, 7];
let served = { entries };
(async () => {
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    p.setDefaultTimeout(50000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://**/*", (r) => r.fulfill({ json: r.request().url().includes("historico.json") ? served : [] }));
    await p.route("**/api/status", (r) => r.fulfill({ status: 404, json: {} }));
    // The panel does not need the 3D: a stub in place of the villa keeps this test light.
    const villa = fs.readFileSync(path.join(site, "villa.js"), "utf8"), wire = villa.slice(villa.indexOf("const author = (x)"), villa.indexOf("const names = Nomes.mount("));
    assert(wire.length > 200, "ligacao do villa.js nao encontrada");
    await p.route(/\/((villa|three\.min|kit\.min)|(casa|recursos)\/.*)\.js/, (r) => r.fulfill({ contentType: "text/javascript", body: r.request().url().includes("/kit.min.js") ? "window.Kit = {};" : r.request().url().includes("/villa.js") ? wire + "\nwindow.record=record;window.recordOf=recordOf;document.getElementById('loading').remove();" : "" }));
    await p.goto("http://127.0.0.1:" + srv.address().port + "/");
    await p.waitForFunction(() => journal.length > 0);
    await p.click("#history");
    const text = () => p.evaluate(() => [...document.querySelectorAll("#journal .h-item")].map((x) => x.innerText.replace(/\s+/g, " ")));
    let t = await text();
    assert.equal(t.length, real.length + 3, "entradas validas"); assert(t[0].includes("Ultron") && t[0].includes("7,5/10") && t[0].includes("aprovado"));
    assert(t.some((x) => x.includes("9/10")) && t.some((x) => x.includes("aprovado com ajustes")));
    assert.equal(await p.evaluate(() => window.hacked), undefined); assert.equal(await p.locator("#journal img").count(), 0); assert(t.some((x) => x.includes("<img src=x")));
    const links = await p.evaluate(() => [...document.querySelectorAll("#journal a")].map((a) => [a.href, a.rel])); assert(links.some((l) => l[0] === "https://github.com/a/b/pull/1")); assert(links.every((l) => /^https:\/\/(github\.com|fajard-creator\.github\.io)\//.test(l[0]) && l[1] === "noopener noreferrer"), JSON.stringify(links));
    console.log("ok  lista, nota e veredito; HTML e link perigosos viram texto ou somem");
    const loose = t.find((x) => x.includes("Sem nota")); assert(!/\/10/.test(loose), "nota invalida nao aparece");
    await p.click('.h-chip[data-who="Dados"]'); t = await text(); assert(t.length >= 1 && t.every((x) => x.startsWith("Dados"))); assert.equal(await p.evaluate(() => document.activeElement.dataset.who), "Dados", "foco continua na ficha");
    served = { entries: [...entries, { id: "t9", role: "dados", project: "mansao", title: "Chegou agora", start: iso(3), end: iso(1), score: 10, verdict: "aprovado" }] };
    await p.evaluate(() => { journal = readJournal([{ role: "dados", project: "mansao", title: "Chegou agora", start: new Date(Date.now() - 6e4 * 3), end: new Date(), score: 10, verdict: "aprovado" }, { role: "arte", project: "kleos", title: "Outro" }]); document.dispatchEvent(new Event("journal")); });
    t = await text(); assert(t.length === 1 && t[0].includes("Chegou agora") && t[0].includes("10/10"), "atualiza sozinho e mantem o filtro");
    await p.click('.h-chip[data-who="Dados"]'); await p.selectOption("#journal select", "kleos"); t = await text(); assert(t.length === 1 && t[0].includes("Outro"));
    console.log("ok  filtro por agente e por projeto; novidade entra sem perder o filtro");
    await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => document.getElementById("journal").open), false);
    assert.deepEqual(await p.evaluate(() => [recordOf({ id: "a1", name: "Dados 2", role: "Dados e balanceamento" }), recordOf(agentBy("ultron"))]), ["Dados", ""]);
    await p.evaluate(() => record.open({ who: "Dados" })); assert.equal((await text()).length, 1); await p.mouse.click(300, 300); assert.equal(await p.evaluate(() => document.getElementById("journal").open), false, "clicar fora fecha");
    await p.evaluate(() => { journal = []; document.dispatchEvent(new Event("journal")); record.open(); }); assert((await p.innerText("#journal")).includes("Ainda não há entregas"));
    console.log("ok  Esc, clicar fora, voz (Dados 2 -> Dados) e lista vazia");
    if (photo) { await p.evaluate((list) => { document.getElementById("world").style.background = "linear-gradient(#57636f,#1b2026)"; journal = readJournal(list); document.dispatchEvent(new Event("journal")); }, real); await p.setViewportSize({ width: 900, height: 620 }); await p.screenshot({ path: photo, type: "jpeg", quality: 80 }); }
    assert.deepEqual(errors, []);
    console.log("TODOS OK");
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
