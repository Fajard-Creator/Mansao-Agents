// Builds the house from planta.json: nothing here holds a coordinate of its own.
//   const casa = await Casa.criar(THREE, { planta, base: "recursos/", fx, tecnologia });
//   casa.grupo, casa.niveis[id] = { grupo, piso, alto, teto, tampa, casca, polidos }, casa.ver("casa"|"andar"|"olhos", id), casa.update(t)
const Casa = (() => {
  const G = Math.PI / 180,
    TAU = Math.PI * 2,
    CORTE = 2.4;
  // Real size, in metres, of one repeat of each texture.
  const TAM = { concreto_branco: 3, concreto_liso: 3.2, marmore: 2.6, madeira_carvalho: 2.2, madeira_nogueira: 2.2, deck: 2, metal_escovado: 2, tecido_linho: 0.9, tecido_boucle: 1, granito: 2.6, piso_porcelanato: 2.4, rocha_parede: 3.4, couro_marrom: 1.2, couro_branco: 1.2, asfalto: 4, grama: 3, grama_rocha: 4, rocha_penhasco: 6 };
  // Roughness factor over the map: polished floors, plain walls, open-pore wood.
  const BRILHO = { granito: 0.42, piso_porcelanato: 0.4, marmore: 0.4, madeira_carvalho: 0.75, madeira_nogueira: 0.72, concreto_liso: 0.85 };
  const POLIDO = new Set(["granito", "piso_porcelanato", "marmore", "concreto_liso"]);
  // Colours re-graded by acabamentos.py: their mean is known, so a palette colour is the colour seen.
  const AJUSTADAS = new Set(["concreto_branco", "concreto_liso", "tecido_linho", "tecido_boucle", "piso_porcelanato", "marmore", "granito", "metal_escovado", "couro_branco", "rocha_parede", "deck", "madeira_nogueira", "madeira_carvalho"]);
  const P = (t, r) => [r * Math.sin(t * G), r * Math.cos(t * G)];
  const arco = (t0, t1, r, passo = 2.5) => {
    const n = Math.max(1, Math.round(Math.abs(t1 - t0) / passo));
    return Array.from({ length: n + 1 }, (_, k) => P(t0 + ((t1 - t0) * k) / n, r));
  };
  const mis = (a, b, k) => a + (b - a) * k;

  // Loose triangles that end up as one mesh per material.
  class Cesto {
    constructor() {
      this.p = [];
      this.n = [];
      this.u = [];
    }
    tri(a, b, c, na, nb, nc, ua, ub, uc) {
      const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2],
        x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
      if ((y1 * z2 - z1 * y2) * na[0] + (z1 * x2 - x1 * z2) * na[1] + (x1 * y2 - y1 * x2) * na[2] < 0) {
        [b, c, nb, nc, ub, uc] = [c, b, nc, nb, uc, ub];
      }
      this.p.push(...a, ...b, ...c);
      this.n.push(...na, ...nb, ...nc);
      this.u.push(...ua, ...ub, ...uc);
    }
    quad(a, b, c, d, na, nb, nc, nd, ua, ub, uc, ud) {
      this.tri(a, b, c, na, nb, nc, ua, ub, uc);
      this.tri(a, c, d, na, nc, nd, ua, uc, ud);
    }
    // Wall-like strip along pts [[x,z]], from y0 to y1 (numbers or one height per point).
    faixa(pts, nr, y0, y1, u = 0) {
      const h = (y, k) => (typeof y === "number" ? y : y[k]);
      for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1],
          L = Math.hypot(bx - ax, bz - az),
          a0 = h(y0, k), a1 = h(y1, k), b0 = h(y0, k + 1), b1 = h(y1, k + 1),
          n0 = [nr[k][0], 0, nr[k][1]], n1 = [nr[k + 1][0], 0, nr[k + 1][1]];
        if (L < 1e-4) continue;
        this.quad([ax, a0, az], [bx, b0, bz], [bx, b1, bz], [ax, a1, az], n0, n1, n1, n0, [u, a0], [u + L, b0], [u + L, b1], [u, a1]);
        u += L;
      }
      return u;
    }
    // Flat strip between two lines, facing up (ny = 1) or down.
    plano(A, B, yA, yB, ny = 1) {
      const h = (y, k) => (typeof y === "number" ? y : y[k]), n = [0, ny, 0];
      for (let k = 0; k + 1 < A.length; k++) {
        const q = [[...A[k], h(yA, k)], [...A[k + 1], h(yA, k + 1)], [...B[k + 1], h(yB, k + 1)], [...B[k], h(yB, k)]].map(([x, z, y]) => [x, y, z]);
        this.quad(...q, n, n, n, n, ...q.map((p) => [p[0], p[2]]));
      }
    }
    poligono(T, pts, furos, y, ny = 1, gira = 0) {
      const c = pts.map(([x, z]) => new T.Vector2(x, z)), h = (furos || []).map((f) => f.map(([x, z]) => new T.Vector2(x, z)));
      if (T.ShapeUtils.isClockWise(c)) c.reverse();
      h.forEach((f) => !T.ShapeUtils.isClockWise(f) && f.reverse());
      const v = [c, ...h].flat(), n = [0, ny, 0], cs = Math.cos(gira), sn = Math.sin(gira);
      for (const t of T.ShapeUtils.triangulateShape(c, h)) {
        const [a, b, d] = t.map((i) => [v[i].x, y, v[i].y]);
        this.tri(a, b, d, n, n, n, ...[a, b, d].map((q) => [q[0] * cs - q[2] * sn, q[0] * sn + q[2] * cs]));
      }
    }
    caixa(cx, cy, cz, w, h, d, yaw = 0) {
      const c = Math.cos(yaw), s = Math.sin(yaw), W = w / 2, H = h / 2, D = d / 2,
        em = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], v = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
      const f = (n, q, uv) => this.quad(...q.map((p) => em(...p)), n, n, n, n, ...uv);
      for (const k of [-1, 1]) {
        f(v(0, 0, k), [[-W, -H, k * D], [W, -H, k * D], [W, H, k * D], [-W, H, k * D]], [[0, 0], [w, 0], [w, h], [0, h]]);
        f(v(k, 0, 0), [[k * W, -H, -D], [k * W, -H, D], [k * W, H, D], [k * W, H, -D]], [[0, 0], [d, 0], [d, h], [0, h]]);
        f(v(0, k, 0), [[-W, k * H, -D], [W, k * H, -D], [W, k * H, D], [-W, k * H, D]], [[0, 0], [w, 0], [w, d], [0, d]]);
      }
    }
    junta(g) {
      g = g.index ? g.toNonIndexed() : g;
      const a = g.attributes;
      for (let i = 0; i < a.position.count; i++) {
        this.p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
        this.n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
        this.u.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0);
      }
    }
    geometria(T) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(this.u, 2));
      return g;
    }
  }

  // Outward normals of a closed outline; corners sharper than 35 degrees stay sharp.
  function contorno(pts) {
    const n = pts.length;
    let area = 0;
    for (let i = 0; i < n; i++) area += pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1];
    const s = area > 0 ? 1 : -1,
      nr = pts.map((p, i) => {
        const q = pts[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        return [(s * (q[1] - p[1])) / L, (-s * (q[0] - p[0])) / L];
      });
    return pts.map((p, i) => {
      const a = nr[i], antes = nr[(i + n - 1) % n], depois = nr[(i + 1) % n],
        macio = (b) => {
          if (a[0] * b[0] + a[1] * b[1] < 0.82) return a;
          const x = a[0] + b[0], z = a[1] + b[1], L = Math.hypot(x, z);
          return [x / L, z / L];
        };
      return { a: p, b: pts[(i + 1) % n], na: macio(antes), nb: macio(depois) };
    });
  }
  const testeira = (cesto, pts, y0, y1, k = 1) => {
    let u = 0;
    for (const e of contorno(pts)) u = cesto.faixa([e.a, e.b], [e.na, e.nb].map((n) => [n[0] * k, n[1] * k]), y0, y1, u);
  };

  async function criar(T, { planta, base = "recursos/", tex: pasta = "recursos/casa/", fx = null, tecnologia = null, nucleo = null, aviso = () => {} }) {
    const d = planta,
      grupo = new T.Group(),
      ids = Object.keys(d.niveis).sort((a, b) => d.niveis[a].y - d.niveis[b].y),
      pal = d.materiais.paletas,
      materiais = new Map(),
      tex = new Map(),
      esperas = [],
      vivos = [],
      carrega = new T.TextureLoader();
    grupo.name = "casa";
    const mapa = (nome, tipo) => {
      const k = nome + "_" + tipo;
      if (!tex.has(k)) {
        esperas.push(new Promise((ok) => {
          const t = carrega.load((tipo === "cor" && AJUSTADAS.has(nome) ? pasta : base + "materiais/") + k + ".webp", ok, undefined, () => (aviso("textura " + k), ok()));
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.repeat.setScalar(1 / (TAM[nome] || 2));
          t.anisotropy = 8;
          if (tipo === "cor") t.colorSpace = T.SRGBColorSpace;
          tex.set(k, t);
        }));
      }
      return tex.get(k);
    };
    // "nome|#cor|polido". Whites stop at #e4e2dd and blacks at #0c0c0d, as real paint does.
    const material = (chave) => {
      if (materiais.has(chave)) return materiais.get(chave);
      const [nome, cor = "#ffffff", modo] = chave.split("|");
      let m;
      if (nome === "vidro") m = fx ? fx.vidro() : new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.08, depthWrite: false, side: T.DoubleSide });
      else if (nome === "grafite") m = new T.MeshStandardMaterial({ color: 0x26282c, roughness: 0.38, metalness: 1 });
      else if (nome === "aco") m = new T.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.28, metalness: 1 });
      else if (nome === "tampa") m = new T.MeshStandardMaterial({ color: 0x17191b, roughness: 0.8 });
      else if (nome === "led") m = new T.MeshStandardMaterial({ color: 0x100203, roughness: 0.5, emissive: 0xff1410, emissiveIntensity: 7 });
      else if (nome === "tinta") m = new T.MeshStandardMaterial({ color: 0xd9d8d4, roughness: 0.6 });
      else if (nome === "grelha") m = new T.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.6, metalness: 0.6, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false });
      else if (nome === "folhagem") m = new T.MeshStandardMaterial({ color: 0x3c4a22, roughness: 1 });
      else if (nome === "luz") m = new T.MeshStandardMaterial({ color: 0, roughness: 1, emissive: cor, emissiveIntensity: 15 });
      else {
        const c = new T.Color(cor), tudo = Math.max(c.r, c.g, c.b), teto = new T.Color("#e4e2dd").r;
        if (tudo > teto && !/madeira|deck|rocha/.test(nome)) c.multiplyScalar(teto / tudo);
        m = new T.MeshStandardMaterial({ color: c, map: mapa(nome, "cor"), normalMap: mapa(nome, "normal"), roughnessMap: mapa(nome, "arm"), roughness: BRILHO[nome] ?? 1, metalness: nome === "metal_escovado" ? 0.85 : 0 });
        if (m.metalness) m.metalnessMap = m.roughnessMap;
        m.normalScale.setScalar(modo === "polido" ? 0.25 : /tecido|rocha|deck/.test(nome) ? 1 : 0.6);
        if (modo === "polido") m.roughness = Math.min(m.roughness, 0.42);
      }
      m.name = chave;
      materiais.set(chave, m);
      return m;
    };

    const niveis = {},
      cestos = new Map();
    for (const id of [...ids, "fora"]) {
      const g = new T.Group();
      g.name = "nivel " + id;
      grupo.add(g);
      niveis[id] = { id, grupo: g, y: d.niveis[id]?.y ?? 0 };
      for (const k of ["piso", "polidos", "alto", "teto", "tampa", "casca"]) g.add((niveis[id][k] = Object.assign(new T.Group(), { name: k + " " + id })));
      niveis[id].tampa.visible = false;
    }
    const cesto = (nivel, parte, chave) => {
      const k = nivel + "\n" + parte + "\n" + chave;
      if (!cestos.has(k)) cestos.set(k, new Cesto());
      return cestos.get(k);
    };

    // A wall along pts with thickness: A faces the normal side, B the other. Split at the cut height.
    function muro(nivel, pts, nr, esp, y0, y1, A, B, { pontas = false, parte = null, topo = true } = {}) {
      const Y = niveis[nivel].y, corte = Y + CORTE, fora = pts.map((p, k) => [p[0] + (nr[k][0] * esp) / 2, p[1] + (nr[k][1] * esp) / 2]), dentro = pts.map((p, k) => [p[0] - (nr[k][0] * esp) / 2, p[1] - (nr[k][1] * esp) / 2]), nn = nr.map(([x, z]) => [-x, -z]);
      const pedacos = parte ? [[y0, y1, parte]] : [[y0, Math.min(y1, corte), "piso"], [Math.max(y0, corte), y1, "alto"]].filter(([a, b]) => b - a > 0.005);
      for (const [a, b, onde] of pedacos) {
        cesto(nivel, onde, A).faixa(fora, nr, a, b);
        cesto(nivel, onde, B).faixa(dentro, nn, a, b);
        if (pontas)
          for (const [i, j] of [[0, 1], [pts.length - 1, pts.length - 2]]) {
            const L = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) || 1, n = [(pts[i][0] - pts[j][0]) / L, (pts[i][1] - pts[j][1]) / L];
            cesto(nivel, onde, A).faixa([fora[i], dentro[i]], [n, n], a, b);
          }
        if (topo && b === y1 && y1 - Y < 3.0) cesto(nivel, onde, A).plano(fora, dentro, b, b, 1);
        if (onde === "piso" && b === corte && y1 > corte) cesto(nivel, "tampa", "tampa").plano(fora, dentro, b - 0.004, b - 0.004, 1);
        if (a > Y + 0.5) cesto(nivel, onde, A).plano(fora, dentro, a, a, -1);
      }
    }
    // Bars of the glass walls: uprights and rails along a line.
    function caixilho(nivel, pts, nr, y0, y1, { passo = 1.3, larg = 0.045, prof = 0.08, travessa = 0, parte = null }) {
      const Y = niveis[nivel].y, corte = Y + CORTE, comp = [0];
      for (let k = 1; k < pts.length; k++) comp.push(comp[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const L = comp.at(-1), n = Math.max(1, Math.round(L / passo));
      if (L < 0.05) return;
      const em = (s) => {
        let k = 1;
        while (k < pts.length - 1 && comp[k] < s) k++;
        const u = (s - comp[k - 1]) / (comp[k] - comp[k - 1] || 1);
        return [mis(pts[k - 1][0], pts[k][0], u), mis(pts[k - 1][1], pts[k][1], u), Math.atan2(mis(nr[k - 1][0], nr[k][0], u), mis(nr[k - 1][1], nr[k][1], u))];
      };
      const pedacos = parte ? [[y0, y1, parte]] : [[y0, Math.min(y1, corte), "piso"], [Math.max(y0, corte), y1, "alto"]].filter(([a, b]) => b - a > 0.02);
      for (let i = 0; i <= n; i++) {
        const [x, z, yaw] = em((L * i) / n);
        for (const [a, b, onde] of pedacos) cesto(nivel, onde, "grafite").caixa(x, (a + b) / 2, z, larg, b - a, prof, yaw);
      }
      const reguas = [[y0 + 0.03, 0.06], [y1 - 0.03, 0.06]];
      if (travessa > y0 + 0.5 && travessa < y1 - 0.3) reguas.push([travessa, 0.05]);
      const f = pts.map((p, k) => [p[0] + (nr[k][0] * prof) / 2, p[1] + (nr[k][1] * prof) / 2]), t = pts.map((p, k) => [p[0] - (nr[k][0] * prof) / 2, p[1] - (nr[k][1] * prof) / 2]), nn = nr.map(([x, z]) => [-x, -z]);
      for (const [y, h] of reguas) {
        const c = cesto(nivel, parte || (y < corte ? "piso" : "alto"), "grafite");
        c.faixa(f, nr, y - h / 2, y + h / 2);
        c.faixa(t, nn, y - h / 2, y + h / 2);
        c.plano(f, t, y + h / 2, y + h / 2, 1);
        c.plano(f, t, y - h / 2, y - h / 2, -1);
      }
    }
    const vidraca = (nivel, pts, nr, y0, y1, parte = null) => {
      const corte = niveis[nivel].y + CORTE;
      for (const [a, b, onde] of parte ? [[y0, y1, parte]] : [[y0, Math.min(y1, corte), "piso"], [Math.max(y0, corte), y1, "alto"]]) if (b - a > 0.02) cesto(nivel, onde, "vidro").faixa(pts, nr, a, b);
    };
    const tubo = (nivel, parte, chave, pts, raio, lados = 6) => {
      if (pts.length < 2) return;
      const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, "centripetal");
      cesto(nivel, parte, chave).junta(new T.TubeGeometry(c, Math.max(2, pts.length * 2 - 2), raio, lados, false));
    };
    // Glass guard with a slim rail on top.
    function guarda(nivel, pts, nr, y, h = 1.1, parte = "piso") {
      vidraca(nivel, pts, nr, y + 0.02, y + h - 0.03, parte);
      const c = cesto(nivel, parte, "grafite");
      const f = pts.map((p, k) => [p[0] + nr[k][0] * 0.025, p[1] + nr[k][1] * 0.025]), t = pts.map((p, k) => [p[0] - nr[k][0] * 0.025, p[1] - nr[k][1] * 0.025]), nn = nr.map(([x, z]) => [-x, -z]);
      for (const [a, b] of [[y + h - 0.035, y + h], [y, y + 0.05]]) {
        c.faixa(f, nr, a, b);
        c.faixa(t, nn, a, b);
        c.plano(f, t, b, b, 1);
        c.plano(f, t, a, a, -1);
      }
    }
    const radiais = (pts, cx = 0, cz = 0) => pts.map(([x, z]) => { const L = Math.hypot(x - cx, z - cz) || 1; return [(x - cx) / L, (z - cz) / L]; });
    const retas = (pts) => { const [a, b] = [pts[0], pts.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return pts.map(() => [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]); };
    // Neighbouring pieces of a wall become one line, so curved walls shade smoothly.
    const linhas = (segs) => {
      const out = [];
      for (const [a, b, c, e] of segs) {
        const u = out.at(-1), f = u?.at(-1);
        if (f && Math.hypot(f[0] - a, f[1] - b) < 0.02) u.push([c, e]);
        else out.push([[a, b], [c, e]]);
      }
      return out;
    };

    for (const id of ids) {
      const n = d.niveis[id], Y = n.y, onde = niveis[id], sub = id === ids[0],
        comodo = new Map(n.comodos.map((c) => [c.id, c])),
        cor = (c, m, qual) => { const p = pal[c?.paleta]; return p && p[qual] === m && p[qual + "_cor"] ? p[qual + "_cor"] : "#ffffff"; };

      // --- Slab ---
      const v = n.laje.vazio, anel = v ? arco(0, 360 - 3, v.r, 3).map(([x, z]) => [x + (v.x || 0), z + (v.z || 0)]) : null,
        furos = d.casca ? d.casca.lajes[id].poligonos[0].furos : [...(anel ? [anel] : []), ...(n.laje.vazio_extra || []).map((q) => q.poly)],
        esp = n.laje.espessura || 0.45, borda = d.materiais.base;
      const gal = borda.galeria_piso || "granito", galCor = borda.galeria_piso_cor || "#d9d8d4";
      cesto(id, "polidos", gal + "|" + galCor + "|polido").poligono(T, n.laje.borda, furos, Y);
      if (!sub) {
        cesto(id, "casca", "madeira_nogueira").poligono(T, n.laje.borda, furos, Y - esp, -1);
        const abas = (d.casca?.abas || []).filter((a) => a.nivel === id), claro = (x, z) => !d.casca || abas.some((a) => a.t1 - a.t0 >= 360 || (((Math.atan2(x, z) / G - a.t0) % 360) + 720) % 360 <= (a.t1 - a.t0 + 360) % 360);
        let u = 0;
        for (const e of contorno(n.laje.borda)) u = cesto(id, "casca", claro((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2) ? "concreto_branco" : "grafite").faixa([e.a, e.b], [e.na, e.nb], Y - esp, Y, u);
        for (const f of furos) testeira(cesto(id, "casca", "concreto_branco"), f, Y - esp, Y, -1);
      }
      // --- Floors and ceilings of the rooms ---
      for (const c of n.comodos) {
        const p = pal[c.paleta] || {}, pe = c.pe_direito || n.pe_direito, liso = POLIDO.has(p.piso);
        if (p.piso && !/vazio/.test(c.id)) cesto(id, liso ? "polidos" : "piso", p.piso + "|" + (p.piso_cor || "#ffffff") + (liso ? "|polido" : "")).poligono(T, c.poligono, c.furos || [], Y + 0.008, 1, (c.yaw || 0) * G);
        for (const s of c.subambientes || []) {
          if (!s.dim || !/banheiro|lavabo|box|sauna|closet|dml/.test(s.id)) continue;
          const [w, h] = s.dim, a = s.yaw * G, q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, z]) => [s.centro[0] + x * Math.cos(a) + z * Math.sin(a), s.centro[1] - x * Math.sin(a) + z * Math.cos(a)]);
          cesto(id, "polidos", "piso_porcelanato|#cfccc5|polido").poligono(T, q, [], Y + 0.014, 1, a);
        }
        if (p.forro && !c.externo && !/^sem/.test(p.forro) && !c.sem_forro) {
          const k = p.forro + "|" + (p.forro_cor || "#ffffff");
          cesto(id, "teto", k).poligono(T, c.poligono, c.furos || [], Y + pe, -1, (c.yaw || 0) * G);
          testeira(cesto(id, "teto", "grafite"), c.poligono, Y + pe, Y + pe + 0.12);
        }
      }
      // Gallery ceiling and the fascia that closes it towards the void.
      const topo = (ids[ids.indexOf(id) + 1] ? d.niveis[ids[ids.indexOf(id) + 1]].y : d.niveis_y?.H ?? d.meta.niveis_y.H) - 0.45, rg = d.galeria?.r_externo || 10.8, rv = d.niveis[ids.at(-1)].laje.vazio?.r || 8;
      if (!sub) {
        const cc = cesto(id, "teto", "concreto_branco");
        cc.plano(arco(0, 360, rv + 0.02), arco(0, 360, rg), Y + n.pe_direito, Y + n.pe_direito, -1);
        const f = arco(0, 360, rv + 0.02);
        cc.faixa(f, radiais(f).map(([x, z]) => [-x, -z]), Y + n.pe_direito, topo);
      }

      // --- Walls ---
      const porParede = new Map();
      for (const a of n.aberturas) porParede.set(a.parede, [...(porParede.get(a.parede) || []), a]);
      for (const w of n.paredes) {
        if (/aberto/.test(w.tipo)) continue;
        const curva = w.forma === "arco", vidro = /vidro|^correr/.test(w.tipo), raioMedio = curva ? w.arco?.r || Math.hypot(w.segs[0][0], w.segs[0][1]) : 0, fachada = curva && raioMedio > 15,
          centros = (w.arco && [w.arco.x || 0, w.arco.z || 0]) || [0, 0], alt = w.h || topo - Y;
        if (d.casca && fachada && (vidro || /guarda|veneziana/.test(w.tipo)) && !sub) continue; // the skin comes from the shell
        const lado = (pts, nr) => {
          // Which face looks at the first room of the pair?
          const c0 = comodo.get(w.comodos[0]), c1 = comodo.get(w.comodos[1]), m = pts[pts.length >> 1], q = nr[pts.length >> 1], [m0, m1 = m0] = w.material || ["concreto_branco"];
          const k0 = m0 + "|" + cor(c0, m0, "parede"), k1 = m1 + "|" + cor(c1, m1, "parede");
          return !c0 || (c0.centro[0] - m[0]) * q[0] + (c0.centro[1] - m[1]) * q[1] >= 0 ? [k0, k1] : [k1, k0];
        };
        const trecho = (pts, y0, y1, pontas) => {
          const nr = curva ? radiais(pts, ...centros) : retas(pts);
          if (vidro) {
            vidraca(id, pts, nr, y0, y1);
            caixilho(id, pts, nr, y0, y1, fachada ? { passo: 1.5, larg: 0.06, prof: 0.16 } : { passo: 1.15, larg: 0.035, prof: 0.07, travessa: Y + 2.5 });
          } else if (/veneziana/.test(w.tipo)) {
            for (let y = y0 + 0.06; y < y1; y += 0.12) cesto(id, y - Y < CORTE ? "piso" : "alto", "grafite").plano(pts.map((p, k) => [p[0] + nr[k][0] * 0.05, p[1] + nr[k][1] * 0.05]), pts.map((p, k) => [p[0] - nr[k][0] * 0.05, p[1] - nr[k][1] * 0.05]), y - 0.03, y + 0.03, 1);
          } else if (/guarda/.test(w.tipo)) guarda(id, pts, nr, Y, w.h);
          else muro(id, pts, nr, w.esp || 0.15, y0, y1, ...lado(pts, nr), { pontas: pontas || !curva });
        };
        for (const l of linhas(w.segs || [])) trecho(l, Y - (vidro ? 0 : 0.05), Y + alt, true);
        // What stays above each door.
        for (const a of porParede.get(w.id) || []) {
          if (alt - a.alt < 0.05 || /guarda/.test(w.tipo)) continue;
          let pts;
          if (curva) {
            const [cx, cz] = centros, t = Math.atan2(a.x - cx, a.z - cz) / G, h = Math.asin(Math.min(1, a.larg / 2 / raioMedio)) / G;
            pts = arco(t - h, t + h, raioMedio, 1.6).map(([x, z]) => [x + cx, z + cz]);
          } else {
            const [ax, az, bx, bz] = w.segs[0], L = Math.hypot(bx - ax, bz - az), e = [((bx - ax) / L) * (a.larg / 2), ((bz - az) / L) * (a.larg / 2)];
            pts = [[a.x - e[0], a.z - e[1]], [a.x + e[0], a.z + e[1]]];
          }
          trecho(pts, Y + a.alt, Y + alt, false);
        }
      }
      for (const q of n.poche || []) if (q.poly) cesto(id, "tampa", "tampa").poligono(T, q.poly, [], Y + CORTE - 0.006);
      // --- Columns, with a thin steel ring at the base ---
      for (const p of n.pilares || []) {
        const r = p.diam / 2, y1 = p.y1 ?? topo + 0.02;
        for (const [a, b, parte] of [[Y, Y + CORTE, "piso"], [Y + CORTE, y1, "alto"]]) if (b > a) cesto(id, parte, p.material || "concreto_branco").faixa(arco(0, 360, r, 12).map(([x, z]) => [x + p.x, z + p.z]), radiais(arco(0, 360, r, 12)), a, b);
        cesto(id, "piso", "grafite").faixa(arco(0, 360, r + 0.006, 15).map(([x, z]) => [x + p.x, z + p.z]), radiais(arco(0, 360, 1, 15)), Y, Y + 0.06);
        cesto(id, "tampa", "tampa").poligono(T, arco(0, 345, r, 15).map(([x, z]) => [x + p.x, z + p.z]), [], Y + CORTE - 0.004);
      }
      // --- Glass guards ---
      for (const g of d.casca ? [] : n.guarda_corpos || []) {
        if (g.forma !== "arco" && !g.pontos) continue;
        if (id === "T" && g.id === "estrado") continue; // comes with the throne
        const [cx, cz] = g.centro || [0, 0], partes = [];
        if (g.pontos) partes.push(g.pontos);
        else {
          let ini = null;
          const n2 = Math.ceil((g.t1 - g.t0) / 2);
          for (let k = 0; k <= n2; k++) {
            const t = mis(g.t0, g.t1, k / n2), vao = (g.vaos || []).some(([a, b]) => (((t - a) % 360) + 360) % 360 < b - a);
            if (vao) ini = null;
            else (ini ||= partes[partes.push([]) - 1]).push(P(t, g.r).map((q, i) => q + (i ? cz : cx)));
          }
        }
        for (const p of partes) if (p.length > 1) guarda(id, p, g.pontos ? retas(p) : radiais(p, cx, cz), Y, g.h || 1.1);
      }
    }

    // --- Ribbon stair ---
    const f = d.escada_fita;
    for (const l of f.lances) {
      const y0 = d.niveis[l.de].y, N = l.espelhos, p1 = Math.round((N * (l.tm0 - l.t0)) / (l.tm0 - l.t0 + l.t1 - l.tm1)), [cx, cz] = f.centro,
        ang = (k) => (k <= p1 ? mis(l.t0, l.tm0, k / p1) : mis(l.tm1, l.t1, (k - p1) / (N - p1))), linha = [];
      const poe = (pts) => pts.map(([x, z]) => [x + cx, z + cz]);
      for (let k = 0; k < N; k++) {
        const a = ang(k), b = k === p1 - 1 || k === p1 ? null : ang(k + 1), y = y0 + l.h * (k + 1), fim = k === p1 - 1 ? l.tm1 : b ?? ang(k + 1);
        // Walnut tread, 5 cm thick, with a small nose over the step below.
        const de = a - 0.25, ate = k === N - 1 ? l.t1 + 0.2 : fim, A = poe(arco(de, ate, f.r_interno + 0.06, 2)), B = poe(arco(de, ate, f.r_externo - 0.06, 2)), c = cesto(l.de, "casca", "madeira_nogueira");
        c.plano(A, B, y, y, 1);
        c.plano(A, B, y - 0.05, y - 0.05, -1);
        c.faixa(A, radiais(A, cx, cz).map(([x, z]) => [-x, -z]), y - 0.05, y);
        c.faixa(B, radiais(B, cx, cz), y - 0.05, y);
        const nz = [-Math.cos(a * G), Math.sin(a * G)];
        c.faixa([A[0], B[0]], [nz, nz], y - 0.05, y);
        c.faixa([A.at(-1), B.at(-1)], [[-nz[0], -nz[1]], [-nz[0], -nz[1]]], y - 0.05, y);
      }
      // The ribbon itself: a slim box that follows the slope, and glass on both sides.
      const altura = (t) => (t <= l.tm0 ? mis(0, p1, (t - l.t0) / (l.tm0 - l.t0)) : t >= l.tm1 ? mis(p1, N, (t - l.tm1) / (l.t1 - l.tm1)) : p1) * l.h + y0;
      for (let k = 0; k <= 64; k++) { const t = mis(l.t0, l.t1, k / 64); linha.push([t, altura(t)]); }
      const em = (r) => linha.map(([t]) => P(t, r)).map(([x, z]) => [x + cx, z + cz]), ys = (o) => linha.map(([, y]) => y + o), c = cesto(l.de, "casca", "concreto_branco"), ri = f.r_interno + 0.42, re = f.r_externo - 0.42, I = em(ri), E = em(re);
      c.faixa(I, radiais(I, cx, cz).map(([x, z]) => [-x, -z]), ys(-0.34), ys(0.08));
      c.faixa(E, radiais(E, cx, cz), ys(-0.34), ys(0.08));
      c.plano(I, E, ys(-0.34), ys(-0.34), -1);
      for (const [r, s] of [[f.r_interno + 0.03, -1], [f.r_externo - 0.03, 1]]) {
        const p = em(r), nr = radiais(p, cx, cz).map(([x, z]) => [x * s, z * s]);
        cesto(l.de, "casca", "vidro").faixa(p, nr, ys(0.02), ys(1.12));
        tubo(l.de, "casca", "aco", p.map(([x, z], k) => [x, linha[k][1] + 1.13, z]), 0.021);
        tubo(l.de, "casca", "grafite", p.map(([x, z], k) => [x, linha[k][1] + 0.02, z]), 0.03);
      }
      // Landing that reaches the gallery.
      const t2 = l.t1 + (f.patamar_de_chegada_graus || 10), y = d.niveis[l.para].y, A = poe(arco(l.t1, t2, f.r_interno, 2)), B = poe(arco(l.t1, t2, 8.01, 2));
      cesto(l.para, "polidos", (d.materiais.base.galeria_piso || "granito") + "|" + (d.materiais.base.galeria_piso_cor || "#d9d8d4") + "|polido").plano(A, B, y, y, 1);
      cesto(l.para, "casca", "concreto_branco").plano(A, B, y - 0.3, y - 0.3, -1);
      cesto(l.para, "casca", "concreto_branco").faixa(A, radiais(A, cx, cz).map(([x, z]) => [-x, -z]), y - 0.3, y);
      const u = P(t2, 1), nz = [Math.cos(t2 * G), -Math.sin(t2 * G)];
      cesto(l.para, "casca", "concreto_branco").faixa([A.at(-1), B.at(-1)], [nz, nz], y - 0.3, y);
      guarda(l.para, A, radiais(A, cx, cz).map(([x, z]) => [-x, -z]), y);
      if (l === f.lances.at(-1)) guarda(l.para, [A.at(-1), B.at(-1)], [nz, nz], y);
    }

    // --- Escape stairs: two plain flights inside each tower ---
    for (const e of d.escadas_emergencia || [])
      for (const [k, [N, h, p]] of Object.entries(e.espelhos)) {
        const [de, ate] = k.split("-"), n = d.niveis[de], t = n?.comodos.find((c) => c.nome === e.torre), s = t?.subambientes.find((q) => q.id === "escada_emerg");
        if (!s) continue;
        const a = s.yaw * G, em = (x, z) => [s.centro[0] + x * Math.cos(a) + z * Math.sin(a), s.centro[1] - x * Math.sin(a) + z * Math.cos(a)], m = N / 2, z0 = -s.dim[1] / 2 + e.patamar, c = cesto(de, "piso", "concreto_liso|#b9bbbc"), u = s.dim[0] / 2 - e.largura / 2 - 0.05;
        const degrau = (x, z, y, d2) => { const [px, pz] = em(x, z); c.caixa(px, y - h / 2, pz, e.largura, h, d2, a); };
        for (let i = 0; i < m; i++) degrau(-u, z0 + p * (i + 0.5), n.y + h * (i + 1), p + 0.02);
        const zt = z0 + p * m, [px, pz] = em(0, Math.min(zt + e.patamar / 2, s.dim[1] / 2 - e.patamar / 2));
        c.caixa(px, n.y + h * m - 0.08, pz, s.dim[0], 0.16, e.patamar, a);
        for (let i = 0; i < m; i++) degrau(u, zt - p * (i + 0.5), n.y + h * (m + i + 1), p + 0.02);
      }

    // --- Hinged doors: one drawing of leaves per storey and material ---
    const giros = [];
    for (const id of ids) {
      const n = d.niveis[id], lista = n.aberturas.filter((a) => !/^correr|^vão|elevador|portão|seccional/.test(a.tipo));
      for (const a of lista) {
        const yaw = a.yaw * G, c = Math.cos(yaw), s = Math.sin(yaw), q = cesto(id, "piso", "grafite"), W = a.larg / 2;
        for (const k of [-1, 1]) q.caixa(a.x + k * (W + 0.02) * c, n.y + a.alt / 2, a.z - k * (W + 0.02) * s, 0.05, a.alt, 0.22, yaw);
        q.caixa(a.x, n.y + a.alt + 0.02, a.z, a.larg + 0.09, 0.05, 0.22, yaw);
      }
      for (const [tipo, chave] of [[/giro/, "madeira_nogueira"], [/^(?!.*giro)/, "metal_escovado|#5a5e63"]]) {
        const folhas = lista.filter((a) => tipo.test(a.tipo)).flatMap((a) => (a.larg > 1.15 || /dupla/.test(a.tipo) ? [-1, 1].map((k) => ({ a, k, w: a.larg / 2 - 0.004 })) : [{ a, k: -1, w: a.larg - 0.006 }]));
        if (!folhas.length) continue;
        const cz = new Cesto();
        cz.caixa(0.5, 0.5, 0, 1, 1, 1);
        const g = cz.geometria(T), m = new T.InstancedMesh(g, material(chave), folhas.length);
        m.castShadow = m.receiveShadow = true;
        m.name = "portas de giro " + id;
        niveis[id].piso.add(m);
        const mx = new T.Matrix4(), q = new T.Quaternion(), Yx = new T.Vector3(0, 1, 0);
        const poe = (i) => {
          const { a, k, w } = folhas[i], yaw = a.yaw * G, x = a.x + (k * a.larg * Math.cos(yaw)) / 2, z = a.z - (k * a.larg * Math.sin(yaw)) / 2, ab = (folhas[i].abre || 0) * 1.5;
          m.setMatrixAt(i, mx.compose(new T.Vector3(x, n.y + 0.008, z), q.setFromAxisAngle(Yx, yaw + (k > 0 ? Math.PI : 0) + (k > 0 ? -ab : ab)), new T.Vector3(w, a.alt - 0.012, 0.045)));
        };
        folhas.forEach((_, i) => poe(i));
        giros.push({ m, folhas, poe, y: n.y });
      }
    }

    aviso("materiais");
    const montar = () => {
      for (const [k, c] of cestos) {
        const [id, parte, chave] = k.split("\n");
        if (!c.p.length) continue;
        const m = new T.Mesh(c.geometria(T), material(chave));
        m.name = parte + " " + chave;
        const transp = m.material.transparent;
        m.castShadow = !transp && parte !== "teto";
        m.receiveShadow = !transp;
        niveis[id][parte].add(m);
      }
      cestos.clear();
    };
    const ferramentas = { T, planta: d, G, P, arco, mis, radiais, retas, contorno, testeira, cesto, muro, caixilho, vidraca, tubo, guarda, material, niveis, vivos };
    if (typeof CasaExterior !== "undefined") CasaExterior(ferramentas);
    montar();
    await Promise.all(esperas);

    let modo = "casa", atual = null;
    function ver(m, id = atual) {
      modo = m;
      atual = id;
      const k = ids.indexOf(id);
      ids.forEach((i, j) => {
        const o = niveis[i], corte = m === "andar" && k >= 0;
        o.grupo.visible = !corte || j <= k;
        o.alto.visible = o.teto.visible = !(corte && j === k);
        o.tampa.visible = corte && j === k;
      });
      niveis.fora.grupo.visible = !(m === "andar" && k >= 0);
      return api;
    }
    const api = {
      grupo, niveis, ids, planta: d, material, materiais, ferramentas, ver,
      get modo() { return modo; },
      get nivel() { return atual; },
      // Doors that swing open for whoever comes close: gente = [{x,y,z}]
      update(t, dt, gente = []) {
        for (const g of giros) {
          let mexeu = false;
          g.folhas.forEach((f, i) => {
            const a = f.a, perto = gente.some((p) => Math.abs(p.y - g.y) < 1.2 && Math.hypot(p.x - a.x, p.z - a.z) < 1.25), alvo = perto ? 1 : 0, antes = f.abre || 0;
            f.abre = Math.max(0, Math.min(1, antes + (alvo ? dt / 0.5 : -dt / 0.9)));
            if (f.abre !== antes) (mexeu = true), g.poe(i);
          });
          if (mexeu) g.m.instanceMatrix.needsUpdate = true;
        }
        for (const v of vivos) v(t, dt, gente);
      },
    };
    return api;
  }
  return { criar, Cesto, TAM, CORTE };
})();
if (typeof module !== "undefined") module.exports = Casa;
