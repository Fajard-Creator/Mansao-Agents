// Daily life of the house: walkable graph over three levels, resting spots and
// the planner that keeps everybody apart. No drawing here, so it can be tested in Node.
const LEVEL = { cellar: -5.4, ground: 0, upper: 5.2 };
const SHAFT = [0, -7.2];
// Angled wings: x, z, yaw and level. Furniture and walking targets share these axes.
const WINGS = {
  lab: [-15.6, -1, 0.3, 0],
  studio: [15, -1, -0.3, 0],
  lounge: [0, 12.2, 0, 0],
  dining: [-9.8, 11.8, 0, 0],
  kitchen: [-15.6, 9, 0.95, 0],
  terrace: [13, 11, 0, 0],
  games: [-6.7, -14.6, 0, 0],
  gym: [6.7, -14.6, 0, 0],
  top: [0, -16, 0, LEVEL.upper],
};
// Seats, in the axes of each wing. KLEOS holds a whole team of ten.
const DESKS = {
  kleos: [
    [-4.8, -2.6], [-2.88, -2.6], [-0.96, -2.6], [0.96, -2.6], [2.88, -2.6], [4.8, -2.6],
    [-3.15, 2], [-1.05, 2], [1.05, 2], [3.15, 2],
  ],
  clareza: [[-3.3, -1.7], [-1.1, -1.7], [1.1, -1.7], [3.3, -1.7]],
};
const MEETING = [-2.6, -1.3, 0, 1.3, 2.6];
const CHAIRS = [
  [-1.3, 1.55], [0, 1.7], [1.3, 1.55], [-1.3, -1.55], [0, -1.7], [1.3, -1.55], [3.2, 0], [-3.2, 0],
].map(([x, z]) => [x, z, Math.abs(x) > 3 ? (-Math.sign(x) * Math.PI) / 2 : z > 0 ? Math.PI : 0]);
const TREADMILLS = [-3.4, -1.9];
// Columns of the front loggia.
const COLUMNS = [[-5.5, 14.6], [6.1, 14.4], [-9.2, 6.3], [3.7, 8.2]];
const ULTRON_SEAT = 3.55;
function buildRoutine(T) {
  const V = T.Vector3,
    pi = Math.PI,
    nodes = new Map(),
    spots = new Map();
  const node = (id, x, z, y = 0, tight = false) =>
    nodes.set(id, { id, p: new V(x, y, z), tight, links: [] });
  const link = (...ids) => {
    for (let k = 1; k < ids.length; k++) {
      const a = nodes.get(ids[k - 1]),
        b = nodes.get(ids[k]);
      a.links.push(b);
      b.links.push(a);
    }
  };
  // Local point of a wing in house coordinates.
  const at = (w, x, z) => {
    const [X, Z, yaw] = WINGS[w];
    return [X + x * Math.cos(yaw) + z * Math.sin(yaw), Z - x * Math.sin(yaw) + z * Math.cos(yaw)];
  };
  // A spot is where somebody stops. "seat" is where the body goes when sitting down.
  function spot(id, kind, x, z, yaw, from, more = {}) {
    node(id, x, z, more.y || 0, true);
    for (const f of [from].flat()) link(f, id);
    const s = { id, kind, yaw, ...more, at: nodes.get(id).p };
    if (more.seat) s.seat = new V(more.seat[0], more.y || 0, more.seat[1]);
    spots.set(id, s);
  }
  const UP = LEVEL.upper,
    DOWN = LEVEL.cellar;

  // Ring around the command circle. r6 is missing: the lift stands there.
  for (let k = 0; k < 12; k++)
    if (k !== 6) node("r" + k, 6.8 * Math.sin((k * pi) / 6), 6.8 * Math.cos((k * pi) / 6));
  link("r7", "r8", "r9", "r10", "r11", "r0", "r1", "r2", "r3", "r4", "r5");
  node("lift", ...SHAFT, 0, true);
  node("w0", -2.7, -7.2);
  node("e0", 2.7, -7.2);
  link("r7", "w0", "lift", "e0", "r5");
  node("b0", 0, -10.4);
  node("bw", -3, -10.4);
  node("be", 3, -10.4);
  link("w0", "bw", "b0", "be", "e0");
  node("hall", 0, -14.6);
  node("porta", 0, -18.4);
  link("b0", "hall", "porta");

  // Seats at desks: walk to the side of the chair, then slide in.
  function rows(id, w, row, z, aisle, first) {
    let last = first;
    [...row].reverse().forEach(([x, , k]) => {
      const a = id + "-" + k;
      node(a, ...at(w, x + 0.62, aisle), WINGS[w][3]);
      link(last, a);
      last = a;
      spot(id + ":" + k, "work", ...at(w, x + 0.62, z + 0.14), pi + WINGS[w][2], a, {
        y: WINGS[w][3], seat: at(w, x, z), h: 0.455, act: "type",
      });
    });
  }
  const numbered = (list) => list.map((d, k) => [...d, k]);
  node("ka", ...at("lab", 6.9, -0.75));
  node("kb", ...at("lab", 6.9, 3.4));
  link("r8", "ka", "r9", "kb", "ka");
  rows("kleos", "lab", numbered(DESKS.kleos).slice(0, 6), -2.6, -0.75, "ka");
  rows("kleos", "lab", numbered(DESKS.kleos).slice(6), 2, 3.4, "kb");
  node("ca", ...at("studio", -5.7, 0.2));
  link("r3", "ca", "r4");
  {
    // The Clareza row is entered from the other end.
    let last = "ca";
    DESKS.clareza.forEach(([x, z], k) => {
      node("clareza-" + k, ...at("studio", x + 0.62, 0.2));
      link(last, "clareza-" + k);
      last = "clareza-" + k;
      spot("clareza:" + k, "work", ...at("studio", x + 0.62, z + 0.14), pi + WINGS.studio[2], last, {
        seat: at("studio", x, z), h: 0.455, act: "type",
      });
    });
  }

  // Upper floor: gallery, meeting room and bedrooms.
  node("liftUp", ...SHAFT, UP, true);
  node("u0", 0, -10.4, UP);
  link("lift", "liftUp", "u0");
  for (const [s, side] of [[-1, "w"], [1, "e"]]) {
    node("u1" + side, s * 6.4, -10.8, UP);
    node("u2" + side, s * 13, -10.8, UP);
    link("u0", "u1" + side, "u2" + side);
    node("m0" + side, s * 3.85, -13.6, UP, true);
    node("m1" + side, s * 3.85, -18.3, UP, true);
    link("u0", "m0" + side, "m1" + side);
  }
  MEETING.forEach((x, k) => {
    for (const s of [1, -1]) {
      const n = k + (s > 0 ? 0 : 5),
        X = x + 0.62,
        z = -16 + s * 1.32;
      node("mesa-" + n, X, -16 + s * 2.3, UP);
      spot("mesa:" + n, "work", X, z + s * 0.12, s > 0 ? pi : 0, "mesa-" + n, {
        y: UP, seat: [x, z], h: 0.455, act: "talk",
      });
    }
  });
  link("m0w", "mesa-0", "mesa-1", "mesa-2", "mesa-3", "mesa-4", "m0e");
  link("m1w", "mesa-5", "mesa-6", "mesa-7", "mesa-8", "mesa-9", "m1e");
  spot("varanda1", "rest", -4.72, -7.4, 0.57, "u1w", { y: UP, act: "sea" });
  spot("varanda2", "rest", 4.72, -7.4, -0.57, "u1e", { y: UP, act: "sea" });
  node("q1", -14.2, -13, UP, true);
  node("q2", -7, -13, UP, true);
  node("q3", 12.9, -13, UP, true);
  link("u2w", "q1");
  link("u1w", "q2");
  link("u2e", "q3");
  spot("cama1", "rest", -15.35, -16.62, 0, "q1", { y: UP, seat: [-15.35, -17.3], h: 0.56 });
  spot("cama2", "rest", -7.05, -16.62, 0, "q2", { y: UP, seat: [-7.05, -17.3], h: 0.56 });
  spot("leitura", "rest", 15.95, -15.15, -2.2, "q3", { y: UP, seat: [16.62, -14.66], h: 0.5, act: "read" });

  // Lounge: the sofa faces the sea. Hips sit well back on the cushions,
  // backs against the backrest, like the terrace bench: the sofa and
  // armchairs were lowered to people size (see interiors.js), so thighs
  // rest on the seat and shins drop in front of the base.
  node("l1", -5.2, 8.4);
  node("l2", -5, 11.3);
  node("l3", -5.1, 13.1);
  node("l4", -1.4, 15.3);
  node("l5", 1.8, 15.3);
  node("l6", 5.1, 13.1);
  node("l7", 5, 11.3);
  node("l8", 5.6, 8.4);
  link("r11", "l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8", "r1");
  link("r10", "l1");
  link("r2", "l8");
  node("sw", -2.5, 11.45, 0, true);
  node("se", 2.5, 11.45, 0, true);
  link("l2", "sw");
  link("l7", "se");
  spot("sofa1", "rest", -0.72, 11.5, 0, "sw", { seat: [-0.72, 10.39], h: 0.45 });
  spot("sofa2", "rest", 0.72, 11.5, 0, "se", { seat: [0.72, 10.39], h: 0.45 });
  spot("poltrona1", "rest", -2.45, 12.72, 1.3, "sw", { seat: [-3.12, 12.61], h: 0.42, act: "read" });
  spot("poltrona2", "rest", 2.45, 12.72, -1.3, "se", { seat: [3.12, 12.61], h: 0.42, act: "cup" });
  spot("mar1", "rest", -1.8, 17, 0.1, "l4", { act: "sea" });
  spot("mar2", "rest", 2.2, 17, -0.1, "l5", { act: "sea" });

  // Dining and kitchen.
  node("d0", -7.3, 8.8);
  node("d1", -11.7, 8.7);
  node("k0", ...at("kitchen", 3.2, 2));
  node("k1", ...at("kitchen", 1.35, 2.35));
  node("k2", ...at("kitchen", -1.35, 2.35));
  link("l1", "d0", "d1", "k0", "k1", "k2");
  spot("jantar1", "rest", -6.4, 12.65, -pi / 2, "l2", { seat: [-6.68, 11.8], h: 0.5, act: "cup" });
  spot("jantar2", "rest", -7.72, 10, 0, "d0", { seat: [-8.5, 10.33], h: 0.5 });
  spot("jantar3", "rest", -11.9, 10, 0, "d1", { seat: [-11.1, 10.33], h: 0.5, act: "cup" });
  for (const [id, x, from] of [["banco1", 1.35, "k1"], ["banco2", -1.35, "k2"]])
    spot(id, "rest", ...at("kitchen", x + 0.1, 1.75), pi + WINGS.kitchen[2], from, {
      seat: at("kitchen", x, 1.16), h: 0.755, act: "cup",
    });
  node("k3", ...at("kitchen", 3.15, -1.35), 0, true);
  link("k0", "k3");
  spot("fogao", "rest", ...at("kitchen", -1.1, -1.2), WINGS.kitchen[2], "k3", { act: "cook" });

  // Terrace: round bench open to the west.
  node("t0", 8.3, 11);
  node("t1", 11.35, 11, 0, true);
  link("l7", "t0", "t1");
  link("l8", "t0");
  const fire = (a, r) => [13 + r * Math.cos(a), 11 - r * Math.sin(a)];
  for (const s of [-1, 1]) {
    node("t2" + s, ...fire(s * 2, 1.5), 0, true);
    node("t3" + s, ...fire(s * 1, 1.5), 0, true);
    link("t1", "t2" + s, "t3" + s);
    for (const [k, a] of [[1, 2], [2, 0.9]])
      spot("fogo" + (s > 0 ? k : k + 2), "rest", ...fire(s * a, 1.56), Math.atan2(-Math.cos(a), s * Math.sin(a)), "t" + (k + 1) + s, {
        seat: fire(s * a, 2.34), h: 0.49, act: k === 1 ? "cup" : null,
      });
  }

  // Games and gym, below the upper floor.
  node("j0", -4.6, -13.4);
  node("j1", -9, -13.4);
  node("j2", -10.85, -13.5, 0, true);
  link("bw", "j0", "j1", "j2");
  spot("sinuca1", "rest", -8.2, -14.32, pi, "j1", { act: "play" });
  spot("sinuca2", "rest", -10.7, -15.4, pi / 2, "j2", { act: "play" });
  spot("fliper1", "rest", -4.7, -17.12, pi, "j0", { act: "arcade" });
  spot("fliper2", "rest", -3.15, -17.12, pi, "j0", { act: "arcade" });
  node("g0", 4, -13.4);
  node("g1", 8.2, -13.4);
  link("be", "g0", "g1");
  TREADMILLS.forEach((x, k) =>
    spot("esteira" + (k + 1), "rest", 6.7 + x, -15.75, pi, "g0", { act: "run", lift: 0.19 }),
  );
  node("g2", 8.6, -17, 0, true);
  link("g1", "g2");
  spot("pesos", "rest", 9.9, -17.1, pi, "g2", { act: "lift" });

  // Arsenal, only for ULTRON.
  node("liftDown", ...SHAFT, DOWN, true);
  node("c0", 0, -4.6, DOWN);
  node("c1", -3.5, -1.8, DOWN);
  node("c2", 3.5, -1.8, DOWN);
  node("c3", -3.9, 2.6, DOWN);
  node("c4", 3.9, 2.6, DOWN);
  link("lift", "liftDown", "c0");
  link("c1", "c0", "c2", "c4");
  link("c1", "c3");
  spot("anel", "ultron", 0, 1.5, 0.3, "c0", { y: DOWN });
  spot("quadro", "ultron", -3.1, -5.7, pi + 0.2, "c0", { y: DOWN });
  spot("bancada", "ultron", 3.42, -6.92, pi - 0.2, "c0", { y: DOWN, act: "bench" });
  spot("armadura", "ultron", -8.7, 0.2, -pi / 2 - 0.1, "c1", { y: DOWN });
  spot("carro", "ultron", 3.1, 4.6, 0.9, "c4", { y: DOWN });
  spot("desk", "ultron", 0.95, ULTRON_SEAT + 0.1, pi, ["r0", "r1"], {
    seat: [0, ULTRON_SEAT], h: 0.56,
  });

  // Shortest way between two nodes.
  function way(from, to) {
    const cost = new Map([[from, 0]]),
      prev = new Map(),
      open = new Set([from]);
    while (open.size) {
      let best = null;
      for (const n of open) if (!best || cost.get(n) < cost.get(best)) best = n;
      if (best === to) break;
      open.delete(best);
      for (const n of best.links) {
        // Nobody cuts through somebody else's place.
        if (spots.has(n.id) && n !== to) continue;
        const c = cost.get(best) + best.p.distanceTo(n.p);
        if (c < (cost.get(n) ?? Infinity)) {
          cost.set(n, c);
          prev.set(n, best);
          open.add(n);
        }
      }
    }
    const list = [to];
    while (list[0] !== from) list.unshift(prev.get(list[0]));
    return list;
  }
  return { nodes, spots, way };
}

// Build a timed path along the nodes, always keeping to the right-hand side.
function timedPath(T, origin, list, pace, side) {
  const V = T.Vector3,
    path = [];
  let a = origin.clone(),
    time = 0;
  list.forEach((n, k) => {
    const b = n.p.clone();
    if (!n.tight && k < list.length - 1) {
      const into = b.clone().sub(k ? list[k - 1].p : origin).setY(0),
        out = list[k + 1].p.clone().sub(b).setY(0);
      if (into.lengthSq() < 0.01) into.copy(out);
      into.normalize();
      out.normalize();
      const mean = into.clone().add(out);
      if (mean.lengthSq() > 0.05) {
        mean.normalize();
        const reach = side * Math.min(1.35, 1 / Math.max(0.4, mean.dot(out)));
        b.x -= mean.z * reach;
        b.z += mean.x * reach;
      }
    }
    const distance = a.distanceTo(b);
    if (distance < 0.0001) return;
    const duration = distance / pace;
    path.push({
      a, b, node: n, start: time, end: time + duration,
      velocity: b.clone().sub(a).divideScalar(duration),
    });
    time += duration;
    a = b;
  });
  return path;
}

// Closest approach of two people whose paths overlap in time.
function meets(T, path, other, delay, room) {
  const delta = new T.Vector3(),
    speed = new T.Vector3();
  let j = 0,
    k = 0;
  const offset = other.elapsed + delay;
  while (j < path.length && k < other.path.length) {
    const p = path[j],
      q = other.path[k];
    const begin = Math.max(p.start, q.start - offset),
      end = Math.min(p.end, q.end - offset);
    if (begin <= end) {
      delta.copy(p.a).sub(q.a)
        .addScaledVector(p.velocity, begin - p.start)
        .addScaledVector(q.velocity, q.start - offset - begin);
      speed.copy(p.velocity).sub(q.velocity);
      const closest = Math.max(
        0,
        Math.min(end - begin, -delta.dot(speed) / (speed.lengthSq() || 1)),
      );
      if (delta.addScaledVector(speed, closest).lengthSq() < room * room) return true;
    }
    if (p.end < q.end - offset) j++;
    else k++;
  }
  return false;
}

// Move along the path. Returns the heading, or null while waiting or in the lift.
function follow(v, dt) {
  v.elapsed += dt;
  if (v.elapsed < 0) return null;
  while (v.path.length && v.elapsed >= v.path[0].end) {
    const done = v.path.shift();
    v.root.position.copy(done.b);
    v.node = done.node;
  }
  const p = v.path[0];
  v.lifting = !!p && Math.abs(p.velocity.y) > 0.1;
  if (!p) return null;
  v.root.position.lerpVectors(p.a, p.b, (v.elapsed - p.start) / (p.end - p.start));
  return v.lifting ? null : Math.atan2(p.velocity.x, p.velocity.z);
}

// Who goes where. Work comes first. Free people stay a while and then stroll elsewhere.
function buildPlanner(T, routine, people, random = Math.random) {
  const { nodes, spots, way } = routine;
  const boss = (v) => v.boss;
  function send(v, id, pace) {
    const goal = nodes.get(id),
      moving = v.path.length > 0;
    const from = moving ? v.path[0].node : v.node;
    const list = way(from, goal);
    if (!moving) list.shift();
    const path = timedPath(T, v.root.position, list, pace, boss(v) ? 0.6 : 0.48);
    if (!path.length) {
      v.dest = id;
      return true;
    }
    const others = people.filter((o) => o !== v && o.path.length);
    const clash = (delay) =>
      others.some((o) =>
        meets(T, path, o, delay, boss(v) || boss(o) ? 1.06 : 1),
      );
    let delay = 0;
    while (clash(delay)) {
      // Halfway there, a change of plans has to wait for a clear way.
      if (moving) return false;
      delay += 0.25;
    }
    v.elapsed = -delay;
    v.path = path;
    v.left = v.dest;
    v.dest = id;
    return true;
  }
  const free = (id, v) =>
    people.every(
      (o) =>
        o === v ||
        (o.dest !== id &&
          (o.left !== id || o.root.position.distanceTo(spots.get(id).at) > 1.4)),
    );
  function stroll(v) {
    const kind = boss(v) ? "ultron" : "rest";
    const list = [...spots.values()].filter(
      (s) => s.kind === kind && s.id !== "desk" && s.id !== v.dest && free(s.id, v),
    );
    return list[Math.floor(random() * list.length)]?.id;
  }
  // "work" is the id of a work spot, or null when the person is free.
  function decide(v, work, dt) {
    if (work) {
      v.leaving = false;
      if (v.dest === work || v.sit > 0) return;
      v.retry = (v.retry || 0) - dt;
      if (v.retry > 0) return;
      v.retry = 0.5;
      if (free(work, v)) send(v, work, boss(v) ? 2.6 : 2.24);
      return;
    }
    if (v.path.length && spots.get(v.dest).kind !== "work" && v.dest !== "desk") return;
    const off = spots.get(v.dest)?.kind === "work" || v.dest === "desk";
    if (!off) {
      v.stay = (v.stay ?? 0) - dt;
      if (v.stay > 0) return;
    }
    if (v.sit > 0) {
      v.leaving = true;
      return;
    }
    v.retry = (v.retry || 0) - dt;
    if (v.retry > 0) return;
    v.retry = 0.5;
    const next = boss(v) && off ? "anel" : stroll(v);
    if (next && send(v, next, boss(v) ? 1.7 : 1.25)) {
      v.leaving = false;
      v.stay = (boss(v) ? 30 : 16) + random() * 26;
    }
  }
  return { decide, send, free };
}
