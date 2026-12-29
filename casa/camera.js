// Camera and walk-through of the house. Global script, no dependencies, MIT licence.
// One idea holds everything together: the camera is always "a point being looked at, a
// direction and a distance". Orbit uses a long distance, first person uses distance zero.
// So every change of mode is the same smooth movement and nothing ever jumps.
//
//   const nav = Navegacao.create({ floors, rooms, home, agent, pick, on });
//   nav.attach(canvas);                       // mouse, touchpad, touch and keyboard
//   each frame: nav.step(dt); nav.apply(cam); // cam is a THREE.PerspectiveCamera
//
// Axes and angles are those of the house: y up, yaw as in THREE rotation.y, floors in metres.
(function (root, make) {
  const api = make();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Navegacao = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const PI = Math.PI,
    KEYS = ["x", "y", "z", "yaw", "pitch", "r", "fov"];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // The turn equal to "to" that is nearest to "from".
  const near = (from, to) => from + wrap(to - from);
  // Zero speed and zero acceleration at both ends.
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  // Critically damped spring, solved exactly. Two steps of 8 ms equal one of 16 ms, so the
  // movement is the same at 30 or 120 frames per second. "time" is about when it arrives.
  function spring(c, goal, time, dt) {
    const w = 2 / Math.max(1e-4, time),
      e = c.x - goal,
      a = c.v + w * e,
      k = Math.exp(-w * dt);
    c.x = goal + (e + a * dt) * k;
    c.v = (c.v - w * a * dt) * k;
    return c.x;
  }

  // Long moves rise, cross and descend (van Wijk and Nuij, 2003). "w" is how wide the view is.
  function travel(d, w0, w1, rho = 1.1) {
    d = Math.max(d, 1e-3);
    const p2 = rho * rho,
      p4 = p2 * p2,
      g = w1 * w1 - w0 * w0,
      r0 = Math.asinh(-(g + p4 * d * d) / (2 * w0 * p2 * d)),
      r1 = Math.asinh(-(g - p4 * d * d) / (2 * w1 * p2 * d)),
      length = (r1 - r0) / rho;
    return {
      length,
      at(t) {
        if (t >= 1) return [1, w1];
        const s = rho * t * length + r0;
        // Difference of hyperbolic functions written to stay exact when r0 is large.
        const u = (w0 / p2) * (Math.sinh(s - r0) / Math.cosh(s));
        return [u / d, (w0 * Math.cosh(r0)) / Math.cosh(s)];
      },
    };
  }

  // --- Plan of the house: outlines, holes, walls, columns and ramps -----------------------
  const turnOf = (s) => ((s.c ??= Math.cos(s.yaw || 0)), (s.s ??= Math.sin(s.yaw || 0)), s);
  const local = (s, x, z) => {
    turnOf(s);
    const dx = x - s.x,
      dz = z - s.z;
    return [dx * s.c - dz * s.s, dx * s.s + dz * s.c];
  };
  const world = (s, x, z) => (turnOf(s), [s.x + x * s.c + z * s.s, s.z - x * s.s + z * s.c]);
  function inside(poly, x, z) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[i],
        [bx, bz] = poly[j];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
    }
    return hit;
  }
  function onEdge(poly, x, z) {
    let best = null;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[j],
        [bx, bz] = poly[i],
        ex = bx - ax,
        ez = bz - az;
      const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1),
        px = ax + ex * t,
        pz = az + ez * t,
        d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { x: px, z: pz, d };
    }
    return best;
  }
  // How a person of radius "rad" must move to stop touching a solid. Null when clear.
  function push(s, x, z, rad) {
    if (s.r !== undefined) {
      const dx = x - s.x,
        dz = z - s.z,
        d = Math.hypot(dx, dz);
      if (d >= s.r + rad) return null;
      const k = (s.r + rad - d) / (d || 1);
      return d ? [dx * k, dz * k] : [s.r + rad, 0];
    }
    const [lx, lz] = local(s, x, z),
      hw = s.w / 2,
      hd = s.d / 2,
      qx = clamp(lx, -hw, hw),
      qz = clamp(lz, -hd, hd),
      dx = lx - qx,
      dz = lz - qz,
      d = Math.hypot(dx, dz);
    if (d >= rad) return null;
    let mx, mz;
    if (d > 1e-9) {
      mx = (dx / d) * (rad - d);
      mz = (dz / d) * (rad - d);
    } else {
      const ox = hw - Math.abs(lx) + rad,
        oz = hd - Math.abs(lz) + rad;
      mx = ox < oz ? ox * (lx < 0 ? -1 : 1) : 0;
      mz = ox < oz ? 0 : oz * (lz < 0 ? -1 : 1);
    }
    return [mx * s.c + mz * s.s, -mx * s.s + mz * s.c];
  }
  // Where a segment from "a" towards "dir" first meets a solid, in metres. "fat" thickens it.
  function strike(s, y, ax, ay, az, dx, dy, dz, max, fat) {
    let t0 = 0,
      t1 = max;
    const slab = (o, v, lo, hi) => {
      if (Math.abs(v) < 1e-9) return o >= lo && o <= hi;
      const a = (lo - o) / v,
        b = (hi - o) / v;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
      return t0 <= t1;
    };
    if (!slab(ay, dy, y + (s.y0 ?? 0) - fat, y + (s.y1 ?? 3) + fat)) return Infinity;
    if (s.r !== undefined) {
      const ox = ax - s.x,
        oz = az - s.z,
        a = dx * dx + dz * dz,
        b = ox * dx + oz * dz,
        c = ox * ox + oz * oz - (s.r + fat) ** 2;
      if (a < 1e-9) return c <= 0 ? t0 : Infinity;
      const q = b * b - a * c;
      if (q < 0) return Infinity;
      t0 = Math.max(t0, (-b - Math.sqrt(q)) / a);
      t1 = Math.min(t1, (-b + Math.sqrt(q)) / a);
      return t0 <= t1 ? t0 : Infinity;
    }
    const [lx, lz] = local(s, ax, az),
      vx = dx * s.c - dz * s.s,
      vz = dx * s.s + dz * s.c;
    if (!slab(lx, vx, -s.w / 2 - fat, s.w / 2 + fat)) return Infinity;
    if (!slab(lz, vz, -s.d / 2 - fat, s.d / 2 + fat)) return Infinity;
    return t0;
  }

  // floors: [{ id, name, y, height, outline:[[x,z]..], holes:[[[x,z]..]..],
  //            solids:[{x,z,w,d,yaw,y0,y1} or {x,z,r}, with an optional open() for doors] }]
  // ramps:  [{ x,z,w,d,yaw, from, to, rest:[a,b] }] climbs along its own +z, from one floor to the
  //         other. A curved one is { x,z,w, arc:{ r, t0, t1 }, from, to }: angles in radians, 0 at +z,
  //         growing towards +x. "rest" is the landing, as fractions of the run.
  const along = (r, x, z) =>
    r.arc
      ? [r.arc.r - Math.hypot(x - r.x, z - r.z), wrap(Math.atan2(x - r.x, z - r.z) - (r.arc.t0 + r.arc.t1) / 2) * r.arc.r]
      : local(r, x, z);
  // A box across or beside the ramp: "a" is how far along it, "side" how far from its middle line.
  const beside = (r, side, a, w, d, more) => {
    if (!r.arc) {
      const [x, z] = world(r, side, a);
      return { x, z, w, d, yaw: r.yaw || 0, y0: 0, ...more };
    }
    const at = (r.arc.t0 + r.arc.t1) / 2 + a / r.arc.r,
      far = r.arc.r - side;
    return { x: r.x + far * Math.sin(at), z: r.z + far * Math.cos(at), w, d: (d * far) / r.arc.r, yaw: at + PI / 2, y0: 0, ...more };
  };
  const climbed = (r, u) => {
    const [a, b] = r.rest || [1, 1],
      run = 1 - (b - a);
    return clamp(u <= a ? u / run : u < b ? a / run : (u - (b - a)) / run, 0, 1);
  };
  function plan(floors, ramps = []) {
    const list = floors.map((f) => ({ height: 3.6, holes: [], solids: [], ...f })).sort((a, b) => a.y - b.y),
      by = new Map(list.map((f) => [f.id, f]));
    ramps.forEach((r, i) => {
      if (r.arc) r.d = Math.abs(r.arc.t1 - r.arc.t0) * r.arc.r;
      const lo = by.get(r.from),
        hi = by.get(r.to),
        // A curved side is made of short straight pieces.
        parts = r.arc ? Math.ceil(r.d / 0.9) : 1,
        side = [-1, 1].flatMap((s) =>
          Array.from({ length: parts }, (_, k) =>
            beside(r, s * (r.w / 2 + 0.05), ((k + 0.5) / parts - 0.5) * r.d, 0.1, (r.d / parts) * 1.02, { y1: hi.y - lo.y + 1.1 }),
          ),
        );
      const end = (k) => beside(r, 0, k * (r.d / 2 + 0.05), r.w, 0.1, { y1: 2 });
      // Upstairs the flight is an opening: nobody falls in from the sides.
      lo.solids = [...lo.solids, ...side, end(1)];
      hi.solids = [...hi.solids, ...side.map((s) => ({ ...s, y1: 1.1 })), end(-1)];
      by.set("ramp" + i, { id: "ramp" + i, ramp: r, lo, hi, y: lo.y, height: hi.y - lo.y + 3, holes: [], solids: side });
    });
    const steps = ramps.map((_, i) => by.get("ramp" + i));
    const blocks = (s) => !s.open?.() && (s.y1 ?? 3) > 0.35 && (s.y0 ?? 0) < 1.75;
    function free(f, x, z, rad) {
      if (f.outline && (!inside(f.outline, x, z) || onEdge(f.outline, x, z).d < rad - 1e-6)) return false;
      for (const h of f.holes) if (inside(h, x, z) || onEdge(h, x, z).d < rad - 1e-6) return false;
      for (const s of f.solids) {
        if (!blocks(s)) continue;
        const p = push(s, x, z, rad);
        if (p && Math.hypot(...p) > 1e-6) return false;
      }
      return true;
    }
    // Slides along whatever is in the way. Null when there is no room at all.
    function slide(f, x, z, rad) {
      for (let k = 0; k < 6; k++) {
        let moved = false;
        const shift = (dx, dz) => {
          if (Math.hypot(dx, dz) < 1e-7) return;
          x += dx * 1.0001;
          z += dz * 1.0001;
          moved = true;
        };
        for (const s of f.solids) {
          const p = blocks(s) && push(s, x, z, rad);
          if (p) shift(...p);
        }
        for (const [poly, keep] of [[f.outline, true], ...f.holes.map((h) => [h, false])]) {
          if (!poly) continue;
          const e = onEdge(poly, x, z),
            good = inside(poly, x, z) === keep;
          if (good && e.d >= rad) continue;
          const k = (good ? rad - e.d : -(rad + e.d)) / (e.d || 1);
          shift((x - e.x) * k, (z - e.z) * k);
        }
        if (!moved) break;
      }
      return free(f, x, z, rad) ? [x, z] : null;
    }
    function nearest(f, x, z, rad) {
      if (free(f, x, z, rad)) return [x, z];
      for (let r = 0.2; r < 40; r += 0.2)
        for (let k = 0, n = Math.ceil(r * 12); k < n; k++) {
          const a = (k / n) * 2 * PI,
            q = [x + r * Math.sin(a), z + r * Math.cos(a)];
          if (free(f, ...q, rad)) return q;
        }
      return [x, z];
    }
    // The storey a height belongs to.
    const at = (y) => list.findLast((f) => f.y <= y + 0.35) || list[0];
    const heightOf = (f, x, z) =>
      f.ramp ? mix(f.lo.y, f.hi.y, climbed(f.ramp, along(f.ramp, x, z)[1] / f.ramp.d + 0.5)) : f.y;
    function sight(f, ax, ay, az, dx, dy, dz, max, fat) {
      let best = max;
      for (const s of f.solids) if (!s.open?.() && !s.clear) best = Math.min(best, strike(s, f.y, ax, ay, az, dx, dy, dz, max, fat));
      return best;
    }
    return { list, by, steps, free, slide, nearest, at, heightOf, sight };
  }

  // --- The camera itself -------------------------------------------------------------------
  function create(options) {
    const o = {
      rooms: [],
      lifts: [],
      eye: 1.2, // height of the point looked at, above the floor
      tall: 1.66, // eyes of whoever walks
      body: 0.28,
      stride: 1.7,
      sprint: 3.8,
      min: 2.2,
      max: 95,
      calm: false, // reduced motion: cuts with a short fade instead of flights
      drift: 90, // seconds of rest before the slow turn around the house. 0 turns it off
      agent: () => null, // id -> { x, y, z, yaw, eye?:{x,y,z}, seated? }
      pick: () => null, // (nx, ny) in -1..1 -> { point?, agent?, room? }
      terrain: null, // (x, z) -> height of the ground outside
      on: () => {}, // { type, ... }
      ...options,
    };
    const map = plan(o.floors, o.ramps),
      home = { x: 0, z: 0, r: 73, yaw: 0.5, pitch: 0.72, fov: 36, ...o.home };
    home.y ??= (map.by.get(home.floor) || map.at(0)).y + 1;
    const top = map.list.at(-1),
      sky = top.y + top.height + 12;
    const now = {},
      goal = {},
      lens = { w: 1600, h: 900, shift: { x: 0, v: 0 }, shiftTo: 0 };
    let mode = "orbit",
      place = { kind: "home" },
      floor = null, // storey in view, null for the whole house
      agent = null,
      time = 0.22,
      flight = null,
      fade = 0,
      rest = 0,
      body = null,
      reel = null,
      lift = null,
      auto = null,
      look = { yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, gy: 0, gp: 0, idle: 9 },
      spin = { yaw: 0, pitch: 0, x: 0, z: 0 },
      arm = { x: home.r, v: 0 },
      out = { x: 0, y: 0, z: 0, r: 0 },
      zoomPush = 0,
      holding = false,
      touched = -Infinity,
      letGo = null,
      roofless = true,
      memo = null;
    const cut = { x: sky, v: 0 };
    const keys = new Set();
    const wide = () => Math.max(1, 1.28 / (lens.w / lens.h));
    const set = (to) => {
      for (const k of KEYS) if (to[k] !== undefined) goal[k] = k === "yaw" ? near(now.yaw.x, to.yaw) : to[k];
    };
    for (const k of KEYS) now[k] = { x: (goal[k] = home[k]), v: 0 };
    now.r.x = goal.r = out.r = home.r * wide();

    const say = (type, more) => o.on({ type, mode, place, floor: floor?.id ?? null, agent, ...more });
    const direction = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const inner = () => mode === "eyes" || mode === "walk";

    // Starts a move from whatever is on screen, at the speed it already has.
    function depart() {
      spin.yaw = spin.pitch = spin.x = spin.z = 0;
      const from = {},
        speed = {};
      for (const k of KEYS) {
        from[k] = now[k].x;
        const most = k === "yaw" || k === "pitch" ? 4 : 90;
        speed[k] = clamp(now[k].v, -most, most);
      }
      from.r = out.r || now.r.x;
      flight = { from, speed, t: 0, cut: o.calm };
      rest = 0;
    }
    function enter(next, where, storey) {
      if (next !== "cinema") reel = null;
      if (next !== "walk") {
        body = lift = auto = null;
      }
      if (next !== "follow" && next !== "eyes") agent = null;
      mode = next;
      place = where;
      floor = storey;
      zoomPush = 0;
      look.idle = 9;
    }

    const roomBy = (id) => o.rooms.find((r) => r.id === id);
    const api = {
      map,
      home() {
        enter("orbit", { kind: "home" }, null);
        depart();
        set({ ...home, r: home.r * wide() });
        say("move");
      },
      // The whole house from the side, almost level. Yaw 0 looks at the front that faces the sea (+z).
      side(yaw = 0) {
        enter("orbit", { kind: "side" }, null);
        depart();
        set({ ...home, r: home.r * wide(), yaw, pitch: 0.12 });
        say("move");
      },
      // Turns the move under way to another side.
      look({ yaw, pitch, r }) {
        set({ yaw, pitch, r });
      },
      // One storey, with everything above it cut away.
      floor(id) {
        const f = map.by.get(id);
        if (!f) return;
        const far = mode !== "orbit" || ((place.kind === "home" || place.kind === "side") && !floor);
        enter("orbit", { kind: "floor", id }, f);
        depart();
        set({ y: f.y + o.eye, fov: home.fov, pitch: clamp(goal.pitch, 0.6, 1.2) });
        if (far) set({ x: f.cx ?? home.x, z: f.cz ?? home.z, r: (f.view ?? 58) * wide() });
        say("move");
      },
      // One storey up or down. Above the last one is the whole house.
      level(up) {
        if (mode === "walk") return walkStorey(up);
        const here = floor ? map.list.indexOf(floor) : map.list.length;
        const next = here + (up ? 1 : -1);
        if (next < 0 || next > map.list.length) return;
        if (next === map.list.length) api.home();
        else api.floor(map.list[next].id);
      },
      room(id) {
        const r = roomBy(id);
        if (!r) return;
        const f = map.by.get(r.floor);
        enter("orbit", { kind: "room", id }, f);
        depart();
        set({ x: r.x, y: f.y + (r.eye ?? o.eye), z: r.z, r: (r.r ?? 12) * wide(), yaw: r.yaw ?? 0.4, pitch: r.pitch ?? 0.55, fov: home.fov });
        say("move");
      },
      // Straight from above.
      top(id = floor?.id ?? map.list.find((f) => f.y >= 0)?.id) {
        const f = map.by.get(id);
        enter("orbit", { kind: "top", id }, f);
        depart();
        set({ x: f.cx ?? home.x, z: f.cz ?? home.z, y: f.y, r: (f.view ?? 58) * 1.25 * wide(), yaw: 0, pitch: PI / 2, fov: home.fov });
        say("move");
      },
      // Any point: the double click.
      fly(p, r) {
        const f = map.at(p.y ?? 0);
        enter("orbit", { kind: "point" }, f);
        depart();
        set({ x: p.x, y: f.y + o.eye, z: p.z, r: r ?? clamp(goal.r * 0.42, 5.5, 14), pitch: clamp(goal.pitch, 0.35, 0.8), fov: home.fov });
        say("move");
      },
      follow(id) {
        const a = o.agent(id);
        if (!a) return false;
        const was = mode === "eyes" && agent === id;
        if (mode === "orbit") memo = { goal: { ...goal }, place, floor };
        enter("follow", { kind: "agent", id }, map.at(a.y));
        agent = id;
        depart();
        const r = a.seated ? 4.6 : 5.6;
        // Keeps the side the camera is on when it is open, or else the nearest open one.
        const base = was ? a.yaw + PI + 0.45 : goal.yaw;
        let best = base,
          score = Infinity;
        for (let k = -8; k <= 8; k++) {
          const yaw = base + (k * PI) / 8,
            [dx, dy, dz] = direction(yaw, 0.38),
            open = map.sight(floor, a.x, a.y + 1.3, a.z, dx, dy, dz, r, 0.25);
          const cost = Math.abs(k) * 0.25 + (r - open) * 1.4;
          if (cost < score) [best, score] = [yaw, cost];
        }
        set({ yaw: best, pitch: 0.38, r: r * wide(), fov: 40 });
        say("move");
        return true;
      },
      eyes(id = agent) {
        const a = o.agent(id);
        if (!a) return false;
        enter("eyes", { kind: "eyes", id }, null);
        agent = id;
        Object.assign(look, { yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, gy: 0, gp: 0, idle: 9 });
        // Measured from the turn the camera is in, so it goes round the short way.
        look.base = near(now.yaw.x, a.yaw + PI);
        depart();
        set({ r: 0, fov: 64 });
        say("move");
        return true;
      },
      walk(from) {
        const a = agent && o.agent(agent),
          p = from || a || { x: goal.x, y: goal.y, z: goal.z };
        const f = map.by.get(from?.floor) || map.at((p.y ?? 0) - (a || from ? 0 : 1));
        // Beside an agent, not inside.
        const back = a && !from ? 1.1 : 0,
          [x, z] = map.nearest(f, p.x - Math.sin(a?.yaw ?? 0) * back, p.z - Math.cos(a?.yaw ?? 0) * back, o.body);
        enter("walk", { kind: "walk" }, null);
        body = { f, x, z, y: map.heightOf(f, x, z), vx: 0, vz: 0 };
        depart();
        set({ r: 0, fov: 66, yaw: a ? a.yaw + PI : goal.yaw, pitch: 0.04 });
        say("move");
      },
      // shots: [{ title, time, from:{x,y,z,r,yaw,pitch}, to:{...}, floor, fov }]
      cinema(shots, { loop = false, end } = {}) {
        enter("cinema", { kind: "cinema" }, null);
        flight = null;
        // Goes dark first: the only cuts of the camera happen with the screen black.
        reel = { shots, loop, end, k: -1, t: 0, total: shots.reduce((n, s) => n + s.time, 0) };
        say("move");
      },
      // Esc: one level out at a time.
      back() {
        if (mode === "eyes") return api.follow(agent) || api.home();
        if (mode === "follow" && memo) {
          enter("orbit", memo.place, memo.floor);
          depart();
          set(memo.goal);
          memo = null;
          return say("move");
        }
        if (mode === "cinema" || mode === "follow" || place.kind === "floor" || place.kind === "top") return api.home();
        if (mode === "walk") {
          const f = body.f.ramp ? body.f.lo : body.f,
            at = body;
          enter("orbit", { kind: "point" }, f);
          depart();
          set({ x: at.x, y: f.y + o.eye, z: at.z, r: 11, pitch: 0.6, fov: home.fov });
          return say("move");
        }
        if (place.kind === "room" || place.kind === "point") return floor ? api.floor(floor.id) : api.home();
        api.home();
      },
      // --- Continuous actions, already in screen units -----------------------------------
      turn(dx, dy) {
        stir();
        const k = inner() ? ((goal.fov * PI) / 180 / lens.h) * 1.15 : (1.5 * PI) / lens.h;
        if (mode === "eyes") {
          look.gy = clamp(look.gy + dx * k, -1.95, 1.95);
          look.gp = clamp(look.gp - dy * k, -1, 1);
          look.idle = 0;
        } else {
          grab();
          const s = mode === "walk" ? -1 : 1;
          goal.yaw -= s * dx * k;
          goal.pitch += s * dy * k;
          bound();
        }
        time = 0.075;
      },
      // Holds the floor under the pointer: the point grabbed stays under it.
      pan(nx0, ny0, nx1, ny1) {
        stir();
        if (inner() || mode === "cinema") return api.turn(((nx1 - nx0) * lens.w) / 2, (-(ny1 - ny0) * lens.h) / 2);
        if (mode === "follow") release();
        grab();
        const a = onFloor(nx0, ny0),
          b = onFloor(nx1, ny1);
        goal.x += a[0] - b[0];
        goal.z += a[1] - b[1];
        time = 0.075;
      },
      // factor above 1 goes away. The point under the pointer does not move on the screen.
      zoom(factor, nx = 0, ny = 0) {
        stir();
        if (mode === "cinema") return;
        time = 0.17;
        if (inner()) {
          const fov = goal.fov;
          goal.fov = clamp(fov * factor, 28, mode === "eyes" ? 78 : 80);
          // Pulling away past the widest view leaves the body of the agent.
          if (mode === "eyes" && factor > 1 && goal.fov >= 78) {
            if ((zoomPush += Math.log(factor)) > 0.5) api.follow(agent);
          } else zoomPush = 0;
          return;
        }
        const [lo, hi] = reach();
        // In a tight room the arm is already shorter than asked: start from what is seen.
        if (mode === "follow" && factor < 1 && !flight) goal.r = Math.min(goal.r, Math.max(lo, arm.x * 1.05));
        const r = clamp(goal.r * factor, lo, hi),
          s = r / goal.r;
        if (mode === "orbit" && s !== 1) {
          const [ax, az] = onFloor(nx, ny);
          goal.x = ax + (goal.x - ax) * s;
          goal.z = az + (goal.z - az) * s;
          // Going far away brings the house back to the middle.
          if (s > 1) {
            const c = clamp((r - hi * 0.6) / (hi * 0.4), 0, 1) ** 2;
            goal.x = mix(goal.x, home.x, c);
            goal.z = mix(goal.z, home.z, c);
          }
        }
        if (mode === "follow" && factor < 1 && s === 1) {
          // Going closer than close enters the eyes.
          if ((zoomPush -= Math.log(factor)) > 0.5) api.eyes(agent);
        } else zoomPush = 0;
        goal.r = r;
        bound();
      },
      // Screen shift, for when a side panel is open: -1..1 of half the width.
      shift(x) {
        lens.shiftTo = x;
      },
      resize(w, h) {
        // A minimised window has no size.
        if (!(w > 0 && h > 0)) return;
        const before = wide();
        lens.w = Math.max(1, w);
        lens.h = Math.max(1, h);
        if (!inner() && mode !== "cinema") goal.r *= wide() / before;
      },
      // A finger or button is down on the image.
      hold: (on) => (holding = on),
      key(code, down) {
        if (down) keys.add(code);
        else keys.delete(code);
        stir();
      },
      calm: (on) => (o.calm = on),
      step,
      apply,
      // "over" lists layers above the canvas (room names) where the right button still moves the camera.
      attach: (canvas, target, over) => attach(api, canvas, target, o, () => ({ mode, agent, inner: inner() }), over),
      // Lets go of everything: the window lost focus or the graphics context was lost.
      cancel: () => {
        letGo?.();
        api.hold(false);
      },
      touch: (ms) => (touched = ms),
      // Time of the last hand on the camera, in the clock of requestAnimationFrame, and whether it is still there.
      get touched() {
        return touched;
      },
      get busy() {
        return holding || keys.size > 0;
      },
      set release(f) {
        letGo = f;
      },
      get mode() {
        return mode;
      },
      get place() {
        return place;
      },
      get agent() {
        return agent;
      },
      get floorId() {
        return floor?.id ?? null;
      },
      // Everything the drawing needs, once per frame.
      get view() {
        return {
          ...out,
          tx: now.x.x, ty: now.y.x, tz: now.z.x,
          yaw: now.yaw.x, pitch: now.pitch.x, fov: now.fov.x,
          near: clamp(out.r * 0.03, 0.05, 0.65),
          cut: cut.x, fade, mode, floor: floor?.id ?? null, agent,
          flying: !!flight,
          walker: body && { x: body.x, y: body.y, z: body.z, floor: body.f.id },
        };
      },
      // For tests.
      get _() {
        return { now, goal, lens, body, look, flight, arm, onFloor, reach };
      },
    };

    // --- Rules --------------------------------------------------------------------------
    const stir = () => (rest = 0);
    // A hand on the image stops a flight right there. Towards a person the flight goes on
    // and the hand only changes where it ends.
    function grab() {
      if (!flight || mode !== "orbit") return;
      land();
      for (const k of KEYS) goal[k] = now[k].x + now[k].v * 0.06;
      bound();
    }
    const land = () => (flight = null);
    // Leaves the agent and stays where the camera is.
    function release() {
      const at = { x: now.x.x, y: now.y.x, z: now.z.x, yaw: goal.yaw, pitch: goal.pitch, r: Math.max(o.min, flight ? out.r : Math.min(goal.r, out.r * 1.1)) };
      const f = map.at(at.y - o.eye);
      enter("orbit", { kind: "point" }, f);
      if (flight) land();
      Object.assign(goal, at, { y: f.y + o.eye, fov: home.fov });
      now.r.x = out.r;
      say("move");
    }
    function reach() {
      if (mode === "follow") return [1.7, 16 * wide()];
      return [o.min, o.max * wide()];
    }
    function lowest() {
      // Never below the floor nor inside the hill.
      const y = goal.y,
        r = Math.max(1, goal.r);
      let low = ((floor?.y ?? 0) + 0.45 - y) / r;
      if (o.terrain && mode === "orbit") {
        const c = Math.cos(goal.pitch) * r;
        low = Math.max(low, (o.terrain(goal.x + Math.sin(goal.yaw) * c, goal.z + Math.cos(goal.yaw) * c) + 0.8 - y) / r);
      }
      return Math.max(0.03, Math.asin(clamp(low, -1, 0.95)));
    }
    function bound() {
      const [lo, hi] = reach();
      if (inner()) {
        goal.pitch = clamp(goal.pitch, -1.25, 1.25);
        return;
      }
      goal.r = clamp(goal.r, lo, hi);
      goal.pitch = clamp(goal.pitch, lowest(), PI / 2);
    }
    // The point looked at stays over the house. While the hand pulls, the edge gives a little.
    function leash(dt) {
      if (mode !== "orbit") return;
      const f = floor || map.by.get(home.floor) || map.at(0);
      if (!f.outline || inside(f.outline, goal.x, goal.z)) return;
      const e = onEdge(f.outline, goal.x, goal.z),
        back = holding ? 0 : 1 - Math.exp(-dt / 0.1);
      goal.x = mix(goal.x, e.x, back);
      goal.z = mix(goal.z, e.z, back);
      const d = Math.hypot(goal.x - e.x, goal.z - e.z);
      if (d > 5) {
        goal.x = mix(e.x, goal.x, 5 / d);
        goal.z = mix(e.z, goal.z, 5 / d);
      }
    }
    // Point of the pointer on the plane being looked at, using where the camera is going.
    function onFloor(nx, ny) {
      const t = Math.tan((goal.fov * PI) / 360),
        a = lens.w / lens.h,
        [dx, dy, dz] = direction(goal.yaw, goal.pitch),
        cy = Math.cos(goal.yaw),
        sy = Math.sin(goal.yaw),
        cp = Math.cos(goal.pitch),
        sp = Math.sin(goal.pitch),
        u = (nx + lens.shiftTo) * t * a,
        v = ny * t;
      // Camera axes: right, up and forward.
      const vx = cy * u - sy * sp * v - dx,
        vy = cp * v - dy,
        vz = -sy * u - cy * sp * v - dz;
      const far = goal.r * 3.2;
      let k = vy < -1e-4 ? (goal.r * dy) / -vy : Infinity;
      const flat = Math.hypot(vx, vz);
      if (k * flat > far) k = far / flat;
      return [goal.x + goal.r * dx + vx * k, goal.z + goal.r * dz + vz * k];
    }
    // The follow camera shortens its arm before a wall. Looking at fixed directions around
    // the current one makes the arm start to shorten before the corner arrives.
    function openArm({ x, y, z, yaw, pitch, r }) {
      const f = map.at(y - 1),
        step = 0.07,
        max = Math.max(0.5, r);
      const ray = (a, b) => map.sight(f, x, y, z, ...direction(a, b), max, 0.16);
      let best = ray(yaw, pitch);
      const across = Math.round(yaw / step),
        along = Math.round(pitch / step);
      for (let k = -11; k <= 11; k++) {
        const a = (across + k) * step;
        best = Math.min(best, ray(a, pitch) + Math.abs(a - yaw) * 6);
      }
      for (let k = -5; k <= 5; k++) {
        const b = (along + k) * step;
        best = Math.min(best, ray(yaw, b) + Math.abs(b - pitch) * 6);
      }
      return Math.max(0.35, best);
    }

    const poseOf = (c) => ({ x: c.x.x, y: c.y.x, z: c.z.x, yaw: c.yaw.x, pitch: c.pitch.x, r: c.r.x });

    function drive(dt) {
      const on = (...c) => c.some((k) => keys.has(k)),
        axis = (a, b) => (on(...a) ? 1 : 0) - (on(...b) ? 1 : 0);
      const side = axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]),
        ahead = axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]),
        turn = axis(["KeyE"], ["KeyQ"]),
        zoom = axis(["Minus", "NumpadSubtract"], ["Equal", "NumpadAdd"]);
      const fast = on("ShiftLeft", "ShiftRight");
      if (mode === "cinema") return;
      if (zoom) {
        api.zoom(Math.exp(zoom * 1.3 * dt));
        time = 0.15;
      }
      if (mode === "eyes") {
        const h = turn || side;
        if (h || ahead) {
          look.gy = clamp(look.gy - h * 1.5 * dt, -1.95, 1.95);
          look.gp = clamp(look.gp - ahead * 0.9 * dt, -1, 1);
          look.idle = 0;
        }
        return;
      }
      if (turn) {
        stir();
        grab();
        goal.yaw += (mode === "walk" ? -1.9 : 1.3) * turn * dt;
        time = 0.15;
        bound();
      }
      if (mode === "walk") return stroll(side, ahead, fast, dt);
      if (!side && !ahead) return;
      stir();
      if (mode === "follow") release();
      grab();
      const v = (goal.r * 0.55 + 2) * (fast ? 2.2 : 1) * dt,
        n = 1 / Math.hypot(side, ahead);
      goal.x += (Math.cos(goal.yaw) * side - Math.sin(goal.yaw) * ahead) * v * n;
      goal.z += (-Math.sin(goal.yaw) * side - Math.cos(goal.yaw) * ahead) * v * n;
      time = 0.15;
    }

    // --- On foot --------------------------------------------------------------------------
    function stroll(side, ahead, fast, dt) {
      if (lift) {
        lift.t += dt;
        const u = Math.min(1, lift.t / lift.time);
        body.y = mix(lift.from, lift.to.y, ease(u));
        body.vx = body.vz = 0;
        if (u >= 1) {
          body.f = lift.to;
          lift = null;
          say("floor", { storey: body.f.id });
        }
        return;
      }
      let wx = 0,
        wz = 0;
      if (side || ahead) {
        auto = null;
        stir();
        const n = (fast ? o.sprint : o.stride) / Math.hypot(side, ahead);
        wx = (Math.cos(goal.yaw) * side - Math.sin(goal.yaw) * ahead) * n;
        wz = (-Math.sin(goal.yaw) * side - Math.cos(goal.yaw) * ahead) * n;
      } else if (auto) {
        const dx = auto.x - body.x,
          dz = auto.z - body.z,
          d = Math.hypot(dx, dz);
        auto.wait = Math.hypot(body.vx, body.vz) < 0.15 ? auto.wait + dt : 0;
        if (d < 0.12 || auto.wait > 0.5) auto = null;
        else {
          // Slows down in time to stop at the point.
          const v = Math.min(2.6, Math.sqrt(2 * 3 * d));
          wx = (dx / d) * v;
          wz = (dz / d) * v;
        }
      }
      // Exact exponential approach: same speed curve at any frame rate.
      const k = Math.exp(-dt / 0.11),
        mx = wx * dt + (body.vx - wx) * 0.11 * (1 - k),
        mz = wz * dt + (body.vz - wz) * 0.11 * (1 - k);
      body.vx = wx + (body.vx - wx) * k;
      body.vz = wz + (body.vz - wz) * k;
      const n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.07)),
        x0 = body.x,
        z0 = body.z;
      for (let i = 0; i < n; i++) {
        const q = map.slide(body.f, body.x + mx / n, body.z + mz / n, o.body);
        // A corner with no way out: stay.
        if (!q || Math.hypot(q[0] - body.x, q[1] - body.z) > 0.3) break;
        [body.x, body.z] = q;
        storeys();
      }
      if (n && dt > 0 && (mx || mz)) {
        // Against a wall the speed dies, so letting go does not slide.
        const got = Math.hypot(body.x - x0, body.z - z0) / Math.hypot(mx, mz);
        if (got < 0.98) {
          body.vx *= got;
          body.vz *= got;
        }
      }
      body.y = map.heightOf(body.f, body.x, body.z);
    }
    // Steps on and off a flight of stairs by its ends.
    function storeys() {
      if (body.f.ramp) {
        const [, lz] = along(body.f.ramp, body.x, body.z);
        if (lz < -body.f.ramp.d / 2) body.f = body.f.lo;
        else if (lz > body.f.ramp.d / 2) body.f = body.f.hi;
        else return;
        say("floor", { storey: body.f.id });
        return;
      }
      for (const s of map.steps) {
        if (s.lo !== body.f && s.hi !== body.f) continue;
        const [lx, lz] = along(s.ramp, body.x, body.z);
        if (Math.abs(lx) < s.ramp.w / 2 && Math.abs(lz) < s.ramp.d / 2) {
          body.f = s;
          return;
        }
      }
    }
    // On the lift it rides. Anywhere else it goes to the same place on the other storey.
    function walkStorey(up) {
      if (lift) return;
      const here = body.f.ramp ? body.f.lo : body.f,
        to = map.list[map.list.indexOf(here) + (up ? 1 : -1)];
      if (!to) return;
      const shaft = o.lifts.find(
        (l) => Math.hypot(l.x - body.x, l.z - body.z) < (l.r ?? 1.1) && l.floors.includes(here.id) && l.floors.includes(to.id),
      );
      auto = null;
      if (shaft) {
        lift = { from: body.y, to, t: 0, time: 1.4 + 0.42 * Math.abs(to.y - here.y) };
        return;
      }
      const [x, z] = map.nearest(to, body.x, body.z, o.body);
      Object.assign(body, { f: to, x, z, y: to.y, vx: 0, vz: 0 });
      depart();
      say("floor", { storey: to.id });
    }
    api.goTo = (p) => {
      if (mode !== "walk" || lift) return;
      stir();
      auto = { x: p.x, z: p.z, wait: 0 };
    };

    // --- Cinema ---------------------------------------------------------------------------
    function frameOf(shot, u) {
      const e = u * u * (3 - 2 * u),
        to = { ...shot.from, ...shot.to };
      for (const k of KEYS) {
        if (k === "fov") now.fov.x = goal.fov = shot.fov ?? home.fov;
        else now[k].x = goal[k] = mix(shot.from[k], to[k], e) * (k === "r" ? wide() : 1);
        now[k].v = 0;
      }
      floor = shot.floor ? map.by.get(shot.floor) : null;
    }
    function project(dt) {
      reel.t += dt;
      if (reel.k < 0) {
        fade = Math.min(1, fade + dt / 0.35);
        if (fade < 1) return;
        reel.k = 0;
        reel.t = 0;
        say("shot", { title: reel.shots[0].title });
      }
      let shot = reel.shots[reel.k];
      while (reel.t >= shot.time) {
        reel.t -= shot.time;
        fade = 1;
        reel.k++;
        if (reel.k >= reel.shots.length) {
          if (!reel.loop) {
            const end = reel.end;
            reel = null;
            api.home();
            end?.();
            return;
          }
          reel.k = 0;
        }
        shot = reel.shots[reel.k];
        say("shot", { title: shot.title });
      }
      frameOf(shot, reel.t / shot.time);
      const dip = 0.4;
      fade = clamp(1 - Math.min(reel.t, shot.time - reel.t) / dip, 0, 1);
      fade *= fade;
    }

    // --- One frame ------------------------------------------------------------------------
    function step(dt) {
      dt = clamp(dt || 0, 0, 0.1);
      if (!dt) return api;
      rest = holding ? 0 : rest + dt;
      if (mode === "cinema") project(dt);
      else if (!flight?.cut) fade = Math.max(0, fade - dt / 0.4);
      if (mode !== "cinema") {
        drive(dt);
        coast(dt);
        leash(dt);
        aim(dt);
        if (flight) glide(dt);
        else {
          // Inside a head or walking, the point itself is already smooth.
          const t = inner() ? 0.05 : mode === "follow" ? Math.max(0.16, time) : time;
          for (const k of KEYS) {
            const own = k === "yaw" || k === "pitch" ? (inner() ? 0.05 : time) : k === "r" || k === "fov" ? time : t;
            spring(now[k], goal[k], own, dt);
          }
          time = mix(0.22, time, Math.exp(-dt / 0.35));
        }
      }
      // Arm of the follow camera.
      let r = Math.max(0, now.r.x);
      if (flight) Object.assign(arm, { x: r, v: 0 });
      else if (mode === "follow") {
        const open = openArm(poseOf(now)),
          want = Math.min(open, r);
        if (arm.x > want) {
          arm.x = want;
          arm.v = 0;
        } else spring(arm, want, 0.4, dt);
        if (arm.x > open) arm.x = open;
        r = Math.min(r, arm.x);
      }
      const [dx, dy, dz] = direction(now.yaw.x, now.pitch.x);
      Object.assign(out, { x: now.x.x + dx * r, y: now.y.x + dy * r, z: now.z.x + dz * r, r });
      // Height where the house is cut open. Inside it there is no cut: ceilings stay.
      spring(cut, ceiling(), 0.4, dt);
      spring(lens.shift, inner() || mode === "cinema" ? 0 : lens.shiftTo, 0.3, dt);
      return api;
    }
    function ceiling() {
      if (inner() && flight) {
        // Falling into a head: that storey stays open until the camera is under its ceiling.
        const f = map.at(goal.y - 1.3);
        return out.y > f.y + f.height - 0.2 ? f.y + f.height : sky;
      }
      if (floor && !inner()) return floor.y + floor.height;
      if (mode !== "orbit") return sky;
      // Whole house: from above without the roof, from the side with it.
      roofless = goal.pitch > (roofless ? 0.36 : 0.44);
      return roofless ? top.y + top.height : sky;
    }
    // What the hand left moving.
    function coast(dt) {
      const k = Math.exp(-dt / 0.2),
        run = 0.2 * (1 - k);
      if (Math.abs(spin.yaw) + Math.abs(spin.pitch) + Math.abs(spin.x) + Math.abs(spin.z) > 1e-4) {
        if (mode === "eyes") {
          look.gy = clamp(look.gy + spin.yaw * run, -1.95, 1.95);
        } else {
          goal.yaw += spin.yaw * run;
          goal.pitch += spin.pitch * run;
          if (mode === "orbit") {
            goal.x += spin.x * run;
            goal.z += spin.z * run;
          }
          bound();
        }
        for (const n in spin) spin[n] *= k;
      }
      if (o.drift && mode === "orbit" && place.kind === "home" && !flight && rest > o.drift && !o.calm)
        goal.yaw += 0.022 * clamp((rest - o.drift) / 6, 0, 1) * dt;
    }
    api.fling = (yaw, pitch, x = 0, z = 0) => {
      if (mode === "cinema") return;
      spin.yaw = clamp(yaw, -5, 5);
      spin.pitch = clamp(pitch, -3, 3);
      spin.x = clamp(x, -90, 90);
      spin.z = clamp(z, -90, 90);
    };
    // Where agents and the walker are now.
    function aim(dt) {
      if (mode === "follow") {
        const a = o.agent(agent);
        if (!a) return api.home();
        const f = map.at(a.y);
        if (f !== floor) {
          floor = f;
          say("floor", { storey: f.id });
        }
        // The spring trails by speed times its delay, so the point runs ahead by as much.
        const v = follower(a, dt);
        const lag = flight ? 0 : Math.max(0.16, time);
        goal.x = a.x + v.x * lag;
        goal.z = a.z + v.z * lag;
        goal.y = a.y + (a.seated ? 1.05 : 1.25);
      } else if (mode === "eyes") {
        const a = o.agent(agent);
        if (!a) return api.home();
        const e = a.eye || { x: a.x, y: a.y + (a.seated ? 1.2 : 1.6), z: a.z };
        look.idle += dt;
        if (look.idle > 2.4) {
          // Nobody touching: the gaze goes back to where the agent is looking.
          const k = Math.exp(-dt / 0.55);
          look.gy *= k;
          look.gp *= k;
        }
        spring(look.yaw, look.gy, 0.09, dt);
        spring(look.pitch, look.gp, 0.09, dt);
        look.base = mix(look.base, near(look.base, a.yaw + PI), 1 - Math.exp(-dt / 0.12));
        goal.x = e.x;
        goal.z = e.z;
        goal.y = e.y;
        goal.yaw = look.base + look.yaw.x;
        goal.pitch = clamp((a.gaze ?? 0.07) + look.pitch.x, -1.3, 1.3);
        goal.r = 0;
      } else if (mode === "walk") {
        goal.x = body.x;
        goal.z = body.z;
        goal.y = body.y + o.tall;
        goal.r = 0;
      }
    }
    const seen = { id: null, x: 0, z: 0, v: { x: 0, z: 0 } };
    function follower(a, dt) {
      if (seen.id === agent) {
        const k = 1 - Math.exp(-dt / 0.15),
          vx = clamp((a.x - seen.x) / dt, -6, 6),
          vz = clamp((a.z - seen.z) / dt, -6, 6);
        seen.v.x += (vx - seen.v.x) * k;
        seen.v.z += (vz - seen.v.z) * k;
      } else seen.v = { x: 0, z: 0 };
      Object.assign(seen, { id: agent, x: a.x, z: a.z });
      return seen.v;
    }
    // Follows the arc towards a goal that may itself be moving.
    function glide(dt) {
      const { from, speed } = flight;
      // The end point may be changed by the hand along the way. It is followed softly.
      flight.end ??= Object.fromEntries(KEYS.map((k) => [k, { x: goal[k], v: 0 }]));
      for (const k of KEYS) spring(flight.end[k], goal[k], 0.12, dt);
      const end = Object.fromEntries(KEYS.map((k) => [k, flight.end[k].x]));
      // Near a wall the flight already ends at the distance that fits.
      if (mode === "follow") {
        const open = Math.min(end.r, openArm(end));
        end.r = flight.open ? spring(flight.open, open, 0.15, dt) : (flight.open = { x: open, v: 0 }).x;
      }
      const w0 = from.r + 0.7,
        d = [end.x - from.x, end.y - from.y, end.z - from.z],
        w1 = Math.max(0, end.r) + 0.7,
        arc = travel(Math.hypot(...d), w0, w1);
      flight.time ??= clamp(0.62 + 0.42 * arc.length + 0.16 * Math.abs(wrap(end.yaw - from.yaw)), 0.75, 2.3);
      flight.t += dt;
      const before = {};
      for (const k of KEYS) before[k] = now[k].x;
      if (flight.cut) {
        // Reduced motion: dark for an instant, already there when it clears.
        const u = flight.t / 0.36;
        fade = u < 0.5 ? u * 2 : Math.max(0, 2 - u * 2);
        if (u >= 0.5)
          for (const k of KEYS) {
            now[k].x = goal[k];
            now[k].v = 0;
          }
        if (u >= 1) land();
        return;
      }
      const u = Math.min(1, flight.t / flight.time),
        e = ease(u),
        drift = 0.14 * (1 - Math.exp(-flight.t / 0.14)),
        [along, w] = arc.at(e);
      // The old speed fades while the arc takes over, so departures have no jerk.
      const old = (k) => speed[k] * drift * (1 - e);
      now.x.x = from.x + d[0] * along + old("x");
      now.y.x = from.y + d[1] * along + old("y");
      now.z.x = from.z + d[2] * along + old("z");
      now.r.x = Math.max(0, w - 0.7 + old("r"));
      now.yaw.x = mix(from.yaw, end.yaw, e) + old("yaw");
      now.pitch.x = clamp(mix(from.pitch, end.pitch, e) + old("pitch"), -1.35, PI / 2);
      now.fov.x = mix(from.fov, end.fov, e) + old("fov");
      for (const k of KEYS) now[k].v = (now[k].x - before[k]) / dt;
      if (u >= 1) land();
    }

    let shown = "";
    function apply(cam) {
      const v = api.view;
      cam.rotation.order = "YXZ";
      cam.position.set(v.x, v.y, v.z);
      cam.rotation.set(-v.pitch, v.yaw, 0);
      const s = lens.shift.x,
        key = [v.fov.toFixed(3), v.near.toFixed(3), lens.w, lens.h, s.toFixed(4)].join();
      if (key === shown) return;
      shown = key;
      cam.fov = v.fov;
      cam.near = v.near;
      cam.aspect = lens.w / lens.h;
      if (Math.abs(s) > 1e-3) cam.setViewOffset(lens.w, lens.h, (s * lens.w) / 2, 0, lens.w, lens.h);
      else cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }
    return api;
  }

  // --- Mouse, touchpad, touch and keyboard --------------------------------------------------
  // drag: turn · right button, middle button or Shift + drag: move · wheel or two fingers: zoom
  // at the pointer · two fingers sideways: turn · pinch: zoom · double click: fly there
  function attach(nav, canvas, target, o, state, over = []) {
    const win = target || (typeof window !== "undefined" ? window : canvas),
      doc = win.document,
      off = [];
    const listen = (t, type, f, opt) => {
      t.addEventListener(type, f, opt);
      off.push(() => t.removeEventListener(type, f, opt));
    };
    let box = { left: 0, top: 0, width: 1, height: 1 };
    const measure = () => {
      const seen = canvas.getBoundingClientRect();
      if (!seen.width || !seen.height) return;
      box = seen;
      nav.resize(box.width, box.height);
    };
    const at = (x, y) => [((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2];
    const held = new Map();
    let moved = 0,
      began = 0,
      trail = [],
      gesture = { at: -1e9, axis: null },
      stair = -1e9,
      space = false;
    const pans = (e) => e.shiftKey || space || (e.buttons & 6) !== 0;
    // The secondary button belongs to the scene, so the browser and its mouse gestures never see it.
    const swallow = (e) => {
      if (e.type !== "contextmenu" && e.button !== 2 && !(e.buttons & 2)) return;
      e.preventDefault();
      e.stopPropagation?.();
    };
    const press = (e) => {
      swallow(e);
      nav.touch(e.timeStamp);
      try {
        canvas.setPointerCapture?.(e.pointerId);
      } catch {
        return; // The pointer is already gone.
      }
      canvas.focus?.({ preventScroll: true });
      if (e.button === 1) e.preventDefault();
      if (!held.size) {
        measure();
        // Only the main button clicks. The others never do, even without moving.
        moved = e.button === 0 ? 0 : 100;
        began = e.timeStamp;
      } else moved = 100;
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      trail = [];
      nav.hold(true);
      nav.fling(0, 0);
    };
    listen(canvas, "pointerdown", press);
    listen(canvas, "pointermove", (e) => {
      const last = held.get(e.pointerId);
      if (!last) {
        if (e.pointerType !== "touch") o.on({ type: "hover", at: at(e.clientX, e.clientY) });
        return;
      }
      // The button was let go where this page could not see it.
      if (e.pointerType === "mouse" && !e.buttons) return drop(e, true);
      swallow(e);
      nav.touch(e.timeStamp);
      const dx = e.clientX - last.x,
        dy = e.clientY - last.y;
      if (!dx && !dy) return;
      moved += Math.hypot(dx, dy);
      if (held.size === 1) {
        // Below a few pixels it may still be a click.
        if (moved < 4) return;
        const pan = pans(e);
        if (pan) nav.pan(...at(last.x, last.y), ...at(e.clientX, e.clientY));
        else nav.turn(dx, dy);
        trail.push({ t: e.timeStamp, dx, dy, pan });
        while (trail.length && e.timeStamp - trail[0].t > 90) trail.shift();
      } else if (held.size === 2) {
        const other = [...held.entries()].find(([id]) => id !== e.pointerId)[1],
          gap = (p) => Math.max(8, Math.hypot(p.x - other.x, p.y - other.y)),
          here = { x: e.clientX, y: e.clientY },
          mid = (p) => at((p.x + other.x) / 2, (p.y + other.y) / 2);
        nav.pan(...mid(last), ...mid(here));
        nav.zoom(gap(last) / gap(here), ...mid(here));
      }
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const drop = (e, lost) => {
      if (!held.delete(e.pointerId) || held.size) return;
      nav.hold(false);
      if (!lost && moved < 5 && e.timeStamp - began < 450 && e.button === 0) {
        const p = at(e.clientX, e.clientY),
          hit = o.pick(...p, "click");
        if (hit?.agent) nav.follow(hit.agent);
        else if (hit?.point && state().mode === "walk") nav.goTo(hit.point);
        o.on({ type: "click", at: p, hit });
        return;
      }
      const t = trail.length > 2 ? (trail.at(-1).t - trail[0].t) / 1000 : 0;
      if (lost || t < 0.012 || e.timeStamp - trail.at(-1).t > 60) return;
      const sum = trail.slice(1).reduce((s, q) => [s[0] + q.dx, s[1] + q.dy], [0, 0]).map((v) => v / t);
      // The same rates as nav.turn and nav.pan, kept for a moment after letting go.
      const h = box.height;
      if (!trail.at(-1).pan) {
        const s = state().inner ? -0.35 : 1;
        nav.fling((-sum[0] * 1.5 * PI * s) / h, state().inner ? 0 : (sum[1] * 1.5 * PI) / h);
      } else {
        const { goal, onFloor } = nav._,
          [x0, z0] = onFloor(0, 0),
          [x1, z1] = onFloor((sum[0] / box.width) * 0.02, (-sum[1] / h) * 0.02);
        if (goal.r) nav.fling(0, 0, (x0 - x1) * 100, (z0 - z1) * 100);
      }
    };
    listen(canvas, "pointerup", (e) => (swallow(e), drop(e, false)));
    for (const type of ["pointercancel", "lostpointercapture"]) listen(canvas, type, (e) => drop(e, true));
    for (const type of ["contextmenu", "auxclick", "mousedown", "mousemove", "mouseup", "dragstart"])
      listen(canvas, type, swallow, { passive: false });
    for (const layer of over) {
      listen(layer, "contextmenu", swallow);
      listen(layer, "pointerdown", (e) => e.button === 2 && press(e));
    }
    listen(canvas, "dblclick", (e) => {
      const hit = o.pick(...at(e.clientX, e.clientY), "double");
      if (!hit) return;
      if (hit.agent) nav.eyes(hit.agent);
      else if (state().mode === "walk") hit.point && nav.goTo(hit.point);
      else if (hit.room && nav._.goal.r > 30) nav.room(hit.room);
      else if (hit.point) nav.fly(hit.point);
    });
    listen(
      canvas,
      "wheel",
      (e) => {
        e.preventDefault();
        nav.touch(e.timeStamp);
        // Lines and pages become pixels, as some browsers count wheel turns in lines.
        const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1,
          dx = clamp(e.deltaX * unit, -240, 240),
          dy = clamp(e.deltaY * unit, -240, 240);
        const p = at(e.clientX, e.clientY);
        if (e.altKey) {
          if (dy && e.timeStamp - stair > 380) {
            stair = e.timeStamp;
            nav.level(dy < 0);
          }
          return;
        }
        // A pinch arrives as a wheel with Ctrl and very small numbers.
        if (e.ctrlKey) return nav.zoom(Math.exp(clamp(dy, -28, 28) * 0.0125), ...p);
        if (e.shiftKey) return nav.pan(...p, p[0] - (2 * dx) / box.width, p[1] + (2 * dy) / box.height);
        // One gesture is either sideways or up and down, never a mixture.
        if (e.timeStamp - gesture.at > 170 || !gesture.axis)
          gesture.axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? "side" : "depth";
        gesture.at = e.timeStamp;
        if (gesture.axis === "side") nav.turn(-dx * 0.8, 0);
        else if (dy) nav.zoom(Math.exp(dy * 0.00139), ...p);
      },
      { passive: false },
    );
    const typing = (e) =>
      /^(input|textarea|select|option)$/i.test(e.target?.tagName || "") || e.target?.isContentEditable || !!doc?.querySelector?.("dialog[open]");
    const HOLD = /^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Minus|Equal|Numpad(Add|Subtract))$/;
    listen(win, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      nav.touch(e.timeStamp);
      if (e.code === "Space" && (!e.target || e.target === canvas || e.target === doc?.body)) {
        space = true;
        e.preventDefault();
        return;
      }
      if (HOLD.test(e.code)) {
        nav.key(e.code, true);
        if (/^Arrow/.test(e.code)) e.preventDefault();
        return;
      }
      if (e.repeat) return;
      const { mode, agent } = state();
      const act = {
        Escape: () => nav.back(),
        KeyH: () => nav.home(),
        Digit0: () => nav.home(),
        Home: () => nav.home(),
        PageUp: () => nav.level(true),
        PageDown: () => nav.level(false),
        KeyR: () => nav.level(true),
        KeyF: () => nav.level(false),
        KeyP: () => nav.top(),
        KeyC: () => (mode === "walk" ? nav.back() : nav.walk()),
        KeyO: () => (mode === "eyes" ? nav.follow(agent) : agent && nav.eyes(agent)),
      }[e.code];
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (n && nav.map.list[n[1] - 1]) nav.floor(nav.map.list[n[1] - 1].id);
      else if (act) act();
      else if (e.key === "?") o.on({ type: "help" });
      else return;
      e.preventDefault();
    });
    listen(win, "keyup", (e) => {
      if (e.code === "Space") space = false;
      nav.key(e.code, false);
    });
    // Losing the window with a key down must not leave the camera running.
    const drain = () => {
      for (const c of "WASDQE") nav.key("Key" + c, false);
      for (const c of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "Minus", "Equal", "NumpadAdd", "NumpadSubtract"])
        nav.key(c, false);
      space = false;
      held.clear();
      nav.hold(false);
    };
    listen(win, "blur", drain);
    nav.release = drain;
    if (doc?.addEventListener) listen(doc, "visibilitychange", () => doc.hidden && drain());
    listen(win, "resize", measure);
    measure();
    return () => off.forEach((f) => f());
  }

  // Turns the film list of villa.js into shots:
  // [start, title, x, y, z, distance, yaw from, yaw to, elevation, hide the upper floor]
  function film(list, duration, floorOf = () => null) {
    return list.map(([start, title, x, y, z, r, from, to, pitch], i) => ({
      title,
      time: (list[i + 1]?.[0] ?? duration) - start,
      floor: floorOf(list[i], i),
      from: { x, y, z, r: r * 1.095, yaw: from, pitch },
      to: { r, yaw: to },
    }));
  }
  return { create, plan, along, climbed, spring, travel, film, near, wrap };
});
