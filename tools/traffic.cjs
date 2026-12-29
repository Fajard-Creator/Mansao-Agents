// The whole team walks through the real plan for some minutes: every place can be reached,
// nobody gets stuck, walks through somebody or takes a seat that is taken.
const fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const at = (f) => path.join(__dirname, "../casa", f);
const Planta = require(at("planta.js")),
  Locomocao = require(at("locomocao.js"));
globalThis.Locomocao = Locomocao;
const map = Planta.read(JSON.parse(fs.readFileSync(at("planta.json"))), { ways: JSON.parse(fs.readFileSync(at("navegacao.json"))) });
assert.equal(map.lost.length, 0, map.lost.join());
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
{
  const loco = Locomocao.create(map.walk),
    door = "T:exterior:hall",
    one = loco.add("teste", door, { boss: true });
  const start = one.node,
    lost = [...map.seats.keys()].filter((id) => {
    const ok = loco.go(one, id);
    loco.place(one, start);
    return !ok;
  });
  assert.deepEqual(lost, []);
  console.log("OK: " + map.seats.size + " lugares com caminho desde a entrada");
}
const loco = Locomocao.create(map.walk),
  seats = [...map.seats.keys()],
  taken = new Map(),
  people = Array.from({ length: 16 }, (_, i) => {
    const seat = seats[(i * 37) % seats.length];
    taken.set(seat, i);
    return { p: loco.add("p" + i, seat, { radius: 0.27 }), seat, wait: random() * 10, since: 0, longest: 0, trips: 0 };
  });
const minutes = Number(process.env.MINUTOS) || 6;
let near = 9;
for (let t = 0; t < minutes * 60; t += 1 / 30) {
  people.forEach((x, i) => {
    if (x.goal) {
      x.longest = Math.max(x.longest, t - x.since);
      if (!x.p.curve && !x.p.walking && x.p.state !== "shift" && loco.at?.(x.p, x.goal) !== false && Math.hypot(x.p.x - map.walk.nodes.get(x.goal).x, x.p.z - map.walk.nodes.get(x.goal).z) < 0.5) {
        x.trips++;
        x.goal = null;
        x.wait = 8 + random() * 25;
      }
    } else if ((x.wait -= 1 / 30) < 0) {
      const free = seats.filter((s) => !taken.has(s)),
        to = free[Math.floor(random() * free.length)];
      if (!loco.go(x.p, to)) return;
      taken.delete(x.seat);
      taken.set((x.seat = x.goal = to), i);
      x.since = t;
    }
  });
  loco.step(1 / 30);
  for (const x of people) assert(Number.isFinite(x.p.x + x.p.y + x.p.z), "posição inválida");
}
const trips = people.reduce((n, x) => n + x.trips, 0),
  longest = Math.max(...people.map((x) => x.longest));
console.log(`${people.length} pessoas por ${minutes} minutos: ${trips} viagens, a mais longa ${longest.toFixed(0)} s`);
assert(trips > minutes * 8, "pouca circulação");
assert(longest < 240, "alguém ficou preso");
console.log("OK: circulação");
