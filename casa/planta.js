// Reads the plan of the house (S/relatorios/planta.json) into what the camera and the people need:
//   const p = Planta.read(json);
//   const nav = Navegacao.create({ floors: p.floors, ramps: p.ramps, lifts: p.lifts, rooms: p.rooms, home: p.home, ... });
//   const loco = Locomocao.create(p.walk);
// Both share the same doors, so a door opened by an agent is open for the visitor too.
const Planta = (() => {
  const Nav = typeof Navegacao !== "undefined" ? Navegacao : require("./camera.js");
  const RAD = Math.PI / 180,
    PI = Math.PI;
  const polar = (r, t, cx = 0, cz = 0) => [cx + r * Math.sin(t), cz + r * Math.cos(t)];
  // A wall piece from a to b.
  const piece = (x0, z0, x1, z1, thick, y0, y1, more) => ({
    x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.hypot(x1 - x0, z1 - z0), d: thick, yaw: Math.atan2(-(z1 - z0), x1 - x0), y0, y1, ...more,
  });
  // What is left of a segment after taking away the openings.
  function cutBy(seg, gaps) {
    const [x0, z0, x1, z1] = seg,
      L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 1e-3) return [];
    let parts = [[0, L]];
    for (const g of gaps) {
      const t = ((g.x - x0) * (x1 - x0) + (g.z - z0) * (z1 - z0)) / L,
        off = Math.hypot(x0 + ((x1 - x0) * t) / L - g.x, z0 + ((z1 - z0) * t) / L - g.z),
        half = g.larg / 2;
      if (off >= half) continue;
      const h = Math.sqrt(half * half - off * off);
      parts = parts.flatMap(([a, b]) => [[a, Math.min(b, t - h)], [Math.max(a, t + h), b]].filter(([p, q]) => q - p > 0.02));
    }
    return parts.map(([a, b]) => [x0 + ((x1 - x0) * a) / L, z0 + ((z1 - z0) * a) / L, x0 + ((x1 - x0) * b) / L, z0 + ((z1 - z0) * b) / L]);
  }
  const arcs = (r, t0, t1, cx = 0, cz = 0, step = 6) => {
    const n = Math.max(1, Math.ceil((t1 - t0) / step));
    return Array.from({ length: n }, (_, k) => [
      ...polar(r, (t0 + ((t1 - t0) * k) / n) * RAD, cx, cz),
      ...polar(r, (t0 + ((t1 - t0) * (k + 1)) / n) * RAD, cx, cz),
    ]);
  };
  const inGap = (gaps, t) => gaps.some(([a, b]) => ((((t - a) % 360) + 360) % 360) < b - a);

  // --- Free floor in squares of 20 cm, to find a way around furniture -----------------------
  const CELL = 0.2;
  function squares(f, map, rad) {
    const xs = f.outline.map((p) => p[0]),
      zs = f.outline.map((p) => p[1]),
      x0 = Math.min(...xs), z0 = Math.min(...zs),
      w = Math.ceil((Math.max(...xs) - x0) / CELL) + 1,
      h = Math.ceil((Math.max(...zs) - z0) / CELL) + 1,
      full = new Uint8Array(w * h); // 0 free, 1 taken
    const bare = { ...f, solids: [] };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!map.free(bare, x0 + i * CELL, z0 + j * CELL, rad)) full[j * w + i] = 1;
    for (const s of f.solids) {
      if (s.door) continue;
      const far = (s.r || Math.hypot(s.w, s.d) / 2) + rad,
        one = { holes: [], solids: [s] };
      for (let j = Math.max(0, Math.floor((s.z - far - z0) / CELL)); j <= Math.min(h - 1, (s.z + far - z0) / CELL); j++)
        for (let i = Math.max(0, Math.floor((s.x - far - x0) / CELL)); i <= Math.min(w - 1, (s.x + far - x0) / CELL); i++)
          if (!full[j * w + i] && !map.free(one, x0 + i * CELL, z0 + j * CELL, rad)) full[j * w + i] = 1;
    }
    return { x0, z0, w, h, full };
  }
  const cellOf = (g, x, z) => [Math.round((x - g.x0) / CELL), Math.round((z - g.z0) / CELL)];
  const pointOf = (g, k) => [g.x0 + (k % g.w) * CELL, g.z0 + Math.floor(k / g.w) * CELL];
  // The nearest free square, up to 3 m away.
  function freeNear(g, x, z, most = 3) {
    const [ci, cj] = cellOf(g, x, z);
    let best = null;
    const n = Math.ceil(most / CELL);
    for (let j = Math.max(0, cj - n); j <= Math.min(g.h - 1, cj + n); j++)
      for (let i = Math.max(0, ci - n); i <= Math.min(g.w - 1, ci + n); i++) {
        if (g.full[j * g.w + i]) continue;
        const d = Math.hypot(i - ci, j - cj);
        if (d <= n && (!best || d < best.d)) best = { d, k: j * g.w + i };
      }
    return best?.k ?? null;
  }
  // Shortest way between two squares, keeping away from the walls where there is room.
  function walkway(g, wide, from, to) {
    const cost = new Map([[from, 0]]),
      prev = new Map(),
      heap = [[0, from]],
      [ti, tj] = [to % g.w, Math.floor(to / g.w)];
    const put = (e) => {
      let i = heap.push(e) - 1;
      for (let p; i && heap[(p = (i - 1) >> 1)][0] > e[0]; i = p) heap[i] = heap[p];
      heap[i] = e;
    };
    const take = () => {
      const top = heap[0],
        e = heap.pop();
      if (heap.length) {
        let i = 0;
        for (let c; (c = 2 * i + 1) < heap.length; i = c) {
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= e[0]) break;
          heap[i] = heap[c];
        }
        heap[i] = e;
      }
      return top;
    };
    while (heap.length) {
      const [, k] = take();
      if (k === to) {
        const way = [k];
        while (prev.has(way[0])) way.unshift(prev.get(way[0]));
        return way;
      }
      const i = k % g.w, j = Math.floor(k / g.w), c = cost.get(k);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const a = i + di, b = j + dj;
          if ((!di && !dj) || a < 0 || b < 0 || a >= g.w || b >= g.h) continue;
          const q = b * g.w + a;
          if (g.full[q] || (di && dj && (g.full[j * g.w + a] || g.full[b * g.w + i]))) continue;
          const next = c + Math.hypot(di, dj) * (wide.full[q] ? 2.2 : 1);
          if (next < (cost.get(q) ?? Infinity)) {
            cost.set(q, next);
            prev.set(q, k);
            put([next + Math.hypot(a - ti, b - tj), q]);
          }
        }
    }
    return null;
  }

  function read(d, options = {}) {
    const o = { furniture: true, ...options };
    // Keys such as "1" come before "S" in JavaScript, so the order comes from the height.
    const levels = Object.entries(d.niveis).map(([id, n]) => ({ id, ...n })).sort((a, b) => a.y - b.y);
    const fita = d.escada_fita,
      glass = d.elevadores.find((l) => l.id === "panoramico"),
      cargo = d.elevadores.find((l) => l.id === "servico"),
      stage = d.comando_ultron.estrado;
    // The round platform that takes Ultron from the Arsenal up to the Comando and to his stage.
    // It stands behind the stage, whose back is cut straight for it.
    const base = levels.find((l) => l.id === "T"),
      disc = d.casca?.plataforma_ultron || null,
      hall = d.grafo.nos["T:comando"] || { x: 0, z: 0 },
      front = Math.atan2(hall.x - stage.x, hall.z - stage.z),
      // How far behind the middle of the stage its floor goes.
      behind = disc?.portao ? Math.hypot(disc.portao.centro[0] - stage.x, disc.portao.centro[1] - stage.z) : stage.r,
      platform = disc && {
        x: disc.x, z: disc.z, r: disc.diam / 2, course: disc.curso_s || 6, lift: null,
        stops: disc.paradas.map((s) => ({ id: s.id, y: s.y, node: "plataforma:" + s.id, top: Math.abs(s.y - base.y - stage.h) < 0.05 })),
      };
    const doors = [],
      rooms = [];

    // --- Stairs around the atrium ------------------------------------------------------------
    const ramps = fita.lances.map((l) => ({
      id: "fita " + l.de + "-" + l.para,
      x: fita.centro[0], z: fita.centro[1], w: fita.largura,
      arc: { r: fita.linha_de_passo, t0: l.t0 * RAD, t1: l.t1 * RAD },
      rest: l.tm0 ? [(l.tm0 - l.t0) / (l.t1 - l.t0), (l.tm1 - l.t0) / (l.t1 - l.t0)] : undefined,
      from: l.de, to: l.para,
    }));

    // --- Storeys -------------------------------------------------------------------------------
    const floors = levels.map((n) => {
      const solids = [];
      for (const c of n.pilares) solids.push({ x: c.x, z: c.z, r: c.diam / 2 });
      for (const w of n.paredes) {
        if (/aberto$/.test(w.tipo)) continue;
        const gaps = n.aberturas.filter((a) => a.parede === w.id),
          low = /guarda/.test(w.tipo);
        for (const s of w.segs || [])
          for (const p of cutBy(s, gaps)) solids.push(piece(...p, w.esp || 0.15, 0, low ? 1.1 : w.h || n.pe_direito, { glass: /vidro/.test(w.tipo) }));
      }
      for (const g of n.guarda_corpos || []) {
        const [cx, cz] = g.centro || [0, 0];
        for (const s of arcs(g.r, g.t0, g.t1, cx, cz, 5)) {
          const mid = Math.atan2((s[0] + s[2]) / 2 - cx, (s[1] + s[3]) / 2 - cz) / RAD;
          if (!inGap(g.vaos || [], mid)) solids.push(piece(...s, 0.06, 0, g.h || 1.1, { clear: true }));
        }
      }
      // The stage in strips, with its straight back.
      if (n === base) {
        const R = (stage.r + stage.raio_base) / 2,
          N = 10,
          deep = (R + Math.min(behind, R)) / N;
        for (let k = 0; k < N; k++) {
          const at = R - (k + 0.5) * deep; // towards the steps
          solids.push({ x: stage.x + at * Math.sin(front), z: stage.z + at * Math.cos(front), w: 2 * Math.sqrt(R * R - at * at), d: deep, yaw: front, y0: 0, y1: stage.h });
        }
      }
      // Nobody walks into the shaft of the platform while the disc is elsewhere. At the Comando an
      // iris closes the floor when the disc is down in the Arsenal.
      if (platform && platform.stops.some((s) => Math.abs(s.y - n.y) < 0.05))
        solids.push({
          x: platform.x, z: platform.z, r: platform.r + 0.03, y0: 0, y1: stage.h, clear: true, door: platform,
          open: () => !platform.lift || Math.abs(platform.lift.y - n.y) < 0.02 || (n === base && platform.lift.y < n.y - 1),
        });
      if (o.furniture)
        for (const c of n.comodos)
          for (const m of [...(c.moveis || []), ...(c.subambientes || []).flatMap((s) => s.pecas || [])]) {
            const [w, h, deep] = m.dim || [];
            if (!(w > 0.05 && deep > 0.05) || (m.y || 0) > 1.7 || (m.y || 0) + h < 0.36) continue;
            solids.push({ x: m.x, z: m.z, w, d: deep, yaw: (m.yaw || 0) * RAD, y0: m.y || 0, y1: (m.y || 0) + h, item: m.peca });
          }
      for (const a of n.aberturas) {
        if (/^vão$|elevador/.test(a.tipo)) continue;
        const door = {
          id: a.id, floor: n.id, kind: a.tipo, emergency: !!a.emergencia,
          x: a.x, z: a.z, y: n.y, yaw: a.yaw * RAD, w: a.larg, h: a.alt, open: 0,
        };
        doors.push(door);
        solids.push({ x: a.x, z: a.z, w: a.larg, d: 0.08, yaw: door.yaw, y0: 0, y1: a.alt, door, open: () => door.open > 0.7 });
      }
      // The atrium is a hole, except for the landings of the stairs and the lift.
      const holes = [];
      if (n.laje.vazio) {
        const { x, z, r } = n.laje.vazio,
          keep = [];
        for (const l of fita.lances) {
          if (l.para === n.id) keep.push([l.t1 - 6, l.t1 + fita.patamar_de_chegada_graus + (l === fita.lances.at(-1) ? 0 : 6), fita.r_interno - 0.32]);
        }
        const half = (glass.r / Math.hypot(glass.x, glass.z)) / RAD;
        keep.push([glass.theta - half - 1, glass.theta + half + 1, Math.hypot(glass.x, glass.z) - glass.r - 0.25]);
        const ring = [];
        for (let t = 0; t < 360; t += 1.5) {
          const k = keep.find(([a, b]) => inGap([[a, b]], t));
          ring.push(polar(k ? k[2] : r, t * RAD, x, z));
        }
        holes.push(ring);
      }
      for (const v of n.laje.vazio_extra || []) {
        if (v.poly) holes.push(v.poly);
        // The round hole of the platform opens and closes: it is the solid above, not a hole.
        else if (v.r && !(platform && Math.hypot(v.x - platform.x, v.z - platform.z) < 0.5)) holes.push(Array.from({ length: 32 }, (_, k) => polar(v.r, (k * PI) / 16, v.x, v.z)));
      }
      // Three glass sides of the lift. The way in faces the gallery, or the middle in the basement.
      const inwards = n.id === "S",
        out = glass.theta * RAD + (inwards ? PI : 0);
      for (const [turn, far] of [[PI / 2, glass.cabine[0] / 2 + 0.2], [-PI / 2, glass.cabine[0] / 2 + 0.2], [PI, glass.cabine[1] / 2 + 0.12]]) {
        const a = out + turn;
        solids.push({ x: glass.x + far * Math.sin(a), z: glass.z + far * Math.cos(a), w: 1.5, d: 0.06, yaw: a, y0: 0, y1: n.pe_direito, glass: true });
      }
      const view = d.visualizacao.camera;
      for (const c of n.comodos) {
        if (c.uso && /^$/.test(c.nome)) continue;
        rooms.push({
          id: n.id + ":" + c.id, name: c.nome, floor: n.id, x: c.centro[0], z: c.centro[1], poly: c.poligono, names: c.apelidos || [],
          outside: !!c.externo,
          r: Math.max(9, Math.min(view.comodo.raio * 1.2, Math.sqrt(c.area || 60) * 1.9)),
          yaw: ((c.yaw || 0) + 180 + 35) * RAD, pitch: view.comodo.elevacao * RAD,
        });
      }
      return { id: n.id, name: n.nome, y: n.y, height: n.pe_direito, outline: n.laje.borda, holes, solids, view: view.andar.raio / 1.25, cx: 0, cz: 0 };
    });
    const lifts = [{ id: "panoramico", x: glass.x, z: glass.z, r: glass.r, floors: glass.paradas }];
    const home = {
      x: d.visualizacao.camera.casa.alvo[0], y: d.visualizacao.camera.casa.alvo[1], z: d.visualizacao.camera.casa.alvo[2],
      r: d.visualizacao.camera.casa.raio, yaw: d.visualizacao.camera.casa.azimute * RAD, pitch: d.visualizacao.camera.casa.elevacao * RAD, fov: d.visualizacao.camera.casa.fov,
    };

    // --- Where people walk ---------------------------------------------------------------------
    const map = Nav.plan(floors.map((f) => ({ ...f, solids: f.solids.filter((s) => !s.door) })), ramps.map((r) => ({ ...r })));
    // The stage is climbed only by its steps, which face the room, or by the platform behind it.
    const fan = ((stage.abertura || 180) / 2) * RAD;
    const clear = (y, x, z, rad) => {
      const dx = x - stage.x, dz = z - stage.z,
        from = Math.hypot(dx, dz);
      if (y > base.y + 0.02 && y < base.y + stage.h + 0.3 && from < stage.raio_base + 0.3) {
        const ahead = dx * Math.sin(front) + dz * Math.cos(front);
        if (platform && Math.hypot(x - platform.x, z - platform.z) < platform.r) return true;
        return from < stage.r - rad * 0.6 ? ahead > -behind : ahead > 0 && Math.abs(Nav.wrap(Math.atan2(dx, dz) - front)) < fan - 0.15;
      }
      let edge = false;
      for (const s of map.steps) {
        if (y < s.lo.y - 0.05 || y > s.hi.y + 0.05) continue;
        const [lx, lz] = Nav.along(s.ramp, x, z);
        if (Math.abs(lz) > s.ramp.d / 2 + 0.7 || Math.abs(lx) > s.ramp.w / 2) continue;
        // On the steps only the two sides count.
        if (Math.abs(lz) < s.ramp.d / 2 - 0.3 && (y - s.lo.y > 0.15) && (s.hi.y - y > 0.15)) return Math.abs(lx) < s.ramp.w / 2 - Math.min(rad, 0.3) * 0.7;
        edge ||= Math.abs(lx) < s.ramp.w / 2 - Math.min(rad, 0.3) * 0.7;
      }
      return edge || near(map.at(y), x, z, rad);
    };
    // The same answer as map.free, looking only at what is in the same square metre.
    const nearby = new Map(),
      near = (f, x, z, rad) => {
        if (!nearby.has(f)) nearby.set(f, new Map());
        const cells = nearby.get(f),
          i = Math.floor(x), j = Math.floor(z),
          id = i * 4096 + j;
        let cell = cells.get(id);
        if (!cell) {
          const reach = (s) => (s.r || Math.hypot(s.w, s.d) / 2) + 1.4,
            bare = { ...f, solids: [] };
          cell = { ...f, solids: f.solids.filter((s) => Math.hypot(s.x - i - 0.5, s.z - j - 0.5) < reach(s)) };
          // Far from every edge of the floor there is no need to measure it.
          if (map.free(bare, i + 0.5, j + 0.5, 1.4)) Object.assign(cell, { outline: null, holes: [] });
          cells.set(id, cell);
        }
        return map.free(cell, x, z, rad);
      };
    const nodes = new Map(),
      links = [],
      stops = new Set(),
      seats = new Map(),
      g = d.grafo;
    const node = (id, x, y, z, more) => (nodes.set(id, { id, x, y, z, ...more }), id);
    const skip = new Set();
    for (const [id, n] of Object.entries(g.nos)) {
      // The protected stairs are for escape: nobody passes there every day.
      // The platform and the stage are built below, from their own measures.
      // The front door is a way out too, but everybody comes in through it.
      if (/^(escada_emergencia|plataforma|trono)$/.test(n.tipo) || (n.emergencia && !/:hall:/.test(id))) skip.add(id);
      else node(id, n.x, n.y, n.z, { kind: n.tipo });
    }
    const doorAt = (n, y) => doors.find((q) => Math.abs(q.y - y) < 0.1 && Math.hypot(q.x - n.x, q.z - n.z) < 0.35);
    const used = new Set();
    for (const a of g.arestas) {
      if (skip.has(a.de) || skip.has(a.para) || /^(elevador|elevador_servico|plataforma|degraus)$/.test(a.tipo)) continue;
      const p = nodes.get(a.de),
        q = nodes.get(a.para);
      if (!p || !q) continue;
      if (a.tipo === "escada") {
        const flight = ramps.find((r) => r.from === a.de.split(":")[0]),
          { t0, t1, r } = flight.arc,
          n = Math.ceil((t1 - t0) / (9 * RAD)),
          lo = levels.find((l) => l.id === flight.from).y,
          hi = levels.find((l) => l.id === flight.to).y;
        let last = a.de;
        for (let k = 0; k <= n; k++) {
          const u = k / n,
            [x, z] = polar(r, t0 + (t1 - t0) * u, flight.x, flight.z),
            y = lo + (hi - lo) * Nav.climbed(flight, u),
            id = flight.id + ":" + k;
          node(id, x, y, z, { stair: true });
          links.push([last, id]);
          last = id;
        }
        links.push([last, a.para]);
        continue;
      }
      let more;
      const side = [p, q].find((n) => n.kind === "porta"),
        door = side && doorAt(side, side.y);
      if (door && !used.has(door.id)) {
        used.add(door.id);
        more = { door: door.id, wide: door.w >= 1.5 };
      }
      links.push([a.de, a.para, more]);
    }
    // The two lifts: one node per storey in the middle of the cabin.
    for (const l of levels) {
      const front = nodes.get(l.id + ":elevador");
      if (!front) continue;
      node("cabine:" + l.id, glass.x, l.y, glass.z);
      links.push([l.id + ":elevador", "cabine:" + l.id]);
    }
    for (const n of levels)
      for (const c of n.comodos)
        for (const s of c.subambientes || []) {
          const front = n.id + ":" + c.id + ":elev_servico";
          if (s.id !== "elev_servico" || !nodes.has(front)) continue;
          node("carga:" + n.id, s.centro[0], n.y, s.centro[1]);
          links.push([front, "carga:" + n.id]);
        }
    // The stage: its steps, a way beside the chair, and the round platform behind.
    const on = (k, side = 0) => [stage.x + k * Math.sin(front) + side * Math.cos(front), stage.z + k * Math.cos(front) - side * Math.sin(front)];
    const closest = (x, z, y, least = 0) =>
      [...nodes.values()].filter((n) => n.kind && n.kind !== "porta" && Math.abs(n.y - y) < 0.1 && Math.hypot(n.x - x, n.z - z) > least)
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    const up = base.y + stage.h,
      put = (id, at, y, more) => node(id, at[0], y, at[1], more),
      foot = on(stage.raio_base + 0.3);
    put("estrado:alto", on(stage.r - 0.25), up, { stair: true });
    put("estrado:pe", foot, base.y);
    links.push(["estrado:pe", "estrado:alto", { wide: true }], [closest(...foot, base.y).id, "estrado:pe"]);
    if (platform) {
      put("estrado:lado", on(0, stage.r * 0.7), up, { stair: true, tight: true });
      put("estrado:portao", on(-behind), up, { stair: true, tight: true });
      links.push(["estrado:alto", "estrado:lado"], ["estrado:lado", "estrado:portao"]);
      for (const s of platform.stops) {
        node(s.node, platform.x, s.y, platform.z);
        links.push([s.top ? "estrado:portao" : closest(platform.x, platform.z, s.y, platform.r + 0.3).id, s.node]);
      }
    }
    const stack = (find) => levels.map((l) => find(l.id)).filter((id) => id && nodes.has(id));
    const cabins = stack((L) => "cabine:" + L),
      cargos = stack((L) => "carga:" + L);
    for (const list of [cabins, cargos, platform ? platform.stops.map((s) => s.node) : []]) list.slice(1).forEach((id, i) => links.push([list[i], id]));
    // Seats and work places, each with its way in from the door of the room.
    const key = (L, x, z) => L + "@" + x.toFixed(2) + "," + z.toFixed(2);
    for (const n of levels)
      for (const c of n.comodos)
        (c.lugares || []).forEach((s, i) => {
          // The place on the stage is reached by its steps or by the platform.
          const high = n === base && Math.hypot(s.x - stage.x, s.z - stage.z) < stage.r;
          if (!s.rota?.length && !high) return;
          const first = s.rota?.[0] || [s.x, s.z];
          let from = null,
            best = 0.6;
          for (const q of nodes.values())
            if (Math.abs(q.y - n.y) < 0.1 && q.kind && Math.hypot(q.x - first[0], q.z - first[1]) < best) {
              best = Math.hypot(q.x - first[0], q.z - first[1]);
              from = q.id;
            }
          if (!from && !high) return;
          let last = high ? "estrado:alto" : from;
          for (const [x, z] of high ? [] : s.rota.slice(1, -1)) {
            const id = key(n.id, x, z);
            if (!nodes.has(id)) node(id, x, n.y, z);
            if (id !== last) links.push([last, id]);
            last = id;
          }
          const id = n.id + ":" + c.id + ":lugar" + i,
            [x, z] = s.acesso || s.rota.at(-1);
          node(id, x, high ? n.y + stage.h : n.y, z, { tight: true, stair: high });
          links.push([last, id]);
          if (high && platform) links.push(["estrado:portao", id]);
          stops.add(id);
          seats.set(id, { id, room: n.id + ":" + c.id, x: s.x, z: s.z, y: n.y + (s.y || 0), yaw: (s.yaw || 0) * RAD, mode: s.modo, act: s.acao, kind: s.tipo, owner: s.dono });
        });
    // --- Links that run into furniture or walls go around them ---------------------------------
    // This takes some seconds, so it is done once: node planta.js <planta.json> <saida.json>
    const lost = [],
      grids = new Map(),
      made = o.ways,
      // Any change in the storeys or in the graph, even one chair, changes the stamp.
      sum = [...JSON.stringify([d.niveis, g])].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7),
      stamp = d.meta.versao + "/" + (sum >>> 0).toString(36);
    if (made && made.stamp !== stamp) console.warn("casa-navegacao.json é de outra planta (" + made.stamp + ", agora " + stamp + "): gere de novo com node planta.js");
    const grid = (f) => {
      if (!grids.has(f)) grids.set(f, [squares(f, map, 0.27), squares(f, map, 0.55)]);
      return grids.get(f);
    };
    const open = (a, b, rad) => {
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12));
      for (let k = 0; k <= n; k++) if (!clear(a.y + ((b.y - a.y) * k) / n, a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, rad)) return false;
      return true;
    };
    const cabin = (id) => /^(cabine|carga|plataforma):/.test(id);
    // The middle of a room may be taken by a table: the node moves to the nearest free floor.
    if (made) for (const [id, x, y, z] of made.nodes) nodes.has(id) ? Object.assign(nodes.get(id), { x, y, z }) : node(id, x, y, z);
    for (const n of made ? [] : nodes.values()) {
      if (stops.has(n.id) || cabin(n.id) || n.stair || n.kind === "porta" || clear(n.y, n.x, n.z, 0.27)) continue;
      const [g] = grid(map.at(n.y)),
        k = freeNear(g, n.x, n.z);
      if (k !== null) [n.x, n.z] = pointOf(g, k);
      else lost.push(n.id);
    }
    const ways = made ? made.links : [];
    for (const [a, b, more] of made ? [] : links) {
      const p = nodes.get(a),
        q = nodes.get(b);
      if (p.stair || q.stair ? p.stair && q.stair : cabin(a) || cabin(b) || Math.abs(p.y - q.y) > 0.3) {
        ways.push([a, b, more]);
        continue;
      }
      // The last step to a chair or a door frame may be tight.
      if (open(p, q, stops.has(a) || stops.has(b) ? 0.12 : 0.24)) {
        ways.push([a, b, more]);
        continue;
      }
      const f = map.at(p.y),
        [normal, wide] = grid(f);
      let g = normal;
      const search = () => {
        const from = freeNear(g, p.x, p.z, 1.2),
          to = freeNear(g, q.x, q.z, 1.2);
        return from !== null && to !== null && walkway(g, wide, from, to);
      };
      let way = search(),
        thin = 0.27;
      if (!way) {
        // Between a chair and a table people turn sideways.
        g = grid(f)[2] ||= squares(f, map, 0.18);
        thin = 0.18;
        way = search();
      }
      if (!way) {
        lost.push(a + " > " + b);
        continue;
      }
      // Only the corners are kept.
      const pts = way.map((k) => pointOf(g, k)).map(([x, z]) => ({ x, y: p.y, z })),
        keep = [pts[0]];
      for (let i = 0; i < pts.length - 1; ) {
        let j = pts.length - 1;
        while (j > i + 1 && !open(pts[i], pts[j], j - i < 8 ? thin : 0.4) && !(j - i < 24 && open(pts[i], pts[j], thin))) j--;
        keep.push(pts[(i = j)]);
      }
      let last = a,
        first = more;
      for (const k of keep.filter((k) => Math.hypot(k.x - p.x, k.z - p.z) > 0.25 && Math.hypot(k.x - q.x, k.z - q.z) > 0.25)) {
        const id = key(map.at(p.y).id, k.x, k.z);
        if (!nodes.has(id)) node(id, k.x, p.y, k.z);
        if (id === last) continue;
        ways.push([last, id, p.kind === "porta" || !more ? first : undefined]);
        first = undefined;
        last = id;
      }
      ways.push([last, b, q.kind === "porta" ? more : first]);
    }
    // The landing of the stairs works as two lanes, not as a passage for one.
    for (const l of ways) if ([l[0], l[1]].some((id) => nodes.get(id).stair || nodes.get(id).kind === "escada")) l[2] = { ...l[2], wide: true };
    const walk = {
      nodes, links: ways, stops, doors, clear,
      lifts: [
        { id: "panoramico", x: glass.x, z: glass.z, r: glass.r, room: glass.capacidade || 3, wait: g.arestas.find((a) => a.fila_seg_por_grupo)?.fila_seg_por_grupo, nodes: cabins },
        ...(cargo && cargos.length > 1 ? [{ id: "servico", x: nodes.get(cargos[0]).x, z: nodes.get(cargos[0]).z, r: 0.95, room: 2, nodes: cargos, beside: false }] : []),
        ...(platform
          ? [{
              id: "plataforma", x: platform.x, z: platform.z, r: platform.r, room: 1, beside: false, nodes: platform.stops.map((s) => s.node),
              speed: Math.abs(platform.stops.at(-1).y - platform.stops[0].y) / Math.max(1, platform.course - 0.9),
              only: (p) => !!p.boss,
            }]
          : []),
      ],
      pace: g.velocidade_m_s || 1.3,
      // Feet land on the steps of the stage, not on the slope the body follows.
      ground(x, y, z) {
        if (y < base.y + 0.02 || y > up + 0.05) return y;
        const from = Math.hypot(x - stage.x, z - stage.z);
        if (from > stage.raio_base || (platform && Math.hypot(x - platform.x, z - platform.z) < platform.r)) return y;
        return from <= stage.r ? up : base.y + Math.min(stage.degraus, Math.floor((stage.raio_base - from) / stage.piso) + 1) * stage.espelho;
      },
    };
    return { floors, ramps, lifts, rooms, doors, home, walk, seats, map, lost, platform, stamp };
  }
  return { read };
})();
if (typeof module !== "undefined") {
  module.exports = Planta;
  if (require.main === module) {
    const fs = require("fs"),
      [, , from, to] = process.argv,
      p = Planta.read(JSON.parse(fs.readFileSync(from, "utf8"))),
      cm = (v) => Math.round(v * 100) / 100;
    fs.writeFileSync(to, JSON.stringify({ stamp: p.stamp, nodes: [...p.walk.nodes.values()].map((n) => [n.id, cm(n.x), cm(n.y), cm(n.z)]), links: p.walk.links.map((l) => (l[2] ? l : l.slice(0, 2))) }));
    console.log(p.walk.nodes.size + " nós, " + p.walk.links.length + " ligações, sem caminho: " + (p.lost.join("; ") || "nenhuma"));
  }
}
