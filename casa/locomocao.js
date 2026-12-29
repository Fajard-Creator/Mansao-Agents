// How people walk in the house. Global script, no dependencies, MIT licence. No drawing here.
// A route over the graph becomes one smooth curve with a speed at every point: people
// start, slow down in bends, brake and stop like people. Feet are planted on the floor and
// only move while in the air, so nothing slides. Doors and lifts are part of the route.
//
//   const loco = Locomocao.create({ nodes, doors, lifts, clear });
//   const p = loco.add("a0", "porta");   loco.go(p, "kleos:3");
//   each frame: loco.step(dt);  then read p.x p.y p.z p.yaw p.speed p.feet p.head p.lean
(function (root, make) {
  const api = make();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Locomocao = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const PI = Math.PI,
    TAU = 2 * PI,
    GRID = 0.06; // metres between two samples of a curve
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, t) => a + (b - a) * t,
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    soft = (t) => t * t * (3 - 2 * t);
  function spring(c, goal, time, dt) {
    const w = 2 / time,
      e = c.x - goal,
      a = c.v + w * e,
      k = Math.exp(-w * dt);
    c.x = goal + (e + a * dt) * k;
    c.v = (c.v - w * a * dt) * k;
    return c.x;
  }
  // Step length at each speed, for somebody 1.75 m tall: 0.67 m at 1.32 m/s, as measured in
  // adults. Longer steps when faster, shorter when slow, so the cadence stays human.
  const stepAt = (v, size = 1) => clamp(Math.sqrt(0.34 * Math.max(0, v)), 0.3, 1.25) * size;

  function create(options) {
    const o = {
      doors: [], // [{ id, x, y, z, yaw, w }]
      lifts: [], // [{ id, x, z, room, nodes:[ids, one per storey], only:(person)=>bool, wait: seconds of queue per full cabin, stand:[dx,dz] }]
      stops: null, // ids where a route may end but not pass. A Map, a Set or a list
      clear: null, // (y, x, z, radius) -> true when a body fits there
      ground: null, // (x, y, z) -> height of the floor or step under a foot
      right: 0.36, // people keep this far to their right
      bend: 0.95, // radius of the bends, in metres
      pace: 1.3,
      ...options,
    };
    // --- Graph: a list, or the Map made by buildRoutine in rotina.js ------------------------
    const nodes = new Map();
    const stops = new Set(o.stops ? (o.stops.keys ? o.stops.keys() : o.stops) : []);
    for (const n of o.nodes.values()) {
      const q = n.p || n;
      nodes.set(n.id, { id: n.id, x: q.x, y: q.y || 0, z: q.z, tight: !!n.tight, links: [] });
    }
    const shafts = new Set(o.lifts.flatMap((l) => l.nodes));
    const doorBy = new Map(o.doors.map((d) => [d.id, Object.assign(d, { open: d.open || 0, v: 0, hold: 0, y: d.y || 0 })]));
    // Two people do not fit side by side: one direction at a time, even if nobody marked it.
    const pinched = (a, b, flat) => {
      if (!o.clear || Math.abs(a.y - b.y) > 0.3 || stops.has(a.id) || stops.has(b.id)) return false;
      const n = Math.ceil(flat / 0.2);
      for (let k = 0; k <= n; k++) if (!o.clear(a.y, mix(a.x, b.x, k / n), mix(a.z, b.z, k / n), 0.5)) return true;
      return false;
    };
    const link = (a, b, more = {}) => {
      if (a.links.some((l) => l.to === b)) return;
      const rises = Math.abs(a.y - b.y),
        flat = Math.hypot(a.x - b.x, a.z - b.z),
        way = {
          key: [a.id, b.id].sort().join("|"),
          length: Math.hypot(rises, flat),
          lift: flat < 0.05 && rises > 1,
          // At a lift the queue is kept by the lift itself.
          narrow: !shafts.has(a.id) && !shafts.has(b.id) && (!!more.narrow || (!more.wide && (!!more.door || (a.tight && b.tight) || pinched(a, b, flat)))),
          door: doorBy.get(more.door) || null,
          inside: new Map(), // who is in this passage, and in which direction
        };
      a.links.push({ to: b, way });
      b.links.push({ to: a, way });
    };
    for (const n of o.nodes.values()) for (const m of n.links || []) link(nodes.get(n.id), nodes.get(m.id ?? m));
    for (const [a, b, more] of o.links || []) link(nodes.get(a), nodes.get(b), more);
    const lifts = o.lifts.map((l) => ({
      room: 3, speed: 2.2, r: 1.15,
      beside: true, // people wait beside the door. False when the lift stands in a corridor
      ...l,
      stops: l.nodes.map((id) => nodes.get(id)).sort((a, b) => a.y - b.y),
      y: l.y ?? nodes.get(l.nodes[0]).y,
      v: 0, gate: 1, state: "open", rest: 0, to: null, dir: 1, riders: new Set(), gone: new Map(), calls: [],
    }));
    // Which way the door is at each storey, and the usual one, that arranges people inside.
    for (const l of lifts) {
      l.out = new Map(
        l.stops.map((n) => {
          const f = n.links.map((k) => k.to).find((q) => !l.stops.includes(q)),
            d = f ? Math.hypot(f.x - l.x, f.z - l.z) || 1 : 1;
          return [n, f ? [(f.x - l.x) / d, (f.z - l.z) / d] : [0, 1]];
        }),
      );
      const all = [...l.out.values()],
        same = (a) => all.filter((b) => a[0] * b[0] + a[1] * b[1] > 0.8).length,
        [ux, uz] = all.reduce((a, b) => (same(b) > same(a) ? b : a));
      // One at the back and two at the sides: the middle stays free for whoever goes in or out.
      // The middle of each door, where everybody passes. It is a node of its own, outside the graph.
      l.doors = new Map(
        l.stops.map((n) => {
          const [ox, oz] = l.out.get(n);
          return [n, { id: n.id + " porta", x: l.x + ox * l.r * 0.9, y: n.y, z: l.z + oz * l.r * 0.9, tight: true, links: n.links }];
        }),
      );
      // Four people stand in two rows.
      l.slots = (l.room > 3 ? [[-0.3, -0.42], [0.3, -0.42], [-0.34, 0.2], [0.34, 0.2]] : [[0, -0.42], [-0.42, 0.2], [0.42, 0.2]]).map(([side, front]) => [uz * side + ux * front, -ux * side + uz * front]);
    }
    const liftOf = (n) => lifts.find((l) => l.stops.includes(n));
    const people = [];
    let now = 0,
      visitor = null;

    // Shortest way. Nobody cuts through a place where somebody sits.
    function route(from, to, avoid, who) {
      const cost = new Map([[from, 0]]),
        prev = new Map(),
        open = new Set([from]);
      while (open.size) {
        let best = null;
        for (const n of open) if (!best || cost.get(n) < cost.get(best)) best = n;
        if (best === to) break;
        open.delete(best);
        for (const { to: n, way } of best.links) {
          if (stops.has(n.id) && n !== to) continue;
          // A private lift, such as the round platform, serves only its owner.
          const l = way.lift ? liftOf(n) : null;
          if (l?.only && !(who && l.only(who))) continue;
          // Waiting for a lift is worth a longer walk by the stairs.
          const c = cost.get(best) + way.length + (way.lift ? 4 + (l?.calls.length || 0) * (l?.wait ? (l.wait * 1.35) / l.room : 3) : 0) + (avoid?.get(way.key) || 0);
          if (c < (cost.get(n) ?? Infinity)) {
            cost.set(n, c);
            prev.set(n, [best, way]);
            open.add(n);
          }
        }
      }
      if (from !== to && !prev.has(to)) return null;
      const list = [];
      for (let n = to; n !== from; n = prev.get(n)[0]) list.unshift({ node: n, way: prev.get(n)[1] });
      return list;
    }

    // --- From a list of nodes to a curve -----------------------------------------------------
    const fits = (y, x, z, r) => !o.clear || o.clear(y, x, z, r);
    const lineFits = (a, b, r) => {
      if (!o.clear) return true;
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15);
      for (let k = 1; k < n; k++) if (!o.clear(mix(a.y, b.y, k / n), mix(a.x, b.x, k / n), mix(a.z, b.z, k / n), r)) return false;
      return true;
    };
    function curve(p, start, list, end) {
      const raw = [start, ...list.map((s) => s.node)];
      if (end) raw[raw.length - 1] = end;
      const pts = raw.map((n) => ({ x: n.x, y: n.y, z: n.z, tight: n.tight }));
      // Keep to the right, except where the way is tight.
      const lane = p.boss ? o.right * 1.2 : o.right;
      for (let i = 1; i < pts.length - 1; i++) {
        if (pts[i].tight) continue;
        const a = pts[i - 1],
          b = raw[i],
          c = raw[i + 1];
        let ix = b.x - a.x, iz = b.z - a.z, ox = c.x - b.x, oz = c.z - b.z;
        const il = Math.hypot(ix, iz) || 1,
          ol = Math.hypot(ox, oz) || 1;
        ix /= il; iz /= il; ox /= ol; oz /= ol;
        let mx = ix + ox, mz = iz + oz;
        const ml = Math.hypot(mx, mz);
        if (ml < 0.25) continue;
        mx /= ml; mz /= ml;
        const reach = Math.min(1.35, 1 / Math.max(0.45, mx * ox + mz * oz));
        for (const part of [1, 0.6, 0.3]) {
          const q = { x: b.x - mz * lane * reach * part, y: b.y, z: b.z + mx * lane * reach * part };
          if (!fits(q.y, q.x, q.z, p.radius) || !lineFits(a, q, p.radius * 0.9) || !lineFits(q, c, p.radius * 0.9)) continue;
          Object.assign(pts[i], q);
          break;
        }
      }
      // Points closer than a hand are one point.
      const keep = [pts[0]];
      const at = [0];
      for (let i = 1; i < pts.length; i++) {
        const last = keep.at(-1);
        if (Math.hypot(pts[i].x - last.x, pts[i].z - last.z, pts[i].y - last.y) < 0.05 && i < pts.length - 1) at.push(keep.length - 1);
        else keep.push(pts[i]), at.push(keep.length - 1);
      }
      const first = lead(p, keep[1]);
      if (first) {
        keep.splice(1, 0, first);
        for (let i = 1; i < at.length; i++) at[i]++;
      }
      const c = bends(p, keep);
      return { pts: c.pts, marks: at.map((k) => c.marks[k]) };
    }
    // Somebody already walking takes a new route from the direction of the current step.
    function lead(p, next) {
      if (p.speed < 0.25 || !next) return null;
      const d = 0.15 + 0.4 * p.speed,
        q = { x: p.x + Math.sin(p.yaw) * d, y: p.y, z: p.z + Math.cos(p.yaw) * d };
      if (Math.hypot(next.x - p.x, next.z - p.z) < d * 1.6 || !fits(q.y, q.x, q.z, p.radius) || !lineFits(q, next, p.radius * 0.85)) return null;
      return q;
    }
    // Rounds each corner with an arc that still clears the walls.
    function bends(p, keep) {
      const out = [],
        marks = [0],
        put = (x, y, z) => {
          const l = out.at(-1);
          if (!l || Math.hypot(x - l.x, y - l.y, z - l.z) > 1e-4) out.push({ x, y, z });
        };
      const straight = (a, b) => {
        const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / GRID));
        for (let k = 1; k <= n; k++) put(mix(a.x, b.x, k / n), mix(a.y, b.y, k / n), mix(a.z, b.z, k / n));
      };
      put(keep[0].x, keep[0].y, keep[0].z);
      let from = keep[0];
      for (let i = 1; i < keep.length - 1; i++) {
        const v = keep[i],
          a = keep[i - 1],
          b = keep[i + 1];
        const la = Math.hypot(v.x - a.x, v.z - a.z) || 1e-6,
          lb = Math.hypot(b.x - v.x, b.z - v.z) || 1e-6,
          ax = (v.x - a.x) / la, az = (v.z - a.z) / la, bx = (b.x - v.x) / lb, bz = (b.z - v.z) / lb;
        const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz),
          half = Math.tan(Math.min(Math.abs(turn), 3) / 2);
        if (Math.abs(turn) < 0.02) {
          straight(from, v);
          from = v;
          marks.push(out.length - 1);
          continue;
        }
        let cut = Math.min(o.bend * half, la * 0.48, lb * 0.48),
          arc = null;
        for (let tries = 0; tries < 6; tries++, cut *= 0.55) {
          const p0 = { x: v.x - ax * cut, y: mix(v.y, a.y, cut / la), z: v.z - az * cut },
            r = cut / half,
            s = Math.sign(turn),
            cx = p0.x - az * s * r,
            cz = p0.z + ax * s * r,
            n = Math.max(2, Math.ceil((Math.abs(turn) * r) / GRID)),
            y1 = mix(v.y, b.y, cut / lb);
          arc = [p0];
          for (let k = 1; k <= n; k++) {
            const w = (turn * k) / n,
              dx = p0.x - cx,
              dz = p0.z - cz;
            arc.push({ x: cx + dx * Math.cos(w) - dz * Math.sin(w), y: mix(p0.y, y1, k / n), z: cz + dx * Math.sin(w) + dz * Math.cos(w) });
          }
          if (arc.every((q) => fits(q.y, q.x, q.z, p.radius * 0.85))) break;
        }
        straight(from, arc[0]);
        const mid = out.length + (arc.length >> 1);
        for (const q of arc) put(q.x, q.y, q.z);
        marks.push(Math.min(mid, out.length - 1));
        from = arc.at(-1);
      }
      straight(from, keep.at(-1));
      marks.push(out.length - 1);
      return { pts: out, marks };
    }
    // Lengths, headings and the greatest speed at each sample.
    function measure(p, c) {
      const q = c.pts,
        n = q.length;
      q[0].s = 0;
      for (let i = 1; i < n; i++) q[i].s = q[i - 1].s + Math.hypot(q[i].x - q[i - 1].x, q[i].y - q[i - 1].y, q[i].z - q[i - 1].z);
      for (let i = 0; i < n; i++) {
        const a = q[Math.max(0, i - 1)],
          b = q[Math.min(n - 1, i + 1)];
        q[i].yaw = Math.atan2(b.x - a.x, b.z - a.z);
      }
      for (let i = 0; i < n; i++) {
        const a = q[Math.max(0, i - 2)],
          b = q[Math.min(n - 1, i + 2)],
          span = Math.max(1e-4, b.s - a.s),
          k = Math.abs(wrap(b.yaw - a.yaw)) / span,
          slope = Math.abs(b.y - a.y) / span;
        // Bends: a comfortable sideways pull and a turn of at most 150 degrees a second.
        q[i].v = Math.min(p.pace * (slope > 0.12 ? 0.6 : 1), Math.sqrt(1.5 / Math.max(k, 1e-3)), 2.6 / Math.max(k, 1e-3));
        q[i].v = Math.max(q[i].v, 0.22);
      }
      q[n - 1].v = 0;
      for (let i = n - 2; i >= 0; i--) q[i].v = Math.min(q[i].v, Math.sqrt(q[i + 1].v ** 2 + 2 * p.brake * (q[i + 1].s - q[i].s)));
      c.length = q[n - 1].s;
      return c;
    }
    // Sample of a curve at a distance. "from" is a hint of where to look.
    function sample(c, s, out = {}) {
      const q = c.pts;
      s = clamp(s, 0, c.length);
      let lo = 0,
        hi = q.length - 1;
      if (c.hint !== undefined && q[c.hint].s <= s) lo = c.hint;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (q[m].s <= s) lo = m;
        else hi = m;
      }
      const a = q[lo],
        b = q[Math.min(q.length - 1, lo + 1)],
        t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
      out.x = mix(a.x, b.x, t);
      out.y = mix(a.y, b.y, t);
      out.z = mix(a.z, b.z, t);
      out.yaw = a.yaw + wrap(b.yaw - a.yaw) * t;
      out.v = Math.sqrt(mix(a.v * a.v, b.v * b.v, t));
      out.i = lo;
      return out;
    }

    // --- People ------------------------------------------------------------------------------
    function add(id, at, more = {}) {
      const n = nodes.get(at),
        p = {
          id, node: n, x: n.x, y: n.y, z: n.z, yaw: 0, speed: 0, radius: 0.27, size: 1,
          pace: o.pace, push: 1.25, brake: 1.15, boss: false, solid: true,
          state: "idle", goal: null, legs: [], curve: null, s: 0, turnTo: null,
          spin: 0, phase: 0, walking: false, lean: { x: 0, v: 0 }, head: { x: 0, v: 0 },
          since: 0, stuck: 0, held: [], lift: null, slot: null, nudge: null, ...more,
        };
      p.feet = [0, 1].map((k) => ({ k, x: 0, y: 0, z: 0, yaw: 0, down: true, ax: 0, ay: 0, az: 0, ayaw: 0, step: null }));
      place(p, n, p.yaw);
      people.push(p);
      return p;
    }
    // Puts somebody somewhere at once, for when the page opens.
    function place(p, at, yaw = p.yaw) {
      const n = typeof at === "string" ? nodes.get(at) : at;
      letGo(p);
      if (nodes.get(n.id) === n) p.node = n;
      Object.assign(p, { x: n.x, y: n.y, z: n.z, yaw, speed: 0, state: "idle", curve: null, legs: [], walking: false, turnTo: null, nudge: null });
      for (const f of p.feet) {
        const h = homeOf(p, f.k);
        Object.assign(f, h, { ax: h.x, ay: h.y, az: h.z, ayaw: h.yaw, down: true, step: null });
      }
      return p;
    }
    function remove(p) {
      letGo(p);
      const i = people.indexOf(p);
      if (i >= 0) people.splice(i, 1);
    }
    function letGo(p) {
      for (const w of p.held) w.inside.delete(p);
      p.held = [];
      for (const l of lifts) {
        l.riders.delete(p);
        l.calls = l.calls.filter((c) => c.p !== p);
      }
      p.lift = null;
      p.slot = null;
    }

    // Sends somebody to a node. Can be called while walking. "yaw" is how to stand at the end.
    function go(p, id, { pace = p.pace, yaw = null, avoid } = {}) {
      const to = nodes.get(id);
      if (!to || p.state === "ride" || p.state === "board") return false;
      const from = p.curve ? nextNode(p) : p.node;
      const list = route(from, to, avoid, p);
      if (!list) return false;
      if (p.curve && from !== p.node) list.unshift({ node: from, way: wayTo(p, from) });
      // Whoever got up from a chair goes first to the place in front of it.
      if (!p.curve && list.length && Math.hypot(p.x - p.node.x, p.z - p.node.z) > 0.3) list.unshift({ node: p.node, way: null });
      p.within = p.held.length > 0;
      letGo(p);
      p.pace = pace;
      p.goal = to;
      p.turnTo = yaw;
      p.nudge = null;
      p.since = now;
      p.stuck = 0;
      // Cut the route at each lift ride.
      p.legs = [];
      let leg = { list: [], node: p.node };
      for (const s of list) {
        if (!s.way?.lift) {
          leg.list.push(s);
          continue;
        }
        const ride = p.legs.at(-1);
        if (ride?.lift && !leg.list.length) ride.to = s.node;
        else {
          p.legs.push(leg);
          p.legs.push({ lift: liftOf(s.node) || null, from: leg.list.at(-1)?.node || leg.node, to: s.node });
        }
        leg = { list: [], node: s.node };
      }
      if (leg.list.length || !p.legs.length) p.legs.push(leg);
      advance(p);
      return true;
    }
    const nextNode = (p) => p.stops.find((k) => k.s > p.s + 0.02)?.node || p.stops.at(-1).node;
    const wayTo = (p, node) => p.stops.find((k) => k.node === node)?.way || null;

    // Starts the next part of the route.
    function advance(p) {
      const leg = p.legs[0];
      if (!leg) return arrive(p);
      if (leg.lift !== undefined) {
        // Already inside: the ride itself.
        p.curve = null;
        p.state = "ride";
        if (!leg.lift) {
          // A lift nobody described: cross at a steady speed.
          p.free = { from: p.y, to: leg.to.y, t: 0 };
        }
        return;
      }
      const next = p.legs[1];
      if (!leg.list.length) {
        // Standing in the shaft already.
        p.legs.shift();
        if (next?.lift) {
          const here = { x: p.x, y: p.y, z: p.z };
          p.legs.unshift({ list: [], node: p.node });
          Object.assign(p, {
            curve: measure(p, { pts: [here, { ...here }], marks: [0, 0] }),
            s: 0, stops: [{ s: 0, node: p.node, way: null }], doors: [], gates: [], shaft: { lift: next.lift, back: 0, s: 0 }, state: "walk",
          });
          return;
        }
        return advance(p);
      }
      const spot = next?.lift && next.lift.beside ? corner(p, next.lift, leg) : undefined;
      const c = curve(p, { x: p.x, y: p.y, z: p.z }, leg.list, spot);
      trace(p, measure(p, c), leg);
      if (p.shaft && spot) Object.assign(p.shaft, { spot, back: 0, s: p.curve.length });
      p.state = "walk";
    }
    // Whoever waits for the lift stands beside its door, so those who leave have the way free.
    function corner(p, l, leg) {
      const from = leg.list.at(-2)?.node || p.node,
        far = Math.hypot(from.x - l.x, from.z - l.z);
      if (far < l.r + 0.4) return undefined;
      const ux = (from.x - l.x) / far, uz = (from.z - l.z) / far,
        taken = people.filter((q) => q !== p && q.shaft?.spot && q.shaft.lift === l && Math.abs(q.y - p.y) < 1.5).map((q) => q.shaft.spot),
        near = (p.x - l.x) * uz - (p.z - l.z) * ux > 0 ? 1 : -1;
      // First along the wall on both sides of the door, then a second row.
      for (const [out, wide] of [[0.6, 1.15], [0.6, 1.8], [0.6, 2.45], [1.3, 1.25], [1.3, 1.9]])
        for (const side of [near * wide, -near * wide]) {
          const at = { x: l.x + ux * (l.r + out) + uz * side, y: leg.list.at(-1).node.y, z: l.z + uz * (l.r + out) - ux * side },
            door = { x: l.x + ux * l.r * 0.6, y: at.y, z: l.z + uz * l.r * 0.6 };
          if (taken.some((q) => Math.hypot(q.x - at.x, q.z - at.z) < 0.5)) continue;
          if (fits(at.y, at.x, at.z, p.radius) && lineFits(at, door, p.radius * 0.8)) return at;
        }
      return undefined;
    }
    // Remembers where along the curve each node, door and narrow passage is.
    function trace(p, c, leg) {
      p.curve = c;
      p.s = 0;
      p.pause = null;
      p.stops = leg.list.map((st, i) => ({ node: st.node, way: st.way, s: c.pts[c.marks[i + 1]].s }));
      p.doors = [];
      p.gates = [];
      const within = p.within;
      p.within = false;
      for (const w of p.held) w.inside.delete(p);
      p.held = [];
      let run = null,
        begin = 0;
      for (const k of p.stops) {
        const way = k.way;
        if (way?.door) {
          const d = way.door;
          let best = null;
          for (const q of c.pts) {
            if (q.s < begin - 0.5 || q.s > k.s + 0.5) continue;
            const e = Math.hypot(q.x - d.x, q.z - d.z);
            if (!best || e < best.e) best = { e, s: q.s };
          }
          if (best) p.doors.push({ door: d, s: best.s });
        }
        if (way?.narrow) {
          const dir = way.key.startsWith(k.node.id + "|") ? 1 : -1;
          if (run) run.ways.push([way, dir]), (run.to = k.s);
          else p.gates.push((run = { ways: [[way, dir]], from: begin, to: k.s, own: false }));
        } else run = null;
        begin = k.s;
      }
      // A change of mind inside a narrow passage does not lose the turn.
      const g = p.gates[0];
      if (within && g && g.from < 0.5) {
        g.own = true;
        for (const [w, dir] of g.ways) {
          w.inside.set(p, dir);
          p.held.push(w);
        }
      }
      const ride = p.legs[1]?.lift;
      p.shaft = ride ? { lift: ride, back: ride.r + 0.55, s: Math.max(0, c.length - ride.r - 0.55) } : null;
    }
    // At the end of the route.
    function arrive(p) {
      p.curve = null;
      p.node = p.goal || p.node;
      p.state = p.turnTo === null ? "idle" : "align";
      for (const w of p.held) w.inside.delete(p);
      p.held = [];
    }
    // Small moves without a route, such as from beside a chair to in front of it. The feet step.
    function shift(p, to, time = 0.9) {
      time = Math.max(time, Math.hypot(to.x - p.x, to.z - p.z) / 0.75);
      p.nudge = { x: p.x, z: p.z, yaw: p.yaw, to, t: 0, time };
      p.state = "shift";
    }

    // --- Keeping apart -------------------------------------------------------------------------
    const A = {},
      B = {};
    const ahead = (p, t, out) => {
      if (!p.curve) return Object.assign(out, { x: p.x, y: p.y, z: p.z, yaw: p.yaw });
      // Assumes the speed wanted, reached at the usual push.
      const v = Math.max(p.speed, 0.0),
        top = sample(p.curve, p.s, out).v || p.pace,
        rise = Math.max(0, Math.min(t, (top - v) / p.push));
      const s = v * t + p.push * rise * (t - rise / 2);
      return sample(p.curve, Math.min(p.s + s, p.stopAt ?? Infinity), out);
    };
    const first = (a, b) => (!!a.leaving !== !!b.leaving ? !!a.leaving : a.boss !== b.boss ? a.boss : !!a.urgent !== !!b.urgent ? !!a.urgent : a.since !== b.since ? a.since < b.since : a.id < b.id);
    // How far somebody may go before getting too close to anyone.
    function room(p) {
      let free = Infinity;
      p.block = null;
      // People close to each other only in the lift, or to undo a knot. After a long wait they
      // squeeze past, so nobody stays stuck for ever.
      // No real progress for a while, even if there were small moves: squeezes past for some seconds.
      const rem = p.curve.length - p.s;
      if (!p.best || rem < p.best - 1 || rem > p.best + 4 || p.slot || (p.waits && !p.pause)) (p.best = rem), (p.moved = now);
      if (now - p.moved > 14) (p.ghost = now + 5), (p.moved = now), (p.pause = null);
      const ghost = p.ghost > now;
      if (p.stuck > 15 || ghost) p.forced = now;
      const most = p.stuck > 24 || ghost ? 0.06 : p.stuck > 15 ? 0.2 : p.stuck > 9 ? 0.4 : p.slot || p.stuck > 5 ? 0.46 : 0.58;
      for (const q of people) {
        if (q === p || !q.solid || Math.abs(q.y - p.y) > 1.7) continue;
        const d0 = Math.hypot(q.x - p.x, q.z - p.z);
        if (d0 > 6.5) continue;
        // In the cabin people brush past each other, and so they do past a chair with somebody in it.
        const seated = stops.has(q.node?.id) && (!q.curve || (q.s < 0.1 && q.speed < 0.05)) && Math.hypot(q.x - q.node.x, q.z - q.node.z) < 1.3;
        const gap = p.slot && q.state === "ride" ? (p.stuck > 4 ? 0.1 : 0.22) : seated || (p.slot && q.slot && p.lift === q.lift) ? Math.min(0.36, most) : most;
        const still = !q.curve || q.speed < 0.05;
        if (still) {
          // Somebody standing: look along the way for the first point that is too close.
          for (let s = 0.06; s < 2.6; s += 0.12) {
            const a = sample(p.curve, p.s + s, A);
            const d = Math.hypot(a.x - q.x, a.z - q.z);
            if (d < gap && d < d0 + 0.01) {
              if (s < free) {
                free = Math.max(0, s - 0.12);
                p.block = q;
              }
              break;
            }
            if (p.s + s > p.curve.length) break;
          }
          if (!q.curve) continue;
        }
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), gx = Math.sin(q.yaw), gz = Math.cos(q.yaw),
          rx = q.x - p.x, rz = q.z - p.z;
        const front = rx * fx + rz * fz > 0.05,
          behind = -(rx * gx + rz * gz) < -0.05,
          same = fx * gx + fz * gz > 0.35;
        // Whoever is behind waits. In a crossing, whoever set out first goes first.
        const mine = same ? (front && behind ? false : !front && !behind ? true : first(p, q)) : first(p, q);
        if (mine) {
          // Even with the right of way nobody walks through anybody.
          if (d0 < 0.6 && rx * fx + rz * fz > 0.6 * d0 && d0 - Math.min(0.34, most) < free) {
            free = Math.max(0, d0 - Math.min(0.34, most));
            p.block = q;
          }
          continue;
        }
        for (let t = 0.1; t <= 2.3; t += 0.15) {
          const a = ahead(p, t, A),
            b = ahead(q, t, B);
          const d = Math.hypot(a.x - b.x, a.z - b.z);
          if (d < gap + 0.04 && d < d0) {
            const way = a.i !== undefined ? sampleGap(p, a) : 0,
              lim = Math.max(0, way - 0.3);
            if (lim < free) {
              free = lim;
              p.block = q;
            }
            break;
          }
        }
      }
      return free;
    }
    const sampleGap = (p, a) => {
      const q = p.curve.pts[a.i];
      return Math.max(0, q.s - p.s);
    };
    // Replaces the next part of the way: through these points, and back on the route at s2.
    // Doors, nodes and passages keep their place along the new curve, which starts here.
    function splice(p, way, s2) {
      const c = p.curve,
        from = p.s,
        on = sample(c, s2, {}),
        points = [{ x: p.x, y: p.y, z: p.z }, ...way, on].filter(Boolean),
        part = bends(p, points.filter((k, i, l) => !i || Math.hypot(k.x - l[i - 1].x, k.z - l[i - 1].z) > 0.05));
      // The rounded way is checked as a whole, except where somebody already is.
      if (part.pts.some((k) => !fits(k.y, k.x, k.z, 0.205) && Math.hypot(k.x - p.x, k.z - p.z) > 0.15)) return null;
      const rest = c.pts.filter((k) => k.s > s2 + 0.01).map((k) => ({ x: k.x, y: k.y, z: k.z })),
        next = measure(p, { pts: [...part.pts, ...rest] }),
        l12 = next.pts[part.pts.length - 1].s;
      const move = (s) => (s <= from ? s - from : s >= s2 ? s - s2 + l12 : ((s - from) * l12) / (s2 - from));
      for (const k of p.stops) k.s = move(k.s);
      for (const k of p.doors) k.s = move(k.s);
      for (const k of p.gates) (k.from = move(k.from)), (k.to = move(k.to));
      if (p.shaft) p.shaft.s = Math.max(0, next.length - p.shaft.back);
      p.s = 0;
      p.curve = next;
      p.pause = null;
      return next.pts[part.marks[1]].s;
    }
    // Two people face to face with no room to pass: the one who set out last steps aside and waits.
    function yields(p, q) {
      const c = p.curve,
        d = Math.hypot(p.x - q.x, p.z - q.z) || 1e-6,
        ux = (p.x - q.x) / d, uz = (p.z - q.z) / d;
      for (const far of [0.8, 1.15])
        for (const turn of [1.57, -1.57, 1, -1, 2.2, -2.2, 0]) {
          const cs = Math.cos(turn), sn = Math.sin(turn),
            w = { x: p.x + (ux * cs + uz * sn) * far, y: p.y, z: p.z + (uz * cs - ux * sn) * far };
          if (!fits(w.y, w.x, w.z, p.radius) || !lineFits(p, w, p.radius * 0.85)) continue;
          if (people.some((r) => r !== p && Math.abs(r.y - p.y) < 1.7 && Math.hypot(w.x - r.x, w.z - r.z) < 0.6)) continue;
          if (lifts.some((l) => p.lift !== l && Math.hypot(w.x - l.x, w.z - l.z) < Math.min(l.r + 1.2, Math.hypot(p.x - l.x, p.z - l.z)))) continue;
          let clear = true;
          for (let s = 0; s < 2.4 && clear; s += 0.2) {
            const a = sample(q.curve, q.s + s, A);
            clear = Math.hypot(a.x - w.x, a.z - w.z) > 0.6;
          }
          if (!clear) continue;
          for (const on of [0.5, 0.9, 1.4, 2]) {
            const s2 = Math.min(c.length, p.s + on),
              back = sample(c, s2, {});
            if (!lineFits(w, back, p.radius * 0.85)) continue;
            const s = splice(p, [w], s2);
            if (s === null) continue;
            p.pause = { s, q, at: now, x: w.x, z: w.z };
            return true;
          }
        }
      return false;
    }
    // Walks around somebody who is standing in the way: aside, past, and back to the route.
    function dodge(p, q) {
      const c = p.curve;
      let near = null;
      for (const k of c.pts) {
        if (k.s < p.s) continue;
        if (k.s > p.s + 3.2) break;
        const d = Math.hypot(k.x - q.x, k.z - q.z);
        if (!near || d < near.d) near = { d, ...k };
      }
      if (!near || near.s > c.length - 0.55) return false;
      // Inside a narrow passage there is no room to go around.
      if (p.gates.some((g) => g.own && p.s < g.to && near.s > g.from)) return false;
      const lx = Math.cos(near.yaw),
        lz = -Math.sin(near.yaw), // to the left
        off = (q.x - near.x) * lx + (q.z - near.z) * lz,
        here = { x: p.x, y: p.y, z: p.z },
        s1 = Math.min(c.length - 0.02, near.s + 1.15),
        s2 = Math.min(c.length, s1 + 0.7),
        back = sample(c, s1, {}),
        on = sample(c, s2, {});
      for (const side of off > 0 ? [-1, 1] : [1, -1])
        for (const need of [0.72, 0.6]) {
          const w = { x: q.x + lx * side * need, y: near.y, z: q.z + lz * side * need };
          if (Math.hypot(w.x - p.x, w.z - p.z) < 0.15) continue;
          if (!fits(w.y, w.x, w.z, p.radius * 0.9) || !lineFits(here, w, p.radius * 0.85) || !lineFits(w, back, p.radius * 0.85)) continue;
          // Not into the way of those who leave the lift.
          if (lifts.some((l) => p.lift !== l && Math.hypot(w.x - l.x, w.z - l.z) < Math.min(l.r + 1.2, Math.hypot(p.x - l.x, p.z - l.z)))) continue;
          // Not into somebody else.
          if (people.some((r) => r !== p && r !== q && Math.abs(r.y - p.y) < 1.7 && Math.hypot(w.x - r.x, w.z - r.z) < 0.55)) continue;
          const turnBack = (w.x - p.x) * Math.sin(near.yaw) + (w.z - p.z) * Math.cos(near.yaw) < -0.5;
          if (turnBack) continue;
          // A tiny first piece with a hairpin after it would be walked backwards.
          const out = Math.atan2(w.x - p.x, w.z - p.z);
          if (Math.hypot(w.x - p.x, w.z - p.z) < 0.5 && Math.abs(wrap(Math.atan2(back.x - w.x, back.z - w.z) - out)) > 1.1) continue;
          const first = lead(p, w);
          // Too fast to turn like that: brake first and try again.
          if (!first && p.speed > 0.3 && Math.abs(wrap(Math.atan2(w.x - p.x, w.z - p.z) - p.yaw)) > 0.7) continue;
          if (splice(p, [first, w, back], s2) !== null) return true;
        }
      return false;
    }

    // --- One small step ---------------------------------------------------------------------------
    function walk(p, dt) {
      const c = p.curve;
      let stop = Infinity;
      // Doors: wait a little before the leaf until it is open enough.
      for (const k of p.doors) if (k.s > p.s + 0.1 && k.door.open < 0.72) stop = Math.min(stop, k.s - 0.62 - p.s);
      // Narrow passages: one direction at a time, all or nothing.
      for (const g of p.gates) {
        if (g.own) {
          if (p.s > g.to + 0.35) {
            for (const [w] of g.ways) {
              w.inside.delete(p);
              p.held = p.held.filter((x) => x !== w);
            }
            g.own = false;
            g.done = true;
          }
          continue;
        }
        if (g.done) continue;
        const left = g.from - p.s;
        if (left > 2) break;
        const against = (w, dir) => (g.ways.find(([v]) => v === w)?.[1] ?? dir) !== dir;
        let busy = g.ways.some(([w, dir]) => [...w.inside].some(([q, d]) => q !== p && d !== dir));
        g.since ??= now;
        // Somebody on the other side has been waiting for long: let them through first.
        busy ||= people.some((r) => {
          const h = r !== p && r.waits && r.gates?.find((k) => !k.own && !k.done);
          return h?.since < g.since && now - h.since > 8 && h.ways.some(([w, dir]) => against(w, dir));
        });
        // Whoever is leaving a lift never waits inside it.
        if (!busy || left < -0.2 || p.slot) {
          for (const [w, dir] of g.ways) {
            w.inside.set(p, dir);
            p.held.push(w);
          }
          g.own = true;
        } else {
          stop = Math.min(stop, Math.max(0, left - 0.9));
          p.waits = true;
        }
        break;
      }
      // Lift: call it and wait outside until there is a place.
      if (p.shaft) {
        const l = p.shaft.lift;
        if (!p.lift && p.s > p.shaft.s - 3) {
          p.lift = l;
          l.calls.push({ p, y: p.y, at: now });
        }
        if (!p.slot && p.shaft.s > p.s - 0.05) {
          stop = Math.min(stop, Math.max(0, p.shaft.s - p.s));
          if (p.shaft.s - p.s < 0.4) p.waits = true;
          // Tired of waiting: takes the stairs, or another lift, when there is a way.
          const call = l.calls.find((k) => k.p === p);
          if (call && now - call.at > 40 && now - (p.tired ?? -99) > 15 && p.speed < 0.3 && Math.abs(l.y - p.y) > 0.5) {
            p.tired = now;
            const avoid = new Map(l.stops.flatMap((n) => n.links.filter((k) => k.way.lift).map((k) => [k.way.key, 400]))),
              list = route(nextNode(p), p.goal, avoid, p);
            if (list?.length && !list.some((k) => k.way.lift && l.stops.includes(k.node))) {
              const since = p.since;
              if (go(p, p.goal.id, { pace: p.pace, yaw: p.turnTo, avoid })) {
                p.since = since;
                return;
              }
            }
          }
        }
      }
      const open = room(p);
      if (p.pause) {
        const { q, at, s, x, z } = p.pause;
        if (now - at > 7 || !q.curve || (now - at > 0.8 && Math.hypot(q.x - x, q.z - z) > 1.15)) p.pause = null;
        else {
          stop = Math.min(stop, Math.max(0, s - p.s));
          p.waits = true;
        }
      }
      if (open < stop) stop = open;
      const top = sample(c, p.s, A);
      c.hint = top.i;
      // Turning towards the way before moving.
      const look = sample(c, p.s + 0.14 + 0.1 * p.speed, B),
        err = Math.abs(wrap(look.yaw - p.yaw)),
        facing = clamp((Math.cos(err) - 0.15) / 0.6, 0, 1);
      let want = Math.max(top.v, 0.1) * facing;
      if (Math.abs(wrap(top.yaw - p.yaw)) > 0.8) want = Math.min(want, 0.25);
      if (stop < Infinity) want = Math.min(want, Math.sqrt(2 * p.brake * Math.max(0, stop - 0.02)));
      p.stopAt = stop < Infinity ? p.s + stop : undefined;
      const was = p.speed;
      p.speed += clamp(want - p.speed, -Math.max(p.brake * 1.6, stop < 0.12 ? 6 : 0, (1 - facing) * 4.5) * dt, p.push * dt);
      p.speed = Math.max(0, p.speed);
      const left = c.length - p.s;
      p.s += Math.min(((was + p.speed) / 2) * dt, left, stop < Infinity ? Math.max(0, stop) : Infinity);
      const at = sample(c, p.s, A);
      Object.assign(p, { x: at.x, y: at.y, z: at.z });
      for (const k of p.stops) if (p.s >= k.s - 0.02) p.node = k.node;
      // Waiting for the lift, people look at its door.
      const idle = p.waits && p.shaft?.spot && !p.slot && p.speed < 0.02;
      turn(p, idle ? Math.atan2(p.shaft.lift.x - p.x, p.shaft.lift.z - p.z) : look.yaw, dt, idle ? 0.3 : 0.13);
      // Held up by somebody: go around, or after a while find another way.
      const slow = p.speed < 0.06 && facing > 0.5 && left > 0.05;
      p.stuck = slow && !p.waits ? p.stuck + dt : p.speed > 0.3 ? 0 : p.stuck;
      p.urgent = p.stuck > 3;
      if (p.block && open < 1.2 && (!p.block.curve || p.block.speed < 0.05) && now - (p.dodged || -9) > 0.7) {
        const queue = p.block.waits && p.waits && p.block.lift && p.block.lift === p.shaft?.lift;
        p.dodged = now;
        if (!queue) dodge(p, p.block);
      }
      // Somebody is held up by this one, who is standing: step aside.
      if (p.speed < 0.05 && !p.pause && !p.slot && now - (p.gave || -9) > 3) {
        const q = people.find((r) => r !== p && r.curve && r.block === p && r.stuck > 2 && r.stuck < 60);
        if (q && (p.waits || (p.stuck > 2.5 && (first(q, p) || q.stuck > 6)))) {
          p.gave = now;
          if (yields(p, q)) return;
        }
      }
      if (p.stuck > (p.held.length ? 20 : 7) && now - (p.replanned || -9) > 6) {
        p.replanned = now;
        const k = p.stops.find((q) => q.s > p.s);
        const stuck = p.stuck,
          since = p.since;
        if (k?.way && !p.lift && go(p, p.goal.id, { pace: p.pace, yaw: p.turnTo, avoid: new Map([[k.way.key, 12]]) })) {
          p.stuck = stuck;
          p.since = since;
        }
        if (!p.curve) return;
      }
      if (c === p.curve && c.length - p.s < 0.006 && !(p.shaft && !p.slot)) {
        p.speed = 0;
        const leg = p.legs.shift();
        if (leg.list.length) p.node = leg.list.at(-1).node;
        if (p.legs[0]?.lift) {
          p.state = "board";
          p.curve = null;
        } else advance(p);
      }
    }
    function turn(p, yaw, dt, time) {
      const c = { x: 0, v: p.spin };
      spring(c, wrap(yaw - p.yaw), time * 2, dt);
      const most = 3.6;
      p.spin = clamp(c.v, -most, most);
      p.yaw += clamp(c.x, -most * dt, most * dt);
    }
    function ride(p, dt) {
      const leg = p.legs[0];
      if (leg.lift) {
        p.y = leg.lift.y;
        const mate = leg.lift.exit?.get(leg.to) ?? null;
        if (mate !== null) turn(p, mate, dt, 0.3);
        // Makes room for whoever comes in through another door.
        if (p.slot) {
          const x = leg.lift.x + p.slot[0], z = leg.lift.z + p.slot[1],
            d = Math.hypot(x - p.x, z - p.z),
            k = d > 0.004 ? Math.min(1, (0.5 * dt) / d) : 0;
          p.x += (x - p.x) * k;
          p.z += (z - p.z) * k;
          p.settling = d > 0.02;
        }
        return;
      }
      const f = p.free;
      f.t += dt;
      const u = Math.min(1, f.t / (1 + Math.abs(f.to - f.from) / 1.8));
      p.y = mix(f.from, f.to, u * u * u * (u * (u * 6 - 15) + 10));
      if (u >= 1) leave(p);
    }
    function leave(p) {
      const leg = p.legs.shift();
      p.node = leg.to;
      const door = leg.lift?.doors?.get(leg.to);
      if (door && p.legs[0]?.list?.length) p.legs[0].list.unshift({ node: door, way: null });
      p.y = leg.to.y;
      p.free = null;
      advance(p);
    }

    // --- Lifts ----------------------------------------------------------------------------------------
    function hoist(l, dt) {
      l.rest += dt;
      const here = l.stops.find((n) => Math.abs(n.y - l.y) < 0.01);
      if (l.state === "open") {
        l.gate = Math.min(1, l.gate + dt / 0.6);
        if (l.gate < 0.95) return;
        // Those who arrived go out first.
        // One at a time, and first whoever is closer to the way out.
        const outs = [...l.riders].filter((p) => p.state === "ride" && p.legs[0].to === here && !p.leaving),
          exit = (p) => {
            const n = p.legs[1]?.list?.[0]?.node;
            return n ? Math.hypot(n.x - p.x, n.z - p.z) : 0;
          };
        // Whoever stays and stands right behind this door moves to a place further in.
        if (outs.length || l.calls.some((k) => Math.abs(k.y - l.y) < 0.5)) {
          const [ox, oz] = l.out.get(here) || [0, 1],
            depth = (s) => s[0] * ox + s[1] * oz;
          for (const p of l.riders) {
            if (p.state !== "ride" || outs.includes(p) || depth(p.slot) < 0.3) continue;
            const better = l.slots.find((s) => depth(s) < 0.3 && ![...l.riders].some((q) => q.slot === s && !(q.leaving && Math.hypot(q.x - l.x - s[0], q.z - l.z - s[1]) > 0.45)));
            if (better) p.slot = better;
          }
        }
        if (outs.length && ![...l.riders].some((p) => p.leaving && Math.hypot(p.x - l.x, p.z - l.z) < 0.95 && p.stuck < 3)) {
          const p = outs.sort((a, b) => exit(a) - exit(b))[0];
          p.leaving = true;
          leave(p);
        }
        for (const p of [...l.riders])
          if (p.leaving && (!p.curve || Math.hypot(p.x - l.x, p.z - l.z) > l.r + 0.25 || Math.abs(p.y - l.y) > 1)) {
            p.leaving = false;
            p.lift = p.slot = null;
            l.gone.set(p, now);
            l.riders.delete(p);
          }
        // Nobody enters before those who left are clear of the door.
        for (const [p, at] of l.gone) if (now - at > 12 || Math.abs(p.y - l.y) > 1 || Math.hypot(p.x - l.x, p.z - l.z) > l.r + 1.7) l.gone.delete(p);
        const going = outs.length > 0 || l.gone.size > 0 || [...l.riders].some((p) => p.leaving);
        // Somebody forgotten on another floor: a place is kept for them and the lift goes there.
        const late = l.calls.find((k) => now - k.at > 25 && Math.abs(k.y - l.y) > 0.5),
          places = Math.min(l.room, l.slots.length),
          seats = Math.max(1, places - (late ? 1 : 0));
        // Then those who wait get a place each, one entering at a time.
        if (!going)
          for (const call of [...l.calls]) {
            if (l.riders.size >= seats || [...l.riders].some((p) => p.state === "walk" || p.settling)) break;
            const p = call.p;
            if (Math.abs(call.y - l.y) > 0.5 || p.shaft?.s - p.s > 1.4) continue;
            const door = l.doors.get(here);
            // Still walking to the waiting place: the turn towards the door comes after slowing down.
            if (door && p.speed > 0.35 && Math.abs(wrap(Math.atan2(door.x - p.x, door.z - p.z) - p.yaw)) > 0.7) continue;
            // Somebody is standing in the doorway.
            if (door && now - call.at < 40 && people.some((q) => q !== p && !q.slot && Math.abs(q.y - l.y) < 0.5 && Math.hypot(q.x - door.x, q.z - door.z) < 0.75)) continue;
            // The place farthest from this door goes first, so the next one does not have to squeeze past.
            const [ox, oz] = l.out.get(here) || [0, 1],
              far = (s) => Math.hypot(s[0] - ox * l.r, s[1] - oz * l.r);
            const slot =
              l.room === 1 ? l.stand || [0, 0] : l.slots.filter((s) => ![...l.riders].some((q) => q.slot === s)).sort((a, b) => far(b) - far(a))[0];
            p.slot = slot;
            l.riders.add(p);
            l.calls.splice(l.calls.indexOf(call), 1);
            enter(p, l);
            l.rest = 0;
          }
        const boarding = [...l.riders].some((p) => p.state !== "ride" || p.leaving);
        for (const p of l.riders)
          if (p.state === "board") {
            p.state = "ride";
            l.rest = 0;
          }
        if (boarding || going || l.rest < 0.7) return;
        // Next stop, as real lifts do: every floor asked for in this direction, then back.
        const wanted = [...l.riders].map((p) => p.legs[0].to.y);
        if (l.riders.size < places) for (const k of l.calls) wanted.push(k.y);
        const side = (d) => wanted.filter((y) => (y - l.y) * d > 0.01).sort((a, b) => Math.abs(a - l.y) - Math.abs(b - l.y))[0];
        const y = side(l.dir) ?? side((l.dir = -l.dir)) ?? null;
        if (y === null || Math.abs(y - l.y) < 0.01) return;
        l.to = l.stops.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)).y;
        l.state = "close";
      } else if (l.state === "close") {
        l.gate = Math.max(0, l.gate - dt / 0.6);
        if (l.gate === 0) l.state = "move";
      } else {
        const left = l.to - l.y,
          want = Math.sign(left) * Math.min(l.speed, Math.sqrt(2 * 1.1 * Math.abs(left)) + 0.02);
        l.v += clamp(want - l.v, -1.4 * dt, 1.4 * dt);
        if (Math.sign(l.v) === Math.sign(left) && Math.abs(l.v) > Math.abs(want)) l.v = want;
        const d = l.v * dt;
        if (Math.abs(left) < 0.004 || (Math.sign(d) === Math.sign(left) && Math.abs(d) >= Math.abs(left))) {
          l.y = l.to;
          l.v = 0;
          l.rest = 0;
          l.state = "open";
        } else l.y += d;
      }
    }
    // The last bit of the way in, to the place that was given.
    function enter(p, l) {
      const to = { x: l.x + p.slot[0], y: p.y, z: l.z + p.slot[1] };
      const leg = p.legs[0],
        node = leg.list.at(-1)?.node || p.node;
      // In through the middle of the door.
      const c = curve(p, { x: p.x, y: p.y, z: p.z }, [{ node: l.doors.get(node) }, { node }], to);
      p.stops = [{ node, way: null, s: 0 }];
      p.curve = measure(p, c);
      p.stops[0].s = p.curve.length;
      p.s = 0;
      p.doors = [];
      p.gates = [];
      for (const w of p.held) w.inside.delete(p);
      p.held = [];
    }

    function swing(d, dt) {
      let near = false;
      const by = (x, y, z, r) => Math.abs(y - d.y) < 1.5 && Math.hypot(x - d.x, z - d.z) < r;
      for (const p of people) {
        if (by(p.x, p.y, p.z, 0.75)) near = true;
        // It opens for whoever is going through, not for whoever just passes by.
        for (const k of (p.curve && p.doors) || []) if (k.door === d && k.s > p.s - 0.6 && k.s - p.s < 1 + 0.95 * p.speed) near = true;
      }
      if (visitor && by(visitor.x, visitor.y, visitor.z, 1.7)) near = true;
      d.hold = near ? 0.7 : d.hold - dt;
      const c = { x: d.open, v: d.v };
      spring(c, d.hold > 0 ? 1 : 0, d.hold > 0 ? 0.34 : 0.55, dt);
      d.open = clamp(c.x, 0, 1);
      d.v = c.v;
    }

    // --- Feet --------------------------------------------------------------------------------------------
    const height = (x, y, z) => (o.ground ? o.ground(x, y, z) : y);
    function homeOf(p, k, x = p.x, y = p.y, z = p.z, yaw = p.yaw) {
      const w = (k ? -1 : 1) * 0.095 * p.size; // foot 0 is the left one
      const fx = x + Math.cos(yaw) * w,
        fz = z - Math.sin(yaw) * w;
      return { x: fx, y: height(fx, y, fz), z: fz, yaw };
    }
    function steps(p, dt, moved) {
      const run = p.speed > 2.2,
        duty = run ? 0.4 : 0.62;
      p.step = stepAt(p.speed, p.size);
      const go = p.curve && p.speed > (p.walking ? 0.05 : 0.12);
      if (go && !p.walking) {
        // Leaves with the foot that is further back, or that is already in the air.
        const back = (f) => (f.x - p.x) * Math.sin(p.yaw) + (f.z - p.z) * Math.cos(p.yaw);
        const [l, r] = p.feet,
          k = l.step ? 0 : r.step ? 1 : back(l) <= back(r) ? 0 : 1;
        p.phase = k + 2 * duty;
        p.walking = true;
        for (const f of p.feet) lift(f);
      } else if (!go && p.walking) {
        p.walking = false;
        for (const f of p.feet) if (!f.down) start(p, f, 0.3);
      }
      const old = p.phase;
      if (p.walking) {
        // A foot left behind, as after a turn in a tight place, hurries the step.
        const late = p.feet.some((f) => f.down && Math.hypot(f.x - p.x, f.z - p.z) > 0.58 * p.size);
        p.phase += ((late ? 1.9 : 1) * moved) / p.step;
        for (const f of p.feet) {
          const turnOf = (q) => (q - f.k) / 2,
            u = turnOf(p.phase) - Math.floor(turnOf(p.phase)),
            fresh = Math.floor(turnOf(p.phase)) !== Math.floor(turnOf(old));
          if (fresh && !f.down) plant(f);
          if (u < duty) {
            if (!f.down) plant(f);
            continue;
          }
          if (f.down) lift(f);
          f.down = false;
          const q = (u - duty) / (1 - duty),
            to = sample(p.curve, p.s + 2 * (1 - u + duty / 2) * p.step, B);
          // The landing place changes with the speed and with a new route, never at once.
          const aim = homeOf(p, f.k, to.x, to.y, to.z, to.yaw),
            h = (f.to ??= { ...aim }),
            k = 1 - Math.exp(-dt / 0.07);
          h.x += (aim.x - h.x) * k;
          h.z += (aim.z - h.z) * k;
          h.y = aim.y;
          h.yaw += wrap(aim.yaw - h.yaw) * k;
          const e = soft(q);
          f.x = mix(f.ax, h.x, e);
          f.z = mix(f.az, h.z, e);
          f.yaw = f.ayaw + wrap(h.yaw - f.ayaw) * e;
          f.y = mix(f.ay, h.y, soft(clamp(q * 1.25, 0, 1))) + Math.sin(PI * q) * (0.07 + 0.045 * p.speed) * p.size;
          // A foot in the air never stays farther than the leg reaches.
          const out = Math.hypot(f.x - p.x, f.z - p.z);
          f.reach = Math.max(0.62 * p.size, Math.min(f.reach ?? out, out) - 0.9 * dt);
          const far = out / f.reach;
          if (far > 1) (f.x = p.x + (f.x - p.x) / far), (f.z = p.z + (f.z - p.z) / far);
        }
        return;
      }
      // Standing: when the body leaves the feet behind, one foot at a time steps back under it.
      for (const f of p.feet) {
        if (f.step) {
          const h = homeOf(p, f.k),
            st = f.step;
          st.t += dt;
          const q = Math.min(1, st.t / st.time),
            e = soft(q);
          f.x = mix(f.ax, h.x, e);
          f.z = mix(f.az, h.z, e);
          f.yaw = f.ayaw + wrap(h.yaw - f.ayaw) * e;
          f.y = mix(f.ay, h.y, e) + Math.sin(PI * q) * 0.055 * p.size;
          f.to = h;
          if (q >= 1) plant(f);
          continue;
        }
        if (p.state === "ride" || p.state === "board") {
          // The floor of the lift carries the feet.
          f.y = f.ay = p.y;
        }
        const other = p.feet[1 - f.k],
          h = homeOf(p, f.k);
        const off = Math.hypot(f.x - h.x, f.z - h.z),
          twist = Math.abs(wrap(f.yaw - h.yaw));
        if (!other.step && (off > 0.12 || twist > 0.55 || (p.state === "idle" && (off > 0.03 || twist > 0.15) && p.rest > 0.25))) start(p, f, 0.34);
      }
    }
    const lift = (f) => Object.assign(f, { ax: f.x, ay: f.y, az: f.z, ayaw: f.yaw, step: null, to: null, reach: null });
    function plant(f) {
      if (f.to) Object.assign(f, { x: f.to.x, y: f.to.y, z: f.to.z, yaw: f.to.yaw });
      f.down = true;
      f.step = null;
      f.to = null;
    }
    function start(p, f, time) {
      lift(f);
      f.down = false;
      f.step = { t: 0, time };
    }

    // --- Frame ----------------------------------------------------------------------------------------------
    function small(dt) {
      now += dt;
      for (const d of o.doors) swing(d, dt);
      for (const l of lifts) hoist(l, dt);
      for (const p of people) {
        const x = p.x, z = p.z, y = p.y, v = p.speed;
        p.waits = false;
        if (p.state === "walk" && p.curve) walk(p, dt);
        else if (p.state === "ride") ride(p, dt);
        else if (p.state === "shift") {
          const n = p.nudge;
          n.t += dt;
          const u = Math.min(1, n.t / n.time),
            e = u * u * u * (u * (u * 6 - 15) + 10);
          p.x = mix(n.x, n.to.x, e);
          p.z = mix(n.z, n.to.z, e);
          if (n.to.yaw !== undefined) p.yaw = n.yaw + wrap(n.to.yaw - n.yaw) * e;
          if (u >= 1) p.state = "idle";
        } else if (p.state === "align") {
          turn(p, p.turnTo, dt, 0.24);
          if (Math.abs(wrap(p.turnTo - p.yaw)) < 0.01 && Math.abs(p.spin) < 0.05) p.state = "idle";
        } else p.spin = 0;
        if (!p.curve) p.speed = 0;
        p.rest = p.speed < 0.05 ? (p.rest || 0) + dt : 0;
        steps(p, dt, p.curve ? Math.hypot(p.x - x, p.y - y, p.z - z) : 0);
        // The trunk leans with the push and into the bend. The head turns before the body.
        spring(p.lean, clamp((p.speed - v) / dt, -2, 2) * 0.035 + p.speed * 0.018, 0.3, dt);
        const eye = p.curve ? wrap(sample(p.curve, p.s + 0.35 + p.speed * 0.75, B).yaw - p.yaw) : 0;
        spring(p.head, clamp(eye, -0.85, 0.85), 0.28, dt);
        p.bob = p.walking ? Math.cos(TAU * p.phase) * -0.016 * clamp(p.speed / 1.3, 0, 1.4) * p.size : 0;
        p.bank = clamp(-p.spin * p.speed * 0.035, -0.09, 0.09);
      }
    }
    // Always in pieces of at most 1/60 s, so a slow frame changes nothing.
    function step(dt) {
      dt = clamp(dt || 0, 0, 0.25);
      const n = Math.max(1, Math.ceil(dt * 60 - 1e-6));
      for (let k = 0; k < n; k++) small(dt / n);
      return api;
    }
    const api = {
      nodes, people, doors: o.doors, lifts, add, remove, place, go, shift, step, route,
      door: (id) => doorBy.get(id),
      // The person walking with the keyboard also opens doors.
      visit: (v) => (visitor = v),
      // How far is left, in metres.
      left: (p) => (p.curve ? p.curve.length - p.s : 0),
      get time() {
        return now;
      },
      _: { sample, curve, measure },
    };
    return api;
  }

  // For the two-bone legs of android.js: where a foot is, seen from the body.
  // gait() uses "forward" and "height" exactly as it already did on the stairs.
  function legOf(p, k, scale = 1) {
    const f = p.feet[k],
      dx = f.x - p.x,
      dz = f.z - p.z,
      s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    return { forward: (dx * s + dz * c) / scale, side: (dx * c - dz * s) / scale, height: (f.y - p.y) / scale, turn: wrap(f.yaw - p.yaw), down: f.down };
  }
  // For people with ready-made animations: where the walking clip must be and how much of it
  // shows. "step" is the step length of the clip in metres. Set action.time, not the speed.
  function clipOf(p, step) {
    return { at: (((p.phase / 2) % 1) + 1) % 1, weight: p.walking ? clamp(p.step / step, 0, 1) : 0, run: clamp((p.speed - 1.9) / 0.8, 0, 1) };
  }
  // Leaf of a sliding door, in metres to the side, or angle of a hinged one.
  const leaf = (d) => ({ slide: soft(d.open) * d.w * 0.96, angle: soft(d.open) * 1.6 });
  return { create, stepAt, legOf, clipOf, leaf, spring };
});
