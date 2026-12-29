// Lives through hours of random work and rest and checks that nobody bumps into
// somebody else, walks through furniture or stands around doing nothing.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const read = (f) => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
console.warn = () => {};
const T = require("../three.min.js");
const R = new Function(
  read("rotina.js") +
    ";return{buildRoutine,buildPlanner,follow,LEVEL,SHAFT,WINGS,DESKS,MEETING,CHAIRS,COLUMNS,ULTRON_SEAT};",
)();
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const routine = R.buildRoutine(T);
const { nodes, spots } = routine;
// Every spot can be reached from the front door.
for (const id of spots.keys()) routine.way(nodes.get("porta"), nodes.get(id));

// Solid things: [level, x, z, half width, half depth, yaw] and round ones [level, x, z, radius].
const boxes = [],
  discs = [];
const put = (w, x, z, hw, hd) => {
  const [X, Z, a, y] = R.WINGS[w];
  boxes.push([y, X + x * Math.cos(a) + z * Math.sin(a), Z - x * Math.sin(a) + z * Math.cos(a), hw, hd, a]);
};
for (const [w, list] of [["lab", R.DESKS.kleos], ["studio", R.DESKS.clareza]])
  for (const [x, z] of list) put(w, x, z - 0.72, 0.91, 0.42), put(w, x, z + 0.05, 0.2, 0.2);
put("lab", 0, -4.4, 6.3, 0.3);
put("lab", -6.3, 0.2, 0.06, 4.5);
put("studio", 0, -4.4, 5, 0.3);
put("studio", 5, -0.5, 0.06, 3.7);
put("top", 0, 0, 3.3, 0.75);
put("lounge", 0, -2.1, 1.89, 0.7);
put("lounge", 0, 0.8, 1.2, 0.5);
put("dining", 0, 0, 2.3, 0.8);
put("kitchen", 0, 0.08, 2.35, 0.71);
put("kitchen", 0, -2.45, 2.62, 0.37);
put("games", -1.9, -0.9, 1.37, 0.75);
for (const x of [2, 3.55]) put("games", x, -3.5, 0.45, 0.4);
for (const w of ["games", "gym"]) for (const s of [-1, 1]) put(w, s * 5.2, -1.5, 0.06, 2.9);
put("gym", 3.3, -0.7, 0.21, 0.75);
put("gym", 3.3, -3.4, 1.15, 0.21);
for (const x of [-12.3, -9.4, -4.7, 4.7, 8.3]) boxes.push([5.2, x, -16.2, 0.08, 3.55, 0]);
discs.push([0, 13, 11, 0.86], [-5.4, -5.6, 6.6, 2.3], [-5.4, 5.6, 6.6, 2.3]);
for (const s of [-1, 1]) discs.push([0, s * 8.05, -5.35, 0.27], [0, s * 13, -10.4, 0.22], [-5.4, s * 2.15, 0.55, 0.4]);
for (const [x, z] of R.COLUMNS) discs.push([0, x, z, 0.15]);
function clearance(p) {
  let best = 9;
  for (const [y, x, z, hw, hd, a] of boxes) {
    if (Math.abs(p.y - y) > 0.3) continue;
    const dx = p.x - x, dz = p.z - z;
    const lx = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) - hw,
      lz = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) - hd;
    best = Math.min(best, Math.hypot(Math.max(lx, 0), Math.max(lz, 0)));
  }
  for (const [y, x, z, r] of discs)
    if (Math.abs(p.y - y) < 0.3) best = Math.min(best, Math.hypot(p.x - x, p.z - z) - r);
  // Command table.
  if (Math.abs(p.y) < 0.3) {
    const k = Math.hypot(p.x / 4.4, p.z / 2.9);
    best = Math.min(best, (k - 1) * 2.9);
  }
  return best;
}
const person = (id, boss) => ({
  id, boss, i: 0, path: [], elapsed: 0, sit: 0, node: nodes.get(boss ? "anel" : "porta"),
  dest: boss ? "anel" : "porta", root: { position: nodes.get(boss ? "anel" : "porta").p.clone() },
});
const people = [person("ultron", true), ...Array.from({ length: 10 }, (_, k) => person("a" + k))];
const planner = R.buildPlanner(T, routine, people, random);
const dt = 1 / 30;
let closest = 9, tight = 9, where = "", trips = 0, lifts = 0, slowest = 0;
let job = new Map();
const visited = new Set();
for (let step = 0; step < 30 * 60 * 180; step++) {
  if (step % (30 * 75) === 0) {
    // A new order: some of them work in one of the rooms, the others are free.
    const room = ["kleos", "clareza", "mesa", "kleos", null][Math.floor(random() * 5)];
    const size = room === "clareza" ? 4 : room ? 10 : 0;
    job = new Map();
    if (room) people.slice(1, 1 + Math.ceil(random() * size)).forEach((v, k) => job.set(v, room + ":" + k));
    if (room) job.set(people[0], "desk");
    people.forEach((v) => (v.called = job.has(v) ? step : null));
  }
  for (const v of people) {
    const spot = spots.get(v.dest);
    const seated = spot?.seat && !v.path.length && !v.leaving && (!job.get(v) || job.get(v) === v.dest);
    v.sit = Math.max(0, Math.min(1, v.sit + (seated ? dt : -dt) / 1.3));
    const before = v.path.length;
    planner.decide(v, job.get(v) || null, dt);
    if (v.path.length > before) trips++;
    R.follow(v, dt);
    if (v.lifting) lifts++;
    if (!v.path.length) visited.add(v.dest);
    if (v.called != null && !v.path.length && v.dest === job.get(v)) {
      slowest = Math.max(slowest, (step - v.called) * dt);
      v.called = null;
    }
    if (v.path.length && v.elapsed > 0) {
      const c = clearance(v.root.position);
      if (c < tight) (tight = c), (where = v.dest + " " + v.root.position.toArray().map((n) => n.toFixed(2)));
    }
  }
  for (let a = 0; a < people.length; a++)
    for (let b = a + 1; b < people.length; b++) {
      const p = people[a], q = people[b];
      // Seated and standing people next to each other are expected. Two walkers are not.
      if (!(p.path.length && q.path.length && p.elapsed > 0 && q.elapsed > 0)) continue;
      const d = p.root.position.distanceTo(q.root.position);
      if (d < closest) (closest = d), (global.pair = [p.dest, q.dest, p.root.position.toArray(), p.boss]);
    }
}
const never = [...spots.keys()].filter((id) => !visited.has(id));
console.log({ trips, closest: +closest.toFixed(2), clearance: +tight.toFixed(2), where, slowest: +slowest.toFixed(1), liftRides: Math.round(lifts * dt / 2.4), never, pair: global.pair });
assert(closest >= 0.85, "Duas pessoas perto demais");
assert(tight >= 0.17, "Trajeto encosta no mobiliário");
assert(!never.length, "Lugar nunca usado");
assert(slowest < 75, "Demora para começar a trabalhar");
