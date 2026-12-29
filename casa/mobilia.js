/* Mobília da Casa do Ultron. Script global: window.Mobilia. Código próprio, sem dependência além do three r160.
   Partes: 1-forma (marcenaria de malhas), 2-materiais, 3 a 5 peças, 6-montagem. Fonte em src/, juntar com montar.sh. */
(function (raiz) {
  "use strict";
  const M = (raiz.Mobilia = raiz.Mobilia || {});
  const { PI, sin, cos, min, max, abs, sqrt, hypot, floor, round } = Math;
  M._ = { PECAS: {} };

  // Aleatório com semente: a mesma casa sai igual em toda visita.
  const sorte = (M._.sorte = (s) => {
    let a = (s * 2654435761) >>> 0 || 7;
    const f = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.entre = (x, y) => x + f() * (y - x);
    f.um = (l) => l[floor(f() * l.length)];
    return f;
  });

  // Cor hexadecimal (sRGB) para linear, com cache.
  const cache = {};
  const cor = (h) =>
    cache[h] ||
    (cache[h] = [1, 3, 5].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }));
  M._.cor = cor;

  // Acabamento padrão de cada material: cor (multiplica a textura), rugosidade, metal.
  const PAD = (M._.PAD = {
    liso: { cor: "#8a8a88", rug: 0.5, met: 0 },
    metal: { cor: "#9b9da0", rug: 0.4, met: 0.72 },
    nogueira: { cor: "#664a37", rug: 0.5, met: 0 },
    carvalho: { cor: "#b08f69", rug: 0.5, met: 0 },
    marmore: { cor: "#ffffff", rug: 0.5, met: 0 },
    concreto: { cor: "#cfccc6", rug: 0.5, met: 0 },
    tecido: { cor: "#a59d90", rug: 0.5, met: 0 },
    couro: { cor: "#54341f", rug: 0.5, met: 0 },
    rocha: { cor: "#7a736a", rug: 0.5, met: 0 },
    pedra: { cor: "#56585a", rug: 0.42, met: 0 },
    furos: { cor: "#4a4d52", rug: 0.45, met: 0.6 },
    vidro: { cor: "#eef4f3", rug: 0.03, met: 0, op: 0.1 },
  });
  // Eixo do veio na textura: nogueira corre em U, carvalho corre em V. esc = repetições por metro.
  const TEX = { nogueira: { veio: "u", esc: 0.62 }, carvalho: { veio: "v", esc: 0.62 }, tecido: { esc: 2.2 }, couro: { esc: 1.2 }, metal: { veio: "u", esc: 1 }, concreto: { esc: 0.5 }, rocha: { esc: 0.36, veio: "u" }, pedra: { esc: 0.45 }, marmore: { esc: 0.7 } };

  class Forma {
    constructor(T, lod = 0) {
      this.T = T;
      this.lod = lod;
      this.b = {};
      this.m = new T.Matrix4();
      this.telas = [];
      this.glbs = [];
      this.especiais = [];
      this.rnd = sorte(1);
    }
    buf(mat) {
      if (!PAD[mat]) throw new Error("material " + mat);
      return this.b[mat] || (this.b[mat] = { p: [], n: [], u: [], c: [], r: [], i: [] });
    }
    get tris() {
      let s = 0;
      for (const k in this.b) s += this.b[k].i.length / 3;
      return s;
    }
    // Executa fn com a origem deslocada e girada.
    em(pos, rot, fn, esc) {
      const T = this.T, velha = this.m;
      const q = new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0]), "YXZ"));
      this.m = velha.clone().multiply(new T.Matrix4().compose(new T.Vector3(...pos), q, new T.Vector3(...(esc || [1, 1, 1]))));
      fn();
      this.m = velha;
      return this;
    }
    // Coloca vértices locais no balde, já na matriz atual. V = [[x,y,z,nx,ny,nz,u,v],...]; I = índices.
    por(mat, V, I, o = {}) {
      const B = this.buf(mat), P = PAD[mat], e = this.m.elements, k0 = B.p.length / 3;
      const c = cor(o.cor || P.cor), op = o.op ?? P.op ?? 1;
      const r = [o.rug ?? P.rug, o.met ?? P.met, min(1, (o.luz || 0) / 16)];
      const det = this.m.determinant() < 0, var_ = o.tom ? 1 + (this.rnd() - 0.5) * o.tom : 1;
      for (const a of V) {
        const [x, y, z, a1, a2, a3, u, v] = a;
        B.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        let X = e[0] * a1 + e[4] * a2 + e[8] * a3, Y = e[1] * a1 + e[5] * a2 + e[9] * a3, Z = e[2] * a1 + e[6] * a2 + e[10] * a3;
        const l = hypot(X, Y, Z) || 1;
        B.n.push(X / l, Y / l, Z / l);
        B.u.push(u, v);
        B.c.push(c[0] * var_, c[1] * var_, c[2] * var_, op);
        B.r.push(r[0], r[1], r[2]);
      }
      if (det) for (let i = 0; i < I.length; i += 3) B.i.push(k0 + I[i], k0 + I[i + 2], k0 + I[i + 1]);
      else for (const i of I) B.i.push(k0 + i);
      return this;
    }
    // Junta outra forma já pronta, transformada por uma matriz.
    anexar(f, mat) {
      const e = mat.elements, det = mat.determinant() < 0;
      for (const k in f.b) {
        const A = f.b[k], B = this.buf(k), k0 = B.p.length / 3;
        for (let i = 0; i < A.p.length; i += 3) {
          const x = A.p[i], y = A.p[i + 1], z = A.p[i + 2], a = A.n[i], b = A.n[i + 1], c = A.n[i + 2];
          B.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
          const X = e[0] * a + e[4] * b + e[8] * c, Y = e[1] * a + e[5] * b + e[9] * c, Z = e[2] * a + e[6] * b + e[10] * c, l = hypot(X, Y, Z) || 1;
          B.n.push(X / l, Y / l, Z / l);
        }
        for (const x of A.u) B.u.push(x);
        for (const x of A.c) B.c.push(x);
        for (const x of A.r) B.r.push(x);
        for (let i = 0; i < A.i.length; i += 3) B.i.push(k0 + A.i[i], k0 + A.i[i + (det ? 2 : 1)], k0 + A.i[i + (det ? 1 : 2)]);
      }
      for (const t of f.telas) this.telas.push({ ...t, m: mat.clone().multiply(t.m) });
      for (const g of f.glbs) this.glbs.push({ ...g, m: mat.clone().multiply(g.m) });
      for (const s of f.especiais) this.especiais.push({ ...s, m: mat.clone().multiply(s.m) });
    }
    uv(mat, veio, k, x, y, z, du, dv) {
      // Projeta na face de normal k; o veio segue a maior medida da peça.
      const t = TEX[mat] || {}, p = [x, y, z], a = k === 0 ? 2 : 0, b = k === 1 ? 2 : 1, e = t.esc || 1;
      let g = a, o = b;
      if (veio === b) (g = b), (o = a);
      return t.veio === "v" ? [p[o] * e + du, p[g] * e + dv] : [p[g] * e + du, p[o] * e + dv];
    }
    // Caixa com quina: centro em x,z; base em y. o.r = raio, o.s = segmentos (0 = chanfro reto), o.bojo = almofada.
    cx(mat, w, h, d, x = 0, y = 0, z = 0, o = {}) {
      if (o.rot) {
        const { rot, ...r } = o;
        return this.em([x, y + h / 2, z], rot, () => this.cx(mat, w, h, d, 0, -h / 2, 0, r));
      }
      const H = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z], menor = min(...H);
      let r = min(o.r ?? 0.004, menor * 0.98), s = o.s ?? (r > 0.014 ? 2 : 0);
      if (this.lod) (s = r > 0.03 ? 1 : 0), r < 0.03 && (r = 0);
      const L = o.veio != null ? "xyz".indexOf(o.veio) : H.indexOf(max(...H));
      const du = (TEX[mat] || {}).veio ? this.rnd() : 0, dv = (TEX[mat] || {}).veio ? this.rnd() : 0;
      const V = [], I = [];
      const tri = (a, b, c) => {
        const A = V[a], B = V[b], D = V[c];
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
        const s0 = (uy * vz - uz * vy) * (A[0] + B[0] + D[0] - 3 * C[0]) + (uz * vx - ux * vz) * (A[1] + B[1] + D[1] - 3 * C[1]) + (ux * vy - uy * vx) * (A[2] + B[2] + D[2] - 3 * C[2]);
        s0 >= 0 ? I.push(a, b, c) : I.push(a, c, b);
      };
      if (!s && !o.bojo) {
        const id = {};
        for (let k = 0; k < 3; k++)
          for (const sg of [-1, 1]) {
            const a = (k + 1) % 3, b = (k + 2) % 3, f = [];
            for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
              const p = [0, 0, 0], n = [0, 0, 0], sinal = [0, 0, 0];
              p[k] = C[k] + sg * H[k];
              p[a] = C[a] + i * (H[a] - r);
              p[b] = C[b] + j * (H[b] - r);
              n[k] = sinal[k] = sg;
              sinal[a] = i;
              sinal[b] = j;
              f.push(V.length);
              id[k + sinal.join()] = V.length;
              V.push([...p, ...n, ...this.uv(mat, L, k, ...p, du, dv)]);
            }
            tri(f[0], f[1], f[2]);
            tri(f[0], f[2], f[3]);
          }
        if (r > 0)
          for (const a of [-1, 1])
            for (const b of [-1, 1]) {
              for (let e = 0; e < 3; e++) {
                // aresta paralela ao eixo e, entre as faces e+1 e e+2
                const k1 = (e + 1) % 3, k2 = (e + 2) % 3, S = (t) => { const v = [0, 0, 0]; v[e] = t; v[k1] = a; v[k2] = b; return v.join(); };
                const p = id[k1 + S(-1)], q = id[k1 + S(1)], u = id[k2 + S(-1)], v = id[k2 + S(1)];
                tri(p, q, v);
                tri(p, v, u);
              }
              for (const c of [-1, 1]) { const S = [a, b, c].join(); tri(id[0 + S], id[1 + S], id[2 + S]); }
            }
        return this.por(mat, V, I, o);
      }
      s = max(1, s);
      const bj = o.bojo || 0, n = bj ? (this.lod ? 2 : o.n || 5) : 1, G = [];
      for (let i = 0; i <= s; i++) G.push([-1, -PI / 4 + (PI / 4) * (i / s)]);
      for (let i = 1; i < n; i++) G.push([-1 + (2 * i) / n, 0]);
      for (let i = 0; i <= s; i++) G.push([1, (PI / 4) * (i / s)]);
      const N = G.length;
      for (let k = 0; k < 3; k++)
        for (const sg of [-1, 1]) {
          const a = (k + 1) % 3, b = (k + 2) % 3, k0 = V.length;
          for (const [ca, ta] of G)
            for (const [cb, tb] of G) {
              const D = [0, 0, 0], p = [0, 0, 0];
              D[k] = sg;
              D[a] = Math.tan(ta);
              D[b] = Math.tan(tb);
              const l = hypot(...D);
              for (let q = 0; q < 3; q++) D[q] /= l;
              p[k] = sg * (H[k] - r) + r * D[k];
              p[a] = ca * (H[a] - r) + r * D[a];
              p[b] = cb * (H[b] - r) + r * D[b];
              if (bj) {
                const t = [0, 1, 2].map((q) => 1 - min(1, abs(p[q]) / H[q]) ** 2.4);
                for (let q = 0; q < 3; q++) p[q] += D[q] * bj * (H[q] < 0.35 * max(...H) || o.todo ? 1 : 0.35) * t[(q + 1) % 3] ** 0.8 * t[(q + 2) % 3] ** 0.8 * (abs(p[q]) / H[q] > 0.5 ? 1 : 0);
              }
              for (let q = 0; q < 3; q++) p[q] += C[q];
              V.push([...p, ...D, ...this.uv(mat, L, k, ...p, du, dv)]);
            }
          for (let i = 0; i < N - 1; i++)
            for (let j = 0; j < N - 1; j++) {
              const q = k0 + i * N + j;
              tri(q, q + N, q + N + 1);
              tri(q, q + N + 1, q + 1);
            }
        }
      if (bj) suaviza(V, I);
      return this.por(mat, V, I, o);
    }
    // Almofada: caixa bem arredondada, com barriga, e opcional costura (vivo) em volta.
    almofada(mat, w, h, d, x, y, z, o = {}) {
      const r = o.r ?? min(w, h, d) * 0.38;
      this.cx(mat, w, h, d, x, y, z, { r, s: 3, bojo: 0.016, n: 4, ...o });
      if (o.vivo && !this.lod) {
        const fn = () => {
          // o vivo contorna a face maior, na aresta de cima
          const e = [w, h, d].indexOf(min(w, h, d)), lado = [w, h, d], a = e === 0 ? 2 : 0, b = e === 1 ? 2 : 1;
          for (const sg of o.vivo === 2 ? [-1, 1] : [1]) {
            const P = [], R = r * 0.98, ha = lado[a] / 2 - 0.29 * r, hb = lado[b] / 2 - 0.29 * r;
            for (const [i, j, t0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
              for (let q = 0; q <= 3; q++) {
                const t = (t0 + q / 3) * (PI / 2), p = [0, 0, 0];
                p[a] = i * (ha - R * 0.7) + R * 0.7 * cos(t);
                p[b] = j * (hb - R * 0.7) + R * 0.7 * sin(t);
                p[e] = sg * (lado[e] / 2 - 0.29 * r);
                P.push(p);
              }
            this.tubo(mat, P, 0.0045, { fechado: true, seg: 5, cor: o.corVivo || o.cor });
          }
        };
        this.em([x, y + h / 2, z], o.rot, fn);
      }
      return this;
    }
    // Sólido de revolução: perfil [[raio, y], ...] de baixo para cima (por fora). Chanfros curtos pegam a normal da face vizinha.
    torno(mat, perfil, x = 0, y = 0, z = 0, o = {}) {
      if (o.rot) { const { rot, ...r } = o; return this.em([x, y, z], rot, () => this.torno(mat, perfil, 0, 0, 0, r)); }
      const R = max(...perfil.map((p) => p[0]));
      let seg = o.seg || (R > 0.6 ? 64 : R > 0.2 ? 40 : R > 0.06 ? 24 : R > 0.02 ? 14 : 8);
      const arco = o.arco ?? 2 * PI, ini = o.ini || 0;
      if (this.lod) seg = max(6, round(seg / 2.4));
      seg = max(3, round((seg * arco) / (2 * PI)));
      const S = [];
      let q = perfil;
      for (let i = 0; i < q.length - 1; i++) {
        const dr = q[i + 1][0] - q[i][0], dy = q[i + 1][1] - q[i][1], l = hypot(dr, dy);
        if (l > 1e-6) S.push({ a: q[i], b: q[i + 1], n: [dy / l, -dr / l], l });
      }
      const curto = S.map((s, i) => { const v = [S[i - 1], S[i + 1]].filter(Boolean).map((t) => t.l); return s.l < 0.02 && s.l < 0.6 * min(...v, 9) && v.length === 2; });
      const nv = (i, lado) => {
        // normal no começo (lado=0) ou no fim (lado=1) do trecho i
        const s = S[i], viz = S[lado ? i + 1 : i - 1];
        if (!viz) return s.n;
        if (curto[i]) return viz.n;
        if (curto[lado ? i + 1 : i - 1]) return s.n;
        const c = s.n[0] * viz.n[0] + s.n[1] * viz.n[1];
        if (c < 0.74) return s.n;
        const v = [s.n[0] + viz.n[0], s.n[1] + viz.n[1]], l = hypot(...v);
        return [v[0] / l, v[1] / l];
      };
      const V = [], I = [], t = TEX[mat] || {}, e = t.esc || 1;
      let vl = 0;
      S.forEach((s, i) => {
        if (this.lod && curto[i]) { vl += s.l; }
        const plano = abs(s.n[1]) > 0.75, k0 = V.length;
        for (let j = 0; j <= seg; j++) {
          const th = ini + (arco * j) / seg, S1 = sin(th), C1 = cos(th);
          for (const f of [0, 1]) {
            const p = f ? s.b : s.a, n = nv(i, f);
            const u = plano ? [p[0] * S1 * e, p[0] * C1 * e] : t.veio === "u" ? [(p[1] + vl) * e, th * R * e] : [th * R * e, (vl + f * s.l) * e];
            V.push([p[0] * S1 + x, p[1] + y, p[0] * C1 + z, n[0] * S1, n[1], n[0] * C1, ...u]);
          }
        }
        for (let j = 0; j < seg; j++) {
          const a = k0 + j * 2;
          if (s.a[0] > 1e-6) I.push(a, a + 2, a + 1);
          if (s.b[0] > 1e-6) I.push(a + 1, a + 2, a + 3);
        }
        vl += s.l;
      });
      return this.por(mat, V, I, o);
    }
    // Cilindro com chanfro. o.r2 = raio de cima; o.oco = raio interno (anel).
    cil(mat, r, h, x = 0, y = 0, z = 0, o = {}) {
      const r2 = o.r2 ?? r, c = min(o.ch ?? 0.003, h * 0.3, r * 0.4);
      if (o.oco) {
        const i = o.oco;
        return this.torno(mat, [[i, h - c], [i, c], [i + c, 0], [r - c, 0], [r, c], [r, h - c], [r - c, h], [i + c, h], [i, h - c]], x, y, z, o);
      }
      return this.torno(mat, [[0, 0], [r - c, 0], [r, c], [r2, h - c], [r2 - c, h], [0, h]], x, y, z, o);
    }
    // Extrusão de polígono [[x,y],...] na espessura e (eixo z, centrada). o.deitado: polígono em [x,z], subindo de y.
    ext(mat, pts, esp, x = 0, y = 0, z = 0, o = {}) {
      if (o.deitado) { const { deitado, ...r } = o; return this.em([x, y + esp / 2, z], [-PI / 2, 0, 0], () => this.ext(mat, pts.map(([a, b]) => [a, -b]), esp, 0, 0, 0, r)); }
      if (o.rot) { const { rot, ...r } = o; return this.em([x, y, z], rot, () => this.ext(mat, pts, esp, 0, 0, 0, r)); }
      const T = this.T, U = T.ShapeUtils;
      let P = pts.map(([a, b]) => new T.Vector2(a, b));
      if (U.area(P) < 0) P.reverse();
      const n = P.length, c = this.lod ? 0 : min(o.r ?? 0.004, esp * 0.45), h = esp / 2;
      const E = P.map((p, i) => { const q = P[(i + 1) % n], l = p.distanceTo(q) || 1; return [(q.y - p.y) / l, -(q.x - p.x) / l]; });
      const Q = P.map((p, i) => {
        const a = E[(i + n - 1) % n], b = E[i], mx = a[0] + b[0], my = a[1] + b[1], k = max(0.5, (mx * mx + my * my) / 2);
        return new T.Vector2(p.x - (mx / k) * c, p.y - (my / k) * c);
      });
      const V = [], I = [], t = TEX[mat] || {}, e = t.esc || 1, xs = P.map((p) => p.x), ys = P.map((p) => p.y);
      const deX = o.veio ? o.veio === "x" : max(...xs) - min(...xs) >= max(...ys) - min(...ys);
      const uv = (a, b) => ((t.veio === "v") === deX ? [b * e, a * e] : [a * e, b * e]);
      const F = U.triangulateShape(Q, []);
      const tampa = {};
      for (const s of [1, -1]) {
        const k0 = (tampa[s] = V.length);
        for (const p of Q) V.push([p.x + x, p.y + y, s * h + z, 0, 0, s, ...uv(p.x, p.y)]);
        for (const [a, b, d] of F) s > 0 ? I.push(k0 + a, k0 + b, k0 + d) : I.push(k0 + a, k0 + d, k0 + b);
      }
      let per = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = E[(i + n - 1) % n], b = E[i], d = E[j], l = P[i].distanceTo(P[j]);
        const N = (u, v) => { if (u[0] * v[0] + u[1] * v[1] < 0.8) return v; const m = [u[0] + v[0], u[1] + v[1]], k = hypot(...m); return [m[0] / k, m[1] / k]; };
        const n1 = N(a, b), n2 = N(d, b), k = V.length;
        for (const [p, m, u] of [[P[i], n1, per], [P[j], n2, per + l]])
          for (const s of [1, -1]) V.push([p.x + x, p.y + y, s * (h - c) + z, m[0], m[1], 0, ...(t.veio === "v" ? [s * h * e, u * e] : [u * e, s * h * e])]);
        I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
        if (c) {
          I.push(tampa[1] + i, k, tampa[1] + j, tampa[1] + j, k, k + 2);
          I.push(tampa[-1] + i, tampa[-1] + j, k + 1, tampa[-1] + j, k + 3, k + 1);
        }
        per += l;
      }
      return this.por(mat, V, I, o);
    }
    // Tubo por pontos. o.suave = amostras de curva entre pontos; o.fechado.
    tubo(mat, pts, r, o = {}) {
      const T = this.T;
      let P = pts.map((p) => new T.Vector3(...p));
      if (o.suave) P = new T.CatmullRomCurve3(P, !!o.fechado, "centripetal").getPoints(this.lod ? P.length : o.suave * P.length);
      if (o.suave && o.fechado) P.pop();
      const seg = this.lod ? 4 : o.seg || (r > 0.012 ? 12 : 7), n = P.length, V = [], I = [];
      const tan = P.map((p, i) => {
        const a = o.fechado ? P[(i + n - 1) % n] : P[max(0, i - 1)], b = o.fechado ? P[(i + 1) % n] : P[min(n - 1, i + 1)];
        return b.clone().sub(a).normalize();
      });
      let N = new T.Vector3(0, 1, 0);
      if (abs(tan[0].y) > 0.9) N.set(1, 0, 0);
      N.sub(tan[0].clone().multiplyScalar(N.dot(tan[0]))).normalize();
      let l = 0;
      const e = (TEX[mat] || {}).esc || 1, aneis = o.fechado ? n + 1 : n;
      for (let i = 0; i < aneis; i++) {
        const q = i % n, t = tan[q];
        if (i) l += P[q].distanceTo(P[(i - 1) % n]);
        N.sub(t.clone().multiplyScalar(N.dot(t))).normalize();
        const B = t.clone().cross(N), k = typeof r === "function" ? r(i / (n - 1)) : r;
        for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * 2 * PI, d = N.clone().multiplyScalar(cos(a)).addScaledVector(B, sin(a));
          V.push([P[q].x + d.x * k, P[q].y + d.y * k, P[q].z + d.z * k, d.x, d.y, d.z, a * k * e, l * e]);
        }
      }
      for (let i = 0; i < aneis - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
      if (!o.fechado && !o.semTampa)
        for (const [i, s] of [[0, -1], [n - 1, 1]]) {
          const k = V.length, t = tan[i];
          for (let j = 0; j < seg; j++) { const p = V[i * (seg + 1) + j]; V.push([p[0], p[1], p[2], t.x * s, t.y * s, t.z * s, 0, 0]); }
          for (let j = 1; j < seg - 1; j++) s > 0 ? I.push(k, k + j, k + j + 1) : I.push(k, k + j + 1, k + j);
        }
      return this.por(mat, V, I, o);
    }
    // Folha de planta: lâmina dobrada no meio, dos dois lados.
    folha(c, larg, pos, rot, o = {}) {
      return this.em(pos, rot, () => {
        const V = [], I = [], n = this.lod ? 2 : 5, cai = o.cai ?? 0.35;
        for (const s of [1, -1])
          for (let i = 0; i <= n; i++) {
            const t = i / n, w = (larg / 2) * sin(PI * min(1, t * 0.94 + 0.06)) ** 0.75, a = t * cai * 2;
            const y = c * t * cos(a * 0.6), z = c * t * sin(a * 0.8);
            for (const q of [-1, 0, 1]) V.push([q * w, y, z - (q ? 0 : 1) * -w * 0.22, q * 0.35, -sin(a) * s, cos(a) * s, 0, 0]);
          }
        for (const s of [0, 1])
          for (let i = 0; i < n; i++)
            for (const q of [0, 1]) {
              const a = s * (n + 1) * 3 + i * 3 + q;
              s ? I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) : I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
            }
        this.por("liso", V, I, { cor: o.cor || "#3c5a2c", rug: 0.55, tom: 0.35 });
      });
    }
    // Tela: vidro escuro no lugar e registro para a tecnologia ligar.
    tela(w, h, x, y, z, o = {}) {
      this.em([x, y, z], [o.incl || 0, o.yaw || 0, 0], () => {
        this.telas.push({ m: this.m.clone().multiply(new this.T.Matrix4().makeTranslation(0, 0, 0.0008)), w, h, tipo: o.tipo || "tela" });
        const a = w / 2, b = h / 2;
        this.por("liso", [[-a, -b, 0, 0, 0, 1, 0, 0], [a, -b, 0, 0, 0, 1, 1, 0], [a, b, 0, 0, 0, 1, 1, 1], [-a, b, 0, 0, 0, 1, 0, 1]], [0, 1, 2, 0, 2, 3], { cor: "#0a0a0c", rug: 0.16, met: 0 });
      });
      return this;
    }
    // Modelo do catálogo dentro de uma peça (plantas, por exemplo).
    glb(nome, x, y, z, rot = [0, 0, 0], esc = 1) {
      return this.em([x, y, z], rot, () => this.glbs.push({ nome, m: this.m.clone() }), Array.isArray(esc) ? esc : [esc, esc, esc]);
    }
    // Parte que precisa ser malha própria (vidro clicável): sai fora da junção por material.
    especial(tipo, fn) {
      const f = new Forma(this.T, this.lod);
      fn(f);
      this.especiais.push({ tipo, forma: f, m: this.m.clone() });
      return this;
    }
    par(fn) { fn(-1); fn(1); return this; }
    rep(n, passo, fn) { for (let i = 0; i < n; i++) fn((i - (n - 1) / 2) * passo, i); return this; }
  }

  // Normais lisas por posição (almofadas).
  function suaviza(V, I) {
    const S = new Map(), ch = V.map((v) => round(v[0] * 5000) + "," + round(v[1] * 5000) + "," + round(v[2] * 5000));
    for (let i = 0; i < I.length; i += 3) {
      const [A, B, C] = [V[I[i]], V[I[i + 1]], V[I[i + 2]]];
      const a = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], b = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      for (let q = 0; q < 3; q++) { const k = ch[I[i + q]], s = S.get(k) || [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; S.set(k, s); }
    }
    V.forEach((v, i) => { const s = S.get(ch[i]); if (s) { const l = hypot(...s) || 1; v[3] = s[0] / l; v[4] = s[1] / l; v[5] = s[2] / l; } });
  }
  M._.Forma = Forma;
})(window);
(function (raiz) {
  "use strict";
  const { sorte } = raiz.Mobilia._;
  const { PI, sin, abs, floor, min, max } = Math;

  // Ruído de valor que repete sem emenda, para os desenhos próprios (mármore e escovado).
  function ruido(n, sem) {
    const r = sorte(sem), g = Float32Array.from({ length: n * n }, r), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      x = ((x % n) + n) % n; y = ((y % n) + n) % n;
      const i = floor(x), j = floor(y), a = s(x - i), b = s(y - j), i1 = (i + 1) % n, j1 = (j + 1) % n;
      return (g[j * n + i] * (1 - a) + g[j * n + i1] * a) * (1 - b) + (g[j1 * n + i] * (1 - a) + g[j1 * n + i1] * a) * b;
    };
  }
  function pinta(T, n, fn, srgb) {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const x = c.getContext("2d"), d = x.createImageData(n, n);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { const p = fn(i / n, j / n); d.data[k] = p[0]; d.data[k + 1] = p[1]; d.data[k + 2] = p[2]; d.data[k + 3] = 255; }
    x.putImageData(d, 0, 0);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const marmore = (T) => {
    const a = ruido(4, 11), b = ruido(8, 12), c = ruido(16, 13), d = ruido(48, 14);
    const f = (u, v) => a(u * 4, v * 4) * 0.5 + b(u * 8, v * 8) * 0.28 + c(u * 16, v * 16) * 0.15 + d(u * 48, v * 48) * 0.07;
    return pinta(T, 512, (u, v) => {
      const w = f(u, v), w2 = f(v + 0.37, u + 0.11);
      const veia = (1 - min(1, abs(sin((u + v * 2) * 2 * PI * 0.5 + w * 9)) * 7)) ** 2 * (0.25 + w2 * 0.9);
      const fina = (1 - min(1, abs(sin((u * 2 - v) * 2 * PI * 0.5 + w2 * 13)) * 14)) ** 2 * w;
      const k = 1 - veia * 0.52 - fina * 0.34 - (w - 0.5) * 0.22;
      return [228 * k, 226 * k, 221 * k + 3];
    }, true);
  };
  const escovado = (T) => {
    const r = sorte(5), l = Array.from({ length: 256 }, () => r()), a = ruido(8, 6);
    // canal G = rugosidade relativa, com risco fino ao longo de U
    return pinta(T, 256, (u, v) => { const g = 128 + (l[floor(v * 256)] - 0.5) * 22 + (a(u * 8, v * 8) - 0.5) * 26; return [255, g, 255]; });
  };
  const furos = (T) => {
    // Chapa perfurada: malha de 25 mm, 4 furos por lado em 10 cm
    const t = pinta(T, 256, (u, v) => { const x = ((u * 4) % 1) - 0.5, y = ((v * 4) % 1) - 0.5, d = Math.hypot(x, y); const k = d < 0.17 ? 10 : d < 0.21 ? 90 : 225; return [k, k, k]; }, true);
    t.repeat.set(10, 10);
    return t;
  };

  // Troca de acabamento por vértice: cor, rugosidade, metal e luz própria. Um só programa para tudo que não tem textura.
  const PROG = `#include <common>
varying vec3 vRM;uniform float uLuz;uniform float uCinza;`;
  function tempera(mat, u, texturado, cinza = 0) {
    mat.vertexColors = true;
    const c = { value: cinza };
    mat.onBeforeCompile = (s) => {
      s.uniforms.uLuz = u.uLuz;
      s.uniforms.uCinza = c;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rm;varying vec3 vRM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRM=rm;").replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb=pow(vColor.rgb,vec3(2.2));");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", PROG)
        .replace("#include <map_fragment>", "#ifdef USE_MAP\nvec4 tx=texture2D(map,vMapUv);tx.rgb=mix(tx.rgb,vec3(dot(tx.rgb,vec3(.2126,.7152,.0722))),uCinza);diffuseColor*=tx;\n#endif")
        .replace("#include <roughnessmap_fragment>", texturado ? "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*vRM.x*2.,.04,1.);" : "float roughnessFactor=max(.04,vRM.x);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor=vRM.y;")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vRM.z*16.*uLuz;diffuseColor.rgb*=1.-step(.01,vRM.z)*.9;")
        // luz própria sai pura: sem reflexo do ambiente lavando o vermelho, o azul e o dourado
        .replace("#include <opaque_fragment>", "outgoingLight=mix(outgoingLight,totalEmissiveRadiance,step(.01,vRM.z));\n#include <opaque_fragment>");
    };
    mat.customProgramCacheKey = () => "mobilia" + (texturado ? 1 : 0);
    return mat;
  }

  // base: pasta "recursos/". dados: Map opcional com materiais prontos da casa (aproveita as texturas deles).
  raiz.Mobilia._.materiais = function (T, base, dados) {
    const ld = new T.TextureLoader(), u = { uLuz: { value: 1 } }, minhas = [], fila = [], planas = [];
    const tex = (nome, canal) => {
      const pronto = dados && (dados.get ? dados.get(nome) : dados[nome]), k = { cor: "map", normal: "normalMap", arm: "roughnessMap" }[canal];
      let t;
      if (pronto && pronto[k]) (t = pronto[k].clone()), t.repeat.set(1, 1), t.offset.set(0, 0), (t.rotation = 0), (t.needsUpdate = !!t.image);
      else fila.push(new Promise((ok) => { t = ld.load(base + "materiais/" + nome + "_" + canal + ".webp", ok, undefined, ok); }));
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 8;
      if (canal === "cor") t.colorSpace = T.SRGBColorSpace;
      minhas.push(t);
      return t;
    };
    const guarda = (t) => (minhas.push(t), t);
    const S = (o, texturado, cinza) => tempera(new T.MeshStandardMaterial({ roughness: 1, metalness: 1, ...o }), u, texturado, cinza);
    // A cor média da textura é descontada: a cor pedida na peça é a cor vista, com qualquer versão da textura.
    const nivela = (m) => {
      try {
        const c = document.createElement("canvas"), x = c.getContext("2d"), s = [0, 0, 0];
        c.width = c.height = 32; x.drawImage(m.map.image, 0, 0, 32, 32);
        const d = x.getImageData(0, 0, 32, 32).data;
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += (d[i + k] / 255) ** 2.2 / 1024;
        const L = 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2], q = m.userData.cinza || 0;
        m.color.setRGB(...s.map((v) => 1 / Math.max(0.03, v * (1 - q) + L * q)));
      } catch (e) {}
    };
    const pbr = (nome, o = {}, cinza = 0) => {
      const m = S({ map: tex(nome, "cor"), normalMap: tex(nome, "normal"), roughnessMap: tex(nome, "arm"), ...o }, true, cinza);
      m.userData.cinza = cinza; planas.push(m);
      return m;
    };
    const ns = (v) => new T.Vector2(v, v);
    const mats = {
      liso: S({}, false),
      metal: S({ roughnessMap: guarda(escovado(T)), roughness: 1 }, true),
      nogueira: pbr("madeira_nogueira", { normalScale: ns(0.5) }, 0.08),
      carvalho: pbr("madeira_carvalho", { normalScale: ns(0.6) }, 0.1),
      marmore: S({ map: guarda(marmore(T)), roughness: 0.22 }, true),
      concreto: pbr("concreto_branco", { normalScale: ns(0.6) }, 0.35),
      tecido: S({ normalMap: tex("tecido_linho", "normal"), roughnessMap: tex("tecido_linho", "arm"), normalScale: ns(1) }, true),
      couro: S({ normalMap: tex("couro_branco", "normal"), roughnessMap: tex("couro_branco", "arm"), normalScale: ns(0.8), roughness: 0.85 }, true),
      rocha: pbr("rocha_parede", { normalScale: ns(1) }, 0.75),
      pedra: pbr("granito", { normalScale: ns(0.35) }, 0.6),
      furos: S({ map: guarda(furos(T)) }, false),
      vidro: S({ transparent: true, depthWrite: false, side: T.DoubleSide }, false),
    };
    for (const k in mats) mats[k].name = "mobilia_" + k;
    mats.vidro.userData.vidro = true;
    return { mats, u, pronto: Promise.all(fila).then(() => planas.forEach(nivela)), descartar() { for (const k in mats) mats[k].dispose(); minhas.forEach((t) => t.dispose()); } };
  };
})(window);
/* Trabalho: mesas, telas, notebook e os objetos pequenos que dizem quem usa a mesa. Origem no centro da base, frente = +z. */
(function (raiz) {
  "use strict";
  const { PECAS, sorte } = raiz.Mobilia._;
  const { PI, sin, cos, min, max, abs } = Math;
  // Acabamentos sem textura
  const A = (raiz.Mobilia._.A = {
    grafite: { cor: "#3a3c41", rug: 0.4, met: 0.6 },
    grafiteEsc: { cor: "#222427", rug: 0.5, met: 0.3 },
    fosco: { cor: "#121314", rug: 0.62, met: 0 },
    borracha: { cor: "#161617", rug: 0.92, met: 0 },
    inox: { cor: "#bfc1c2", rug: 0.24, met: 1 },
    cromo: { cor: "#d4d6d8", rug: 0.09, met: 1 },
    branco: { cor: "#dcd9d2", rug: 0.42, met: 0 },
    papel: { cor: "#d9d4c8", rug: 0.9, met: 0 },
    latao: { cor: "#a8864e", rug: 0.3, met: 1 },
    breu: { cor: "#08080a", rug: 0.85, met: 0 },
    quente: { cor: "#ffd2a0", luz: 5 },
    rubro: { cor: "#ff0d0a", luz: 3 },
    laca: { cor: "#0b0b0d", rug: 0.12, met: 0 },
  });
  const LOMBOS = ["#4f3a2a", "#24343f", "#8b7a5c", "#d2cabb", "#2d3a2c", "#33322f", "#7a5a34", "#1d2126", "#9aa0a0", "#6d3f2a", "#c3b79f", "#3b4a55"];
  const O = (raiz.Mobilia._.O = {});

  O.caneca = (p, o = {}) => {
    const c = o.cor || p.rnd.um(["#26282b", "#d8d3c8", "#4b5a52", "#6f4a38", "#8d8a83"]), k = { cor: c, rug: 0.35 };
    p.torno("liso", [[0, 0], [0.034, 0], [0.038, 0.004], [0.04, 0.05], [0.0405, 0.092], [0.0385, 0.094], [0.0365, 0.092], [0.036, 0.078], [0, 0.077]], 0, 0, 0, { ...k, seg: 20 });
    p.cil("liso", 0.0358, 0.0012, 0, 0.0775, 0, { cor: o.cha ? "#8a4d1c" : "#1f120a", rug: 0.12, seg: 18 });
    if (!p.lod) p.tubo("liso", [[0.039, 0.078, 0], [0.058, 0.076, 0], [0.066, 0.05, 0], [0.056, 0.024, 0], [0.038, 0.02, 0]], 0.0048, { ...k, suave: 3, seg: 6 });
  };
  O.caderno = (p, o = {}) => {
    const c = o.cor || p.rnd.um(["#1c1d20", "#5a3420", "#2e3b38", "#73716b"]);
    p.cx("liso", 0.146, 0.003, 0.212, 0, 0, 0, { r: 0.001, cor: c, rug: 0.7 });
    p.cx("liso", 0.14, 0.011, 0.206, 0.001, 0.003, 0, { r: 0.0008, ...A.papel });
    p.cx("liso", 0.146, 0.003, 0.212, 0, 0.014, 0, { r: 0.001, cor: c, rug: 0.7 });
    p.cx("liso", 0.005, 0.0175, 0.213, 0.055, 0, 0, { r: 0.0008, cor: "#0e0e0f", rug: 0.8 });
    if (o.caneta !== 0) O.em(p, "caneta", -0.02, 0.017, 0.01, p.rnd.entre(-0.5, 0.5));
  };
  O.abertoCaderno = (p) => {
    p.cx("liso", 0.3, 0.003, 0.212, 0, 0, 0, { r: 0.001, cor: "#26241f", rug: 0.75 });
    for (const s of [-1, 1]) {
      p.em([s * 0.073, 0.003, 0], [0, 0, s * -0.045], () => {
        p.cx("liso", 0.144, 0.008, 0.204, 0, 0.002, 0, { r: 0.002, ...A.papel });
        // linhas escritas à mão, sem palavra legível
        if (!p.lod) p.rep(9, 0.017, (z, i) => { const w = p.rnd.entre(0.05, 0.115); if (s < 0 || i < 5) p.cx("liso", w, 0.0002, 0.0012, -0.058 + w / 2, 0.0101, z, { r: 0, cor: "#3c4048", rug: 0.9 }); });
      });
    }
    O.em(p, "caneta", 0.09, 0.0145, 0.05, 0.6);
  };
  O.caneta = (p) => {
    const c = p.rnd.um(["#15161a", "#8c8f92", "#2b3a4a"]);
    p.tubo("liso", [[0, 0.0045, -0.068], [0, 0.0045, 0.058]], 0.0043, { cor: c, rug: 0.3, met: 0.4, seg: 7 });
    p.torno("liso", [[0.004, 0], [0.0012, 0.012], [0, 0.0125]], 0, 0.0045, 0.058, { rot: [PI / 2, 0, 0], ...A.inox, seg: 7 });
    p.cx("liso", 0.0022, 0.0015, 0.036, 0, 0.0092, -0.046, { r: 0, ...A.inox });
  };
  O.livros = (p, o = {}) => {
    // pilha deitada
    let y = 0;
    const n = o.n || 3;
    for (let i = 0; i < n; i++) {
      const h = p.rnd.entre(0.018, 0.038), w = p.rnd.entre(0.15, 0.185) - i * 0.006, d = p.rnd.entre(0.21, 0.25) - i * 0.008, c = p.rnd.um(LOMBOS), g = p.rnd.entre(-0.14, 0.14);
      p.em([0, y, 0], [0, g, 0], () => {
        p.cx("liso", w, 0.0025, d, 0, 0, 0, { r: 0.0008, cor: c, rug: 0.7 });
        p.cx("liso", w - 0.008, h - 0.005, d - 0.008, 0.002, 0.0025, 0, { r: 0, ...A.papel });
        p.cx("liso", w, 0.0025, d, 0, h - 0.0025, 0, { r: 0.0008, cor: c, rug: 0.7 });
        p.cx("liso", 0.003, h, d, -w / 2 + 0.0015, 0, 0, { r: 0.001, cor: c, rug: 0.7 });
      });
      y += h;
    }
    return y;
  };
  // Fileira de livros em pé, de x0 a x1; lombada para +z.
  O.fileira = (p, x0, x1, y, z, hMax, o = {}) => {
    let x = x0;
    const r = p.rnd;
    while (x < x1 - 0.02) {
      const e = min(r.entre(0.016, 0.044), x1 - x), h = hMax * r.entre(0.68, 0.96), d = r.entre(0.15, 0.2), c = r.um(LOMBOS), tomba = !p.lod && r() < 0.06 && x1 - x > 0.1;
      p.em([x + e / 2, y, z], [0, 0, tomba ? -0.18 : 0], () => {
        if (p.lod) return p.cx("liso", e, h, d, 0, 0, -d / 2, { cor: c, rug: 0.7 });
        p.cx("liso", e, h, d, 0, 0, -d / 2, { r: 0.0022, cor: c, rug: 0.68, tom: 0.2 });
        p.cx("liso", e - 0.005, 0.001, d - 0.006, 0, h - 0.0002, -d / 2 - 0.002, { r: 0, ...A.papel });
        if (r() < 0.6) p.cx("liso", e * 0.8, 0.003, 0.0006, 0, h * r.entre(0.72, 0.88), 0.0002, { r: 0, cor: "#b59a63", rug: 0.4, met: 0.7 });
        if (r() < 0.4) p.cx("liso", e * 0.62, h * 0.16, 0.0006, 0, h * 0.42, 0.0002, { r: 0, cor: "#cfc7b6", rug: 0.8 });
      });
      x += e + 0.0012 + (tomba ? 0.05 : 0);
    }
  };
  O.luminaria = (p, o = {}) => {
    // Articulada: base, duas hastes, cabeça chata com luz quente embaixo
    const m = o.acab || A.grafite;
    p.cil("liso", 0.085, 0.014, 0, 0, 0, { ...m, ch: 0.004 });
    p.cil("liso", 0.012, 0.03, 0, 0.014, 0, m);
    p.tubo("liso", [[0, 0.04, 0], [0, 0.36, -0.1]], 0.0062, m);
    p.cil("liso", 0.013, 0.03, 0.015, 0.36, -0.1, { ...m, rot: [0, 0, PI / 2] });
    p.tubo("liso", [[0, 0.36, -0.1], [0, 0.47, 0.22]], 0.0055, m);
    p.cil("liso", 0.01, 0.03, 0.015, 0.47, 0.22, { ...m, rot: [0, 0, PI / 2] });
    p.em([0, 0.462, 0.27], [0.1, 0, 0], () => {
      p.cx("liso", 0.05, 0.012, 0.19, 0, 0, 0, { r: 0.005, s: 2, ...m });
      p.cx("liso", 0.036, 0.002, 0.165, 0, -0.0015, 0, { r: 0, ...A.quente, luz: 7 });
    });
  };
  O.fones = (p) => {
    const b = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * PI; b.push([cos(a) * 0.082, 0.035 + sin(a) * 0.16 * 0.55, -0.02 - sin(a) * 0.06]); }
    p.tubo("liso", b, 0.008, { ...A.fosco, seg: 8 });
    for (const s of [-1, 1]) {
      p.torno("liso", [[0, 0], [0.034, 0], [0.04, 0.006], [0.04, 0.018], [0.036, 0.024], [0, 0.026]], s * 0.082, 0.035, -0.006, { rot: [0.25, 0, s * -PI / 2], ...A.grafite, seg: 20 });
      p.torno("couro", [[0.018, 0], [0.037, 0.001], [0.042, 0.009], [0.037, 0.018], [0.02, 0.016]], s * 0.082, 0.035, -0.006, { rot: [0.25, 0, s * PI / 2], cor: "#19191b", seg: 20 });
    }
  };
  O.foneSuporte = (p) => {
    p.cil("nogueira", 0.055, 0.016, 0, 0, 0, { ch: 0.004 });
    p.cil("liso", 0.006, 0.245, 0, 0.016, 0, A.grafite);
    p.tubo("liso", [[0, 0.262, -0.03], [0, 0.262, 0.035]], 0.013, A.grafite);
    const b = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * PI; b.push([cos(a) * 0.08, 0.13 + sin(a) * 0.15, 0]); }
    p.tubo("liso", b, 0.0075, { ...A.fosco, seg: 8 });
    for (const s of [-1, 1]) {
      p.torno("liso", [[0, 0], [0.033, 0], [0.039, 0.006], [0.039, 0.016], [0, 0.022]], s * 0.082, 0.115, 0, { rot: [0, 0, s * -PI / 2], ...A.grafite, seg: 20 });
      p.torno("couro", [[0.018, 0], [0.036, 0.001], [0.041, 0.009], [0.036, 0.018], [0.02, 0.016]], s * 0.082, 0.115, 0, { rot: [0, 0, s * PI / 2], cor: "#19191b", seg: 20 });
    }
  };
  O.planta = (p, o = {}) => {
    const r = p.rnd, c = r.um(["#c9c3b7", "#3a3c3f", "#8a7a68", "#5e4a3c"]), k = o.k || 1;
    p.em([0, 0, 0], [0, r() * 6, 0], () => {
      p.torno("concreto", [[0, 0], [0.036, 0], [0.04, 0.004], [0.05, 0.085], [0.0485, 0.088], [0.044, 0.087], [0.042, 0.072], [0, 0.072]], 0, 0, 0, { cor: c, seg: 22 });
      p.cil("liso", 0.0415, 0.003, 0, 0.071, 0, { cor: "#241a12", rug: 1, seg: 14 });
      const n = p.lod ? 7 : o.n || 17, v = r.um(["#3f6130", "#4d6b3c", "#2f5138", "#5a7248"]);
      for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.4; p.folha(r.entre(0.09, 0.17) * (1 - t * 0.25), r.entre(0.026, 0.045), [sin(a) * 0.012, 0.073, cos(a) * 0.012], [0.95 - t * 0.85, a, 0], { cor: v, cai: 0.3 + r() * 0.3 }); }
    }, [k, k, k]);
  };
  O.copoLapis = (p) => {
    p.torno("liso", [[0, 0], [0.036, 0], [0.038, 0.002], [0.038, 0.095], [0.0365, 0.096], [0.035, 0.095], [0.035, 0.01], [0, 0.01]], 0, 0, 0, { ...A.fosco, seg: 20 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05, c = p.rnd.um(["#1b1c1f", "#c9a24a", "#8a5a2c", "#d8d3c8", "#2f4a5c"]); p.tubo("liso", [[sin(a) * 0.01, 0.012, cos(a) * 0.01], [sin(a) * 0.034, p.rnd.entre(0.14, 0.18), cos(a) * 0.034]], 0.0036, { cor: c, rug: 0.5, seg: 6 }); }
  };
  O.garrafa = (p) => {
    const c = p.rnd.um(["#1d1f22", "#53605a", "#7c7f82", "#c8c2b5"]);
    p.torno("liso", [[0, 0], [0.034, 0], [0.036, 0.003], [0.036, 0.17], [0.033, 0.186], [0.022, 0.198], [0.022, 0.204], [0, 0.204]], 0, 0, 0, { cor: c, rug: 0.4, met: 0.35, seg: 22 });
    p.cil("liso", 0.024, 0.036, 0, 0.204, 0, { ...A.fosco, seg: 18, ch: 0.004 });
  };
  O.mouse = (p) => {
    p.em([0, 0.001, 0], [0, 0, 0], () => p.cx("liso", 0.062, 0.034, 0.108, 0, 0, 0, { r: 0.0168, s: 3, ...A.grafiteEsc, met: 0.1 }));
    p.cx("liso", 0.0035, 0.005, 0.02, 0, 0.0322, -0.026, { r: 0.0015, ...A.inox });
  };
  O.mousepad = (p, w = 0.24, d = 0.2) => p.cx("tecido", w, 0.003, d, 0, 0, 0, { r: 0.0012, cor: "#1e1f22" });
  O.celular = (p) => {
    p.cx("liso", 0.076, 0.008, 0.16, 0, 0, 0, { r: 0.0035, s: 1, ...A.grafite });
    p.cx("liso", 0.071, 0.0006, 0.155, 0, 0.0078, 0, { r: 0, ...A.laca });
  };
  O.tablet = (p) => {
    p.cx("liso", 0.205, 0.006, 0.285, 0, 0, 0, { r: 0.0026, ...A.grafite });
    p.cx("liso", 0.194, 0.0006, 0.274, 0, 0.0058, 0, { r: 0, ...A.laca });
    p.tubo("liso", [[0.112, 0.004, -0.08], [0.112, 0.004, 0.085]], 0.0038, { ...A.branco, seg: 7 });
  };
  O.teclado = (p) => {
    p.cx("liso", 0.43, 0.012, 0.132, 0, 0, 0, { r: 0.004, ...A.grafite });
    O.teclas(p, 0.418, 0.112, 0, 0.012, 0, 5, 19, 0.004);
  };
  O.teclas = (p, w, d, x, y, z, lin, col, h) => {
    if (p.lod) return p.cx("liso", w, h, d, x, y, z, { ...A.fosco });
    const pw = w / col, pd = d / lin, g = 0.0026;
    for (let l = 0; l < lin; l++) {
      let c = 0;
      while (c < col) {
        // barra de espaço na última fileira; teclas largas nas pontas
        let n = 1;
        if (l === lin - 1 && c === 4) n = 6;
        else if (l > 0 && (c === 0 || c === 13) && l < lin - 1) n = l === 2 ? 1.5 : 2;
        n = min(n, col - c);
        p.cx("liso", pw * n - g, h, pd - g, x - w / 2 + (c + n / 2) * pw, y, z - d / 2 + (l + 0.5) * pd, { r: 0, cor: "#101113", rug: 0.6 });
        c += n;
      }
    }
  };
  O.hub = (p) => {
    p.cx("liso", 0.03, 0.012, 0.11, 0, 0, 0, { r: 0.003, ...A.grafite });
    p.tubo("liso", [[0, 0.006, -0.055], [0.01, 0.005, -0.1], [0.05, 0.004, -0.14]], 0.0022, { ...A.fosco, suave: 3, seg: 5 });
  };
  O.oculos = (p) => {
    for (const s of [-1, 1]) {
      const a = [];
      for (let i = 0; i < 14; i++) { const t = (i / 14) * 2 * PI; a.push([s * 0.034 + cos(t) * 0.025, 0.022 + sin(t) * 0.019, 0]); }
      p.tubo("liso", a, 0.0017, { ...A.fosco, fechado: true, seg: 5 });
      p.tubo("liso", [[s * 0.06, 0.028, 0], [s * 0.062, 0.028, -0.08], [s * 0.058, 0.006, -0.135]], 0.0016, { ...A.fosco, suave: 2, seg: 5 });
    }
    p.tubo("liso", [[-0.01, 0.027, 0], [0, 0.031, 0.002], [0.01, 0.027, 0]], 0.0016, { ...A.fosco, seg: 5 });
  };
  O.papeis = (p) => {
    const n = 3;
    for (let i = 0; i < n; i++)
      p.em([0, i * 0.0022, 0], [0, p.rnd.entre(-0.18, 0.18), 0], () => {
        p.cx("liso", 0.21, 0.002, 0.297, 0, 0, 0, { r: 0, ...A.papel });
        if (i === n - 1 && !p.lod) {
          p.cx("liso", 0.12, 0.0003, 0.004, -0.02, 0.002, -0.115, { r: 0, cor: "#4a4d52", rug: 0.9 });
          p.rep(11, 0.0115, (z) => { const w = p.rnd.entre(0.08, 0.165); p.cx("liso", w, 0.0003, 0.0016, -0.082 + w / 2, 0.002, z - 0.03, { r: 0, cor: "#80848a", rug: 0.9 }); });
          p.rep(5, 0.022, (x) => { const h = p.rnd.entre(0.01, 0.045); p.cx("liso", 0.013, 0.0003, h, x - 0.02, 0.002, 0.11 - h / 2, { r: 0, cor: "#5d6a72", rug: 0.9 }); });
        }
      });
  };
  O.notas = (p) => {
    const c = p.rnd.um(["#cdb95e", "#b7c3a4", "#cf9d78"]);
    p.cx("liso", 0.076, 0.012, 0.076, 0, 0, 0, { r: 0, cor: c, rug: 0.95 });
    p.em([0, 0.0135, 0], [0.05, 0.05, 0], () => p.cx("liso", 0.076, 0.0006, 0.076, 0, 0, 0, { r: 0, cor: c, rug: 0.95 }));
  };
  O.amostras = (p) => {
    // leque de cores e pedaços de material: mesa de quem desenha
    ["#6f3f31", "#a98252", "#5c6b58", "#39505f", "#b9b1a2", "#2a2b2e"].forEach((c, i) => p.em([0, 0.0015 * i, 0.06], [0, -0.5 + i * 0.2, 0], () => p.cx("liso", 0.04, 0.0014, 0.15, 0, 0, -0.075, { r: 0, cor: c, rug: 0.7 })));
    p.cx("nogueira", 0.07, 0.012, 0.07, 0.14, 0, 0.02, { r: 0.002 });
    p.cx("marmore", 0.07, 0.01, 0.07, 0.15, 0.012, 0.01, { r: 0.002, rot: [0, 0.3, 0] });
  };
  O.maquete = (p) => {
    // maquete branca de uma casa em penhasco, objeto de trabalho dos arquitetos da casa
    p.cx("carvalho", 0.3, 0.014, 0.22, 0, 0, 0, { r: 0.002 });
    for (let i = 0; i < 4; i++) p.cil("liso", 0.095 - i * 0.012, 0.005, -0.02 + i * 0.006, 0.014 + i * 0.024, 0, { ...A.branco, seg: 28 });
    for (let i = 0; i < 3; i++) p.cil("vidro", 0.076 - i * 0.012, 0.019, -0.02 + i * 0.006, 0.019 + i * 0.024, 0, { op: 0.35, cor: "#9fb0b4", seg: 28 });
    p.cx("liso", 0.03, 0.105, 0.035, 0.055, 0.014, -0.05, { r: 0.001, ...A.branco });
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.4; p.torno("liso", [[0, 0], [0.012, 0.006], [0.009, 0.022], [0, 0.034]], 0.11 * cos(a) + 0.02, 0.014, 0.08 * sin(a), { cor: "#8b9478", rug: 0.9, seg: 7 }); }
  };
  O.peca3d = (p) => {
    const c = p.rnd.um(["#b8b3a8", "#34363a", "#6d7f86"]);
    p.torno("liso", [[0.012, 0], [0.034, 0], [0.034, 0.008], [0.02, 0.012], [0.02, 0.03], [0.03, 0.034], [0.03, 0.042], [0.012, 0.042], [0.012, 0]], 0, 0, 0, { cor: c, rug: 0.55, seg: 24 });
    p.rep(8, 1, (_, i) => { const a = (i * PI) / 4; p.cx("liso", 0.012, 0.008, 0.012, sin(a) * 0.036, 0, cos(a) * 0.036, { r: 0.001, cor: c, rug: 0.55, rot: [0, a, 0] }); });
  };
  O.robozinho = (p) => {
    // boneco articulado de mesa, de madeira: referência de pose
    const m = "carvalho";
    p.cil(m, 0.035, 0.012, 0, 0, 0);
    p.cil("liso", 0.002, 0.1, 0, 0.012, -0.012, A.inox);
    for (const s of [-1, 1]) {
      p.tubo(m, [[s * 0.012, 0.105, 0], [s * 0.017, 0.062, 0.006], [s * 0.017, 0.018, 0]], 0.006, { suave: 2, seg: 8 });
      p.tubo(m, [[s * 0.024, 0.165, 0], [s * 0.045, 0.13, 0.01], [s * 0.035, 0.1, 0.035]], 0.005, { suave: 2, seg: 8 });
    }
    p.torno(m, [[0, 0], [0.014, 0.002], [0.018, 0.03], [0.022, 0.06], [0.012, 0.072], [0, 0.073]], 0, 0.1, 0, { seg: 14 });
    p.torno(m, [[0, 0], [0.01, 0.004], [0.014, 0.018], [0.01, 0.032], [0, 0.036]], 0, 0.178, 0, { seg: 14 });
  };
  O.relogioMesa = (p) => {
    p.cx("nogueira", 0.12, 0.05, 0.04, 0, 0, 0, { r: 0.006, s: 2 });
    p.cil("liso", 0.018, 0.003, 0.034, 0.025, 0.02, { ...A.inox, rot: [PI / 2, 0, 0] });
  };
  O.bandeja = (p) => {
    p.cx("couro", 0.24, 0.008, 0.15, 0, 0, 0, { r: 0.004, cor: "#3a2a1e" });
    p.par((s) => { p.cx("couro", 0.006, 0.018, 0.15, s * 0.117, 0.002, 0, { r: 0.0028, cor: "#3a2a1e" }); p.cx("couro", 0.24, 0.018, 0.006, 0, 0.002, s * 0.072, { r: 0.0028, cor: "#3a2a1e" }); });
    p.em([-0.05, 0.008, 0], [0, 0.4, 0], () => O.oculos(p));
    p.em([0.07, 0.009, 0.01], [0, 0.2, 0], () => { p.tubo("liso", [[0, 0.004, -0.03], [0, 0.004, 0.03]], 0.0036, A.inox); p.cil("liso", 0.013, 0.004, 0, 0.002, -0.034, A.inox); });
  };
  O.lixeira = (p) => {
    p.torno("liso", [[0, 0], [0.11, 0], [0.115, 0.004], [0.13, 0.31], [0.127, 0.312], [0.124, 0.31], [0.11, 0.01], [0, 0.01]], 0, 0, 0, { ...A.grafiteEsc, seg: 26 });
    for (let i = 0; i < 4; i++) p.cx("liso", 0.07, 0.05, 0.065, p.rnd.entre(-0.04, 0.04), 0.03 + i * 0.03, p.rnd.entre(-0.04, 0.04), { r: 0.022, s: 1, ...A.papel, rot: [i, i * 2, 0], tom: 0.2 });
  };
  O.mochila = (p) => {
    const c = p.rnd.um(["#25272b", "#5a4632", "#3a443d"]);
    p.em([0, 0, 0], [-0.1, 0, 0], () => {
      p.cx("tecido", 0.3, 0.43, 0.13, 0, 0, 0, { r: 0.05, s: 3, bojo: 0.022, n: 4, cor: c });
      p.cx("tecido", 0.23, 0.2, 0.05, 0, 0.04, 0.075, { r: 0.022, s: 2, bojo: 0.008, n: 3, cor: c });
      p.tubo("liso", [[-0.1, 0.2, 0.093], [0, 0.206, 0.1], [0.1, 0.2, 0.093]], 0.0022, { ...A.inox, seg: 5 });
      p.tubo("tecido", [[-0.04, 0.42, 0], [-0.03, 0.47, 0], [0.03, 0.47, 0], [0.04, 0.42, 0]], 0.008, { cor: c, suave: 2 });
    });
  };
  O.em = (p, nome, x, y, z, yaw = 0, ...a) => p.em([x, y, z], [0, yaw, 0], () => O[nome](p, ...a));

  /* ---------- Notebook: chapa grafite, 16 polegadas, borda quase nenhuma ---------- */
  PECAS.notebook = (p) => {
    const c = { cor: "#3b3d42", rug: 0.4, met: 0.9 }, W = 0.3554, D = 0.2504, H = 0.0098;
    p.cx("liso", W - 0.03, 0.0016, D - 0.03, 0, 0, 0, { r: 0, ...A.borracha });
    p.cx("liso", W, H, D, 0, 0.0016, 0, { r: 0.0032, s: p.lod ? 0 : 1, ...c });
    const y = 0.0016 + H;
    // rebaixo do teclado, teclas em ilha, teclado numérico, almofada de toque grande
    p.cx("liso", 0.332, 0.0003, 0.112, 0, y - 0.0001, -0.052, { r: 0, cor: "#1b1c1f", rug: 0.6 });
    O.teclas(p, 0.328, 0.108, 0, y, -0.052, 6, 18, 0.0013);
    p.cx("liso", 0.152, 0.0004, 0.098, -0.022, y - 0.0001, 0.0635, { r: 0, cor: "#46484d", rug: 0.26, met: 0.7 });
    p.cx("liso", 0.154, 0.0002, 0.1, -0.022, y - 0.0001, 0.0635, { r: 0, cor: "#17181a", rug: 0.6 });
    p.cx("liso", 0.09, 0.0005, 0.003, 0, y - 0.0002, 0.1238, { r: 0, cor: "#131415", rug: 0.6 });
    if (!p.lod) p.par((s) => { for (let i = 0; i < (s < 0 ? 3 : 2); i++) p.cx("liso", 0.0006, 0.0032, i ? 0.0095 : 0.0145, s * (W / 2), 0.0046, -0.085 + i * 0.02, { r: 0, ...A.breu }); });
    // dobradiça e tampa
    p.tubo("liso", [[-W / 2 + 0.02, y + 0.0012, -D / 2 + 0.005], [W / 2 - 0.02, y + 0.0012, -D / 2 + 0.005]], 0.0042, { ...c, cor: "#232528", seg: 8 });
    p.em([0, y + 0.0016, -D / 2 + 0.0045], [-0.36, 0, 0], () => {
      p.cx("liso", W, 0.2385, 0.0042, 0, 0.001, -0.0021, { r: 0.0014, ...c });
      p.cx("liso", W - 0.002, 0.2365, 0.0006, 0, 0.002, 0.0001, { r: 0, ...A.laca });
      p.tela(0.3446, 0.2154, 0, 0.001 + 0.0126 + 0.1077, 0.0006, { tipo: "notebook" });
      p.cil("liso", 0.0014, 0.0004, 0, 0.2345, 0.0004, { rot: [PI / 2, 0, 0], cor: "#1c2230", rug: 0.1, seg: 8 });
    });
  };
  /* ---------- Monitor de 32 polegadas, corpo grafite em cunha ---------- */
  PECAS.monitor_32 = (p, [w, h]) => {
    const W = max(0.5, w || 0.73) - 0.012, AL = W * 0.5625 + 0.008, y0 = max(0.13, (h || 0.59) - AL), g = A.grafite;
    p.cx("liso", 0.25, 0.007, 0.19, 0, 0, -0.005, { r: 0.0028, ...g });
    p.ext("liso", [[-0.03, 0.007], [0.03, 0.007], [0.024, y0 + 0.17], [-0.024, y0 + 0.17]], 0.012, 0, 0, -0.058, { ...g, r: 0.003 });
    p.cx("liso", 0.07, 0.07, 0.03, 0, y0 + 0.11, -0.042, { r: 0.006, ...g });
    p.em([0, y0, 0], [-0.045, 0, 0], () => {
      p.cx("liso", W, AL, 0.008, 0, 0, 0.004, { r: 0.0026, ...g });
      p.cx("liso", W * 0.62, AL * 0.5, 0.022, 0, AL * 0.16, -0.009, { r: 0.009, s: 1, ...g });
      if (!p.lod) p.rep(16, 0.02, (x) => p.cx("liso", 0.011, 0.0016, 0.0005, x, AL * 0.62, -0.0203, { r: 0, ...A.breu }));
      p.cx("liso", W - 0.002, AL - 0.002, 0.0008, 0, 0.001, 0.008, { r: 0, ...A.laca });
      p.tela(W - 0.012, (W - 0.012) * 0.5625, 0, AL / 2 + 0.001, 0.009, { tipo: "monitor" });
      p.cx("liso", 0.02, 0.0024, 0.003, W / 2 - 0.05, -0.002, 0.004, { r: 0, cor: "#c9c9c9", luz: 0.5 });
    });
    p.tubo("liso", [[0.0, y0 + 0.13, -0.06], [0.01, y0 * 0.5, -0.085], [0, 0.012, -0.1], [0.02, 0.006, -0.16]], 0.0028, { ...A.borracha, suave: 3, seg: 5 });
  };
  /* ---------- Mesa de altura regulável ---------- */
  const mesaPes = (p, w, h, d, o = {}) => {
    const g = A.grafite, x = w / 2 - 0.19;
    p.par((s) => {
      p.cx("liso", 0.075, 0.028, d - 0.08, s * x, 0.006, 0, { r: 0.008, s: 1, ...g });
      p.par((t) => p.cil("liso", 0.018, 0.008, s * x, 0, t * (d / 2 - 0.09), { ...A.borracha, seg: 12 }));
      p.cx("liso", 0.08, h * 0.52, 0.05, s * x, 0.034, 0, { r: 0.006, s: 1, ...g });
      p.cx("liso", 0.066, h * 0.45, 0.038, s * x, 0.034 + h * 0.5, 0, { r: 0.005, s: 1, ...A.inox, cor: "#6c6e72", rug: 0.34 });
      p.cx("liso", 0.05, 0.03, d - 0.14, s * x, h - 0.03, 0, { r: 0.003, ...g });
    });
    p.par((t) => p.cx("liso", w - 0.4, 0.03, 0.035, 0, h - 0.032, t * 0.09, { r: 0.003, ...g }));
  };
  PECAS.mesa_trabalho = (p, [w, h, d]) => {
    const e = 0.028;
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.0035 });
    mesaPes(p, w, h - e, d);
    // passa-cabos, calha com cabos amarrados, coluna de cabos até o piso, botão de altura
    p.cil("liso", 0.031, 0.0022, 0, h - 0.0008, -d / 2 + 0.07, { ...A.grafite, oco: 0.024 });
    p.cil("liso", 0.0245, 0.001, 0, h - 0.0006, -d / 2 + 0.07, { ...A.breu, seg: 20 });
    p.ext("liso", [[-0.05, 0.05], [-0.05, 0], [0.05, 0], [0.05, 0.05], [0.0475, 0.05], [0.0475, 0.0025], [-0.0475, 0.0025], [-0.0475, 0.05]], w * 0.52, 0, h - 0.15, -d / 2 + 0.1, { ...A.grafite, r: 0, rot: [0, PI / 2, 0] });
    if (!p.lod) {
      p.cx("liso", 0.28, 0.035, 0.05, -0.12, h - 0.146, -d / 2 + 0.1, { r: 0.004, ...A.branco });
      for (let i = 0; i < 4; i++) {
        const x = -0.2 + i * 0.055, r = p.rnd;
        p.tubo("liso", [[x, h - 0.115, -d / 2 + 0.1], [x + 0.02, h - 0.08, -d / 2 + 0.1 + r.entre(-0.02, 0.02)], [0.12 + i * 0.02, h - 0.125, -d / 2 + 0.09 + i * 0.008], [0.01 * i, h - 0.06, -d / 2 + 0.075], [0, h - 0.03, -d / 2 + 0.07]], 0.0028, { ...A.borracha, suave: 3, seg: 5 });
      }
      p.tubo("liso", [[-w * 0.24, h - 0.14, -d / 2 + 0.1], [-w * 0.31, h - 0.17, -d / 2 + 0.08], [-w / 2 + 0.17, h * 0.45, -0.07], [-w / 2 + 0.19, 0.05, -0.075], [-w / 2 + 0.21, 0.012, -d / 2 + 0.06]], 0.009, { cor: "#1a1b1d", rug: 0.8, suave: 4, seg: 7 });
      p.cx("liso", 0.09, 0.014, 0.03, w / 2 - 0.2, h - e - 0.014, d / 2 - 0.02, { r: 0.003, ...A.fosco });
    }
  };
  PECAS.divisoria_mesa = (p, [w, h, d]) => {
    const n = max(1, Math.round(w / 1.62)), m = w / n;
    p.rep(n, m, (x) => {
      p.cx("tecido", m - 0.012, h - 0.012, d, x, 0.008, 0, { r: 0.009, s: 2, cor: "#5f605f" });
      if (!p.lod) p.rep(3, m / 3.2, (q) => p.par((s) => p.cx("tecido", 0.003, h - 0.05, 0.001, x + q, 0.028, s * d * 0.5, { r: 0, cor: "#3f403f" })));
      p.par((s) => p.cx("liso", 0.03, 0.05, d + 0.014, x + s * m * 0.32, -0.012, 0, { r: 0.002, ...A.grafite }));
    });
  };
  PECAS.mesa_executiva = (p, [w, h, d]) => {
    // tampo de 5 cm em balanço sobre bloco lateral de concreto, com gavetas
    const e = 0.05, b = 0.46;
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.005 });
    p.cx("liso", b - 0.02, 0.012, d - 0.14, -w / 2 + b / 2 + 0.06, h - e - 0.012, 0, { r: 0, ...A.breu });
    p.cx("concreto", b, h - e - 0.012 - 0.05, d - 0.12, -w / 2 + b / 2 + 0.06, 0.05, 0, { r: 0.008 });
    p.cx("liso", b - 0.05, 0.05, d - 0.18, -w / 2 + b / 2 + 0.06, 0, 0, { r: 0, ...A.breu });
    const hg = (h - e - 0.012 - 0.05 - 0.03) / 3;
    for (let i = 0; i < 3; i++) p.cx("nogueira", b - 0.03, hg - 0.004, 0.02, -w / 2 + b / 2 + 0.06, 0.066 + i * hg, d / 2 - 0.058, { r: 0.0025, veio: "x" });
    p.cx("liso", 0.012, h - e, d - 0.24, w / 2 - 0.12, 0, 0, { r: 0.003, ...A.grafite });
    p.cx("liso", 0.09, 0.008, d - 0.2, w / 2 - 0.12, 0, 0, { r: 0.003, ...A.grafite });
    p.cx("nogueira", w - b - 0.2, 0.3, 0.018, b / 2 - 0.02, h - e - 0.3, -d / 2 + 0.16, { r: 0.003, veio: "x" });
    p.cx("couro", 0.72, 0.003, 0.42, 0.12, h, d / 2 - 0.25, { r: 0.0012, cor: "#2a2019" });
  };
  PECAS.mesa_doutor = (p, [w, h, d]) => {
    // reforçada: tampo de 6 cm, cavaletes de tubo quadrado e travessa
    const e = 0.06;
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.006 });
    p.par((s) => {
      const x = s * (w / 2 - 0.2);
      p.par((t) => p.cx("liso", 0.08, h - e - 0.02, 0.08, x, 0.012, t * (d / 2 - 0.12), { r: 0.006, s: 1, ...A.grafite }));
      p.par((t) => p.cx("liso", 0.12, 0.012, 0.12, x, 0, t * (d / 2 - 0.12), { r: 0.003, ...A.grafite }));
      p.cx("liso", 0.07, 0.07, d - 0.3, x, 0.1, 0, { r: 0.006, s: 1, ...A.grafite });
      p.cx("liso", 0.08, 0.05, d - 0.12, x, h - e - 0.05, 0, { r: 0.004, ...A.grafite });
      if (!p.lod) p.par((t) => p.par((q) => p.cil("liso", 0.009, 0.006, x + q * 0.044, 0.012, t * (d / 2 - 0.12) + q * 0.044, { ...A.inox, seg: 6 })));
    });
    p.cx("liso", w - 0.48, 0.06, 0.06, 0, 0.105, d / 2 - 0.24, { r: 0.006, s: 1, ...A.grafite });
    p.em([-w / 2 + 0.55, h - e - 0.2, -0.04], [0, PI, 0], () => { p.cx("nogueira", 0.44, 0.19, d - 0.3, 0, 0, 0, { r: 0.004 }); p.par((s) => p.cx("nogueira", 0.43, 0.088, 0.018, 0, 0.05 + s * 0.046, d / 2 - 0.145, { r: 0.0025, veio: "x" })); });
  };
  const pernaCentral = (p, h, r) => {
    p.torno("liso", [[0, 0], [r, 0], [r + 0.004, 0.004], [r + 0.002, 0.011], [r * 0.5, 0.018], [0.045, 0.024], [0.04, 0.03], [0.037, h - 0.03], [0.037, h - 0.012], [0.1, h - 0.008], [0.1, h], [0, h]], 0, 0, 0, { ...A.grafite, seg: 40 });
  };
  PECAS.mesa_reuniao = (p, [w, h, d]) => {
    // tampo em pílula de 4 cm, calha central para cabos, dois pés de aço
    const e = 0.04, r = d / 2, n = p.lod ? 8 : 26, pil = (r, x) => { const P = []; for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const a = -PI / 2 + (PI * i) / n + (s < 0 ? PI : 0); P.push([s * x + cos(a) * r, sin(a) * r]); } return P; };
    p.ext("nogueira", pil(r, w / 2 - r), e, 0, h - e, 0, { deitado: true, r: 0.004, veio: "x" });
    p.ext("liso", pil(r - 0.1, w / 2 - r), 0.012, 0, h - e - 0.012, 0, { deitado: true, r: 0, ...A.breu });
    p.cx("liso", w * 0.42, 0.003, 0.12, 0, h - 0.0015, 0, { r: 0.001, ...A.grafite }); p.cx("liso", w * 0.42 - 0.012, 0.001, 0.008, 0, h + 0.0012, 0, { r: 0, ...A.breu });
    p.par((s) => p.em([s * w * 0.27, 0, 0], null, () => { p.cx("liso", 0.5, 0.012, d * 0.56, 0, 0, 0, { r: 0.004, ...A.grafite }); p.par((t) => p.cx("metal", 0.34, h - e - 0.03, 0.045, 0, 0.012, t * 0.11, { r: 0.006, s: 1, cor: "#55585e", veio: "y" })); p.cx("liso", 0.42, 0.02, d * 0.5, 0, h - e - 0.03, 0, { r: 0.003, ...A.grafite }); }));
  };
  PECAS.estante_aco = (p, [w, h, d], i, m = {}) => {
    // quadro de aço e prateleiras de nogueira; nos escritórios guarda livros, na oficina guarda caixas
    const n = 3, L = w / n, r = p.rnd, casa = !/oficina|garagem|deposito/.test(m.comodo || ""), D = min(d, 0.5);
    for (let k = 0; k <= n; k++) p.par((t) => p.cx("liso", 0.028, h, 0.028, -w / 2 + 0.014 + (k * (w - 0.028)) / n, 0, t * (D / 2 - 0.014), { r: 0.003, ...A.grafite }));
    for (let k = 0; k <= n; k++) for (const y of [0.02, h - 0.03]) p.cx("liso", 0.024, 0.024, D - 0.05, -w / 2 + 0.014 + (k * (w - 0.028)) / n, y, 0, { r: 0.002, ...A.grafite });
    const niv = 5, passo = (h - 0.18) / niv;
    for (let j = 0; j <= niv; j++) {
      const y = 0.12 + j * passo;
      p.cx("nogueira", w - 0.02, 0.028, D - 0.012, 0, y, 0, { r: 0.003, tom: 0.1 }); p.par((t) => p.cx("liso", w - 0.03, 0.022, 0.012, 0, y - 0.022, t * (D / 2 - 0.014), { r: 0.002, ...A.grafite }));
      if (j === niv) continue;
      for (let k = 0; k < n; k++) {
        const x0 = -w / 2 + k * L + 0.045, x1 = x0 + L - 0.09, y1 = y + 0.028, t = r(), alt = min(passo - 0.08, 0.3), z = D / 2 - 0.07;
        if (!casa) { if (t < 0.85) p.cx("liso", (x1 - x0) * r.entre(0.6, 0.95), alt * r.entre(0.6, 1), D - 0.1, (x0 + x1) / 2, y1, 0, { r: 0.012, s: 1, cor: r.um(["#2b2d31", "#4a4f55", "#9a7c53", "#6b6f60"]), rug: 0.7 }); continue; }
        if (t < 0.42) O.fileira(p, x0, x0 + (x1 - x0) * r.entre(0.5, 0.95), y1, z, alt);
        else if (t < 0.62) { for (let q = 0; q < 5; q++) { const X = x0 + 0.05 + q * 0.085; if (X > x1) break; p.cx("liso", 0.075, 0.31 * min(1, alt / 0.31), 0.27, X, y1, z - 0.14, { r: 0.002, cor: ["#33363b", "#8a8478", "#5b4636"][floorI(i + j + k) % 3], rug: 0.7 }); p.cx("liso", 0.045, 0.09, 0.001, X, y1 + 0.15 * (alt / 0.31), z - 0.0045, { r: 0, ...A.papel }); } }
        else if (t < 0.8) { p.lod || (O.em(p, "livros", x0 + 0.14, y1, z - 0.14, 0.15, { n: 3 }), O.em(p, r.um(["planta", "maquete", "robozinho", "peca3d"]), x1 - 0.17, y1, z - 0.14, 0.3)); }
        else p.cx("tecido", (x1 - x0) * 0.8, alt * 0.8, D - 0.14, (x0 + x1) / 2, y1, 0, { r: 0.03, s: 2, cor: r.um(["#8b8171", "#5f605f"]) });
      }
    }
  };
  const floorI = (v) => v | 0;
  PECAS.mesa_redonda = (p, [w, h]) => {
    const e = 0.028, r = w / 2;
    p.torno("carvalho", [[0, 0], [r - 0.03, 0], [r - 0.004, e - 0.012], [r, e - 0.007], [r, e - 0.003], [r - 0.003, e], [0, e]], 0, h - e, 0);
    pernaCentral(p, h - e, w * 0.27);
  };
  PECAS.mesa_alta = (p, [w, h, d]) => {
    const e = 0.04;
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.004 });
    p.par((s) => p.em([s * w * 0.27, 0, 0], null, () => pernaCentral(p, h - e, 0.23)));
    p.tubo("liso", [[-w * 0.27, 0.3, 0], [w * 0.27, 0.3, 0]], 0.014, A.grafite);
  };
  PECAS.mesa_lateral = (p, [w, h]) => {
    const e = 0.022, r = w / 2;
    p.torno("marmore", [[0, 0], [r - 0.012, 0], [r, 0.01], [r, e - 0.004], [r - 0.004, e], [0, e]], 0, h - e, 0, { seg: 56 });
    pernaCentral(p, h - e, r * 0.55);
  };
  PECAS.bancada_jurados = (p, [w, h, d]) => {
    const e = 0.04;
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.004 });
    // a frente fechada olha para o palco (+z); quem julga senta em -z
    p.cx("liso", w - 0.1, 0.06, 0.03, 0, 0, d / 2 - 0.07, { r: 0, ...A.breu });
    p.rep(Math.round((w - 0.06) / 0.06), 0.06, (x) => p.cx("nogueira", 0.044, h - e - 0.075, 0.024, x, 0.06, d / 2 - 0.05, { r: 0.003, tom: 0.16 }));
    p.cx("liso", w - 0.06, h - e - 0.075, 0.012, 0, 0.06, d / 2 - 0.07, { r: 0, ...A.breu });
    p.par((s) => p.cx("nogueira", 0.04, h - e, d - 0.08, s * (w / 2 - 0.02), 0, -0.01, { r: 0.003 }));
    p.rep(2, w / 3, (x) => p.cx("liso", 0.012, h - e, d - 0.2, x, 0, 0, { r: 0.002, ...A.grafite }));
    if (!p.lod) p.rep(3, w / 3, (x) => { O.em(p, "tablet", x, h, -0.06, PI); O.em(p, "garrafa", x + 0.32, h, 0.12); if (p.rnd() < 0.6) O.em(p, "caderno", x - 0.3, h, -0.06, PI + 0.15); });
  };
  PECAS.tribuna_ultron = (p, [w, h, d]) => {
    // púlpito largo: casca em cunha, tampo grafite e uma linha rubra sob a borda
    const e = 0.03;
    p.ext("nogueira", [[-w / 2 + 0.14, 0.05], [w / 2 - 0.14, 0.05], [w / 2 - 0.03, h - e - 0.035], [-w / 2 + 0.03, h - e - 0.035]], 0.05, 0, 0, d / 2 - 0.06, { r: 0.005, veio: "x" });
    p.par((s) => p.ext("nogueira", [[-d / 2 + 0.06, 0.05], [d / 2 - 0.085, 0.05], [d / 2 - 0.085, h - e - 0.035], [-d / 2 + 0.02, h - e - 0.035]], 0.04, s * (w / 2 - 0.1), 0, 0, { r: 0.004, rot: [0, -PI / 2, s * -0.105] }));
    p.cx("liso", w - 0.36, 0.05, d - 0.16, 0, 0, 0, { r: 0, ...A.breu });
    p.cx("liso", w - 0.05, 0.012, 0.012, 0, h - e - 0.028, d / 2 - 0.03, { r: 0, ...A.rubro });
    p.cx("liso", w - 0.02, 0.035, d - 0.1, 0, h - e - 0.035, -0.01, { r: 0, ...A.breu });
    p.em([0, h - e, 0], [-0.05, 0, 0], () => p.cx("liso", w, e, d, 0, 0, 0, { r: 0.006, s: 1, ...A.grafite }));
    p.em([0, h, 0], [-0.05, 0, 0], () => p.em([0, 0.0015, -0.03], [0, PI, 0], () => p.tela(0.62, 0.3, 0, 0, 0, { incl: -PI / 2, tipo: "tribuna" })));
    p.tubo("liso", [[w * 0.27, h, 0.06], [w * 0.27, h + 0.12, 0.05], [w * 0.24, h + 0.22, -0.06]], 0.004, { ...A.grafite, suave: 4, seg: 7 });
    p.tubo("liso", [[w * 0.24, h + 0.22, -0.06], [w * 0.232, h + 0.24, -0.1]], 0.009, { ...A.fosco, seg: 10 });
  };
  PECAS.estrado_baixo = (p, [w, h, d]) => {
    p.cx("liso", w - 0.08, h - 0.04, d - 0.08, 0, 0, 0, { r: 0, ...A.breu });
    p.cx("nogueira", w, 0.04, d - 0.36, 0, h - 0.04, -0.18, { r: 0.004 });
    p.cx("nogueira", w, h / 2 - 0.05, d - 0.42, 0, h / 2, -0.18, { r: 0.003 });
    p.cx("nogueira", w, 0.04, 0.4, 0, h / 2 - 0.04, d / 2 - 0.2, { r: 0.004 });
    p.cx("nogueira", w, h / 2 - 0.05, 0.34, 0, 0, d / 2 - 0.2, { r: 0.003, veio: "x" });
    for (const [y, z] of [[h / 2 - 0.05, d / 2 - 0.034], [h - 0.05, d / 2 - 0.394]]) p.cx("liso", w - 0.06, 0.006, 0.006, 0, y, z, { r: 0, cor: "#ffd2a0", luz: 4 });
  };
  /* ---------- Consoles do Comando: tampo em arco, duas telas ---------- */
  PECAS.console_comando = (p, [w, h, d]) => {
    const R = 2.6, a = w / 2 / R, arco = (r, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = -a + (2 * a * i) / n; return [sin(t) * r, cos(t) * r]; });
    // quem opera fica em +z; o arco abraça o planeta, que está em -z
    const placa = (r0, r1, e, y, mat, o) => p.ext(mat, [...arco(r1), ...arco(r0).reverse()], e, 0, y, -R, { deitado: true, ...o });
    const r0 = R - d / 2, r1 = R + d / 2;
    p.em([0, 0, 0], null, () => {
      placa(r0 + 0.02, r1, 0.03, h - 0.03, "liso", { ...A.grafite, r: 0.004 });
      placa(r0 + 0.05, r1 - 0.14, 0.02, h - 0.05, "liso", { ...A.breu, r: 0 });
      placa(r0 + 0.03, r0 + 0.075, h - 0.13, 0.08, "metal", { cor: "#5c5f64", r: 0.004 });
      placa(r0 + 0.045, r0 + 0.07, 0.08, 0, "liso", { ...A.breu, r: 0 });
      placa(r0 + 0.024, r0 + 0.034, 0.008, h - 0.055, "liso", { ...A.rubro, r: 0 });
      p.par((s) => p.em([sin(s * a * 0.93) * R, 0, cos(a * 0.93) * R - R], [0, s * a * 0.93, 0], () => {
        p.ext("liso", [[-d / 2 + 0.05, 0], [d / 2 - 0.3, 0], [d / 2 - 0.1, h - 0.05], [-d / 2 + 0.05, h - 0.05]], 0.03, 0, 0, 0, { ...A.grafite, r: 0.005, rot: [0, -PI / 2, 0] });
      }));
      // telas: placas finas de vidro na borda de trás
      p.par((s) => p.em([sin(s * a * 0.5) * (r0 + 0.12), h, cos(a * 0.5) * (r0 + 0.12) - R], [0, s * a * -0.4, 0], () => {
        p.cx("liso", 0.5, 0.02, 0.05, 0, 0, 0, { r: 0.004, ...A.grafite });
        p.em([0, 0.03, 0], [-0.12, 0, 0], () => { p.cx("liso", 0.82, 0.462, 0.006, 0, 0, 0, { r: 0.002, ...A.laca }); p.tela(0.8, 0.45, 0, 0.231, 0.0036, { tipo: "holo" }); });
      }));
      p.cx("liso", 0.36, 0.004, 0.11, -0.4, h, 0.18, { r: 0.0015, ...A.laca, rot: [0, 0.14, 0] });
      p.cx("liso", 0.36, 0.004, 0.11, 0.4, h, 0.18, { r: 0.0015, ...A.laca, rot: [0, -0.14, 0] });
    });
  };
  /* ---------- Painéis e quadros ---------- */
  PECAS.parede_telas = (p, [w, h, d], i, m = {}) => {
    // só o corpo de trás e as telas em repouso; a Tecnologia ocupa a frente
    const col = w > 3 ? 3 : 2, lin = 2, y0 = (m.y || 0) > 0.4 ? 0.02 : max(0.55, h * 0.3), W = w / col, H = (h - y0) / lin, z = -d / 2 + 0.03;
    p.cx("liso", w + 0.04, h - y0 + 0.04, 0.03, 0, y0 - 0.02, z, { r: 0.003, ...A.fosco });
    p.rep(col, W, (x, i) => p.rep(lin, H, (y, j) => {
      const Y = y0 + (h - y0) / 2 + y;
      p.cx("liso", W - 0.003, H - 0.003, 0.018, x, Y - H / 2 + 0.0015, z + 0.022, { r: 0.0015, ...A.laca });
      p.tela(W - 0.01, H - 0.01, x, Y, z + 0.0316, { tipo: "parede" });
    }));
  };
  PECAS.painel_entregas = (p, [w, h, d]) => {
    const y0 = 0.62, H = h - y0;
    p.par((s) => { p.cx("liso", 0.06, h - 0.25, 0.04, s * w * 0.3, 0.014, -0.03, { r: 0.005, s: 1, ...A.grafite }); p.cx("liso", 0.09, 0.014, d + 0.25, s * w * 0.3, 0, 0, { r: 0.004, ...A.grafite }); });
    p.cx("liso", w, H, 0.035, 0, y0, 0.01, { r: 0.004, ...A.grafite });
    p.cx("liso", w - 0.012, H - 0.012, 0.002, 0, y0 + 0.006, 0.0272, { r: 0, ...A.laca });
    p.tela(w - 0.03, H - 0.03, 0, y0 + H / 2, 0.0292, { tipo: "entregas" });
    p.cx("liso", w - 0.1, 0.006, 0.006, 0, y0 - 0.006, 0.02, { r: 0, ...A.rubro });
  };
  PECAS.quadro_escrita = (p, [w, h, d]) => {
    const y0 = 0.75, H = h - y0, r = p.rnd, zz = -d / 2 + 0.028;
    p.cx("liso", w, H, 0.008, 0, y0, zz, { r: 0.002, cor: "#d7dbda", rug: 0.09 });
    p.par((s) => p.par((t) => { p.cil("liso", 0.014, 0.014, s * (w / 2 - 0.08), y0 + H / 2 + t * (H / 2 - 0.08), zz + 0.004, { ...A.inox, rot: [PI / 2, 0, 0], seg: 16 }); }));
    p.cx("liso", 0.7, 0.012, 0.07, 0, y0 - 0.02, zz + 0.03, { r: 0.003, ...A.inox });
    if (p.lod) return;
    ["#1a1c1f", "#2a4a63", "#3a5a40"].forEach((c, i) => p.tubo("liso", [[-0.2 + i * 0.13, y0 + 0.001, zz + 0.04], [-0.08 + i * 0.13, y0 + 0.001, zz + 0.04]], 0.008, { cor: c, rug: 0.4, seg: 8 }));
    p.cx("liso", 0.12, 0.035, 0.045, 0.26, y0 - 0.008, zz + 0.035, { r: 0.004, ...A.fosco });
    // esquema desenhado à mão: caixas, setas e um gráfico, sem palavras
    const Z = zz + 0.0046, risco = (pts, c = "#23262b") => p.tubo("liso", pts.map(([a, b]) => [a, y0 + b, Z]), 0.0018, { cor: c, rug: 0.8, seg: 4 });
    const caixa = (x, y, a, b, c) => { const q = () => r.entre(-0.006, 0.006); risco([[x + q(), y + q()], [x + a + q(), y + q()], [x + a + q(), y + b + q()], [x + q(), y + b + q()], [x + q(), y + q()]], c); if (r() < 0.8) for (let i = 0; i < 2; i++) { const l = r.entre(0.3, 0.75) * a; risco([[x + a * 0.12, y + b * (0.62 - i * 0.28)], [x + a * 0.12 + l, y + b * (0.62 - i * 0.28) + q()]], c); } };
    const E = -w / 2;
    caixa(E + 0.16, H * 0.62, 0.32, 0.2); caixa(E + 0.68, H * 0.74, 0.3, 0.17); caixa(E + 0.68, H * 0.45, 0.3, 0.17); caixa(E + 0.18, H * 0.2, 0.28, 0.18, "#2a4a63");
    for (const [a, b, c, d2] of [[0.49, 0.72, 0.67, 0.8], [0.49, 0.68, 0.67, 0.53], [0.31, 0.6, 0.31, 0.4]]) { risco([[E + a, H * b], [E + c, H * d2]]); }
    risco([[0.12, H * 0.2], [0.12, H * 0.82]]); risco([[0.12, H * 0.2], [w / 2 - 0.12, H * 0.2]]);
    risco(Array.from({ length: 12 }, (_, i) => [0.16 + i * 0.066, H * (0.25 + 0.5 * (i / 11) ** 1.6 + r.entre(-0.02, 0.02))]), "#3a5a40");
    p.rep(6, 0.12, (x, i) => { const hh = H * (0.08 + i * 0.05); risco([[0.52 + x, H * 0.2], [0.52 + x, H * 0.2 + hh]], "#2a4a63"); });
    p.rep(4, 0.1, (x, i) => p.em([E + 0.82 + x, y0 + H * 0.2, Z], [0, 0, r.entre(-0.08, 0.08)], () => p.cx("liso", 0.076, 0.076, 0.001, 0, 0, 0, { r: 0, cor: r.um(["#cdb95e", "#b7c3a4", "#cf9d78"]), rug: 0.95 })));
  };
  /* ---------- Estante embutida: módulos de 0,80, prateleira de 4 cm, luz e vida ---------- */
  PECAS.estante_embutida = (p, [w, h, d]) => {
    const n = max(1, Math.round(w / 0.8)), m = w / n, e = 0.04, rod = 0.08, r = p.rnd, base = 0.62;
    p.cx("liso", w - 0.02, rod, d - 0.08, 0, 0, -0.03, { r: 0, ...A.breu });
    p.cx("nogueira", w, h - rod, 0.012, 0, rod, -d / 2 + 0.006, { r: 0, veio: "y", cor: "#4a3429" });
    for (let i = 0; i <= n; i++) p.cx("nogueira", e, h - rod, d - 0.012, max(-w / 2 + e / 2, min(w / 2 - e / 2, -w / 2 + i * m)), rod, 0.006, { r: 0.0025, tom: 0.1 });
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.0025 });
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * m, L = m - e;
      p.cx("nogueira", L, base - rod - 0.004, 0.02, x, rod + 0.002, d / 2 - 0.014, { r: 0.0025, veio: "y", tom: 0.1 });
      p.cx("liso", L * 0.4, 0.006, 0.012, x, base - 0.018, d / 2 - 0.008, { r: 0.001, ...A.breu });
      const niv = [base];
      const passo = (h - e - base - e) / Math.round((h - e - base - e) / 0.36);
      while (niv[niv.length - 1] + passo < h - 0.2) niv.push(niv[niv.length - 1] + passo);
      niv.forEach((y, k) => {
        p.cx("nogueira", L, e, d - 0.02, x, y - e + (k ? 0 : e / 2), -0.004, { r: 0.0025, tom: 0.1 });
        const y1 = y + (k ? 0 : e / 2), alto = passo - e - 0.02;
        p.cx("liso", L - 0.06, 0.004, 0.008, x, y + passo - e - 0.0045, -d / 2 + 0.03, { r: 0, cor: "#ffcb94", luz: 3.2 });
        const t = r();
        const z = d / 2 - 0.06, a = x - L / 2 + 0.02, b = x + L / 2 - 0.02;
        if (t < 0.5) O.fileira(p, a, a + (b - a) * r.entre(0.55, 1), y1, z, min(alto, 0.27));
        else if (t < 0.72) { O.fileira(p, a, a + (b - a) * 0.42, y1, z, min(alto, 0.26)); p.lod || O.em(p, r.um(["planta", "peca3d", "maquete", "robozinho"]), b - 0.17, y1, z - 0.13, r() * 0.6); }
        else if (t < 0.88) { if (!p.lod) { O.em(p, "livros", a + 0.14, y1, z - 0.13, 0.1, { n: 3 }); O.em(p, r.um(["planta", "relogioMesa", "robozinho"]), b - 0.16, y1, z - 0.12, 0.2); } }
        else p.torno("concreto", [[0, 0], [0.045, 0], [0.085, 0.07], [0.09, 0.12], [0.05, 0.19], [0.032, 0.21], [0.036, 0.225], [0.03, 0.225], [0.026, 0.21], [0, 0.2]], x + r.entre(-0.12, 0.12), y1, z - 0.14, { cor: r.um(["#3b3a38", "#b7aa97", "#7a6250"]) });
      });
    }
  };
  /* ---------- Vida nas mesas de trabalho ---------- */
  const KITS = {
    kleos: ["caderno", "caneca", "foneSuporte", "luminaria", "notas", "garrafa", "livros", "planta", "celular"],
    clareza: ["papeis", "caneca", "luminaria", "abertoCaderno", "planta", "livros", "copoLapis", "oculos", "celular"],
    futuros: ["maquete", "abertoCaderno", "notas", "peca3d", "luminaria", "planta", "caneca", "robozinho"],
    estudio: ["amostras", "tablet", "luminaria", "copoLapis", "robozinho", "livros", "foneSuporte", "planta"],
    sala_jarvis: ["caderno", "peca3d", "luminaria", "foneSuporte", "caneca", "livros", "planta", "tablet"],
    padrao: ["caderno", "caneca", "luminaria", "livros", "planta", "celular"],
  };
  const RAIO = { livros: 0.15, luminaria: 0.1, maquete: 0.18, foneSuporte: 0.09, caderno: 0.13, abertoCaderno: 0.17, papeis: 0.18, amostras: 0.17, tablet: 0.16, planta: 0.09, caneca: 0.06, celular: 0.08, notas: 0.06, garrafa: 0.045, copoLapis: 0.05, peca3d: 0.05, robozinho: 0.05, oculos: 0.08 };
  // Usa só o tampo e o vão sob ele: nada no chão da rota, nada na frente da cadeira.
  raiz.Mobilia._.vidaMesa = (p, [w, h, d], sala, i) => {
    const r = p.rnd, K = KITS[sala] || KITS.padrao, usados = [];
    const cabe = (x, z, q) => abs(x) < w / 2 - q * 0.75 && abs(z) < d / 2 - q * 0.75 && !(abs(x) < 0.2 + q && z > -0.05 - q) && !(abs(x) < 0.15 + q && z < 0.1) && usados.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + q);
    const lado = i % 2 ? 1 : -1;
    O.em(p, "mousepad", 0.32, h, d / 2 - 0.15); O.em(p, "mouse", 0.32, h + 0.003, d / 2 - 0.16, 0.12);
    usados.push([0.32, d / 2 - 0.15, 0.13]);
    const poe = (n, x, z, yaw) => { const q = RAIO[n] || 0.08; if (!cabe(x, z, q)) return false; usados.push([x, z, q]); O.em(p, n, x, h, z, yaw); return true; };
    const lista = K.slice(), alt = () => lista.splice(((r() * lista.length) | 0) % lista.length, 1)[0];
    if (i % 3 === 0 && K.includes("luminaria")) { poe("luminaria", lado * (w / 2 - 0.13), -d / 2 + 0.13, -lado * 0.9); lista.splice(lista.indexOf("luminaria"), 1); }
    const n = 3 + ((r() * 3) | 0);
    for (let k = 0; k < n && lista.length; k++) {
      const o = alt();
      if (o === "luminaria") continue;
      for (let t = 0; t < 30; t++) if (poe(o, r.entre(-w / 2, w / 2) * 0.95, r.entre(-d / 2, d / 2), r.entre(-0.35, 0.35))) break;
    }
    // carregador do notebook, descendo pelo passa-cabos
    p.tubo("liso", [[-0.178, h + 0.006, -0.02], [-0.215, h + 0.004, -0.05], [-0.2, h + 0.004, -0.2], [-0.06, h + 0.004, -d / 2 + 0.07], [0, h + 0.004, -d / 2 + 0.07], [0, h - 0.02, -d / 2 + 0.07]], 0.0022, { ...A.borracha, suave: 4, seg: 5 });
    if (i % 2 === 0) p.em([w / 2 - 0.42, 0, -d / 2 + 0.2], null, () => O.lixeira(p));
    else if (i % 4 === 1) p.em([-w / 2 + 0.4, 0, -d / 2 + 0.17], [0, 0.3, 0], () => O.mochila(p));
  };
  raiz.Mobilia._.LOMBOS = LOMBOS;
})(window);
/* Casa: quartos, sala, cozinha, bar, banho, lazer e terraços. Origem no centro da base, frente = +z. */
(function (raiz) {
  "use strict";
  const { PECAS, A, O } = raiz.Mobilia._;
  const { PI, sin, cos, min, max, abs, round } = Math;
  const LINHO = "#b3aa9b", CRU = "#cbc4b6", CARVAO = "#4a4a4b", TERRA = "#8a6a50", OLIVA = "#686c58";

  /* ---------- Marcenaria de parede ---------- */
  PECAS.armario_embutido = (p, [w, h, d]) => {
    const rod = 0.08, n = max(2, round(w / 0.48)), m = (w - 0.036) / n, g = 0.0035;
    p.cx("liso", w - 0.02, rod, d - 0.08, 0, 0, -0.04, { r: 0, ...A.breu });
    p.cx("carvalho", w - 0.036, h - rod, d - 0.03, 0, rod, -0.012, { r: 0, cor: "#5a4a38", veio: "y" });
    p.par((s) => p.cx("carvalho", 0.018, h - rod, d, s * (w / 2 - 0.009), rod, 0, { r: 0.0025, veio: "y" }));
    p.cx("carvalho", w - 0.036, 0.018, d, 0, h - 0.018, 0, { r: 0.0025 });
    for (let i = 0; i < n; i++) {
      // sem puxador: cava vertical entre pares de portas
      const x = -w / 2 + 0.018 + (i + 0.5) * m, par = i % 2 ? -1 : 1, cava = 0.014;
      p.cx("carvalho", m - g - cava / 2, h - rod - 0.026, 0.02, x - (par * cava) / 4, rod + 0.003, d / 2 - 0.011, { r: 0.0025, veio: "y", tom: 0.07 });
    }
    p.cx("liso", w - 0.05, 0.004, 0.006, 0, rod - 0.004, d / 2 - 0.05, { r: 0, cor: "#ffcb94", luz: 1.6 });
  };
  const gabinete = (p, x0, x1, y0, y1, d, o = {}) => {
    // corpo com frentes; o.gav = [índices com gavetas]
    const w = x1 - x0, n = max(1, round(w / (o.mod || 0.6))), m = w / n, mat = o.mat || "nogueira";
    p.cx(mat, w, y1 - y0, d - 0.024, (x0 + x1) / 2, y0, -0.012, { r: 0.002, cor: o.corpo || (mat === "nogueira" ? "#43302a" : undefined) });
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * m, z = d / 2 - 0.0105, alt = y1 - y0 - (o.cava ?? 0.026);
      const gav = (o.gav || []).includes(i) ? 3 : 1;
      for (let k = 0; k < gav; k++) p.cx(mat, m - 0.004, alt / gav - 0.004, 0.02, x, y0 + 0.002 + (k * alt) / gav, z, { r: 0.0025, veio: gav > 1 ? "x" : "y", tom: 0.08, cor: o.cor });
      if (o.puxador) for (let k = 0; k < gav; k++) p.tubo("liso", [[x - m * 0.28, y0 + ((k + 0.8) * alt) / gav, z + 0.028], [x + m * 0.28, y0 + ((k + 0.8) * alt) / gav, z + 0.028]], 0.005, A.inox);
    }
    p.cx("liso", w, 0.024, 0.02, (x0 + x1) / 2, y1 - 0.025, d / 2 - 0.028, { r: 0, ...A.breu });
  };
  const torneira = (p, x, y, z, o = {}) => {
    const m = o.acab || A.grafite, h = o.h || 0.3;
    p.cil("liso", 0.024, 0.008, x, y, z, m);
    p.tubo("liso", [[x, y, z], [x, y + h * 0.75, z], [x, y + h, z + 0.05], [x, y + h, z + 0.13], [x, y + h * 0.8, z + 0.17]], 0.0105, { ...m, suave: 5, seg: 12 });
    p.cil("liso", 0.012, 0.018, x, y + h * 0.75, z + 0.172, { ...m, seg: 14 });
    p.tubo("liso", [[x + 0.015, y + 0.06, z], [x + 0.075, y + 0.085, z]], 0.006, m);
  };
  // Tampo com cuba embutida: a cuba é um vão de verdade.
  const tampo = (p, mat, w, e, d, y, cuba, o = {}) => {
    if (!cuba) return p.cx(mat, w, e, d, 0, y, 0, { r: 0.003, ...o });
    const [cx, cz, cw, cd, prof] = cuba, a = -w / 2, b = cx - cw / 2, c = cx + cw / 2;
    p.cx(mat, b - a, e, d, (a + b) / 2, y, 0, { r: 0.0025, ...o });
    p.cx(mat, w / 2 - c, e, d, (c + w / 2) / 2, y, 0, { r: 0.0025, ...o });
    p.cx(mat, cw, e, d / 2 - (cz + cd / 2), cx, y, (d / 2 + cz + cd / 2) / 2, { r: 0.0025, ...o });
    p.cx(mat, cw, e, cz - cd / 2 + d / 2, cx, y, (cz - cd / 2 - d / 2) / 2, { r: 0.0025, ...o });
    const m = { ...A.inox, cor: "#8d9092", rug: 0.32 }, t = 0.004;
    p.cx("metal", cw, t, cd, cx, y + e - prof, cz, { ...m, r: 0 });
    p.par((s) => { p.cx("metal", t, prof - 0.006, cd, cx + s * (cw / 2 - t / 2), y + e - prof, cz, { ...m, r: 0 }); p.cx("metal", cw, prof - 0.006, t, cx, y + e - prof, cz + s * (cd / 2 - t / 2), { ...m, r: 0 }); });
    p.cil("liso", 0.032, 0.003, cx, y + e - prof + t, cz, { ...A.inox, seg: 18 });
    p.cil("liso", 0.018, 0.001, cx, y + e - prof + t + 0.003, cz, { ...A.breu, seg: 14 });
  };
  const aereo = (p, w, y0, y1, prof, d, x = 0) => {
    p.em([x, 0, -d / 2 + prof / 2], null, () => {
      gabinete(p, -w / 2, w / 2, y0, y1, prof, { cava: 0.004 });
      p.cx("liso", w - 0.04, 0.005, 0.012, 0, y0 - 0.005, 0, { r: 0, cor: "#ffd6a8", luz: 5 });
    });
  };
  PECAS.bancada_copa = (p, [w, h, d]) => {
    const e = 0.03, rod = 0.1, cb = [w / 2 - 0.5, 0.02, 0.5, 0.36, 0.2];
    p.cx("liso", w - 0.03, rod, d - 0.12, 0, 0, -0.04, { r: 0, ...A.breu });
    gabinete(p, -w / 2 + 0.004, w / 2 - 0.004, rod, h - e, d - 0.03, { gav: [0] });
    tampo(p, "marmore", w, e, d, h - e, cb);
    p.cx("marmore", w, 0.55, 0.015, 0, h, -d / 2 + 0.0075, { r: 0.002 });
    torneira(p, cb[0], h, -d / 2 + 0.08);
    aereo(p, w, 1.5, 2.2, 0.34, d);
    if (p.lod) return;
    // máquina de café, xícaras, tábua
    const x = -w / 2 + 0.38;
    p.cx("liso", 0.24, 0.05, 0.3, x, h, -0.06, { r: 0.008, s: 1, ...A.grafite });
    p.cx("liso", 0.24, 0.28, 0.13, x, h + 0.05, -0.145, { r: 0.012, s: 2, ...A.grafite });
    p.cx("liso", 0.24, 0.09, 0.28, x, h + 0.25, -0.07, { r: 0.014, s: 2, ...A.grafite });
    p.cil("liso", 0.03, 0.03, x, h + 0.222, 0.0, { ...A.inox });
    p.par((s) => p.cil("liso", 0.0055, 0.022, x + s * 0.012, h + 0.202, 0.0, { ...A.inox, seg: 8 }));
    p.cx("liso", 0.2, 0.003, 0.12, x, h + 0.05, 0.02, { r: 0.001, ...A.inox });
    O.em(p, "caneca", x, h + 0.053, 0.01, 0.8, { cor: "#d8d3c8" });
    for (let i = 0; i < 4; i++) O.em(p, "caneca", x + 0.27 + (i % 2) * 0.1, h, -0.17 + (i > 1 ? 0.1 : 0), i * 1.3, { cor: ["#d8d3c8", "#4b5a52", "#26282b", "#8d8a83"][i] });
    O.em(p, "planta", w / 2 - 0.12, h, -d / 2 + 0.12, 0);
  };
  PECAS.bancada_cozinha = (p, [w, , d]) => {
    const h = 0.92, e = 0.03, rod = 0.1, cb = [-w / 2 + 0.68, 0.03, 0.74, 0.4, 0.21];
    p.cx("liso", w - 0.03, rod, d - 0.12, 0, 0, -0.04, { r: 0, ...A.breu });
    gabinete(p, -w / 2 + 0.004, w / 2 - 0.004, rod, h - e, d - 0.03, { gav: [2, 3], mod: 0.65 });
    tampo(p, "marmore", w, e, d, h - e, cb);
    p.cx("metal", 0.008, 0.19, cb[3] - 0.01, cb[0], h - 0.21, cb[1], { r: 0.002, cor: "#8d9092" });
    p.cx("marmore", w, 0.56, 0.015, 0, h, -d / 2 + 0.0075, { r: 0.002 });
    torneira(p, cb[0], h, -d / 2 + 0.09, { h: 0.36 });
    const fx = w / 2 - 0.62;
    // cooktop de vidro com 4 zonas e coifa embutida
    p.cx("liso", 0.78, 0.006, 0.5, fx, h, 0.01, { r: 0.002, ...A.laca });
    for (const [a, b, r] of [[-0.21, 0.11, 0.09], [0.21, 0.11, 0.075], [-0.21, -0.12, 0.075], [0.21, -0.12, 0.1]]) p.cil("liso", r, 0.0005, fx + a, h + 0.006, 0.01 + b, { oco: r - 0.0016, cor: "#6d7074", rug: 0.4 });
    aereo(p, w - 0.92, 1.48, 2.3, 0.36, d, -0.46);
    p.em([fx, 0, -d / 2], null, () => {
      p.cx("metal", 0.86, 0.06, 0.48, 0, 1.52, 0.24, { r: 0.005, s: 1, cor: "#7c7f82" });
      p.ext("metal", [[-0.43, 1.58], [0.43, 1.58], [0.18, 1.78], [-0.18, 1.78]], 0.36, 0, 0, 0.18, { r: 0.004, cor: "#7c7f82" });
      p.cx("metal", 0.36, 0.52, 0.32, 0, 1.78, 0.16, { r: 0.004, cor: "#7c7f82", veio: "y" });
      p.par((s) => { p.cx("furos", 0.36, 0.003, 0.36, s * 0.2, 1.5185, 0.24, { r: 0 }); p.cil("liso", 0.024, 0.003, s * 0.34, 1.517, 0.42, { ...A.quente, luz: 8 }); });
      p.cx("liso", 0.16, 0.008, 0.002, 0, 1.546, 0.481, { r: 0, ...A.breu });
    });
    if (!p.lod) { p.tubo("liso", [[cb[0] + 0.62, 1.36, -d / 2 + 0.05], [cb[0] + 1.0, 1.36, -d / 2 + 0.05]], 0.006, A.inox); }
  };
  PECAS.lavadoras = (p, [w, h, d]) => {
    const e = 0.03, m = 0.61, cb = [w / 2 - 0.33, 0.02, 0.46, 0.42, 0.3];
    tampo(p, "marmore", w, e, d, h - e, cb);
    p.cx("liso", 0.02, h - e, d - 0.02, -w / 2 + 0.01, 0, 0, { r: 0.002, ...A.branco });
    [0, 1].forEach((i) => p.em([-w / 2 + 0.02 + m * (i + 0.5) + 0.006 * i, 0, 0], null, () => {
      const H = h - e - 0.015, z = d / 2 - 0.05, g = { cor: "#c9c9c6", rug: 0.36 };
      p.cx("liso", m - 0.01, H - 0.012, d - 0.09, 0, 0.012, -0.01, { r: 0.008, s: 1, ...g });
      p.par((s) => p.cil("liso", 0.02, 0.014, s * 0.24, 0, z - 0.06, { ...A.borracha, seg: 12 }));
      p.cx("liso", m - 0.03, 0.1, 0.006, 0, H - 0.115, z, { r: 0.002, ...A.laca });
      p.cil("liso", 0.032, 0.022, -0.18, H - 0.065, z + 0.003, { rot: [PI / 2, 0, 0], ...A.inox });
      p.cx("liso", 0.12, 0.034, 0.001, 0.12, H - 0.082, z + 0.0035, { r: 0, cor: "#e9efff", luz: 0.6 });
      p.em([0, H * 0.45, z - 0.012], [PI / 2, 0, 0], () => {
        p.torno("liso", [[0.165, 0], [0.225, 0], [0.232, 0.012], [0.225, 0.03], [0.205, 0.038], [0.18, 0.034], [0.165, 0.018]], 0, 0, 0, { ...A.inox, seg: 48 });
        p.torno("liso", [[0, -0.06], [0.1, -0.05], [0.168, 0.016]], 0, 0, 0, { cor: "#0d0e10", rug: 0.2, seg: 36 });
        p.torno("vidro", [[0.166, 0.018], [0.12, 0.034], [0, 0.042]], 0, 0, 0, { op: 0.28, cor: "#202428", seg: 36 });
      });
      p.cx("liso", 0.022, 0.1, 0.016, 0.205, H * 0.45 - 0.05, z + 0.026, { r: 0.006, s: 1, ...A.grafite });
    }));
    p.em([w / 2 - 0.33, 0, 0], null, () => { p.cx("liso", 0.6, 0.08, d - 0.14, 0, 0, -0.03, { r: 0, ...A.breu }); gabinete(p, -0.31, 0.31, 0.08, h - e, d - 0.03, { mat: "nogueira" }); });
    torneira(p, w / 2 - 0.33, h, -d / 2 + 0.08, { h: 0.24 });
    if (!p.lod) { p.cx("tecido", 0.3, 0.05, 0.24, -w / 2 + 0.35, h, -0.05, { r: 0.018, cor: CRU }); p.cx("tecido", 0.29, 0.045, 0.235, -w / 2 + 0.35, h + 0.048, -0.05, { r: 0.018, cor: "#8d958f" }); p.cx("tecido", 0.28, 0.04, 0.23, -w / 2 + 0.345, h + 0.091, -0.05, { r: 0.016, cor: CRU }); }
  };
  PECAS.lavatorio = (p, [w, h, d]) => {
    tampo(p, "marmore", w, 0.12, d, h - 0.12, [0, 0.03, w * 0.72, d * 0.56, 0.1]);
    torneira(p, 0, h, -d / 2 + 0.06, { h: 0.18 });
    p.tubo("liso", [[0, h - 0.12, 0.03], [0, h - 0.3, 0.03], [0, h - 0.3, -d / 2]], 0.016, { ...A.inox, suave: 3 });
  };
  PECAS.tanque_limpeza = (p, [w, h, d]) => {
    p.cx("liso", w, 0.34, d, 0, h - 0.36, 0, { r: 0.02, s: 2, ...A.branco });
    p.cx("liso", w - 0.07, 0.002, d - 0.09, 0, h - 0.0205, 0.01, { r: 0, cor: "#8b8a86", rug: 0.5 });
    p.cx("concreto", 0.16, h - 0.36, 0.16, 0, 0, -0.05, { r: 0.006 });
    p.tubo("liso", [[0, h + 0.12, -d / 2 + 0.01], [0, h + 0.12, -d / 2 + 0.12], [0, h + 0.07, -d / 2 + 0.14]], 0.012, { ...A.inox, suave: 3 });
  };
  PECAS.box_vidro = (p, [w, h, d]) => {
    const g = A.grafite;
    p.cx("marmore", w, 0.03, d, 0, 0, 0, { r: 0.004 });
    p.cx("metal", 0.7 * w, 0.004, 0.05, 0, 0.029, -d / 2 + 0.09, { r: 0.001 });
    p.cx("vidro", w * 0.52, h - 0.08, 0.008, -w * 0.24, 0.05, d / 2 - 0.02, { r: 0 });
    p.cx("vidro", w * 0.52, h - 0.08, 0.008, w * 0.24, 0.05, d / 2 - 0.036, { r: 0 });
    p.cx("liso", w, 0.035, 0.04, 0, h - 0.035, d / 2 - 0.028, { r: 0.004, ...g });
    p.cx("liso", w, 0.014, 0.04, 0, 0.03, d / 2 - 0.028, { r: 0.003, ...g });
    p.tubo("liso", [[w * 0.03, 0.9, d / 2 + 0.012], [w * 0.03, 1.25, d / 2 + 0.012]], 0.008, g);
    p.tubo("liso", [[0, 1.05, -d / 2 + 0.03], [0, h - 0.03, -d / 2 + 0.03], [0, h - 0.02, -d / 2 + 0.3]], 0.01, { ...g, suave: 3 });
    p.cil("liso", 0.13, 0.012, 0, h - 0.05, -d / 2 + 0.32, g);
    p.cx("liso", 0.22, 0.05, 0.05, 0, 1.03, -d / 2 + 0.03, { r: 0.01, s: 1, ...g });
  };

  /* ---------- Quartos ---------- */
  PECAS.cama_solteiro = (p, [w, , l]) => {
    const r = p.rnd, manta = r.um([TERRA, OLIVA, "#5c6670", "#8b8171"]), z0 = -l / 2;
    p.cx("liso", w - 0.12, 0.05, l - 0.2, 0, 0, 0.02, { r: 0, ...A.breu });
    p.cx("carvalho", w, 0.24, l - 0.06, 0, 0.05, 0.03, { r: 0.006 });
    p.cx("carvalho", w - 0.02, 0.2, 0.02, 0, 0.07, l / 2 + 0.002, { r: 0.0025, veio: "x" });
    p.par((s) => p.cx("carvalho", 0.018, 0.19, l * 0.56, s * (w / 2 + 0.002), 0.07, 0.2, { r: 0.0025, veio: "z" }));
    // cabeceira estofada em três gomos, moldura de carvalho
    p.cx("carvalho", w + 0.04, 1.05, 0.03, 0, 0, z0 + 0.015, { r: 0.005, veio: "x" });
    p.rep(3, (w - 0.02) / 3, (x) => p.cx("tecido", (w - 0.02) / 3 - 0.004, 0.52, 0.06, x, 0.5, z0 + 0.058, { r: 0.026, s: 3, bojo: 0.012, n: 4, cor: LINHO }));
    p.cx("tecido", w - 0.03, 0.2, l - 0.12, 0, 0.29, 0.04, { r: 0.055, s: 3, cor: CRU });
    // lençol dobrado, manta com caimento, travesseiro e almofada
    p.cx("tecido", w + 0.012, 0.17, l * 0.62, 0, 0.342, l * 0.17, { r: 0.05, s: 3, bojo: 0.006, n: 4, cor: "#d5d0c4" });
    p.cx("tecido", w + 0.018, 0.035, 0.24, 0, 0.492, -l * 0.115, { r: 0.0168, s: 2, cor: "#ddd8cd" });
    p.cx("tecido", w + 0.035, 0.2, 0.52, 0, 0.325, l * 0.3, { r: 0.045, s: 3, bojo: 0.005, n: 3, cor: manta });
    if (!p.lod) p.par((s) => p.rep(14, 0.036, (z) => p.cx("tecido", 0.004, 0.035, 0.006, s * (w / 2 + 0.018), 0.295, l * 0.3 + z, { r: 0.001, cor: manta })));
    p.cx("tecido", 0.66, 0.14, 0.42, 0, 0.488, z0 + 0.34, { r: 0.066, s: 3, bojo: 0.03, n: 5, cor: "#d9d5cb", rot: [-0.24, 0, 0] });
    p.cx("tecido", 0.42, 0.13, 0.34, r.entre(-0.08, 0.08), 0.6, z0 + 0.4, { r: 0.06, s: 3, bojo: 0.028, n: 4, cor: manta, rot: [-0.9, r.entre(-0.1, 0.1), 0] });
  };
  PECAS.criado_mudo = (p, [w, h, d]) => {
    const y0 = 0.15, H = h - y0;
    p.cx("nogueira", w, H, d - 0.024, 0, y0, -0.012, { r: 0.004 });
    p.cx("liso", w - 0.03, 0.02, 0.012, 0, h - 0.045, d / 2 - 0.03, { r: 0, ...A.breu });
    p.cx("nogueira", w - 0.004, H - 0.046, 0.02, 0, y0 + 0.002, d / 2 - 0.01, { r: 0.003, veio: "x" });
    p.cx("liso", w - 0.06, 0.12, 0.02, 0, y0 + 0.05, -d / 2 + 0.008, { r: 0.002, ...A.grafite });
    p.cx("liso", w - 0.08, 0.004, 0.006, 0, y0 - 0.004, 0, { r: 0, cor: "#ffc78c", luz: 1.4 });
    if (!p.lod && w > 0.36) { O.em(p, "livros", w / 2 - 0.1, h, 0.06, 0.12, { n: 2 }); }
  };

  /* ---------- Sala, bar, lareira ---------- */
  PECAS.lareira_linear = (p, [w, h, d]) => {
    const y0 = 0.4, by = 0.35, bw = 2.4, zf = d / 2, L = -w / 2, xb = (w - bw) / 2;
    // painel de pedra em fiadas, com juntas secas desencontradas
    const pedra = (x0, x1, a, b, s) => {
      const r = raiz.Mobilia._.sorte(s), n = max(1, round((b - a) / 0.2)), hh = (b - a) / n;
      for (let i = 0; i < n; i++) { let x = x0; while (x < x1 - 0.01) { let l = min(x1 - x, r.entre(0.35, 0.95)); if (x1 - x - l < 0.2) l = x1 - x; const pr = p.lod ? 0 : r.entre(0, 0.014); p.cx("rocha", l - 0.003, hh - 0.003, d - 0.04 + pr, x + l / 2, a + i * hh, -0.02 + pr / 2, { r: 0.003, tom: 0.28, cor: "#6f6a64" }); x += l; } }
    };
    pedra(L, w / 2, 0.06, y0 - 0.04, 3); pedra(L, w / 2, y0 + by, h, 4);
    pedra(L, L + xb, y0 - 0.04, y0 + by, 5); pedra(w / 2 - xb, w / 2, y0 - 0.04, y0 + by, 6);
    p.cx("liso", w - 0.04, 0.06, d - 0.06, 0, 0, -0.02, { r: 0, ...A.breu });
    p.cx("concreto", w, 0.05, d + 0.0, 0, y0 - 0.05, 0.012, { r: 0.005, cor: "#8a8782" });
    // caixa de fogo de aço preto, leito de brasa e chamas
    p.cx("liso", bw, by, 0.01, 0, y0, -d / 2 + 0.05, { r: 0, cor: "#0b0b0c", rug: 0.5, met: 0.3 });
    p.par((s) => p.cx("liso", 0.008, by, d - 0.07, s * (bw / 2 - 0.004), y0, -0.01, { r: 0, cor: "#101011", rug: 0.4, met: 0.4 }));
    p.cx("liso", bw, 0.008, d - 0.07, 0, y0 + by - 0.008, -0.01, { r: 0, cor: "#101011", rug: 0.5 });
    p.par((s) => { p.cx("liso", bw + 0.03, 0.014, 0.02, 0, s < 0 ? y0 - 0.002 : y0 + by - 0.012, zf - 0.02, { r: 0.002, ...A.grafite }); p.cx("liso", 0.014, by, 0.02, s * (bw / 2 + 0.006), y0, zf - 0.02, { r: 0.002, ...A.grafite }); });
    p.cx("liso", bw - 0.3, 0.03, 0.16, 0, y0, -0.03, { r: 0.003, ...A.grafiteEsc });
    p.cx("liso", bw - 0.36, 0.003, 0.05, 0, y0 + 0.029, -0.03, { r: 0, cor: "#ff7a2c", luz: 5 });
    const r = p.rnd;
    for (let i = 0; i < (p.lod ? 20 : 74); i++) { const s = r.entre(0.018, 0.045); p.cx("liso", s, s * 0.7, s, r.entre(-bw / 2 + 0.2, bw / 2 - 0.2), y0 + 0.026, -0.03 + r.entre(-0.07, 0.07), { r: s * 0.3, s: 1, rot: [r() * 3, r() * 3, 0], cor: r() < 0.25 ? "#a5532a" : "#2b2826", rug: 0.9 }); }
    for (let i = 0; i < 46; i++) {
      const x = -bw / 2 + 0.24 + ((bw - 0.48) * i) / 45 + r.entre(-0.02, 0.02), H = r.entre(0.06, 0.17), q = r.entre(0.012, 0.024);
      p.em([x, y0 + 0.03, -0.03 + r.entre(-0.02, 0.02)], [r.entre(-0.12, 0.12), r() * 3, r.entre(-0.16, 0.16)], () => { p.torno("vidro", [[q * 0.5, 0], [q * 0.9, H * 0.1], [q, H * 0.24], [q * 0.86, H * 0.42], [q * 0.5, H * 0.66], [q * 0.2, H * 0.86], [0, H]], 0, 0, 0, { cor: r() < 0.5 ? "#ff8a1e" : "#ff5a10", luz: 2.6, op: 0.34, seg: 10 }); p.torno("vidro", [[q * 0.3, 0], [q * 0.5, H * 0.14], [q * 0.4, H * 0.3], [0, H * 0.55]], 0, 0, 0, { cor: "#ffd27a", luz: 3.4, op: 0.4, seg: 8 }); });
    }
    p.cx("vidro", bw, by, 0.004, 0, y0, zf - 0.03, { r: 0, op: 0.06 });
  };
  PECAS.balcao_bar = (p, [w, h, d]) => {
    // clientes em +z: tampo de mármore com balanço de 25 cm, frente ripada
    const e = 0.04, c = d - 0.25, z = -0.125;
    p.cx("marmore", w, e, d, 0, h - e, 0, { r: 0.004 });
    p.cx("liso", w - 0.06, 0.1, c - 0.06, 0, 0, z, { r: 0, ...A.breu });
    p.cx("liso", w - 0.02, h - e - 0.1, c - 0.04, 0, 0.1, z - 0.01, { r: 0, cor: "#1c1613", rug: 0.8 });
    p.rep(round(w / 0.05), 0.05, (x) => p.cx("nogueira", 0.032, h - e - 0.11, 0.028, x, 0.1, z + c / 2 - 0.016, { r: 0.0035, tom: 0.18, veio: "y" }));
    p.par((s) => p.cx("nogueira", 0.03, h - e, c, s * (w / 2 - 0.015), 0, z, { r: 0.003, veio: "y" }));
    p.cx("liso", w - 0.1, 0.005, 0.01, 0, h - e - 0.006, z + c / 2 + 0.03, { r: 0, ...A.quente, luz: 6 });
    p.tubo("liso", [[-w / 2 + 0.1, 0.2, z + c / 2 + 0.13], [w / 2 - 0.1, 0.2, z + c / 2 + 0.13]], 0.019, A.latao);
    p.rep(4, (w - 0.4) / 3, (x) => p.tubo("liso", [[x, 0.2, z + c / 2 + 0.13], [x, 0.2, z + c / 2 - 0.01]], 0.01, A.latao));
    if (p.lod) return;
    p.rep(3, 0.13, (x, i) => copo(p, -w / 2 + 0.5 + x, h, -0.12, i));
    O.em(p, "planta", w / 2 - 0.2, h, -0.1);
  };
  const copo = (p, x, y, z, i) => (i % 2 ? p.torno("vidro", [[0.028, 0], [0.034, 0.002], [0.038, 0.09], [0.0365, 0.09], [0.031, 0.01], [0, 0.009]], x, y, z, { op: 0.24, seg: 18 }) : p.torno("vidro", [[0.032, 0], [0.004, 0.006], [0.0035, 0.08], [0.03, 0.115], [0.036, 0.15], [0.029, 0.2]], x, y, z, { op: 0.22, seg: 18 }));
  const garrafa = (p, x, y, z) => {
    const r = p.rnd, h = r.entre(0.24, 0.32), a = r.entre(0.032, 0.044), c = r.um(["#1f3320", "#3a2412", "#6d3a10", "#c98a3a", "#9fb3b3", "#20160e"]);
    p.torno("liso", [[0, 0], [a - 0.003, 0], [a, 0.004], [a, h * 0.58], [a * 0.8, h * 0.66], [0.014, h * 0.76], [0.013, h * 0.95], [0.0155, h * 0.955], [0.0155, h], [0, h]], x, y, z, { cor: c, rug: 0.07, seg: 14 });
    p.torno("liso", [[a + 0.0004, h * 0.16], [a + 0.0004, h * 0.46]], x, y, z, { cor: r.um(["#d8cfb8", "#23221f", "#b59a63"]), rug: 0.7, seg: 14 });
    p.cil("liso", 0.0165, h * 0.13, x, y + h * 0.88, z, { cor: r.um(["#1a1a1b", "#8a2f22", "#a8864e"]), rug: 0.4, seg: 10 });
  };
  PECAS.bar_fundo = (p, [w, h, d]) => {
    const y0 = 0.95, e = 0.03;
    p.cx("liso", w - 0.03, 0.09, d - 0.1, 0, 0, -0.04, { r: 0, ...A.breu });
    gabinete(p, -w / 2, w / 2, 0.09, y0 - e, d - 0.02, { mod: 0.65, puxador: true });
    p.cx("marmore", w, e, d, 0, y0 - e, 0, { r: 0.003 });
    p.cx("nogueira", w, h - y0, 0.02, 0, y0, -d / 2 + 0.01, { r: 0.002, veio: "y" });
    p.cx("liso", w - 0.12, h - y0 - 0.1, 0.005, 0, y0 + 0.05, -d / 2 + 0.024, { r: 0, cor: "#a9aba8", rug: 0.12, met: 0.85 });
    p.par((s) => p.cx("nogueira", 0.04, h - y0, d * 0.72, s * (w / 2 - 0.02), y0, -d * 0.14, { r: 0.003, veio: "y" }));
    p.cx("nogueira", w, 0.04, d * 0.72, 0, h - 0.04, -d * 0.14, { r: 0.003 });
    for (let i = 0; i < 4; i++) {
      const y = y0 + 0.02 + ((h - y0 - 0.06) / 4) * i;
      if (i) p.cx("vidro", w - 0.08, 0.01, 0.24, 0, y - 0.01, -d / 2 + 0.15, { r: 0, op: 0.3, cor: "#cfe3dd" });
      if (i) p.cx("liso", w - 0.08, 0.01, 0.003, 0, y - 0.01, -d / 2 + 0.27, { r: 0, cor: "#a9cbbf", rug: 0.1 });
      p.cx("liso", w - 0.1, 0.004, 0.006, 0, y - (i ? 0.016 : -0.001), -d / 2 + 0.034, { r: 0, cor: "#ffcb94", luz: 6 });
      if (p.lod) continue;
      const r = p.rnd;
      let x = -w / 2 + 0.12;
      while (x < w / 2 - 0.1) { if (r() < 0.16) { x += 0.12; continue; } r() < 0.72 ? garrafa(p, x, y + (i ? 0 : -0.018), -d / 2 + 0.15 + r.entre(-0.02, 0.03)) : copo(p, x, y + (i ? 0 : -0.018), -d / 2 + 0.15, 0); x += r.entre(0.094, 0.13); }
    }
  };
  PECAS.balcao_recepcao = (p, [w, h, d]) => {
    // público em +z: bloco de concreto em L; quem atende senta em -z, tampo a 0,74
    p.cx("liso", w - 0.08, 0.07, 0.2, 0, 0, d / 2 - 0.14, { r: 0, ...A.breu });
    p.cx("concreto", w, h - 0.07, 0.16, 0, 0.07, d / 2 - 0.08, { r: 0.01, s: 1 });
    p.cx("concreto", 0.16, h - 0.07, d - 0.16, -w / 2 + 0.08, 0.07, -0.08, { r: 0.01, s: 1 });
    p.cx("nogueira", w - 0.6, 0.03, 0.3, 0.22, h, d / 2 - 0.12, { r: 0.004 });
    p.rep(round((w - 0.62) / 0.045), 0.045, (x) => p.cx("nogueira", 0.028, h - 0.2, 0.02, 0.22 + x, 0.12, d / 2 + 0.006, { r: 0.003, tom: 0.18, veio: "y" }));
    p.cx("liso", w - 0.62, 0.005, 0.008, 0.22, h - 0.006, d / 2 + 0.014, { r: 0, ...A.quente });
    p.cx("nogueira", w - 0.18, 0.03, d - 0.18, 0.08, 0.71, -0.09, { r: 0.004 });
    p.cx("nogueira", 0.03, 0.71, d - 0.2, w / 2 - 0.03, 0, -0.09, { r: 0.003, veio: "y" });
    p.em([-w / 2 + 0.46, 0.02, -0.1], [0, PI, 0], () => { p.cx("nogueira", 0.42, 0.66, d - 0.26, 0, 0.03, 0, { r: 0.003 }); p.rep(3, 0.215, (y) => p.cx("nogueira", 0.41, 0.205, 0.018, 0, 0.26 + y, (d - 0.26) / 2 + 0.006, { r: 0.0025, veio: "x" })); });
    if (p.lod) return;
    O.em(p, "luminaria", -w / 2 + 0.42, 0.74, 0.08, 2.4); O.em(p, "abertoCaderno", -0.35, 0.74, -0.2, PI); O.em(p, "copoLapis", 0.95, 0.74, 0.08); O.em(p, "planta", 0.95, h + 0.03, d / 2 - 0.12, 0, { k: 1.4, n: 22 });
  };

  /* ---------- Bancos e estofados ---------- */
  PECAS.banco = (p, [w, h, d]) => {
    p.rep(4, d / 4, (z) => p.cx("carvalho", w, 0.05, d / 4 - 0.008, 0, h - 0.05, z, { r: 0.006, tom: 0.12 }));
    p.par((s) => { p.cx("concreto", 0.22, h - 0.062, d - 0.1, s * (w / 2 - 0.3), 0, 0, { r: 0.01, s: 1 }); p.cx("liso", 0.2, 0.012, d - 0.14, s * (w / 2 - 0.3), h - 0.062, 0, { r: 0, ...A.breu }); });
  };
  const setor = (p, mat, r0, r1, a, e, y, o = {}) => {
    const n = p.lod ? 8 : 20, arco = (r) => Array.from({ length: n + 1 }, (_, i) => { const t = -a + (2 * a * i) / n; return [sin(t) * r, cos(t) * r - (o.c || 0)]; });
    p.ext(mat, [...arco(r1), ...arco(r0).reverse()], e, 0, y, 0, { deitado: true, ...o });
  };
  PECAS.banco_curvo = (p, [w, h, d]) => {
    // curva em volta da lareira externa: o centro do raio está à frente (+z)
    const R = 1.78, a = Math.asin(min(0.9, w / 2 / R));
    p.em([0, 0, 0], [0, PI, 0], () => {
      setor(p, "liso", R - d / 2 + 0.05, R + d / 2 - 0.05, a * 0.96, 0.05, 0, { ...A.breu, c: R, r: 0 });
      setor(p, "concreto", R - d / 2, R + d / 2, a, h - 0.05 - 0.08, 0.05, { c: R, r: 0.012 });
      const n = 2;
      for (let i = 0; i < n; i++) p.em([0, 0, -R], [0, (i - (n - 1) / 2) * a, 0], () => p.em([0, 0, R], null, () => {
        setor(p, "tecido", R - d / 2 + 0.02, R + d / 2 - 0.02, a / n - 0.006, 0.085, h - 0.085, { c: R, r: 0.022, cor: LINHO });
      }));
    });
  };
  PECAS.sofa_externo = (p, [w, h, d]) => {
    const c = "#a8a296";
    p.cx("liso", w - 0.14, 0.06, d - 0.14, 0, 0, 0, { r: 0, ...A.breu });
    p.cx("concreto", w, 0.17, d, 0, 0.06, 0, { r: 0.012, s: 1 });
    p.par((s) => p.cx("tecido", (w - 0.09) / 2 - 0.004, 0.17, d - 0.22, s * (w - 0.09) / 4, 0.235, 0.09, { r: 0.05, s: 3, bojo: 0.018, n: 5, cor: c }));
    p.par((s) => p.almofada("tecido", (w - 0.09) / 2 - 0.006, 0.38, 0.17, s * (w - 0.09) / 4, 0.385, -d / 2 + 0.16, { rot: [-0.16, 0, 0], r: 0.055, cor: c, vivo: 1, corVivo: "#7d786d" }));
    p.par((s) => p.almofada("tecido", 0.42, 0.4, 0.13, s * (w / 2 - 0.3), 0.4, -d / 2 + 0.34, { rot: [-0.32, s * -0.25, 0], r: 0.05, bojo: 0.03, cor: s > 0 ? "#6d5a48" : "#5e6560" }));
  };
  PECAS.espreguicadeira = (p, [w, , l]) => {
    const h = 0.3, z1 = l / 2, dob = -l / 2 + 0.72, k = "#c1baab";
    p.par((s) => { p.cx("carvalho", 0.05, 0.075, l, s * (w / 2 - 0.025), h - 0.09, 0, { r: 0.005 }); for (const z of [-l / 2 + 0.2, l / 2 - 0.2]) p.cx("carvalho", 0.055, h - 0.09, 0.075, s * (w / 2 - 0.035), 0, z, { r: 0.005, veio: "y" }); });
    p.cx("carvalho", w - 0.1, 0.05, 0.04, 0, h - 0.085, z1 - 0.03, { r: 0.004 });
    const ripa = (z, y, r) => p.cx("carvalho", w - 0.09, 0.018, 0.065, 0, y, z, { r: 0.004, rot: r, tom: 0.14 });
    for (let z = dob + 0.05; z < z1 - 0.05; z += 0.078) ripa(z, h - 0.03);
    const enc = (fn) => p.em([0, h - 0.02, dob], [0.52, 0, 0], fn);
    enc(() => { for (let z = -0.04; z > -0.7; z -= 0.078) ripa(z, -0.01); });
    p.par((s) => p.tubo("liso", [[s * 0.2, h - 0.07, dob - 0.42], [s * 0.2, h + 0.2, dob - 0.42]], 0.009, A.inox));
    // colchonete em gomos com vivo
    p.rep(2, (z1 - dob) / 2, (z) => p.almofada("tecido", w - 0.08, 0.085, (z1 - dob) / 2 - 0.004, 0, h - 0.012, (z1 + dob) / 2 + z, { r: 0.032, bojo: 0.012, cor: k, vivo: 1, corVivo: "#8f8878" }));
    enc(() => { p.almofada("tecido", w - 0.08, 0.085, 0.7, 0, 0.008, -0.36, { r: 0.032, bojo: 0.012, cor: k, vivo: 1, corVivo: "#8f8878" }); p.almofada("tecido", w - 0.24, 0.09, 0.2, 0, 0.09, -0.56, { r: 0.04, bojo: 0.012, cor: "#77705f" }); });
    p.cx("tecido", 0.3, 0.06, 0.4, 0, h + 0.075, z1 - 0.32, { r: 0.024, s: 2, cor: "#7f8a8c" });
  };
  PECAS.poltrona_cinema = (p, [w, h, d]) => {
    const c = "#4d2f1d", b = 0.13, L = w - 2 * b - 0.012, k = { cor: c };
    p.cx("liso", w - 0.14, 0.05, d - 0.24, 0, 0, 0, { r: 0, ...A.breu });
    p.cx("couro", L, 0.2, d - 0.18, 0, 0.05, 0.02, { r: 0.02, s: 2, ...k });
    p.almofada("couro", L, 0.19, 0.58, 0, 0.27, d / 2 - 0.34, { r: 0.065, bojo: 0.018, vivo: 1, corVivo: "#2f1c11", ...k });
    // encosto em três gomos e apoio de cabeça
    p.em([0, 0.38, -d / 2 + 0.3], [-0.2, 0, 0], () => {
      p.cx("couro", L, 0.6, 0.1, 0, -0.1, -0.075, { r: 0.04, s: 2, ...k });
      for (let i = 0; i < 2; i++) p.almofada("couro", L, 0.21, 0.15, 0, 0.0 + i * 0.205, 0.015, { r: 0.055, bojo: 0.02, ...k });
      p.almofada("couro", L - 0.02, 0.2, 0.17, 0, 0.415, 0.02, { r: 0.06, bojo: 0.022, vivo: 1, corVivo: "#2f1c11", ...k });
    });
    // apoio de pernas recolhido
    p.cx("couro", L, 0.2, 0.07, 0, 0.07, d / 2 - 0.06, { r: 0.028, s: 2, bojo: 0.008, n: 3, ...k });
    p.par((s) => {
      p.cx("couro", b, 0.52, d - 0.12, s * (w / 2 - b / 2), 0.05, 0.02, { r: 0.045, s: 3, ...k });
      p.cx("couro", b + 0.012, 0.075, d - 0.2, s * (w / 2 - b / 2), 0.545, 0.05, { r: 0.034, s: 3, bojo: 0.006, n: 3, ...k });
      p.cil("liso", 0.042, 0.012, s * (w / 2 - b / 2), 0.617, d / 2 - 0.2, { ...A.grafite, oco: 0.036 });
      p.cil("liso", 0.0365, 0.002, s * (w / 2 - b / 2), 0.6175, d / 2 - 0.2, { ...A.breu, seg: 18 });
      p.cx("liso", 0.004, 0.005, 0.3, s * (w / 2 + 0.001), 0.075, 0.05, { r: 0, cor: "#ffb870", luz: 2.4 });
    });
  };
  PECAS.maca_massagem = (p, [w, h, l]) => {
    p.par((s) => { for (const z of [-l / 2 + 0.3, l / 2 - 0.3]) { p.cx("carvalho", 0.06, h - 0.16, 0.06, s * (w / 2 - 0.08), 0, z, { r: 0.006 }); } p.cx("carvalho", 0.03, 0.09, l - 0.12, s * (w / 2 - 0.05), h - 0.18, 0, { r: 0.004 }); });
    p.cx("carvalho", w - 0.16, 0.03, l - 0.66, 0, 0.16, 0, { r: 0.004, veio: "z" });
    p.par((t) => p.cx("carvalho", w - 0.1, 0.09, 0.03, 0, h - 0.18, t * (l / 2 - 0.075), { r: 0.004 }));
    p.almofada("couro", w, 0.1, l - 0.02, 0, h - 0.1, 0, { r: 0.042, bojo: 0.008, cor: "#c9c1b2", vivo: 1, corVivo: "#8c8475", n: 5 });
    p.torno("couro", [[0.075, 0.0], [0.14, 0.004], [0.155, 0.035], [0.14, 0.07], [0.09, 0.07], [0.075, 0.04], [0.075, 0]], 0, h - 0.07, -l / 2 - 0.13, { cor: "#c9c1b2", seg: 32 });
    p.par((s) => p.tubo("liso", [[s * 0.08, h - 0.05, -l / 2 + 0.05], [s * 0.08, h - 0.06, -l / 2 - 0.1]], 0.009, A.inox));
    p.cx("tecido", w + 0.02, 0.014, 0.62, 0, h - 0.001, l / 2 - 0.5, { r: 0.006, cor: "#d6d1c5" });
    p.par((s) => p.cx("tecido", 0.012, 0.24, 0.62, s * (w / 2 + 0.008), h - 0.23, l / 2 - 0.5, { r: 0.005, cor: "#d6d1c5" }));
    p.tubo("tecido", [[-0.24, h + 0.07, l / 2 - 0.24], [0.24, h + 0.07, l / 2 - 0.24]], 0.066, { cor: "#8e8a7a", seg: 20 });
    for (let i = 0; i < 3; i++) p.tubo("tecido", [[-0.22 + 0.0, 0.245 + (i > 1 ? 0.1 : 0), -0.2 + (i % 2) * 0.13 + (i > 1 ? 0.06 : 0)], [0.22, 0.245 + (i > 1 ? 0.1 : 0), -0.2 + (i % 2) * 0.13 + (i > 1 ? 0.06 : 0)]], 0.056, { cor: CRU, seg: 16 });
  };
  PECAS.ofuro = (p, [w, h]) => {
    const R = w / 2, n = p.lod ? 24 : 44;
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; p.em([sin(a) * (R - 0.03), 0, cos(a) * (R - 0.03)], [0, a, 0], () => p.cx("carvalho", (2 * PI * (R - 0.03)) / n - 0.002, h - 0.03, 0.05, 0, 0.02, 0, { r: 0.004, veio: "y", tom: 0.2 })); }
    p.torno("carvalho", [[R - 0.075, 0], [R - 0.005, 0], [R, 0.006], [R, 0.029], [R - 0.004, 0.033], [R - 0.074, 0.033], [R - 0.078, 0.029], [R - 0.078, 0.004], [R - 0.075, 0]], 0, h - 0.033, 0, { seg: 72 });
    for (const y of [0.14, h - 0.2]) p.cil("liso", R - 0.0015, 0.035, 0, y, 0, { oco: R - 0.008, ...A.grafite, seg: 64 });
    p.torno("carvalho", [[R - 0.055, 0.12], [R - 0.056, 0.119]], 0, 0, 0, {});
    p.cil("carvalho", R - 0.05, 0.05, 0, 0.05, 0, { cor: "#8f7c60" });
    p.torno("carvalho", [[R - 0.36, 0], [R - 0.06, 0], [R - 0.06, 0.04], [R - 0.36, 0.04], [R - 0.36, 0]], 0, 0.42, 0, { seg: 48, cor: "#a8977c" });
    p.cil("vidro", R - 0.056, 0.002, 0, 0.8, 0, { op: 0.5, cor: "#6f9290", rug: 0.02, seg: 56 });
    p.cx("liso", 0.12, 0.004, 0.02, 0, 0.7, -R + 0.07, { r: 0, cor: "#ffd2a0", luz: 3 });
    // degrau externo e balde
    p.em([0, 0, R + 0.17], null, () => { p.rep(3, 0.1, (z) => p.cx("carvalho", 0.7, 0.03, 0.094, 0, 0.21, z, { r: 0.004 })); p.par((s) => p.cx("carvalho", 0.04, 0.21, 0.27, s * 0.29, 0, 0, { r: 0.004 })); });
    if (!p.lod) { p.torno("carvalho", [[0, 0], [0.08, 0], [0.1, 0.16], [0.092, 0.16], [0.075, 0.012], [0, 0.012]], 0.2, 0.24, R + 0.16, { seg: 20 }); p.tubo("tecido", [[-0.3, 0.29, R + 0.16], [-0.05, 0.29, R + 0.16]], 0.05, { cor: CRU, seg: 14 }); }
  };
  PECAS.banco_sauna = (p, [w, h, d]) => {
    const n = 5, nivel = (y, z0, z1) => { const m = (z1 - z0) / 0.1; for (let i = 0; i < Math.floor(m); i++) p.cx("carvalho", w, 0.028, 0.09, 0, y - 0.028, z0 + 0.05 + i * 0.1, { r: 0.006, tom: 0.14 }); p.cx("carvalho", w, 0.07, 0.03, 0, y - 0.1, z1 - 0.02, { r: 0.004 }); };
    nivel(h, -d / 2, 0); nivel(h / 2, 0, d / 2);
    p.rep(3, (w - 0.1) / 2, (x) => { p.cx("carvalho", 0.05, h - 0.03, 0.05, x, 0, -0.05, { r: 0.004 }); p.cx("carvalho", 0.05, h / 2 - 0.03, 0.05, x, 0, d / 2 - 0.06, { r: 0.004 }); });
  };

  /* ---------- Lazer ---------- */
  PECAS.fliperama = (p, [w, h, d], v) => {
    const cz = ["#1f3a44", "#4a2f1e", "#2d3b2f"][v % 3], x = w / 2 - 0.012, u = d / 0.85, a = h / 1.9;
    const perfil = [[-0.4, 0.06], [0.3, 0.06], [0.33, 0.72], [0.42, 0.84], [0.4, 0.93], [0.17, 1.02], [0.02, 1.5], [0.2, 1.62], [0.24, 1.88], [-0.36, 1.9], [-0.41, 1.8]].map(([q, y]) => [q * u, y * a]);
    p.par((s) => {
      p.ext("nogueira", perfil, 0.022, s * x, 0, 0, { rot: [0, -PI / 2, 0], r: 0.004, veio: "y" });
      p.tubo("liso", perfil.map(([q, y]) => [s * x, y, q]), 0.005, { cor: "#0e0e10", rug: 0.7, fechado: true, seg: 6 });
    });
    const f = (i, j, e, mat, o) => { const [q0, y0] = perfil[i], [q1, y1] = perfil[j], l = Math.hypot(q1 - q0, y1 - y0); p.em([0, (y0 + y1) / 2, (q0 + q1) / 2], [Math.atan2(q1 - q0, y1 - y0), 0, 0], () => p.cx(mat, w - 0.046, l, e, 0, -l / 2, -e / 2 - 0.012, { r: 0.002, ...o })); };
    f(0, 1, 0.01, "liso", A.breu); f(1, 2, 0.02, "liso", { cor: cz, rug: 0.35 }); f(2, 3, 0.02, "liso", { cor: cz, rug: 0.35 }); f(3, 4, 0.02, "liso", A.fosco); f(4, 5, 0.02, "metal", { cor: "#3a3c40" }); f(5, 6, 0.01, "liso", A.laca); f(6, 7, 0.02, "liso", A.fosco); f(8, 9, 0.02, "liso", A.fosco); f(9, 10, 0.02, "liso", A.fosco);
    p.cx("liso", w - 0.05, h - 0.2, 0.02, 0, 0.07, -0.4 * u, { r: 0, ...A.fosco });
    p.cx("liso", w - 0.1, 0.06, d - 0.2, 0, 0, -0.04, { r: 0, ...A.breu });
    // letreiro aceso com faixas de cor, sem nome
    p.em([0, 1.75 * a, 0.222 * u], [-0.15, 0, 0], () => { ["#ffb14a", "#ff8a3d", "#e8d6a8", "#58b7a6"].forEach((c, i) => p.cx("liso", w - 0.07, 0.046, 0.004, 0, -0.1 + i * 0.05, 0, { r: 0, cor: c, luz: 1.8 })); });
    // tela inclinada
    p.em([0, 1.27 * a, 0.103 * u], [-0.303, 0, 0], () => { p.cx("liso", w - 0.07, 0.48 * a, 0.012, 0, -0.24 * a, -0.012, { r: 0.002, ...A.fosco }); p.tela(w - 0.16, (w - 0.16) * 0.62, 0, 0, 0.002, { tipo: "jogo" }); });
    // painel: duas alavancas e botões
    p.em([0, 0.985 * a, 0.288 * u], [0.375, 0, 0], () => {
      p.par((s) => {
        p.cil("liso", 0.022, 0.004, s * 0.2 - 0.05, 0, 0, A.fosco); p.cil("liso", 0.005, 0.06, s * 0.2 - 0.05, 0, 0, A.inox);
        p.torno("liso", [[0, 0], [0.012, 0.004], [0.017, 0.017], [0.012, 0.03], [0, 0.034]], s * 0.2 - 0.05, 0.055, 0, { cor: s < 0 ? "#c98a3a" : "#3f8f8a", rug: 0.15 });
        for (let i = 0; i < 6; i++) p.cil("liso", 0.0145, 0.009, s * 0.2 + 0.025 + (i % 3) * 0.034, 0, (i > 2 ? 0.03 : -0.008) - (i % 3 ? 0.008 : 0), { cor: ["#d8d3c8", "#c98a3a", "#3f8f8a"][i % 3], rug: 0.25, seg: 14 });
      });
      p.cil("liso", 0.01, 0.007, 0, 0, -0.05, { cor: "#e8e4da", luz: 0.7, seg: 12 });
    });
    p.cx("metal", 0.26, 0.3, 0.012, 0, 0.3, 0.325 * u, { r: 0.004, cor: "#3a3c40", rot: [0.045, 0, 0] });
    p.par((s) => p.cx("liso", 0.05, 0.075, 0.008, s * 0.055, 0.46, 0.338 * u, { r: 0.003, ...A.inox }));
  };
  PECAS.telescopio = (p, [w, h]) => {
    const g = A.grafite, y = h * 0.62;
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + PI / 6, x = sin(a) * w * 0.46, z = cos(a) * w * 0.46; p.tubo("liso", [[sin(a) * 0.05, y - 0.04, cos(a) * 0.05], [x * 0.55, y * 0.44, z * 0.55]], 0.017, { ...g, seg: 12 }); p.tubo("carvalho", [[x * 0.5, y * 0.5, z * 0.5], [x, 0.02, z]], 0.012, { seg: 10 }); p.cil("liso", 0.02, 0.02, x, 0, z, { ...A.borracha, seg: 12 }); p.tubo("liso", [[x * 0.6, y * 0.38, z * 0.6], [0, y * 0.38, 0]], 0.005, g); }
    p.cil("liso", 0.065, 0.035, 0, y - 0.05, 0, g); p.cil("liso", 0.04, 0.09, 0, y - 0.02, 0, g);
    p.em([0, y + 0.12, 0], [-0.5, 0, 0], () => {
      // luneta de 1,20 m apontada para o mar
      p.par((s) => p.cx("liso", 0.014, 0.13, 0.07, s * 0.075, -0.09, 0, { r: 0.005, ...g }));
      p.par((s) => p.cil("liso", 0.024, 0.02, s * 0.08, -0.0, 0, { ...A.latao, rot: [0, 0, s * -PI / 2], seg: 20 }));
      p.torno("liso", [[0.044, 0], [0.066, 0.004], [0.066, 0.78], [0.068, 0.785], [0.068, 0.8], [0.078, 0.81], [0.078, 1.0], [0.074, 1.004], [0.071, 1.0], [0.069, 0.83], [0, 0.825]], 0, 0, -0.42, { rot: [PI / 2, 0, 0], cor: "#d5d1c6", rug: 0.28, seg: 40 });
      p.cil("liso", 0.07, 0.002, 0, 0, 0.41, { rot: [PI / 2, 0, 0], cor: "#141b2b", rug: 0.03, met: 0.2 });
      for (const z of [-0.1, 0.14]) p.cil("liso", 0.071, 0.03, 0, 0, z, { rot: [PI / 2, 0, 0], oco: 0.064, ...g, seg: 32 });
      p.torno("liso", [[0, 0], [0.03, 0], [0.03, 0.09], [0.042, 0.095], [0.042, 0.16], [0, 0.16]], 0, 0, -0.56, { rot: [PI / 2, 0, 0], ...g });
      p.tubo("liso", [[0, 0, -0.55], [0, 0.03, -0.58], [0, 0.09, -0.585]], 0.017, { ...g, suave: 2, seg: 14 });
      p.par((s) => p.cil("liso", 0.018, 0.014, s * 0.045, -0.03, -0.5, { ...A.latao, rot: [0, 0, s * -PI / 2], seg: 18 }));
      p.tubo("liso", [[0.03, 0.092, -0.3], [0.03, 0.092, -0.06]], 0.014, { ...g, seg: 14 });
      p.par((s) => p.cil("liso", 0.004, 0.032, 0.03, 0.06, -0.18 + s * 0.07, { ...A.inox, seg: 8 }));
    });
  };
  PECAS.tela_cinema = (p, [w, h, d]) => {
    p.cx("liso", w, h, d * 0.6, 0, 0, -d * 0.2, { r: 0.004, ...A.fosco });
    p.cx("tecido", w - 0.02, h - 0.02, 0.006, 0, 0.01, d * 0.1 + 0.002, { r: 0, cor: "#101011" });
    p.tela(w - 0.16, h - 0.16, 0, h / 2, d * 0.1 + 0.006, { tipo: "cinema" });
    p.par((s) => p.cx("liso", 0.006, h - 0.1, 0.006, s * (w / 2 + 0.002), 0.05, -d * 0.35, { r: 0, cor: "#ffb870", luz: 1.6 }));
  };
  /* ---------- Jardim ---------- */
  PECAS.canteiro = (p, [w, h, d]) => {
    const e = 0.08, r = p.rnd;
    p.cx("liso", w - 0.08, 0.05, d - 0.08, 0, 0, 0, { r: 0, ...A.breu });
    p.par((s) => { p.cx("concreto", w, h - 0.05, e, 0, 0.05, s * (d / 2 - e / 2), { r: 0.008, s: 1 }); p.cx("concreto", e, h - 0.05, d - 2 * e, s * (w / 2 - e / 2), 0.05, 0, { r: 0.008, s: 1 }); });
    p.cx("liso", w - 2 * e, 0.3, d - 2 * e, 0, h - 0.36, 0, { r: 0, cor: "#2a1e14", rug: 1 });
    for (let i = 0; i < (p.lod ? 10 : 60); i++) { const s = r.entre(0.02, 0.06); p.cx("liso", s, s * 0.6, s * 0.9, r.entre(-w / 2 + 0.12, w / 2 - 0.12), h - 0.068, r.entre(-d / 2 + 0.12, d / 2 - 0.12), { r: s * 0.28, s: 1, cor: r.um(["#3a2a1c", "#6d675d", "#8b8478", "#2e2117"]), rug: 0.95, rot: [0, r() * 6, 0] }); }
    for (let i = 0; i < 5; i++) p.glb("samambaia", r.entre(-w / 2 + 0.3, w / 2 - 0.3), h - 0.09, r.entre(-d / 2 + 0.28, d / 2 - 0.28), [0, r() * 6, 0], r.entre(0.45, 0.8));
  };
  PECAS.parede_viva = (p, [w, h, d]) => {
    const y0 = 0.3, r = p.rnd, nx = round(w / 0.52), ny = round((h - y0) / 0.46);
    p.cx("tecido", w, h - 0.15, 0.05, 0, 0.15, -d / 2 + 0.025, { r: 0.004, cor: "#26331c" });
    // forração: folhas miúdas rentes ao feltro, para o fundo não aparecer
    for (let i = 0; i < (p.lod ? 40 : 170); i++) p.folha(r.entre(0.16, 0.26), r.entre(0.07, 0.11), [r.entre(-w / 2 + 0.12, w / 2 - 0.12), r.entre(0.3, h - 0.12), -d / 2 + 0.05], [r.entre(0.7, 1.3), r.entre(-1.2, 1.2), 0], { cor: r.um(["#2f4a24", "#3c5a2c", "#29421f"]), cai: 0.5 });
    p.cx("liso", w + 0.08, 0.05, 0.12, 0, h - 0.02, -d / 2 + 0.06, { r: 0.005, ...A.grafite });
    p.par((s) => p.cx("liso", 0.04, h, 0.12, s * (w / 2 + 0.02), 0, -d / 2 + 0.06, { r: 0.005, ...A.grafite }));
    // calha de gotejo com seixos
    p.cx("concreto", w, 0.16, d - 0.02, 0, 0, 0.01, { r: 0.008, s: 1 });
    p.cx("liso", w - 0.08, 0.004, d - 0.1, 0, 0.158, 0.01, { r: 0, cor: "#1c1f1e", rug: 0.08 });
    for (let i = 0; i < (p.lod ? 16 : 90); i++) { const s = r.entre(0.025, 0.06); p.cx("liso", s, s * 0.6, s * 0.8, r.entre(-w / 2 + 0.07, w / 2 - 0.07), 0.15, r.entre(-d / 2 + 0.07, d / 2 - 0.05), { r: s * 0.28, s: 1, cor: r.um(["#8d8a83", "#6b6963", "#b3aea2", "#4c4b48"]), rug: 0.7, rot: [0, r() * 6, 0] }); }
    // folhagens em faixas diagonais: samambaia pendente, calatéia e folha larga
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = -w / 2 + ((i + 0.5 + (j % 2) * 0.3 - 0.15) * w) / nx + r.entre(-0.06, 0.06), y = y0 + 0.16 + j * 0.46 + r.entre(-0.05, 0.05), f = sin(i * 0.9 + j * 1.15);
        if (f > 0.55) p.glb("calathea", x, y - 0.05, -d / 2 + 0.05, [1.05, r.entre(-0.4, 0.4), 0], r.entre(0.7, 0.95));
        else p.glb("samambaia", x, y, -d / 2 + 0.04, [r.entre(0.85, 1.2), r.entre(-0.5, 0.5), 0], r.entre(0.6, 0.95));
        const v = f < -0.4 ? "#4f6b2f" : f < 0.2 ? "#2f5230" : "#5d7a45", n = p.lod ? 3 : 9;
        for (let k = 0; k < n; k++) p.folha(r.entre(0.13, 0.27), r.entre(0.05, 0.1), [x + r.entre(-0.26, 0.26), y + r.entre(-0.22, 0.22), -d / 2 + 0.05], [r.entre(0.5, 1.5), r.entre(-0.9, 0.9), r.entre(-1, 1)], { cor: v, cai: r.entre(0.25, 0.7) });
      }
  };
  // Tapete: fofo, com borda; posto pela montagem sob mesas de centro.
  O.tapete = (p, r, cor) => { p.torno("tecido", [[0, 0], [r - 0.004, 0], [r, 0.005], [r - 0.006, 0.0125], [r - 0.02, 0.0135], [0, 0.0135]], 0, 0.001, 0, { cor, seg: 72 }); p.torno("tecido", [[r - 0.09, 0.0], [r - 0.088, 0.0012], [r - 0.082, 0.0012], [r - 0.08, 0]], 0, 0.0145, 0, { cor: "#6f675a", seg: 72 }); };
  raiz.Mobilia._.gabinete = gabinete;
  raiz.Mobilia._.tampo = tampo;
  raiz.Mobilia._.torneira = torneira;
  raiz.Mobilia._.setor = setor;
})(window);
/* Arsenal, oficina, laboratório, academia e áreas técnicas. Origem no centro da base, frente = +z. */
(function (raiz) {
  "use strict";
  const { PECAS, A, O, Forma, gabinete, tampo, torneira } = raiz.Mobilia._;
  const { PI, sin, cos, min, max, abs, round, floor } = Math;
  const G = A.grafite, volta = (n, fn) => { for (let i = 0; i < n; i++) fn((i / n) * 2 * PI, i); };

  /* ---------- Arsenal ---------- */
  PECAS.capsula_armadura = (p, [w, h]) => {
    const R = w / 2, yb = 0.24, yt = h - 0.2, r1 = R - 0.05;
    // base em três degraus com fresta de luz; piso interno de pedra escura
    p.cil("liso", R - 0.05, 0.04, 0, 0, 0, { ...A.breu, seg: 56 });
    p.torno("metal", [[0, 0], [R - 0.006, 0], [R, 0.006], [R, 0.085], [R - 0.006, 0.091], [0, 0.091]], 0, 0.035, 0, { cor: "#4b4e53", seg: 64 });
    p.cil("liso", R - 0.022, 0.012, 0, 0.126, 0, { ...A.rubro, luz: 6, seg: 64 });
    p.torno("metal", [[0, 0], [R - 0.01, 0], [R - 0.004, 0.006], [R - 0.004, 0.09], [R - 0.012, 0.1], [0, 0.1]], 0, 0.138, 0, { cor: "#3a3d42", seg: 64 });
    p.cil("liso", R - 0.13, 0.008, 0, yb - 0.004, 0, { cor: "#1a1b1d", rug: 0.16, seg: 56 });
    p.cil("liso", R - 0.115, 0.006, 0, yb - 0.004, 0, { oco: R - 0.128, cor: "#fff0dc", luz: 7, seg: 64 });
    // meia casca de trás: aço, com nervuras verticais por dentro e luz nas ombreiras
    const casca = (r0, r2, y, H, ini, arco, mat, o) => p.torno(mat, [[r0, 0], [r2, 0], [r2, H], [r0, H], [r0, 0]], 0, y, 0, { ini, arco, seg: 64, ...o });
    casca(r1 - 0.035, r1, yb, yt - yb, PI / 2, PI, "metal", { cor: "#54575c" });
    for (let i = 0; i < 15; i++) { const a = PI / 2 + ((i + 0.5) * PI) / 15; p.em([sin(a) * (r1 - 0.045), yb, cos(a) * (r1 - 0.045)], [0, a, 0], () => p.cx("liso", 0.07, yt - yb, 0.02, 0, 0, 0, { r: 0.005, cor: i % 2 ? "#202225" : "#2b2d31", rug: 0.5, met: 0.6 })); }
    for (const a of [PI * 0.72, PI * 1.28]) p.em([sin(a) * (r1 - 0.06), yb + 0.06, cos(a) * (r1 - 0.06)], [0, a, 0], () => p.cx("liso", 0.008, yt - yb - 0.12, 0.006, 0, 0, 0, { r: 0, cor: "#fff0dc", luz: 6 }));
    // montantes, garras de apoio
    p.par((s) => { p.cx("metal", 0.05, yt - yb, 0.07, s * (r1 - 0.012), yb, 0, { r: 0.008, s: 1, cor: "#7b7e83", veio: "y" }); p.cx("liso", 0.006, yt - yb - 0.1, 0.004, s * (r1 - 0.012), yb + 0.05, 0.036, { r: 0, cor: "#fff0dc", luz: 3 }); });
    for (const y of [0.95, 1.55]) p.par((s) => { p.tubo("liso", [[s * 0.2, y, -r1 + 0.08], [s * 0.2, y, -r1 + 0.17], [s * 0.15, y, -r1 + 0.2]], 0.012, { ...G, suave: 2 }); p.cil("liso", 0.022, 0.012, s * 0.15, y, -r1 + 0.2, { ...A.borracha, rot: [PI / 2, 0, 0], seg: 14 }); });
    // capitel com projetor embutido
    p.torno("metal", [[0, 0], [R - 0.02, 0], [R - 0.004, 0.012], [R - 0.004, 0.11], [R - 0.03, 0.15], [R - 0.12, 0.19], [0, 0.2]], 0, yt, 0, { cor: "#43464b", seg: 64 });
    p.cil("liso", R - 0.2, 0.006, 0, yt - 0.006, 0, { cor: "#fff0dc", luz: 9, oco: R - 0.225, seg: 56 });
    p.cil("liso", 0.09, 0.014, 0, yt - 0.014, 0, { ...G, seg: 28 }); p.cil("liso", 0.07, 0.003, 0, yt - 0.017, 0, { cor: "#fff0dc", luz: 12, seg: 28 });
    p.torno("liso", [[R - 0.0036, 0], [R - 0.0036, 0.008]], 0, yt + 0.055, 0, { ...A.rubro, luz: 5, seg: 64 });
    // plaqueta de número em relevo é da interface; aqui só a chapa
    p.cx("liso", 0.2, 0.045, 0.006, 0, 0.055, R - 0.004, { r: 0.002, ...A.laca });
    // vidro clicável: meia casca da frente
    p.especial("capsula", (q) => {
      q.torno("vidro", [[r1 - 0.014, yb], [r1 - 0.014, yt]], 0, 0, 0, { ini: -PI / 2, arco: PI, seg: 56, op: 0.07, cor: "#f2f6f6" });
      q.torno("vidro", [[r1 - 0.004, yb], [r1 - 0.004, yt]], 0, 0, 0, { ini: -PI / 2, arco: PI, seg: 56, op: 0.05, cor: "#f2f6f6" });
      q.torno("vidro", [[r1 - 0.014, yb + 0.004], [r1 - 0.004, yb + 0.004]], 0, 0, 0, { ini: -PI / 2, arco: PI, seg: 56, op: 0.5, cor: "#9fc4bd" });
    });
    p.tubo("liso", Array.from({ length: 13 }, (_, i) => { const a = -0.14 + (0.28 * i) / 12; return [sin(a) * (r1 + 0.01), 1.18 + 0, cos(a) * (r1 + 0.01)]; }), 0.008, G);
  };
  PECAS.anel_montagem = (p, [w, h]) => {
    const R = w / 2, r0 = R - 0.55;
    p.torno("metal", [[r0, 0], [R - 0.02, 0], [R, 0.012], [R, h * 0.35], [R - 0.05, h * 0.6], [r0 + 0.04, h * 0.6], [r0, h * 0.4], [r0, 0]], 0, 0, 0, { cor: "#4d5055", seg: 96 });
    p.torno("liso", [[r0 + 0.1, h * 0.605], [r0 + 0.11, h * 0.615], [r0 + 0.122, h * 0.615], [r0 + 0.132, h * 0.605]], 0, 0, 0, { ...A.rubro, seg: 96 });
    p.torno("liso", [[0, 0.004], [r0 - 0.004, 0.004]], 0, 0, 0, { cor: "#1b1c1e", rug: 0.25, seg: 72 });
    volta(24, (a) => p.em([sin(a) * (R - 0.16), h * 0.6, cos(a) * (R - 0.16)], [0, a, 0], () => { p.cx("liso", 0.36, 0.006, 0.16, 0, 0, 0, { r: 0.002, ...A.grafiteEsc }); p.par((s) => p.cil("liso", 0.008, 0.004, s * 0.15, 0.006, 0, { ...A.inox, seg: 6 })); }));
    // 6 garras recolhidas, dobradas sobre o anel
    volta(6, (a) => p.em([sin(a) * (R - 0.27), h * 0.62, cos(a) * (R - 0.27)], [0, a, 0], () => {
      p.cx("metal", 0.2, 0.05, 0.3, 0, 0, 0, { r: 0.01, s: 1, cor: "#6d7075" });
      p.cil("liso", 0.03, 0.17, -0.085, 0.06, -0.07, { ...A.inox, rot: [0, 0, -PI / 2], seg: 18 });
      p.em([0, 0.062, -0.07], [-0.12, 0, 0], () => { p.cx("metal", 0.08, 0.04, 0.34, 0, -0.02, -0.17, { r: 0.008, s: 1, cor: "#5b5e63" }); p.cil("liso", 0.022, 0.1, -0.05, 0, -0.33, { ...A.inox, rot: [0, 0, -PI / 2], seg: 16 }); p.par((s) => p.ext("liso", [[0, -0.018], [0.13, -0.01], [0.17, 0.01], [0.12, 0.016], [0, 0.018]], 0.012, s * 0.03, 0, -0.33, { ...A.fosco, rot: [0, PI / 2, 0], r: 0.003 })); });
    }));
  };
  const disco = (p, w, h, aneis) => {
    const R = w / 2;
    p.torno("metal", [[0, h], [R - 0.12, h], [R - 0.01, h * 0.45], [R, h * 0.3], [R, 0]].reverse(), 0, 0, 0, { cor: "#3f4247", seg: 96 });
    for (const [k, l] of aneis) { p.torno("liso", [[R * k - 0.02, 0], [R * k + 0.02 + l, 0]], 0, h + 0.0008, 0, { ...A.breu, seg: 96, rug: 0.4 }); p.torno("liso", [[R * k, 0], [R * k + l, 0]], 0, h + 0.0016, 0, { ...A.rubro, seg: 96 }); }
    volta(12, (a) => p.em([sin(a) * R * 0.82, h, cos(a) * R * 0.82], [0, a, 0], () => p.cx("liso", 0.005, 0.0016, R * 0.2, 0, 0, 0, { r: 0, ...A.breu })));
  };
  PECAS.disco_pouso = (p, [w, h]) => { disco(p, w, h, [[0.28, 0.012], [0.56, 0.012], [0.8, 0.018]]); p.cil("furos", w * 0.13, 0.002, 0, h, 0, { seg: 48 }); volta(4, (a) => p.em([sin(a) * w * 0.45, h * 0.7, cos(a) * w * 0.45], [0, a, 0], () => p.cx("liso", 0.12, 0.03, 0.04, 0, 0, 0, { r: 0.008, s: 1, ...G }))); };
  PECAS.pista_drones = (p, [w, h]) => {
    disco(p, w, h, [[0.88, 0.016], [0.34, 0.01]]);
    // marca de pouso: quatro setas para o centro
    volta(4, (a) => p.em([sin(a) * w * 0.28, h + 0.0014, cos(a) * w * 0.28], [0, a, 0], () => p.par((s) => p.cx("liso", 0.2, 0.0014, 0.028, s * 0.065, 0, 0.03, { r: 0, cor: "#e7e2d8", luz: 1.2, rot: [0, s * 0.75, 0] }))));
  };
  PECAS.docas_drones = (p, [w, h, d]) => {
    const e = 0.05, nx = 3, ny = 2, m = (w - e) / nx, a = (h - 0.12 - e) / ny;
    p.cx("liso", w - 0.06, 0.08, d - 0.1, 0, 0, 0, { r: 0, ...A.breu });
    p.cx("metal", w - 0.01, h - 0.1, 0.03, 0, 0.09, -d / 2 + 0.015, { r: 0.003, cor: "#3f4247" });
    for (let i = 0; i <= nx; i++) p.cx("metal", e, h - 0.08, d, -w / 2 + e / 2 + i * m, 0.08, 0, { r: 0.006, s: 1, cor: "#5b5e63", veio: "y" });
    for (let j = 0; j <= ny; j++) p.cx("metal", w, e, d, 0, 0.08 + j * a, 0, { r: 0.006, s: 1, cor: "#5b5e63" });
    p.rep(nx, m, (x) => { for (let j = 0; j < ny; j++) {
      const y = 0.08 + e + j * a;
      p.cx("liso", m - e - 0.08, 0.012, 0.5, x, y, 0.06, { r: 0.003, ...A.borracha });
      p.cx("liso", m - e - 0.03, 0.006, 0.008, x, y + a - e - 0.008, d / 2 - 0.05, { r: 0, cor: "#fff0dc", luz: 5 });
      // braço de recarga e contato
      p.cx("liso", 0.12, 0.14, 0.05, x, y + 0.36, -d / 2 + 0.05, { r: 0.01, s: 1, ...G });
      p.tubo("liso", [[x, y + 0.43, -d / 2 + 0.07], [x, y + 0.43, -d / 2 + 0.2], [x, y + 0.36, -d / 2 + 0.3]], 0.014, { ...A.inox, suave: 3 });
      p.cil("liso", 0.032, 0.03, x, y + 0.33, -d / 2 + 0.3, G); p.cil("liso", 0.02, 0.003, x, y + 0.327, -d / 2 + 0.3, { ...A.rubro, luz: 4, seg: 16 });
      p.par((s) => p.cx("liso", 0.03, 0.05, 0.36, x + s * 0.24, y + 0.012, 0.06, { r: 0.008, s: 1, ...A.fosco }));
      p.cx("furos", m - e - 0.3, 0.16, 0.002, x, y + 0.08, -d / 2 + 0.031, { r: 0 });
    } });
  };
  /* ---------- Oficina ---------- */
  const TOM = { v: "#23424a", a: "#b98a2e", c: "#8d9092" };
  const ferramenta = (p, t, x, y, z) => p.em([x, y, z], null, () => {
    const cabo = (c, a, b) => p.tubo("liso", [[0, a, 0], [0, b, 0]], 0.0125, { cor: c, rug: 0.6, seg: 10 }), aco = { ...A.inox, cor: "#9c9ea0", rug: 0.32 };
    if (t === "martelo") { p.cx("nogueira", 0.026, 0.26, 0.018, 0, 0, 0, { r: 0.007, s: 1 }); p.cil("liso", 0.016, 0.06, 0, 0.26, 0, { ...aco, rot: [0, 0, PI / 2] }); p.ext("liso", [[0, -0.014], [0.07, 0.004], [0.07, 0.01], [0, 0.014]], 0.022, 0, 0.26, 0, { ...aco, r: 0.003 }); }
    else if (t === "chave") p.ext("liso", [[-0.008, 0], [0.008, 0], [0.007, 0.2], [0.02, 0.218], [0.019, 0.245], [0.008, 0.252], [0.008, 0.232], [-0.008, 0.232], [-0.008, 0.252], [-0.019, 0.245], [-0.02, 0.218], [-0.007, 0.2]], 0.007, 0, 0, 0, { ...aco, r: 0.0015 });
    else if (t === "fenda") { cabo(p.rnd.um([TOM.v, TOM.a, "#1d1e20"]), 0.14, 0.24); p.cil("liso", 0.0035, 0.14, 0, 0, 0, { ...aco, seg: 8 }); }
    else if (t === "alicate") { p.par((s) => p.tubo("liso", [[s * 0.03, 0, 0], [s * 0.026, 0.08, 0], [s * 0.006, 0.135, 0]], 0.008, { cor: TOM.v, rug: 0.6, suave: 3, seg: 8 })); p.ext("liso", [[-0.018, 0.12], [0.018, 0.12], [0.014, 0.16], [0.004, 0.2], [-0.004, 0.2], [-0.014, 0.16]], 0.012, 0, 0, 0, { ...aco, r: 0.003 }); }
    else if (t === "serra") { p.ext("liso", [[0, 0.02], [0.34, 0.05], [0.34, 0.07], [0, 0.12]], 0.0016, 0, 0, 0, { ...aco, r: 0 }); p.ext("nogueira", [[-0.12, 0], [0.01, 0.01], [0.01, 0.13], [-0.1, 0.12]], 0.022, 0, 0, 0, { r: 0.006 }); }
    else if (t === "esquadro") { p.cx("liso", 0.03, 0.22, 0.003, 0, 0, 0, { ...aco, r: 0 }); p.cx("nogueira", 0.14, 0.034, 0.016, 0.055, 0, 0, { r: 0.003 }); }
    else if (t === "furadeira") { p.cx("liso", 0.055, 0.07, 0.05, 0, 0.12, 0, { r: 0.018, s: 2, ...A.fosco }); p.cil("liso", 0.026, 0.13, -0.02, 0.155, 0, { rot: [0, 0, PI / 2], cor: TOM.a, rug: 0.5 }); p.torno("liso", [[0.02, 0], [0.012, 0.04], [0.003, 0.042], [0.003, 0.09], [0, 0.092]], -0.085, 0.155, 0, { ...aco, rot: [0, 0, PI / 2] }); p.cx("liso", 0.034, 0.12, 0.034, 0.02, 0.01, 0, { r: 0.012, s: 2, ...A.fosco, rot: [0, 0, 0.12] }); p.cx("liso", 0.075, 0.035, 0.05, 0.025, 0, 0, { r: 0.008, s: 1, ...A.fosco }); }
    else if (t === "nivel") { p.cx("liso", 0.42, 0.05, 0.02, 0, 0, 0, { r: 0.003, cor: TOM.a, rug: 0.4, met: 0.3 }); p.rep(3, 0.16, (q) => p.cil("liso", 0.012, 0.022, q, 0.025, -0.011, { rot: [PI / 2, 0, 0], cor: "#a9c94a", rug: 0.1, seg: 14 })); }
  });
  PECAS.painel_ferramentas = (p, [w, h, d]) => {
    const y0 = 0.95, z = -d / 2 + 0.05;
    p.cx("furos", w, h - y0, 0.004, 0, y0, z, { r: 0, cor: "#54575c" });
    p.cx("liso", w + 0.03, 0.03, 0.05, 0, h - 0.02, z - 0.02, { r: 0.004, ...G }); p.cx("liso", w + 0.03, 0.03, 0.05, 0, y0 - 0.01, z - 0.02, { r: 0.004, ...G });
    p.par((s) => p.cx("liso", 0.03, h - y0, 0.05, s * w / 2, y0, z - 0.02, { r: 0.004, ...G }));
    p.rep(2, w * 0.5, (x) => p.cx("liso", 0.04, h, 0.03, x, 0, -d / 2 + 0.015, { r: 0.004, ...G }));
    const zf = z + 0.03, gancho = (x, y) => p.lod || p.tubo("liso", [[x, y, z], [x, y, z + 0.05], [x, y + 0.012, z + 0.055]], 0.0026, { ...A.inox, seg: 5 });
    const L = -w / 2 + 0.16;
    ["martelo", "martelo", "alicate", "alicate", "alicate", "serra"].forEach((t, i) => { const x = L + i * 0.19 + (t === "serra" ? 0.1 : 0); ferramenta(p, t, x, h - 0.42, zf); gancho(x, h - 0.2); });
    for (let i = 0; i < 9; i++) { p.em([L + 1.75 + i * 0.075, h - 0.42 + i * 0.012, zf], null, () => p.em([0, 0, 0], null, () => ferramenta(p, "chave", 0, 0, 0), [1 - i * 0.05, 1 - i * 0.05, 1])); gancho(L + 1.75 + i * 0.075, h - 0.2); }
    for (let i = 0; i < 8; i++) ferramenta(p, "fenda", L + i * 0.06, y0 + 0.44, zf); p.cx("liso", 0.5, 0.02, 0.05, L + 0.21, y0 + 0.59, zf - 0.006, { r: 0.003, ...G });
    ["furadeira", "furadeira"].forEach((t, i) => { ferramenta(p, t, L + 0.72 + i * 0.26, y0 + 0.42, zf + 0.02); gancho(L + 0.72 + i * 0.26, y0 + 0.5); });
    ferramenta(p, "nivel", L + 1.4, y0 + 0.56, zf); ferramenta(p, "esquadro", L + 1.3, y0 + 0.24, zf); ferramenta(p, "esquadro", L + 1.52, y0 + 0.24, zf);
    // caixas organizadoras e rolos de cabo
    for (let i = 0; i < 9; i++) p.em([L + 0.02 + i * 0.155, y0 + 0.05, z + 0.08], [-0.12, 0, 0], () => { p.cx("liso", 0.14, 0.012, 0.13, 0, 0, 0, { r: 0.002, ...A.fosco }); p.cx("liso", 0.14, 0.055, 0.006, 0, 0, 0.065, { r: 0.002, ...A.fosco }); p.cx("liso", 0.14, 0.11, 0.006, 0, 0, -0.065, { r: 0.002, ...A.fosco }); p.par((s) => p.cx("liso", 0.005, 0.08, 0.13, s * 0.068, 0, 0, { r: 0.001, ...A.fosco })); p.cx("liso", 0.12, 0.03, 0.11, 0, 0.01, 0, { r: 0.004, cor: ["#8d9092", "#a8864e", "#5c5f63"][i % 3], rug: 0.4, met: 0.8 }); });
    for (let i = 0; i < 3; i++) p.torno("liso", [[0.05, 0], [0.1, 0], [0.1, 0.05], [0.05, 0.05], [0.05, 0]], w / 2 - 0.28 - i * 0.24, y0 + 0.5, z + 0.01, { rot: [PI / 2, 0, 0], cor: [TOM.v, "#1b1c1e", "#5f6d72"][i], rug: 0.6 });
  };
  PECAS.bancada_oficina = (p, [w, h, d]) => {
    const e = 0.05, funda = d > 0.8, sg = funda ? -1 : 1; // a bancada funda é usada por -z
    p.rep(5, d / 5, (z) => p.cx("carvalho", w, e, d / 5 - 0.0015, 0, h - e, z, { r: 0.0035, tom: 0.14 }));
    p.par((s) => p.par((t) => { p.cx("liso", 0.07, h - e, 0.07, s * (w / 2 - 0.06), 0.012, t * (d / 2 - 0.06), { r: 0.006, s: 1, ...G }); p.cil("liso", 0.03, 0.013, s * (w / 2 - 0.06), 0, t * (d / 2 - 0.06), { ...A.borracha, seg: 14 }); }));
    p.par((t) => p.cx("liso", w - 0.18, 0.06, 0.035, 0, h - e - 0.062, t * (d / 2 - 0.06), { r: 0.004, ...G }));
    p.cx("metal", w - 0.16, 0.025, d - 0.12, 0, 0.17, 0, { r: 0.004, cor: "#54575c" });
    // gaveteiro de aço em um dos lados
    const gx = -w / 2 + 0.42;
    p.em([gx, 0.2, 0], [0, sg < 0 ? PI : 0, 0], () => {
      const H = h - e - 0.2 - 0.07;
      p.cx("liso", 0.56, H, d - 0.18, 0, 0, 0, { r: 0.005, ...G });
      const n = 5; for (let i = 0; i < n; i++) { const y = 0.012 + (i * (H - 0.02)) / n, hh = (H - 0.02) / n - 0.006; p.cx("metal", 0.53, hh, 0.018, 0, y, (d - 0.18) / 2 + 0.006, { r: 0.003, cor: "#23424a", rug: 0.4 }); p.cx("liso", 0.46, 0.016, 0.018, 0, y + hh - 0.024, (d - 0.18) / 2 + 0.02, { r: 0.004, s: 1, ...A.inox }); }
    });
    // na prateleira: caixas e maletas
    for (let i = 0; i < 3; i++) { const x = -w / 2 + 1.1 + i * 0.56; if (x > w / 2 - 0.3) break; p.cx("liso", 0.46, 0.2 + (i % 2) * 0.05, min(0.4, d - 0.22), x, 0.196, 0, { r: 0.014, s: 1, cor: ["#2b2d31", "#4d5a52", "#7a6a4c"][i], rug: 0.6 }); p.cx("liso", 0.14, 0.018, 0.02, x, 0.33, sg * (min(0.4, d - 0.22) / 2 + 0.01), { r: 0.005, ...A.fosco }); }
    if (p.lod) return;
    const cx0 = w / 2 - 0.3, y = h;
    if (funda) {
      // morsa e luminária
      p.em([cx0, y, sg * (d / 2 - 0.2)], [0, sg < 0 ? PI : 0, 0], () => { const c = { cor: "#38505c", rug: 0.4, met: 0.4 }; p.cil("liso", 0.075, 0.03, 0, 0, 0, c); p.cx("liso", 0.11, 0.09, 0.12, 0, 0.028, -0.03, { r: 0.014, s: 1, ...c }); p.cx("liso", 0.13, 0.05, 0.035, 0, 0.115, -0.0, { r: 0.006, ...c }); p.cx("liso", 0.13, 0.085, 0.04, 0, 0.08, 0.09, { r: 0.008, s: 1, ...c }); p.par((s) => p.cx("liso", 0.12, 0.03, 0.007, 0, 0.135, 0.021 + s * 0.0 + (s > 0 ? 0.045 : 0), { r: 0, ...A.inox })); p.tubo("liso", [[0, 0.075, 0.1], [0, 0.075, 0.2]], 0.011, A.inox); p.tubo("liso", [[-0.09, 0.075, 0.2], [0.09, 0.075, 0.2]], 0.006, A.inox); });
      p.em([-w / 2 + 0.2, y, -sg * (d / 2 - 0.16)], [0, sg < 0 ? 2.6 : 0.5, 0], () => O.luminaria(p, { acab: A.fosco }));
      p.em([0.1, y, -sg * 0.16], [0, 0.3, 0], () => ferramenta(p, "nivel", 0, 0, 0));
      p.em([-0.35, y + 0.004, sg * 0.18], [-PI / 2, 0.4, 0], () => ferramenta(p, "chave", 0, 0, 0)); p.em([-0.28, y + 0.004, sg * 0.18], [-PI / 2, 0.6, 0], () => ferramenta(p, "chave", 0, 0, 0));
      O.em(p, "peca3d", 0.3, y, sg * 0.2); O.em(p, "abertoCaderno", -0.05, y, sg * 0.28, sg < 0 ? PI + 0.2 : 0.2); O.em(p, "caneca", 0.62, y, -sg * 0.1);
    } else { O.em(p, "peca3d", w / 2 - 0.3, y, 0.1); O.em(p, "caderno", -w / 2 + 0.24, y, 0.08, 0.3); }
  };
  PECAS.prensa = (p, [w, h, d]) => {
    const c = { cor: "#38505c", rug: 0.38, met: 0.35 };
    p.cx("liso", w, 0.16, d, 0, 0.02, 0, { r: 0.012, s: 1, ...c }); p.par((s) => p.par((t) => p.cil("liso", 0.05, 0.02, s * (w / 2 - 0.1), 0, t * (d / 2 - 0.1), A.borracha)));
    p.cx("liso", 0.62, 0.5, 0.46, 0, 0.18, 0, { r: 0.014, s: 1, ...c }); p.cx("metal", 0.7, 0.07, 0.52, 0, 0.68, 0, { r: 0.006, cor: "#8d9092" });
    p.rep(3, 0.16, (x) => p.cx("liso", 0.022, 0.003, 0.5, x, 0.7495, 0, { r: 0, ...A.breu }));
    p.par((s) => p.par((t) => { p.cil("liso", 0.035, h - 0.5, s * 0.29, 0.75, t * 0.19, { ...A.cromo, rug: 0.14 }); p.cil("liso", 0.055, 0.05, s * 0.29, h - 0.36, t * 0.19, G); }));
    p.cx("liso", 0.78, 0.26, 0.56, 0, h - 0.31, 0, { r: 0.02, s: 2, ...c }); p.cil("liso", 0.13, 0.2, 0, h - 0.2, 0, { ...c }); p.cil("liso", 0.09, 0.24, 0, h - 0.55, 0, { ...A.cromo, rug: 0.12 });
    p.cx("metal", 0.46, 0.08, 0.36, 0, h - 0.63, 0, { r: 0.006, cor: "#8d9092" });
    for (const x of [-0.12, 0.12]) p.tubo("liso", [[x, h - 0.08, -0.2], [x, h - 0.02, -0.3], [x * 2, h * 0.5, -0.34], [x * 3.2, 0.3, -0.26]], 0.014, { ...A.borracha, suave: 4 });
    p.em([w / 2 - 0.1, 0.18, 0.1], null, () => { p.cx("liso", 0.09, 0.9, 0.09, 0, 0, 0, { r: 0.008, s: 1, ...G }); p.em([0, 0.92, 0], [-0.4, 0, 0], () => { p.cx("liso", 0.17, 0.24, 0.07, 0, 0, 0, { r: 0.01, s: 1, ...G }); p.tela(0.13, 0.08, 0, 0.18, 0.036, { tipo: "maquina" }); p.cil("liso", 0.022, 0.02, 0, 0.06, 0.034, { rot: [PI / 2, 0, 0], cor: TOM.a, rug: 0.4 }); p.par((s) => p.cil("liso", 0.012, 0.01, s * 0.05, 0.06, 0.034, { rot: [PI / 2, 0, 0], ...A.inox })); }); });
    if (!p.lod) p.par((s) => p.rep(5, 0.09, (z) => p.cil("liso", 0.011, 0.007, s * (w / 2 - 0.05), 0.18, z, { ...A.inox, seg: 6 })));
  };
  PECAS.prato_giratorio = (p, [w]) => {
    const R = w / 2;
    p.torno("liso", [[R - 0.025, 0.004], [R + 0.03, 0.004]], 0, 0, 0, { ...A.breu, seg: 128 });
    p.torno("metal", [[R - 0.004, 0], [R + 0.04, 0], [R + 0.044, 0.004], [R + 0.04, 0.008], [R - 0.0, 0.008], [R - 0.004, 0]], 0, 0, 0, { cor: "#8d9092", seg: 128 });
    p.torno("metal", [[0, 0.016], [R - 0.03, 0.016], [R - 0.024, 0.01], [R - 0.024, 0]].reverse(), 0, 0, 0, { cor: "#4d5055", seg: 128 });
    // frisos antiderrapantes concêntricos e rasgos de luz
    for (let i = 1; i < 7; i++) p.torno("liso", [[(R * i) / 7.4, 0], [(R * i) / 7.4 + 0.012, 0]], 0, 0.0166, 0, { ...A.borracha, seg: 96 });
    p.torno("liso", [[R - 0.14, 0], [R - 0.128, 0]], 0, 0.0168, 0, { cor: "#fff0dc", luz: 3, seg: 128 });
    p.par((s) => p.par((t) => p.cx("liso", 0.3, 0.004, 0.06, s * 0.82, 0.016, t * 1.35, { r: 0.0015, ...A.borracha })));
  };
  PECAS.prateleira = (p, [w, h, d], v) => {
    const n = max(2, round(w / 1.05)), niv = 5, r = p.rnd, m = w / n;
    for (let i = 0; i <= n; i++) p.par((t) => p.cx("liso", 0.04, h, 0.04, -w / 2 + 0.02 + (i * (w - 0.04)) / n, 0, t * (d / 2 - 0.02), { r: 0.004, ...G }));
    p.par((s) => p.par((t) => p.tubo("liso", [[s * (w / 2 - 0.02), 0.3, t * (d / 2 - 0.03)], [s * (w / 2 - 0.02), h - 0.3, -t * (d / 2 - 0.03)]], 0.005, { ...G, seg: 5 })));
    for (let j = 0; j < niv; j++) {
      const y = 0.1 + (j * (h - 0.16)) / (niv - 1), alt = (h - 0.16) / (niv - 1) - 0.06;
      p.cx("metal", w - 0.01, 0.022, d - 0.01, 0, y, 0, { r: 0.003, cor: "#7b7e83" });
      if (j === niv - 1) continue;
      for (let i = 0; i < n; i++) {
        let x = -w / 2 + i * m + 0.07; const fim = -w / 2 + (i + 1) * m - 0.05;
        while (x < fim - 0.2) {
          const t = r(), cw = min(fim - x, r.entre(0.26, 0.44)), y1 = y + 0.022;
          if (d < 0.52 && t < 0.42 && !p.lod) { // despensa e rouparia: dobrados e potes
            if (w > 3.5) { let q = y1; for (let k = 0; k < 4 && q < y1 + alt - 0.08; k++) { p.cx("tecido", cw - 0.03, 0.062, d - 0.12, x + cw / 2, q, 0, { r: 0.026, s: 2, cor: r.um(["#d6d1c5", "#c1b9a8", "#a7a99f"]) }); q += 0.06; } }
            else for (let k = 0; k < 6; k++) { const a = 0.05, hh = r.entre(0.13, 0.22), px = x + 0.06 + (k % 3) * 0.115, pz = k > 2 ? -0.08 : 0.07; if (px > x + cw) continue; p.cil("liso", a, hh, px, y1, pz, { cor: r.um(["#b98f58", "#7a4a2a", "#d3c6a5", "#5a6340", "#a5532a"]), rug: 0.18, seg: 18 }); p.cil("liso", a + 0.002, 0.022, px, y1 + hh, pz, { ...A.fosco, seg: 18 }); }
          } else if (t < 0.94) {
            const hh = min(alt - 0.03, r.entre(0.2, 0.34)), dd = d - 0.08, cor = r.um(d > 0.52 ? ["#2b2d31", "#4a4f55", "#6b6f60", "#9a7c53", "#9a7c53"] : ["#a78a62", "#8d8f8a", "#33363a"]);
            p.cx("liso", cw - 0.03, hh, dd, x + cw / 2, y1, 0, { r: 0.012, s: p.lod ? 0 : 1, cor, rug: 0.72, tom: 0.12 });
            if (!p.lod) { p.cx("liso", cw - 0.02, 0.022, dd + 0.01, x + cw / 2, y1 + hh - 0.03, 0, { r: 0.004, cor, rug: 0.6 }); p.cx("liso", 0.09, 0.05, 0.002, x + cw / 2, y1 + hh * 0.38, dd / 2 + 0.0006, { r: 0, ...A.papel }); }
          }
          x += cw;
        }
      }
    }
  };
  PECAS.impressora_3d = (p, [w, h, d]) => {
    p.cx("liso", w, 0.13, d, 0, 0.01, 0, { r: 0.01, s: 1, ...G }); p.par((s) => p.par((t) => p.cil("liso", 0.018, 0.012, s * (w / 2 - 0.05), 0, t * (d / 2 - 0.05), { ...A.borracha, seg: 12 })));
    p.par((s) => p.par((t) => p.cx("liso", 0.024, h - 0.19, 0.024, s * (w / 2 - 0.013), 0.14, t * (d / 2 - 0.013), { r: 0.004, ...G })));
    p.cx("liso", w, 0.055, d, 0, h - 0.055, 0, { r: 0.01, s: 1, ...G });
    p.par((s) => { p.cx("vidro", 0.004, h - 0.19, d - 0.05, s * (w / 2 - 0.013), 0.14, 0, { r: 0 }); }); p.cx("vidro", w - 0.05, h - 0.19, 0.004, 0, 0.14, d / 2 - 0.013, { r: 0 });
    p.cx("liso", w - 0.05, h - 0.19, 0.004, 0, 0.14, -d / 2 + 0.013, { r: 0, ...A.fosco });
    p.cx("metal", w - 0.16, 0.01, d - 0.16, 0, 0.165, 0, { r: 0.002, cor: "#5b5e63" }); p.cx("liso", w - 0.18, 0.002, d - 0.18, 0, 0.175, 0, { r: 0, cor: "#201d18", rug: 0.4 });
    p.par((s) => p.cil("liso", 0.005, h - 0.21, s * (w / 2 - 0.06), 0.145, -d / 2 + 0.05, { ...A.inox, seg: 8 }));
    p.par((t) => p.tubo("liso", [[-w / 2 + 0.05, 0.4, t * 0.018], [w / 2 - 0.05, 0.4, t * 0.018]], 0.004, { ...A.inox, seg: 8 }));
    p.cx("liso", 0.06, 0.07, 0.06, 0.03, 0.37, 0, { r: 0.008, s: 1, ...A.fosco }); p.torno("liso", [[0, 0], [0.002, 0], [0.009, 0.014], [0.009, 0.02], [0, 0.02]], 0.03, 0.352, 0, { cor: "#a8864e", rug: 0.3, met: 1 });
    // peça vermelha do Ultron em impressão: elmo facetado pela metade
    volta(8, (a) => p.em([sin(a) * 0.058, 0.177, cos(a) * 0.058], [0, a, 0], () => p.cx("liso", 0.05, 0.16 - abs(a - PI) * 0.012, 0.01, 0, 0, 0, { r: 0.002, cor: "#b8742c", rug: 0.4, rot: [-0.14, 0, 0] })));
    p.cx("liso", w - 0.07, 0.004, 0.008, 0, h - 0.06, d / 2 - 0.04, { r: 0, cor: "#fff0dc", luz: 5 });
    p.em([0.13, 0.04, d / 2 + 0.001], null, () => p.tela(0.12, 0.068, 0, 0.034, 0, { tipo: "maquina" })); p.cil("liso", 0.014, 0.01, -0.17, 0.074, d / 2, { rot: [PI / 2, 0, 0], ...A.inox });
  };
  /* ---------- Laboratório e estúdio ---------- */
  PECAS.bancada_lab = (p, [w, h, d]) => {
    const e = 0.03, cuba = w < 4 ? [-w / 2 + 0.5, 0.0, 0.5, 0.38, 0.24] : null, n = round(w / 0.6);
    p.cx("liso", w - 0.03, 0.1, d - 0.14, 0, 0, -0.04, { r: 0, ...A.breu });
    p.cx("liso", w, h - e - 0.1, d - 0.05, 0, 0.1, -0.012, { r: 0.003, cor: "#a9a8a3", rug: 0.45 });
    p.rep(n, w / n, (x, i) => { const k = i % 3 === 1 ? 3 : 1, H = (h - e - 0.13) / k, m = w / n; for (let j = 0; j < k; j++) { p.cx("liso", m - 0.004, H - 0.004, 0.018, x, 0.102 + j * H, d / 2 - 0.03, { r: 0.003, cor: "#d6d4cd", rug: 0.35 }); p.tubo("liso", [[x - 0.09, 0.102 + (j + 0.85) * H, d / 2 + 0.004], [x + 0.09, 0.102 + (j + 0.85) * H, d / 2 + 0.004]], 0.0055, A.inox); } });
    tampo(p, "liso", w, e, d, h - e, cuba, { cor: "#25272a", rug: 0.32 });
    if (cuba) torneira(p, cuba[0], h, -d / 2 + 0.1, { h: 0.3, acab: A.inox });
    p.cx("liso", w, 0.1, 0.02, 0, h, -d / 2 + 0.01, { r: 0.003, cor: "#25272a", rug: 0.32 });
    // prateleira de vidro a 1,50 com frascos, sobre montantes
    p.rep(floor(w / 1.3) + 1, (w - 0.2) / floor(w / 1.3), (x) => { p.cil("liso", 0.011, 0.62, x, h, -d / 2 + 0.08, A.inox); p.cx("liso", 0.02, 0.01, 0.2, x, 1.485, -d / 2 + 0.13, { r: 0.002, ...A.inox }); });
    p.cx("vidro", w - 0.1, 0.01, 0.22, 0, 1.495, -d / 2 + 0.13, { r: 0, op: 0.26, cor: "#cfe3dd" }); p.cx("liso", w - 0.1, 0.01, 0.002, 0, 1.495, -d / 2 + 0.24, { r: 0, cor: "#a9cbbf", rug: 0.1 });
    p.cx("liso", w - 0.14, 0.005, 0.012, 0, 1.478, -d / 2 + 0.06, { r: 0, cor: "#f4f0e6", luz: 6 });
    if (p.lod) return;
    const r = p.rnd; let x = -w / 2 + 0.2;
    while (x < w / 2 - 0.2) {
      const t = r(), z = -d / 2 + 0.13, c = r.um(["#5f9a4c", "#7fae5a", "#c08a3a", "#5d7f96", "#d8d3c8"]);
      if (t < 0.4) { p.torno("vidro", [[0, 0], [0.04, 0], [0.042, 0.004], [0.014, 0.085], [0.013, 0.115], [0.017, 0.118]], x, 1.506, z, { op: 0.26, seg: 18 }); p.torno("vidro", [[0, 0.002], [0.0385, 0.003], [0.027, 0.035], [0, 0.035]], x, 1.506, z, { cor: c, op: 0.8, seg: 18 }); }
      else if (t < 0.75) { p.cil("liso", 0.034, 0.11, x, 1.505, z, { cor: r.um(["#4a2a12", "#cfcbc0", "#4a2a12"]), rug: 0.12, seg: 18 }); p.cil("liso", 0.022, 0.03, x, 1.615, z, { ...A.fosco, seg: 14 }); p.torno("liso", [[0.0344, 0.02], [0.0344, 0.08]], x, 1.505, z, { ...A.papel, seg: 18 }); }
      else { p.cx("nogueira", 0.17, 0.02, 0.05, x + 0.04, 1.505, z, { r: 0.002 }); for (let i = 0; i < 5; i++) { p.cil("vidro", 0.0085, 0.12, x - 0.025 + i * 0.032, 1.512, z, { op: 0.25, seg: 10 }); p.cil("vidro", 0.007, r.entre(0.03, 0.08), x - 0.025 + i * 0.032, 1.514, z, { cor: c, op: 0.85, seg: 10 }); } x += 0.1; }
      x += r.entre(0.12, 0.26);
    }
    if (cuba) { O.em(p, "abertoCaderno", 0.1, h, 0.12, 0.1); O.em(p, "caneca", 0.42, h, 0.05); } else { O.em(p, "caderno", 0.05, h, 0.12, 0.2); O.em(p, "tablet", -0.4, h, 0.14, -0.1); }
  };
  PECAS.tanque_lab = (p, [w, h]) => {
    const R = w / 2, y0 = 0.42, y1 = h - 0.3, r = R - 0.1;
    p.cil("liso", R - 0.05, 0.05, 0, 0, 0, { ...A.breu, seg: 48 });
    p.torno("metal", [[0, 0], [R - 0.01, 0], [R, 0.01], [R, 0.2], [R - 0.03, 0.24], [R - 0.05, y0 - 0.06], [R - 0.06, y0 - 0.05], [0, y0 - 0.05]], 0, 0.05, 0, { cor: "#5b5e63", seg: 56 });
    p.torno("metal", [[0, 0], [R - 0.06, 0], [R - 0.05, 0.01], [R - 0.03, 0.12], [R - 0.03, 0.2], [R - 0.06, 0.25], [R * 0.4, 0.29], [0, 0.3]], 0, y1, 0, { cor: "#5b5e63", seg: 56 });
    p.torno("vidro", [[r + 0.012, y0], [r + 0.012, y1]], 0, 0, 0, { op: 0.09, seg: 56 }); p.torno("vidro", [[0, y0 + 0.01], [r, y0 + 0.01], [r, y1 - 0.16], [0, y1 - 0.16]], 0, 0, 0, { op: 0.42, cor: "#3f8f4a", rug: 0.05, seg: 48 });
    p.cil("liso", r - 0.02, 0.01, 0, y0, 0, { cor: "#8fe08a", luz: 5, seg: 40 }); p.cil("liso", r + 0.02, 0.03, 0, y0 - 0.002, 0, { oco: r + 0.002, ...A.inox, seg: 48 }); p.cil("liso", r + 0.02, 0.03, 0, y1 - 0.028, 0, { oco: r + 0.002, ...A.inox, seg: 48 });
    volta(4, (a) => { const q = a + PI / 4; p.cil("liso", 0.012, y1 - y0, sin(q) * (r + 0.04), y0, cos(q) * (r + 0.04), { ...A.inox, seg: 12 }); });
    const s = p.rnd; for (let i = 0; i < (p.lod ? 0 : 46); i++) { const a = s() * 6.28, q = s() ** 0.6 * (r - 0.05), b = s.entre(0.006, 0.02); p.torno("vidro", [[0, 0], [b * 0.8, b * 0.4], [b, b], [b * 0.8, b * 1.6], [0, b * 2]], sin(a) * q, s.entre(y0 + 0.05, y1 - 0.24), cos(a) * q, { op: 0.4, cor: "#d9f7cf", seg: 8 }); }
    p.tubo("liso", [[0, y1, 0], [0.02, y1 - 0.3, 0.02], [-0.02, y1 - 0.62, 0], [0, y1 - 0.85, 0]], 0.012, { ...A.inox, suave: 4 }); p.torno("liso", [[0, 0], [0.05, 0.01], [0.06, 0.07], [0.03, 0.12], [0, 0.12]], 0, y1 - 0.95, 0, G);
    p.em([0, 0.13, R - 0.012], null, () => { p.cx("liso", 0.26, 0.15, 0.03, 0, 0, 0, { r: 0.006, s: 1, ...G }); p.tela(0.16, 0.09, -0.03, 0.075, 0.016, { tipo: "maquina" }); p.cil("liso", 0.012, 0.01, 0.09, 0.075, 0.014, { rot: [PI / 2, 0, 0], ...A.inox }); });
    for (const a of [2.5, 3.1, 3.7]) p.tubo("liso", [[sin(a) * (R - 0.06), h - 0.16, cos(a) * (R - 0.06)], [sin(a) * (R + 0.0), h - 0.3, cos(a) * (R + 0.0)], [sin(a) * (R - 0.01), 0.5, cos(a) * (R - 0.01)], [sin(a) * (R - 0.05), 0.24, cos(a) * (R - 0.05)]], 0.02, { ...A.borracha, suave: 4 });
  };
  PECAS.camara_isolamento = (p, [w, h, d]) => {
    const t = 0.07;
    p.cx("liso", w - 0.08, 0.06, d - 0.08, 0, 0, 0, { r: 0, ...A.breu }); p.cx("metal", w, 0.1, d, 0, 0.05, 0, { r: 0.01, s: 1, cor: "#5b5e63" }); p.cx("liso", w - 0.18, 0.006, d - 0.18, 0, 0.148, 0, { r: 0, cor: "#2a2c2f", rug: 0.5 });
    p.par((s) => p.par((q) => p.cx("metal", t, h - 0.33, t, s * (w / 2 - t / 2), 0.15, q * (d / 2 - t / 2), { r: 0.01, s: 1, cor: "#6d7075", veio: "y" })));
    p.cx("metal", w, 0.18, d, 0, h - 0.18, 0, { r: 0.014, s: 1, cor: "#5b5e63" }); p.cx("liso", w - 0.4, 0.004, d - 0.4, 0, h - 0.185, 0, { r: 0, cor: "#f4f0e6", luz: 5 }); p.rep(8, 0.09, (z) => p.cx("liso", w - 0.7, 0.004, 0.03, 0, h - 0.001, z, { r: 0, ...A.breu }));
    p.par((s) => p.cx("vidro", 0.012, h - 0.35, d - 2 * t, s * (w / 2 - 0.04), 0.16, 0, { r: 0, op: 0.12 })); p.cx("liso", w - 2 * t, h - 0.33, 0.02, 0, 0.15, -d / 2 + 0.04, { r: 0.002, cor: "#c9c8c2", rug: 0.4 });
    // porta de vidro na frente, com barra
    p.par((s) => p.cx("vidro", (w - 2 * t) / 2 - 0.004, h - 0.35, 0.012, (s * (w - 2 * t)) / 4, 0.16, d / 2 - 0.04, { r: 0, op: 0.12 })); p.par((s) => { p.tubo("liso", [[s * 0.05, 0.85, d / 2 - 0.0], [s * 0.05, 1.45, d / 2 - 0.0]], 0.012, A.inox); p.par((q) => p.cil("liso", 0.008, 0.04, s * 0.05, 1.15 + q * 0.27, d / 2 - 0.04, { rot: [PI / 2, 0, 0], ...A.inox })); });
    // maca reforçada
    p.par((s) => p.cx("liso", 0.08, 0.32, 0.6, s * 0.62, 0.15, -0.2, { r: 0.012, s: 1, ...G })); p.cx("metal", w - 0.36, 0.07, 0.86, 0, 0.46, -0.2, { r: 0.012, s: 1, cor: "#7b7e83" }); p.almofada("couro", w - 0.4, 0.12, 0.8, 0, 0.525, -0.2, { r: 0.045, bojo: 0.01, cor: "#50584f", vivo: 1, corVivo: "#30362f" }); p.almofada("couro", 0.34, 0.1, 0.6, -w / 2 + 0.44, 0.635, -0.2, { r: 0.042, bojo: 0.016, cor: "#5e665c" });
    p.em([w / 2 + 0.0, 1.1, d / 2 - 0.3], [0, PI / 2, 0], () => { p.cx("liso", 0.3, 0.42, 0.04, 0, 0, 0.0, { r: 0.008, s: 1, ...G }); p.tela(0.25, 0.156, 0, 0.29, 0.021, { tipo: "maquina" }); p.rep(3, 0.07, (x) => p.cil("liso", 0.014, 0.01, x, 0.1, 0.018, { rot: [PI / 2, 0, 0], ...A.inox })); });
  };
  PECAS.ciclorama = (p, [w, h, d]) => {
    const r = 0.6, e = 0.05, n = p.lod ? 5 : 20, P = [[d / 2, 0], [d / 2, 0.03], [-d / 2 + e + r, 0.03]];
    for (let i = 1; i <= n; i++) { const a = (i / n) * (PI / 2); P.push([-d / 2 + e + r - sin(a) * r, 0.03 + r - cos(a) * r]); }
    P.push([-d / 2 + e, h], [-d / 2, h], [-d / 2, 0]);
    p.ext("concreto", P, w, 0, 0, 0, { rot: [0, -PI / 2, 0], r: 0.004, cor: "#e6e3dc" });
    // dois softboxes fora do quadro
    p.par((s) => p.em([s * (w / 2 - 0.12), 0, d / 2 - 0.2], [0, s * -2.5, 0], () => {
      volta(3, (a) => p.tubo("liso", [[0, 0.55, 0], [sin(a) * 0.3, 0.05, cos(a) * 0.3]], 0.009, G)); p.cil("liso", 0.013, 1.75, 0, 0.12, 0, G); p.cil("liso", 0.02, 0.05, 0, 1.0, 0, A.fosco);
      p.em([0, 1.95, 0], [0.25, 0, 0], () => { p.cil("liso", 0.06, 0.2, 0, 0, -0.2, { rot: [PI / 2, 0, 0], ...A.fosco }); p.torno("liso", [[0.09, 0], [0.42, 0.26], [0.43, 0.3], [0.41, 0.3], [0.08, 0.01]], 0, 0, 0, { seg: 8, rot: [PI / 2, 0, 0], ...A.fosco }); p.cil("liso", 0.41, 0.004, 0, 0, 0.27, { seg: 8, rot: [PI / 2, 0, 0], cor: "#fff3e2", luz: 5 }); });
    }));
  };
  PECAS.camera_tripe = (p, [w, h]) => {
    const y = h - 0.3;
    volta(3, (a0) => { const a = a0 + PI, x = sin(a) * w * 0.46, z = cos(a) * w * 0.46; p.tubo("liso", [[sin(a) * 0.05, y - 0.04, cos(a) * 0.05], [x * 0.58, y * 0.42, z * 0.58]], 0.016, G); p.tubo("liso", [[x * 0.5, y * 0.5, z * 0.5], [x, 0.02, z]], 0.011, { ...A.inox, cor: "#6d7075" }); p.cil("liso", 0.02, 0.022, x, 0, z, { ...A.borracha, seg: 12 }); p.tubo("liso", [[x * 0.55, y * 0.43, z * 0.55], [0, y * 0.4, 0]], 0.006, G); });
    p.cil("liso", 0.06, 0.05, 0, y - 0.06, 0, G); p.torno("liso", [[0, 0], [0.045, 0], [0.05, 0.03], [0.03, 0.055], [0, 0.055]], 0, y - 0.01, 0, G); p.tubo("liso", [[0.03, y + 0.02, -0.03], [0.1, y - 0.06, -0.36]], 0.009, { ...A.fosco }); p.cil("liso", 0.014, 0.1, 0.085, y - 0.045, -0.3, { ...A.borracha, rot: [-1.35, 0.2, 0] });
    p.em([0, y + 0.045, 0], null, () => {
      p.cx("liso", 0.1, 0.012, 0.22, 0, 0, 0, { r: 0.003, ...A.inox }); p.cx("liso", 0.13, 0.13, 0.2, 0, 0.012, -0.02, { r: 0.012, s: 1, ...A.fosco }); p.cx("liso", 0.1, 0.1, 0.1, 0, 0.025, -0.16, { r: 0.008, s: 1, ...A.grafiteEsc });
      p.torno("liso", [[0.048, 0], [0.048, 0.02], [0.056, 0.024], [0.056, 0.09], [0.052, 0.094], [0.052, 0.12], [0.06, 0.124], [0.06, 0.18], [0.054, 0.182], [0.05, 0.165], [0, 0.16]], 0, 0.078, 0.08, { rot: [PI / 2, 0, 0], ...A.fosco, seg: 36 }); p.cil("liso", 0.049, 0.002, 0, 0.078, 0.238, { rot: [PI / 2, 0, 0], cor: "#1b2238", rug: 0.02, met: 0.3 });
      for (const z of [0.13, 0.17]) volta(p.lod ? 0 : 30, (a) => p.em([sin(a) * 0.0565, 0.078 + cos(a) * 0.0565, z], [0, 0, -a], () => p.cx("liso", 0.005, 0.003, 0.014, 0, 0, 0, { r: 0, ...A.borracha })));
      p.par((s) => p.par((q) => p.cx("liso", 0.003, 0.15, 0.11, s * 0.1, 0.003, 0.29, { r: 0.001, ...A.fosco, rot: [0, s * 0.35, 0] }))); p.cx("liso", 0.2, 0.003, 0.11, 0, 0.16, 0.29, { r: 0.001, ...A.fosco, rot: [-0.35, 0, 0] });
      p.tubo("liso", [[-0.03, 0.142, -0.08], [-0.03, 0.19, -0.07], [-0.03, 0.19, 0.03], [-0.03, 0.142, 0.05]], 0.011, { ...A.borracha, suave: 3 });
      p.em([0.11, 0.17, -0.02], [-0.1, PI, 0], () => { p.cx("liso", 0.17, 0.11, 0.016, 0, 0, 0, { r: 0.004, ...A.fosco }); p.tela(0.155, 0.095, 0, 0.055, 0.009, { tipo: "camera" }); });
      p.tubo("liso", [[-0.06, 0.05, -0.18], [-0.14, -0.05, -0.2], [-0.08, -0.5, -0.1], [-0.05, -1.0, -0.12]], 0.004, { ...A.borracha, suave: 4, seg: 6 });
    });
  };
  /* ---------- Academia ---------- */
  const anilha = (p, r, e, x, y, z, c) => p.torno("liso", [[0.026, 0], [0.06, 0], [0.062, e * 0.3], [r * 0.8, e * 0.3], [r * 0.84, 0], [r - 0.004, 0], [r, 0.004], [r, e - 0.004], [r - 0.004, e], [r * 0.84, e], [r * 0.8, e * 0.7], [0.062, e * 0.7], [0.06, e], [0.026, e]], x, y, z, { rot: [0, 0, -PI / 2], cor: c || "#1c1d1f", rug: 0.62, seg: 40 });
  PECAS.gaiola_forca = (p, [w, h, d]) => {
    const t = 0.076, x = w / 2 - 0.36, zf = d / 2 - 0.3, zt = -d / 2 + 0.12;
    p.cx("carvalho", w - 0.1, 0.03, d, 0, 0, 0, { r: 0.004 }); p.par((s) => p.cx("liso", 0.4, 0.032, d, s * (w / 2 - 0.2), 0, 0, { r: 0.004, ...A.borracha }));
    p.par((s) => {
      for (const z of [zf, zt]) { p.cx("liso", t, h - 0.03, t, s * x, 0.03, z, { r: 0.006, s: 1, ...G }); p.cx("liso", 0.14, 0.012, 0.14, s * x, 0.032, z, { r: 0.002, ...G }); if (!p.lod) for (let y = 0.35; y < h - 0.2; y += 0.1) p.cil("liso", 0.0105, 0.0016, s * x, y, z + t / 2 - 0.0002, { rot: [PI / 2, 0, 0], ...A.breu, seg: 10 }); }
      p.cx("liso", t, t, zf - zt, s * x, h - t, (zf + zt) / 2, { r: 0.006, s: 1, ...G }); p.cx("liso", t, t, zf - zt, s * x, 0.1, (zf + zt) / 2, { r: 0.006, s: 1, ...G });
      // apoios da barra, trava de segurança e pinos com anilhas
      p.cx("liso", 0.09, 0.14, 0.012, s * x, 1.34, zf + t / 2 + 0.006, { r: 0.003, ...A.inox }); p.cx("liso", 0.05, 0.02, 0.1, s * x, 1.36, zf + 0.09, { r: 0.004, ...A.inox }); p.cx("liso", 0.05, 0.07, 0.015, s * x, 1.36, zf + 0.135, { r: 0.004, ...A.inox });
      p.tubo("liso", [[s * x, 0.72, zt], [s * x, 0.72, zf + 0.1]], 0.02, { ...A.inox, cor: "#8d9092" });
      p.cil("liso", 0.024, 0.18, s * (x + t / 2), 0.62, zt, { rot: [0, 0, s * -PI / 2], ...A.inox }); for (let i = 0; i < 3; i++) p.em([s * (x + t / 2 + 0.02), 0.62, zt], [0, s < 0 ? PI : 0, 0], () => anilha(p, 0.2 - i * 0.035, 0.036, i * 0.042, 0, 0));
    });
    p.cx("liso", 2 * x, t, t, 0, h - t, zt, { r: 0.006, s: 1, ...G }); p.tubo("liso", [[-x, h - 0.05, zf], [x, h - 0.05, zf]], 0.017, { ...A.inox, cor: "#8d9092" }); p.cx("liso", 2 * x, t, 0.05, 0, 0.1, zt, { r: 0.006, s: 1, ...G });
    // barra olímpica montada
    const zb = zf + 0.09, yb = 1.405; p.tubo("liso", [[-w / 2 + 0.02, yb, zb], [w / 2 - 0.02, yb, zb]], 0.0145, A.inox);
    p.par((s) => p.em([s * (x + 0.09), yb, zb], [0, s < 0 ? PI : 0, 0], () => { p.cil("liso", 0.025, w / 2 - x - 0.1, 0, 0, 0, { rot: [0, 0, -PI / 2], ...A.inox }); p.cil("liso", 0.038, 0.012, 0, 0, 0, { rot: [0, 0, -PI / 2], ...A.inox }); anilha(p, 0.225, 0.045, 0.014, 0, 0); anilha(p, 0.225, 0.045, 0.062, 0, 0); anilha(p, 0.16, 0.034, 0.11, 0, 0, "#3a3c40"); p.cil("liso", 0.036, 0.03, 0.147, 0, 0, { rot: [0, 0, -PI / 2], ...G }); }));
  };
  const halter = (p, r, l, x, y, z) => p.em([x, y, z], null, () => { p.tubo("liso", [[0, 0, -l / 2], [0, 0, l / 2]], 0.014, { ...A.inox, seg: 10 }); p.par((s) => p.torno("liso", [[0, 0], [r * 0.86, 0], [r, r * 0.16], [r, r * 1.2], [r * 0.86, r * 1.36], [0, r * 1.36]], 0, 0, s * (l / 2), { rot: [(s * PI) / 2, 0, PI / 6], seg: p.lod ? 6 : 6, cor: "#1b1c1e", rug: 0.7 })); });
  PECAS.suporte_halteres = (p, [w, h, d]) => {
    p.par((s) => { p.ext("liso", [[-d / 2 + 0.02, 0.03], [d / 2 - 0.05, 0.03], [d / 2 - 0.05, 0.09], [-d / 2 + 0.16, h], [-d / 2 + 0.05, h]], 0.05, s * (w / 2 - 0.05), 0, 0, { rot: [0, -PI / 2, 0], r: 0.006, ...G }); p.cx("liso", 0.12, 0.03, d, s * (w / 2 - 0.06), 0, 0, { r: 0.006, ...G }); });
    for (let j = 0; j < 3; j++) {
      const y = 0.2 + j * 0.34, z = 0.09 - j * 0.09, r = 0.076 - j * 0.013, n = round((w - 0.2) / (2 * r + 0.035));
      p.em([0, y, z], [0.24, 0, 0], () => { p.par((t) => p.cx("liso", w - 0.14, 0.02, 0.06, 0, -0.02, t * 0.085, { r: 0.004, ...G })); p.par((t) => p.cx("liso", w - 0.14, 0.035, 0.006, 0, -0.006, t * 0.118 + 0, { r: 0.002, ...G })); p.rep(n, (w - 0.2) / n, (x) => halter(p, r, 0.13, x, r * 0.9, 0)); });
    }
  };
  PECAS.tatame = (p, [w, h, d]) => { const nx = round(w), nz = round(d); p.rep(nx, w / nx, (x, i) => p.rep(nz, d / nz, (z, j) => p.cx("couro", w / nx - 0.003, h, d / nz - 0.003, x, 0, z, { r: 0.006, s: 1, cor: (i + j) % 2 ? "#43464a" : "#54575b" }))); };

  /* ---------- Energia, água e ar ---------- */
  PECAS.reator = (p, [w, h]) => {
    // anel de vidro e cobre preso em gaiola: desenho próprio
    const R = w / 2, yc = h * 0.55, Rt = R * 0.62, rt = 0.2, cobre = { cor: "#b4673a", rug: 0.24, met: 1 };
    p.torno("metal", [[0, 0], [R - 0.02, 0], [R, 0.02], [R, 0.18], [R - 0.05, 0.24], [R * 0.7, 0.3], [0, 0.32]], 0, 0, 0, { cor: "#54575c", seg: 72 }); p.torno("liso", [[R + 0.0006, 0.1], [R + 0.0006, 0.112]], 0, 0, 0, { ...A.rubro, seg: 72 });
    p.torno("metal", [[0, 0], [R * 0.55, 0], [R * 0.62, 0.05], [R * 0.62, 0.16], [R * 0.5, 0.26], [0, 0.28]], 0, h - 0.28, 0, { cor: "#54575c", seg: 56 });
    p.torno("metal", [[R * 0.42, 0.3], [R * 0.3, 0.42], [R * 0.2, yc - 0.42], [R * 0.24, yc - 0.3], [0, yc - 0.28]], 0, 0, 0, { cor: "#6d7075" }); p.torno("metal", [[0, yc + 0.28], [R * 0.24, yc + 0.3], [R * 0.18, yc + 0.42], [R * 0.3, h - 0.3], [R * 0.4, h - 0.24]], 0, 0, 0, { cor: "#6d7075" });
    const anel = (mat, a, r, o) => p.torno(mat, Array.from({ length: 25 }, (_, i) => { const t = -(i / 24) * 2 * PI + PI; return [a + cos(-t) * r, sin(-t) * r]; }), 0, yc, 0, { seg: 96, ...o });
    anel("vidro", Rt, rt, { op: 0.13, cor: "#dfeaea" }); anel("liso", Rt, 0.05, { cor: "#ff2a1e", luz: 6 }); anel("vidro", Rt, 0.105, { op: 0.2, cor: "#ff4a34", luz: 1.4 });
    volta(18, (a) => p.em([sin(a) * Rt, yc, cos(a) * Rt], [0, a, 0], () => { const q = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * 2 * PI; q.push([0, sin(t) * (rt + 0.025), cos(t) * (rt + 0.025)]); } p.par((s) => p.tubo("liso", q.map(([, y, z]) => [s * 0.022, y, z]), 0.013, { ...cobre, fechado: true, seg: 8 })); p.tubo("liso", q, 0.011, { ...cobre, fechado: true, seg: 6 }); }));
    volta(6, (a) => { const b = a + PI / 6; p.tubo("liso", [[sin(b) * R * 0.88, 0.26, cos(b) * R * 0.88], [sin(b) * R * 0.96, yc, cos(b) * R * 0.96], [sin(b) * R * 0.56, h - 0.18, cos(b) * R * 0.56]], 0.032, { ...G, suave: 6, seg: 12 }); p.em([sin(b) * R * 0.9, yc, cos(b) * R * 0.9], [0, b, 0], () => p.cx("liso", 0.09, 0.14, 0.16, 0, -0.07, -0.02, { r: 0.014, s: 1, ...G })); });
    volta(p.lod ? 0 : 9, (a) => p.tubo("liso", [[sin(a) * 0.3, 0.42, cos(a) * 0.3], [sin(a) * R * 0.55, 0.36, cos(a) * R * 0.55], [sin(a) * R * 0.86, 0.24, cos(a) * R * 0.86]], 0.022, { ...A.borracha, suave: 4 }));
  };
  PECAS.reservatorio = (p, [w, h]) => {
    const R = w / 2;
    p.cil("concreto", R + 0.0, 0.1, 0, 0, 0, { seg: 56, ch: 0.01 }); p.torno("metal", [[0, 0], [R - 0.08, 0], [R - 0.04, 0.02], [R - 0.03, 0.06], [R - 0.03, h - 0.42], [R - 0.08, h - 0.32], [R * 0.5, h - 0.2], [0, h - 0.16]], 0, 0.1, 0, { cor: "#a5a7a8", seg: 64 });
    for (const y of [0.5, 1.15, 1.8]) p.cil("metal", R - 0.018, 0.04, 0, y, 0, { oco: R - 0.031, cor: "#7b7e83", seg: 64 });
    p.cil("metal", 0.24, 0.06, 0.2, h - 0.17, -0.1, { cor: "#7b7e83" }); volta(8, (a) => p.cil("liso", 0.012, 0.02, 0.2 + sin(a) * 0.205, h - 0.11, -0.1 + cos(a) * 0.205, { ...A.inox, seg: 6 }));
    // visor de nível na frente
    p.par((s) => p.tubo("liso", [[0, 1.2 + s * 0.72, R - 0.04], [0, 1.2 + s * 0.72, R + 0.03], [0, 1.2 + s * 0.6, R + 0.035]], 0.014, { ...A.inox, suave: 2 })); p.cil("vidro", 0.017, 1.24, 0, 0.58, R + 0.035, { op: 0.25 }); p.cil("vidro", 0.012, 0.86, 0, 0.59, R + 0.035, { op: 0.8, cor: "#4f86a0" }); p.cx("liso", 0.05, 1.3, 0.004, 0.05, 0.55, R - 0.012, { r: 0.001, ...A.branco }); p.rep(13, 0.1, (y, i) => p.cx("liso", i % 3 ? 0.014 : 0.026, 0.003, 0.001, 0.04, 1.2 + y, R - 0.0076, { r: 0, ...A.fosco }));
    p.tubo("liso", [[-0.5, 0.22, R * 0.8], [-0.5, 0.22, R + 0.08], [-0.5, 0.05, R + 0.1]], 0.045, { cor: "#5f7f8c", rug: 0.4, suave: 4, seg: 16 }); p.cil("liso", 0.07, 0.02, -0.5, 0.22, R - 0.02, { rot: [PI / 2, 0, 0], ...A.inox }); p.em([-0.5, 0.33, R + 0.05], null, () => { p.cil("liso", 0.01, 0.06, 0, -0.07, 0, A.inox); p.cil("liso", 0.055, 0.012, 0, -0.01, 0, { oco: 0.043, cor: "#8a6a2c", rug: 0.4 }); });
  };
  PECAS.quadros_eletricos = (p, [w, h, d]) => {
    const n = round(w / 0.6), m = w / n; p.cx("liso", w - 0.04, 0.1, d - 0.06, 0, 0, 0, { r: 0, ...A.breu });
    p.rep(n, m, (x, i) => { p.cx("liso", m - 0.004, h - 0.1, d - 0.03, x, 0.1, -0.015, { r: 0.004, cor: "#8b8d8d", rug: 0.45 }); p.cx("liso", m - 0.03, h - 0.14, 0.022, x, 0.12, d / 2 - 0.02, { r: 0.006, s: 1, cor: "#a3a5a4", rug: 0.42 }); p.cx("liso", 0.024, 0.14, 0.014, x + m / 2 - 0.06, h * 0.5, d / 2 - 0.004, { r: 0.004, ...A.fosco });
      p.rep(7, 0.018, (y) => p.cx("liso", m * 0.5, 0.007, 0.003, x, 0.32 + y, d / 2 - 0.0095, { r: 0, ...A.breu })); if (i % 2 === 0) { p.cx("liso", 0.15, 0.1, 0.01, x - 0.06, h - 0.42, d / 2 - 0.008, { r: 0.004, ...G }); p.tela(0.12, 0.07, x - 0.06, h - 0.37, d / 2 - 0.0024, { tipo: "maquina" }); }
      for (let k = 0; k < 3; k++) p.cil("liso", 0.008, 0.006, x + 0.1 + k * 0.032 - 0.04, h - 0.52, d / 2 - 0.009, { rot: [PI / 2, 0, 0], cor: k ? "#5f625f" : "#8fd08a", luz: k ? 0 : 2, seg: 10 }); });
  };
  PECAS.climatizador_precisao = (p, [w, h, d]) => {
    const n = max(1, round(w / 1.2)), m = w / n; p.cx("liso", w - 0.06, 0.09, d - 0.08, 0, 0, 0, { r: 0, ...A.breu });
    p.rep(n, m, (x) => { p.cx("liso", m - 0.006, h - 0.09, d - 0.04, x, 0.09, -0.02, { r: 0.008, s: 1, cor: "#34363a", rug: 0.42, met: 0.3 }); p.par((s) => { const q = x + (s * m) / 4, l = m / 2 - 0.026; p.cx("liso", l, h - 0.13, 0.024, q, 0.11, d / 2 - 0.03, { r: 0.005, cor: "#3e4045", rug: 0.4, met: 0.3 }); p.cx("liso", l - 0.08, 0.84, 0.004, q, 0.2, d / 2 - 0.0185, { r: 0, ...A.breu }); p.rep(p.lod ? 8 : 28, p.lod ? 0.1 : 0.0295, (y) => p.cx("liso", l - 0.08, 0.014, 0.014, q, 0.613 + y, d / 2 - 0.015, { r: 0, cor: "#4a4d52", rug: 0.4, met: 0.5, rot: [0.6, 0, 0] })); p.cx("liso", 0.018, 0.16, 0.02, q - s * (l / 2 - 0.03), 1.2, d / 2 - 0.01, { r: 0.005, ...A.inox }); });
      p.cx("liso", 0.28, 0.2, 0.01, x - m / 4, h - 0.42, d / 2 - 0.014, { r: 0.004, ...A.laca }); p.tela(0.24, 0.15, x - m / 4, h - 0.32, d / 2 - 0.0085, { tipo: "maquina" }); });
  };
  PECAS.condensadora = (p, [w, h, d]) => {
    p.par((s) => p.cx("concreto", w, 0.09, 0.14, 0, 0, s * (d / 2 - 0.16), { r: 0.006 })); const y0 = 0.09, H = h - y0 - 0.12, c = { cor: "#a7a9a6", rug: 0.5 };
    p.cx("liso", w - 0.05, H, d - 0.05, 0, y0, 0, { r: 0, cor: "#17181a", rug: 0.85 }); p.par((s) => p.par((t) => p.cx("liso", 0.07, H, 0.07, s * (w / 2 - 0.035), y0, t * (d / 2 - 0.035), { r: 0.006, ...c }))); p.cx("liso", w, 0.08, d, 0, y0, 0, { r: 0.006, ...c }); p.cx("liso", w, 0.1, d, 0, y0 + H - 0.04, 0, { r: 0.01, s: 1, ...c });
    for (let k = 0; k < 4; k++) p.em([0, 0, 0], [0, (k * PI) / 2, 0], () => { const L = (k % 2 ? d : w) - 0.14, D = (k % 2 ? w : d) / 2; p.rep(p.lod ? 10 : 30, p.lod ? 0.1 : (H - 0.14) / 30, (y) => p.cx("liso", L, 0.007, 0.022, 0, y0 + H / 2 + y, D - 0.02, { r: 0, ...c, rot: [0.5, 0, 0] })); });
    const y1 = h - 0.07; p.torno("liso", [[0.5, -0.02], [0.52, 0.07], [0.54, 0.07], [0.56, -0.02]], 0, y1, 0, { ...c, seg: 48 }); p.cil("liso", 0.5, 0.004, 0, y1 - 0.004, 0, { ...A.breu, seg: 40 }); volta(5, (a) => p.em([sin(a) * 0.29, y1 + 0.03, cos(a) * 0.29], [0, a, 0], () => p.cx("liso", 0.22, 0.01, 0.38, 0, 0, 0, { r: 0.004, cor: "#2a2c2f", rug: 0.5, rot: [0, 0, 0.35] }))); p.cil("liso", 0.1, 0.06, 0, y1, 0, G);
    for (let i = 1; i < 7; i++) p.tubo("liso", Array.from({ length: 40 }, (_, k) => [sin((k / 40) * 2 * PI) * 0.082 * i, y1 + 0.075, cos((k / 40) * 2 * PI) * 0.082 * i]), 0.0028, { ...A.inox, fechado: true, seg: 4 }); volta(6, (a) => p.tubo("liso", [[0, y1 + 0.075, 0], [sin(a) * 0.53, y1 + 0.072, cos(a) * 0.53]], 0.0034, { ...A.inox, seg: 5 }));
  };
  /* ---------- Peça que a planta pedir e eu não conhecer ---------- */
  M_neutra();
  function M_neutra() {
    raiz.Mobilia._.neutra = (p, [w, h, d]) => {
      // volume neutro de carvalho e grafite, com rodapé, sombra e divisões na medida pedida
      if (h < 0.14) return void (w === d ? p.cil("metal", w / 2, h, 0, 0, 0, { cor: "#5b5e63", ch: min(0.01, h / 3) }) : p.cx("metal", w, h, d, 0, 0, 0, { r: 0.004, cor: "#5b5e63" }));
      const rod = min(0.08, h * 0.12), e = min(0.03, h * 0.08);
      p.cx("liso", w - 0.05, rod, d - 0.05, 0, 0, 0, { r: 0, ...A.breu }); p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.004 });
      p.cx("liso", w - 0.03, h - rod - e - 0.01, d - 0.03, 0, rod, 0, { r: 0.003, cor: "#3a3c40", rug: 0.5 }); const n = max(1, round(w / 0.6));
      p.rep(n, w / n, (x) => p.cx("nogueira", w / n - 0.006, h - rod - e - 0.014, 0.018, x, rod + 0.002, d / 2 - 0.012, { r: 0.003, veio: "y", tom: 0.08 }));
    };
  }
})(window);
/* Peças da planta versão 3: quartos do Ultron, do JARVIS e do C3PO, sede e novos móveis. Frente = +z. */
(function (raiz) {
  "use strict";
  const { PECAS, A, O, setor } = raiz.Mobilia._;
  const { PI, sin, cos, min, max, round, floor, hypot } = Math;
  const G = A.grafite, volta = (n, fn) => { for (let i = 0; i < n; i++) fn((i / n) * 2 * PI, i); };
  const AZUL = { cor: "#0f86ff", luz: 3 }, AMBAR = { cor: "#ff9a1c", luz: 3 }, OURO = { cor: "#c79d55", rug: 0.34, met: 0.9 };

  PECAS.bancada_dupla = (p, [w, h, d]) => {
    const e = 0.035, r = p.rnd;
    p.cx("nogueira", w, e, d, 0, h - e, 0, { r: 0.004 });
    p.par((s) => p.cx("nogueira", 0.035, h - e, d - 0.03, s * (w / 2 - 0.0175), 0, 0, { r: 0.003, veio: "y" }));
    p.cx("nogueira", w - 0.07, 0.28, 0.018, 0, h - e - 0.28, -d / 2 + 0.06, { r: 0.003, veio: "x" });
    // gaveteiro suspenso ao centro, um lado para cada um
    p.cx("nogueira", 0.4, 0.34, d - 0.09, 0, h - e - 0.345, -0.02, { r: 0.003, cor: "#43302a" });
    p.par((s) => p.par((t) => p.cx("nogueira", 0.196, 0.163, 0.018, s * 0.1, h - e - 0.172 + (t < 0 ? -0.17 : 0), d / 2 - 0.055, { r: 0.0025, veio: "x", tom: 0.08 })));
    p.cx("liso", w - 0.1, 0.012, 0.03, 0, h - e - 0.013, -d / 2 + 0.1, { r: 0, ...A.breu });
    p.par((s) => { const L = s * w * 0.25; O.em(p, "luminaria", L + s * 0.32, h, -d / 2 + 0.12, -s * 0.8); if (p.lod) return; O.em(p, r.um(["caderno", "tablet", "livros"]), L - s * 0.33, h, 0.05, r.entre(-0.2, 0.2), { n: 2 }); O.em(p, r.um(["caneca", "planta", "copoLapis"]), L - s * 0.33, h, -0.18, 1); });
  };
  PECAS.banco_monolito = (p, [w, h, d]) => { p.cx("liso", w - 0.1, 0.03, d - 0.1, 0, 0, 0, { r: 0, ...A.breu }); p.cx("pedra", w, h - 0.03, d, 0, 0.03, 0, { r: 0.02, s: 1 }); };
  PECAS.mesa_centro_pedra = (p, [w, h, d]) => { p.cx("liso", w - 0.08, 0.05, d - 0.08, 0, 0, 0, { r: 0, ...A.breu }); p.cx("marmore", w, h - 0.05, d, 0, 0.05, 0, { r: 0.01, s: 1 }); };
  PECAS.mesa_jantar_monolito = (p, [w, h, d]) => {
    p.cx("nogueira", w, 0.06, d, 0, h - 0.06, 0, { r: 0.007, s: 1 }); p.par((s) => { p.cx("concreto", 0.42, h - 0.1, d - 0.36, s * w * 0.27, 0.02, 0, { r: 0.012, s: 1 }); p.cx("liso", 0.38, 0.02, d - 0.42, s * w * 0.27, 0, 0, { r: 0, ...A.breu }); p.cx("liso", 0.36, 0.02, d - 0.44, s * w * 0.27, h - 0.08, 0, { r: 0, ...A.breu }); });
    if (p.lod) return;
    // passadeira, fruteira e lugares postos
    p.cx("tecido", w * 0.62, 0.003, 0.34, 0, h, 0, { r: 0.0012, cor: "#a79c8a" }); O.em(p, "planta", -0.55, h + 0.003, 0, 0, { k: 1.8, n: 26 });
    p.torno("concreto", [[0, 0], [0.07, 0], [0.08, 0.01], [0.19, 0.07], [0.185, 0.075], [0.07, 0.02], [0, 0.018]], 0.1, h + 0.003, 0, { cor: "#3b3a38" }); for (let i = 0; i < 6; i++) p.torno("liso", [[0, 0], [0.024, 0.006], [0.036, 0.032], [0.028, 0.06], [0, 0.066]], 0.1 + sin(i) * (i ? 0.07 : 0), h + 0.03, cos(i) * (i ? 0.07 : 0), { cor: ["#8f2f22", "#a8752c", "#6e7c34"][i % 3], rug: 0.3, seg: 14 });
    p.par((s) => p.rep(4, 0.88, (x) => p.em([x, h, s * (d / 2 - 0.2)], [0, s < 0 ? PI : 0, 0], () => { p.torno("liso", [[0, 0], [0.09, 0], [0.135, 0.014], [0.132, 0.017], [0.085, 0.005], [0, 0.005]], 0, 0, 0, { cor: "#d6d1c6", rug: 0.25, seg: 36 }); p.torno("liso", [[0, 0], [0.05, 0], [0.095, 0.016], [0.092, 0.019], [0.05, 0.005], [0, 0.005]], 0, 0.012, 0, { cor: "#4a4d48", rug: 0.4, seg: 30 }); p.par((t) => p.cx("liso", 0.012, 0.002, 0.2, t * 0.165, 0, 0, { r: 0.0008, ...A.inox })); p.torno("vidro", [[0.028, 0], [0.034, 0.002], [0.038, 0.1], [0.0365, 0.1], [0.031, 0.01], [0, 0.009]], 0.19, 0, -0.15, { op: 0.24, seg: 18 }); })));
  };
  // Tapete na cor da nota da planta, com bainha dobrada.
  PECAS.tapete = (p, [w, h, d], i, m = {}) => {
    const c = ((m.nota || "") + (m.cor || "")).match(/#[0-9a-f]{6}/i), cor = c ? c[0].toLowerCase() : "#a39a8b", R = w === d ? w / 2 : 0;
    if (R) { p.torno("tecido", [[0, h], [R - 0.02, h], [R, h * 0.6], [R, 0]].reverse(), 0, 0.001, 0, { cor, seg: 72 }); return; }
    p.cx("tecido", w - 0.05, h, d - 0.05, 0, 0.001, 0, { r: 0.003, s: 0, cor });
    p.par((s) => { p.cx("tecido", w, h + 0.0015, 0.028, 0, 0.001, s * (d / 2 - 0.014), { r: 0.0055, s: 1, cor, tom: 0.12 }); p.cx("tecido", 0.028, h + 0.0015, d, s * (w / 2 - 0.014), 0.001, 0, { r: 0.0055, s: 1, cor, tom: 0.12 }); });
  };
  PECAS.caixa_som_coluna = (p, [w, h, d]) => {
    p.cx("liso", w + 0.04, 0.02, d + 0.03, 0, 0, 0, { r: 0.006, ...A.fosco }); p.cx("liso", w, h - 0.03, d - 0.02, 0, 0.03, -0.01, { r: 0.012, s: 2, ...G });
    const f = (y, r) => { p.torno("liso", [[r * 0.98, 0], [r * 1.12, 0], [r * 1.12, 0.006], [r, 0.008], [r * 0.82, 0.004], [r * 0.3, -0.02], [0, -0.012]].reverse(), 0, y, d / 2 - 0.018, { rot: [PI / 2, 0, 0], ...A.fosco, seg: 36 }); };
    const r = min(w * 0.36, 0.09); f(0.3, r); f(0.3 + r * 2.5, r); f(0.3 + r * 4.7, r * 0.8); p.torno("liso", [[0, 0.004], [0.014, 0], [0.03, 0], [0.032, 0.004]].reverse(), 0, h - 0.13, d / 2 - 0.02, { rot: [PI / 2, 0, 0], ...A.inox, seg: 24 }); p.cil("liso", 0.032, 0.005, 0, 0.13, d / 2 - 0.021, { rot: [PI / 2, 0, 0], ...A.breu });
  };
  PECAS.espelho = (p, [w, h, d]) => { p.cx("liso", w - 0.12, h - 0.12, d * 0.5, 0, 0.06, -d / 2 + d * 0.25, { r: 0, cor: "#fff0dc", luz: 3 }); p.cx("liso", w, h, 0.006, 0, 0, d / 2 - 0.004, { r: 0.0015, cor: "#c9cccc", rug: 0.02, met: 1 }); };
  PECAS.geladeira_embutida = (p, [w, h, d]) => {
    const n = max(1, round(w / 0.85)), m = w / n; p.cx("liso", w - 0.03, 0.09, d - 0.08, 0, 0, -0.03, { r: 0, ...A.breu }); p.cx("nogueira", w, h - 0.09, d - 0.03, 0, 0.09, -0.015, { r: 0.003, cor: "#43302a" });
    p.rep(n, m, (x, i) => { const s = i % 2 ? -1 : 1, H = h - 0.1; p.cx("nogueira", m - 0.006, H * 0.3 - 0.004, 0.022, x, 0.094, d / 2 - 0.012, { r: 0.003, veio: "x" }); p.cx("nogueira", m - 0.006, H * 0.7 - 0.006, 0.022, x, 0.094 + H * 0.3, d / 2 - 0.012, { r: 0.003, veio: "x", tom: 0.06 }); p.cx("liso", 0.022, H * 0.36, 0.004, x + s * (m / 2 - 0.045), 0.094 + H * 0.42, d / 2 - 0.0005, { r: 0.0015, ...A.breu }); p.cx("liso", 0.006, H * 0.36, 0.012, x + s * (m / 2 - 0.036), 0.094 + H * 0.42, d / 2 + 0.002, { r: 0.002, ...G }); });
    p.rep(6, 0.012, (y) => p.cx("liso", w * 0.7, 0.005, 0.004, 0, 0.045 + y * 0.9, d / 2 - 0.068, { r: 0, cor: "#3a3c40", rug: 0.5 }));
  };
  PECAS.painel_ripado = (p, [w, h, d]) => { p.cx("liso", w, h, 0.01, 0, 0, -d / 2 + 0.005, { r: 0, ...A.breu }); const n = floor(w / 0.06); p.rep(n, w / n, (x) => p.cx("nogueira", 0.04, h, d - 0.012, x, 0, 0.005, { r: 0.0035, veio: "y", tom: 0.18 })); };
  // Placa facetada: triângulos em relevo, luz rasante escondida em cima.
  const facetas = (p, w, h, nx, ny, prof, o) => {
    const r = p.rnd, P = []; for (let j = 0; j <= ny; j++) { P.push([]); for (let i = 0; i <= nx; i++) { const b = !i || !j || i === nx || j === ny; P[j].push([-w / 2 + (w * i) / nx + (b ? 0 : r.entre(-0.3, 0.3) * (w / nx)), (h * j) / ny + (b ? 0 : r.entre(-0.3, 0.3) * (h / ny)), b ? 0.004 : r.entre(0.1, 1) * prof]); } }
    const V = [], I = [], tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n); for (const q of [a, b, c]) { I.push(V.length); V.push([...q, n[0] / l, n[1] / l, n[2] / l, q[0], q[1]]); } };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const [a, b, c, d] = [P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]]; if (r() < 0.5) tri(a, b, c), tri(a, c, d); else tri(a, b, d), tri(b, c, d); }
    p.por(o.mat || "metal", V, I, o);
  };
  PECAS.relevo_grafite = (p, [w, h, d], i) => {
    p.cx("liso", w - 0.08, h - 0.08, 0.012, 0, 0.04, -d / 2 + 0.006, { r: 0, cor: "#ffd2a0", luz: 1.4 }); p.cx("liso", w, h, 0.012, 0, 0, -d / 2 + 0.018, { r: 0.003, ...G });
    p.em([0, 0.01, -d / 2 + 0.024], null, () => facetas(p, w - 0.02, h - 0.02, 7 + (i % 3), 5, d - 0.028, { cor: "#4d5056", rug: 0.4 }));
    p.cx("liso", w - 0.1, 0.012, 0.014, 0, h + 0.002, d / 2 - 0.02, { r: 0.002, ...G }); p.cx("liso", w - 0.12, 0.003, 0.008, 0, h - 0.001, d / 2 - 0.018, { r: 0, cor: "#ffd2a0", luz: 6 });
  };
  /* ---------- Comando ---------- */
  PECAS.lamina_trono = (p, [w, h, d], i, m = {}) => {
    // lâmina facetada; a aresta de dentro (lado do trono) leva o fio vermelho
    const s = (m.x || 0) * (Math.abs(((m.yaw ?? 180) % 360) - 180) < 90 ? 1 : -1) > 0 ? 1 : -1, pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.62], [w * 0.12, h], [-w * 0.06, h], [-w * 0.42, h * 0.55]];
    p.em([0, 0, 0], null, () => p.ext("metal", pts.map(([a, b]) => [a * s, b]), d * 0.5, 0, 0, 0, { cor: "#3d4046", r: 0.012 })); p.ext("metal", [[-w * 0.2, h * 0.06], [w * 0.36, h * 0.03], [w * 0.36, h * 0.58], [w * 0.06, h * 0.9], [-w * 0.2, h * 0.52]].map(([a, b]) => [a * s, b]), d * 0.9, 0, 0, 0, { cor: "#55585e", r: 0.018 });
    p.cx("liso", 0.008, h * 0.6, 0.012, s * (w / 2 + 0.002), 0.03, 0, { r: 0, ...A.rubro });
  };
  PECAS.painel_ultron = (p, [w, h, d]) => {
    p.cx("liso", w - 0.08, 0.04, d - 0.06, 0, 0, 0, { r: 0, ...A.breu }); p.ext("metal", [[-d / 2 + 0.02, 0.04], [d / 2 - 0.04, 0.04], [d / 2, h * 0.62], [-d / 2 + 0.06, h * 0.84], [-d / 2, h * 0.6]], w * 0.72, 0, 0, 0, { rot: [0, -PI / 2, 0], r: 0.012, cor: "#3d4046" });
    p.em([0, h * 0.75, 0.03], [-0.96, 0, 0], () => { p.cx("liso", w, 0.4, 0.014, 0, -0.18, 0, { r: 0.004, ...A.laca }); p.cx("liso", w + 0.012, 0.412, 0.008, 0, -0.186, -0.006, { r: 0.003, ...G }); p.tela(w - 0.03, 0.37, 0, 0.02, 0.0082, { tipo: "ultron" }); }); p.cx("liso", w * 0.6, 0.006, 0.006, 0, 0.045, d / 2 - 0.04, { r: 0, ...A.rubro });
  };
  PECAS.painel_juiz = (p, [w, h, d]) => {
    p.cx("liso", w - 0.1, h - 0.1, d * 0.4, 0, 0.05, -d * 0.3, { r: 0, ...A.breu }); p.rep(5, w / 5, (x, i) => p.cx("metal", w / 5 - 0.008, h, d * 0.55, x, 0, d * 0.1, { r: 0.008, s: 1, cor: i === 2 ? "#2c2e33" : "#383b40", veio: "y" }));
    // halo: anel fino em volta da altura da cabeça do Ultron
    const y = min(h - 0.62, 2.15), R = 0.52; p.torno("liso", [[R - 0.05, 0], [R - 0.045, 0.016], [R + 0.045, 0.016], [R + 0.05, 0]].reverse(), 0, y, d * 0.37, { rot: [PI / 2, 0, 0], ...A.breu, seg: 72 }); p.torno("liso", [[R - 0.007, 0], [R + 0.007, 0]].reverse(), 0, y, d * 0.37 + 0.0175, { rot: [PI / 2, 0, 0], ...A.rubro, seg: 96 });
  };
  PECAS.tela_linha_do_tempo = (p, [w, h, d]) => { p.cx("liso", w, h, d * 0.5, 0, 0, -d * 0.2, { r: 0.003, ...G }); p.cx("liso", w - 0.006, h - 0.006, 0.004, 0, 0.003, d * 0.06, { r: 0, ...A.laca }); p.tela(w - 0.03, h - 0.03, 0, h / 2, d * 0.06 + 0.0045, { tipo: "linha_do_tempo" }); };
  const LETRA = { U: [[[0, 1], [0, 0], [1, 0], [1, 1]]], L: [[[0, 1], [0, 0], [1, 0]]], T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]], R: [[[0, 0], [0, 1], [1, 1], [1, 0.5], [0, 0.5]], [[0.45, 0.5], [1, 0]]], O: [[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], K: [[[0, 0], [0, 1]], [[1, 1], [0, 0.5], [1, 0]]], E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.8, 0.5]]], S: [[[1, 1], [0, 1], [0, 0.5], [1, 0.5], [1, 0], [0, 0]]], C: [[[1, 1], [0, 1], [0, 0], [1, 0]]], A: [[[0, 0], [0, 1], [1, 1], [1, 0]], [[0, 0.45], [1, 0.45]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]], I: [[[0.5, 0], [0.5, 1]]] };
  const letreiro = (p, t, x0, y, z, h, esp, o) => { const lw = h * 0.62, e = h * 0.13, luz = 0.006; let x = x0; for (const c of t) { for (const l of LETRA[c] || []) for (let i = 0; i < l.length - 1; i++) { const a = [x + e / 2 + l[i][0] * (lw - e), y + e / 2 + l[i][1] * (h - e)], b = [x + e / 2 + l[i + 1][0] * (lw - e), y + e / 2 + l[i + 1][1] * (h - e)], L = hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]); p.em([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, g], () => { p.cx("metal", L + e, e, esp, 0, -e / 2, esp / 2 + 0.012, { r: 0.0025, ...o }); p.cx("liso", L + e * 0.7, e * 0.7, 0.004, 0, -e * 0.35, luz, { r: 0, cor: "#ffe2c0", luz: 5 }); }); } x += lw + h * 0.2; } return x; };
  PECAS.painel_identidade = (p, [w, h, d]) => {
    const n = 3, m = w / n; p.cx("liso", w - 0.08, h - 0.04, d * 0.3, 0, 0.02, -d * 0.35, { r: 0, cor: "#ffd2a0", luz: 1.2 }); p.rep(n, m, (x) => p.cx("metal", m - 0.006, h - 0.02, d * 0.6, x, 0.01, 0, { r: 0.005, cor: "#33363b", veio: "y" }));
    const z = d * 0.3 + 0.001, larg = (t, k) => t.length * k * 0.62 + (t.length - 1) * k * 0.2; for (const [t, k, y] of [["ULTRON", 0.36, 2.9], ["KLEOS", 0.2, 2.3], ["CLAREZA", 0.2, 1.88]]) letreiro(p, t, -w / 2 + 0.24, y, z, min(k, (k * (w - 0.42)) / larg(t, k)), 0.022, { cor: "#b9bcc0", rug: 0.3 }); p.cx("liso", 0.6, 0.01, 0.006, -w / 2 + 0.54, 2.68, z, { r: 0, ...A.rubro });
  };
  PECAS.coluna_memoria = (p, [w, h]) => {
    const R = w / 2; p.cil("liso", R, 0.16, 0, 0, 0, { ...G, seg: 48, ch: 0.01 }); p.cil("liso", R, 0.14, 0, h - 0.14, 0, { ...G, seg: 48, ch: 0.01 }); p.cil("liso", R - 0.03, 0.01, 0, 0.16, 0, { ...A.rubro, seg: 48 });
    p.cil("liso", R - 0.12, h - 0.3, 0, 0.16, 0, { cor: "#070708", rug: 0.12, seg: 36 }); for (const [a, b] of h > 2.6 ? [[0.18, 2.4], [2.4, h - 0.16]] : [[0.18, h - 0.16]]) p.especial("memoria", (q) => q.torno("vidro", [[R - 0.105, a], [R - 0.105, b]], 0, 0, 0, { seg: 48, op: 1 })); p.torno("vidro", [[R - 0.04, 0.16], [R - 0.04, h - 0.14]], 0, 0, 0, { op: 0.16, cor: "#5a5d60", seg: 48 });
    volta(4, (a) => p.cx("liso", 0.02, h - 0.3, 0.02, sin(a + PI / 4) * (R - 0.02), 0.16, cos(a + PI / 4) * (R - 0.02), { r: 0.004, ...G }));
  };
  /* ---------- Quarto do Ultron ---------- */
  PECAS.capsula_recarga_ultron = (p, [w, h, d]) => {
    const R = min(w, d) / 2, zc = 0.06;
    p.torno("metal", [[0, 0], [R + 0.08, 0], [R + 0.1, 0.02], [R + 0.08, 0.1], [R - 0.04, 0.16], [0, 0.16]], 0, 0, zc, { cor: "#3d4046", seg: 64 }); p.torno("liso", [[R - 0.16, 0], [R - 0.14, 0]].reverse(), 0, 0.1625, zc, { ...A.rubro, seg: 72 }); p.torno("liso", [[R - 0.2, 0], [R - 0.1, 0]].reverse(), 0, 0.1615, zc, { ...A.breu, seg: 72 });
    p.torno("metal", [[0, 0], [R - 0.06, 0], [R + 0.06, 0.06], [R + 0.08, 0.2], [R - 0.1, 0.3], [0, 0.32]], 0, h - 0.32, zc, { cor: "#3d4046", seg: 64 }); p.torno("liso", [[R - 0.16, 0], [R - 0.14, 0]], 0, h - 0.322, zc, { ...A.rubro, seg: 72 });
    // espinha e costelas do berço, atrás
    p.ext("metal", [[-0.2, 0], [0.2, 0], [0.26, h * 0.45], [0.16, h - 0.34], [-0.16, h - 0.34], [-0.26, h * 0.45]], 0.16, 0, 0.14, -d / 2 + 0.1, { cor: "#4a4d53", r: 0.02 }); p.cx("liso", 0.02, h - 0.9, 0.006, 0, 0.45, -d / 2 + 0.183, { r: 0, ...A.rubro });
    for (let i = 0; i < 9; i++) p.par((s) => p.cx("liso", 0.12, 0.05, 0.05, s * 0.13, 0.5 + i * 0.24, -d / 2 + 0.2, { r: 0.01, s: 1, ...G, rot: [0, 0, s * 0.35] }));
    // seis braços em arco, com pinças de recarga: o Ultron fica entre eles
    for (const [y, k] of [[0.95, 0.9], [1.6, 1], [2.25, 0.86]]) p.par((s) => {
      p.cil("liso", 0.06, 0.12, s * 0.24, y - 0.06, -d / 2 + 0.16, G); p.tubo("liso", [[s * 0.24, y, -d / 2 + 0.16], [s * 0.66 * k, y + 0.05, -d / 2 + 0.3], [s * 0.76 * k, y + 0.02, 0.0]], 0.032, { ...A.inox, cor: "#7b7e83", suave: 5 }); p.cil("liso", 0.05, 0.1, s * 0.76 * k, y - 0.03, 0.0, G); p.tubo("liso", [[s * 0.76 * k, y + 0.02, 0.0], [s * 0.66 * k, y, 0.2], [s * 0.5 * k, y - 0.02, 0.26]], 0.024, { ...A.inox, cor: "#7b7e83", suave: 4 });
      p.torno("liso", [[0, 0], [0.034, 0], [0.04, 0.02], [0.02, 0.07], [0, 0.07]], s * 0.5 * k, y - 0.02, 0.26, { rot: [0, 0, (s * PI) / 2], ...G }); p.cil("liso", 0.012, 0.004, s * (0.5 * k - 0.071), y - 0.02, 0.26, { rot: [0, 0, PI / 2], ...A.rubro, seg: 12 }); p.tubo("liso", [[s * 0.2, y - 0.1, -d / 2 + 0.14], [s * 0.5 * k, y - 0.12, -d / 2 + 0.24], [s * 0.74 * k, y - 0.06, -0.03]], 0.012, { ...A.borracha, suave: 4 });
    });
  };
  PECAS.trono_baixo = (p, [w, h, d]) => {
    p.cx("liso", w - 0.14, 0.04, d - 0.14, 0, 0, 0, { r: 0, ...A.breu }); p.ext("pedra", [[-w / 2 + 0.03, 0.04], [w / 2 - 0.03, 0.04], [w / 2, 0.18], [w / 2 - 0.05, 0.42], [-w / 2 + 0.05, 0.42], [-w / 2, 0.18]], d - 0.05, 0, 0, 0.02, { r: 0.018, cor: "#3a3b3d" });
    p.par((s) => p.ext("pedra", [[-d / 2 + 0.06, 0.4], [d / 2 - 0.05, 0.4], [d / 2 - 0.12, 0.6], [-d / 2 + 0.1, 0.72]], 0.2, s * (w / 2 - 0.14), 0, 0, { rot: [0, -PI / 2, 0], r: 0.014, cor: "#3a3b3d" }));
    p.em([0, 0.4, -d / 2 + 0.16], [-0.12, 0, 0], () => { p.ext("metal", [[-w * 0.36, 0], [w * 0.36, 0], [w * 0.42, 0.45], [w * 0.22, h - 0.4], [-w * 0.22, h - 0.4], [-w * 0.42, 0.45]], 0.07, 0, 0, 0, { cor: "#6d7075", r: 0.014 }); p.ext("metal", [[-w * 0.22, 0.06], [w * 0.22, 0.06], [w * 0.27, 0.42], [w * 0.13, h - 0.48], [-w * 0.13, h - 0.48], [-w * 0.27, 0.42]], 0.1, 0, 0, 0.012, { cor: "#4a4d53", r: 0.02 }); });
    p.cx("couro", w - 0.44, 0.05, d - 0.38, 0, 0.41, 0.06, { r: 0.022, s: 2, cor: "#1c1b1c" }); p.cx("liso", w - 0.2, 0.005, 0.005, 0, 0.038, d / 2 - 0.05, { r: 0, ...A.rubro });
  };
  PECAS.parede_dados = (p, [w, h, d]) => { p.cx("liso", w - 0.06, h - 0.06, d - 0.05, 0, 0.03, -0.02, { r: 0, ...A.breu }); const n = 5, m = w / n; p.rep(n, m, (x) => { p.cx("liso", m - 0.002, h, 0.02, x, 0, d / 2 - 0.03, { r: 0.0015, ...A.laca }); }); p.tela(w - 0.02, h - 0.02, 0, h / 2, d / 2 - 0.0185, { tipo: "dados" }); };
  /* ---------- JARVIS (azul) e C3PO (dourado) ---------- */
  const nicho = (p, [w, h, d], luz, corpo, dentro) => {
    const e = 0.12; p.cx("liso", w - 0.08, 0.05, d - 0.08, 0, 0, 0, { r: 0, ...A.breu }); p.cx("metal", w, 0.17, d, 0, 0.05, 0, { r: 0.014, s: 1, ...corpo }); p.cx("metal", w, 0.24, d, 0, h - 0.24, 0, { r: 0.014, s: 1, ...corpo });
    p.par((s) => { p.cx("metal", e, h - 0.46, d, s * (w / 2 - e / 2), 0.22, 0, { r: 0.01, s: 1, ...corpo, veio: "y" }); p.cx("liso", 0.008, h - 0.56, 0.008, s * (w / 2 - e - 0.002), 0.27, d / 2 - 0.06, { r: 0, ...luz }); }); p.cx("metal", w - 2 * e, h - 0.46, 0.05, 0, 0.22, -d / 2 + 0.025, { r: 0, ...corpo, veio: "y" });
    p.rep(7, (w - 2 * e) / 7, (x, i) => p.cx("liso", (w - 2 * e) / 7 - 0.02, h - 0.6, 0.03, x, 0.29, -d / 2 + 0.065, { r: 0.008, s: 1, cor: dentro, rug: 0.42, met: 0.8 }));
    const R = min(w - 2 * e, d) / 2 - 0.08; p.cil("liso", R, 0.02, 0, 0.215, 0.02, { cor: "#101113", rug: 0.15, seg: 56 }); p.torno("liso", [[R - 0.05, 0], [R - 0.036, 0]].reverse(), 0, 0.2362, 0.02, { ...luz, seg: 72 }); p.torno("liso", [[R - 0.05, 0], [R - 0.036, 0]], 0, h - 0.242, 0.02, { ...luz, seg: 72 });
  };
  PECAS.nicho_armadura_jarvis = (p, D) => {
    const [w, h, d] = D; nicho(p, D, AZUL, { cor: "#8f949a" }, "#2b2e33");
    // garras: ombros, cintura e tornozelos; a armadura encaixa de costas
    for (const [y, a] of [[1.62, 0.3], [1.12, 0.22], [0.45, 0.2]]) p.par((s) => { p.cx("liso", 0.1, 0.09, 0.09, s * a, y - 0.045, -d / 2 + 0.12, { r: 0.012, s: 1, ...G }); p.tubo("liso", [[s * a, y, -d / 2 + 0.16], [s * (a + 0.1), y, -d / 2 + 0.3], [s * (a + 0.05), y, -d / 2 + 0.42]], 0.018, { ...A.inox, suave: 4 }); p.cil("liso", 0.024, 0.02, s * (a + 0.05), y - 0.01, -d / 2 + 0.42, { ...A.borracha, seg: 14 }); });
    p.cil("liso", 0.07, 0.03, 0, 1.32, -d / 2 + 0.1, { rot: [PI / 2, 0, 0], ...G }); p.cil("liso", 0.045, 0.004, 0, 1.32, -d / 2 + 0.131, { rot: [PI / 2, 0, 0], ...AZUL });
  };
  PECAS.nicho_recarga_dourado = (p, D) => {
    const [, h, d] = D; nicho(p, D, AMBAR, OURO, "#5d4826");
    for (const y of [1.0, 1.25, 1.5]) p.par((s) => { p.cil("liso", 0.026, 0.05, s * 0.07, y, -d / 2 + 0.08, { rot: [PI / 2, 0, 0], ...OURO, seg: 18 }); p.cil("liso", 0.012, 0.012, s * 0.07, y, -d / 2 + 0.13, { rot: [PI / 2, 0, 0], ...AMBAR, seg: 12 }); }); p.cx("liso", 0.26, 0.72, 0.02, 0, 0.9, -d / 2 + 0.088, { r: 0.008, s: 1, ...G });
    p.par((s) => p.tubo("liso", [[s * 0.1, 1.7, -d / 2 + 0.09], [s * 0.18, 1.95, -d / 2 + 0.14], [s * 0.12, h - 0.26, -d / 2 + 0.12]], 0.012, { ...OURO, suave: 4 }));
  };
  PECAS.mesa_maquetes = (p, [w, h, d]) => {
    const H = 0.62, e = 0.05; p.cx("liso", w - 0.16, 0.07, d - 0.16, 0, 0, 0, { r: 0, ...A.breu }); p.cx("nogueira", w - 0.06, H - 0.07, d - 0.06, 0, 0.07, 0, { r: 0.004, cor: "#43302a" });
    p.par((s) => p.rep(3, (w - 0.08) / 3, (x) => { for (let i = 0; i < 6; i++) { const hh = (H - 0.09) / 6; p.cx("nogueira", (w - 0.08) / 3 - 0.006, hh - 0.004, 0.02, x, 0.08 + i * hh, s * (d / 2 - 0.022), { r: 0.0025, veio: "x", tom: 0.07 }); p.cx("liso", 0.1, 0.012, 0.012, x, 0.08 + i * hh + hh * 0.45, s * (d / 2 - 0.008), { r: 0.003, ...OURO }); } })); p.cx("nogueira", w, e, d, 0, H, 0, { r: 0.005 });
    // maquete em corte: penhasco em curvas de nível, anéis brancos dos andares, torres e o fio dourado subindo
    const y = H + e, gesso = { cor: "#e6e2da", rug: 0.75 }; p.cx("carvalho", w - 0.5, 0.02, d - 0.3, 0, y, 0, { r: 0.003 }); const k = 0.0165, a0 = -2.05, a1 = 2.05;
    for (let i = 0; i < 4; i++) p.torno("liso", [[0, 0], [0.58 - i * 0.045, 0], [0.58 - i * 0.045, 0.014], [0, 0.014]], 0, y + 0.02 + i * 0.014, 0, { cor: "#b7ae9f", rug: 0.9, seg: 40 });
    const yy = y + 0.076; p.em([0, y, 0], null, () => p.em([0, -y, 0], null, () => { [18.6, 19, 17.4, 16.6, 15.4].forEach((R, i) => { const Y = yy + i * 0.052, anel = (r0, r1, hh, yb, o) => p.torno("liso", [[r0, 0], [r1, 0], [r1, hh], [r0, hh], [r0, 0]], 0, yb, 0, { ini: a0 + PI, arco: a1 - a0, seg: 72, ...gesso, ...o }); anel(8 * k, R * k, 0.007, Y); if (i < 4) { anel(10.6 * k, 10.75 * k, 0.045, Y + 0.007); p.torno("vidro", [[R * k - 0.012, 0.007], [R * k - 0.012, 0.052]], 0, Y, 0, { ini: a0 + PI, arco: a1 - a0, op: 0.3, cor: "#a9bcc0", seg: 72 }); for (let q = -3; q <= 3; q++) { const t = PI + q * 0.55; p.em([sin(t) * 14 * k, Y + 0.007, cos(t) * 14 * k], [0, t, 0], () => p.cx("liso", 0.0025, 0.043, 6.6 * k, 0, 0, 0, { r: 0, ...gesso })); } } });
    p.par((s) => p.cx("liso", 0.07, 0.36, 0.07, s * 0.128, yy - 0.02, -0.235, { r: 0.003, ...gesso, cor: "#8f8a82" })); const f = []; for (let i = 0; i <= 60; i++) { const t = (i / 60) * 2 * PI * 1.6; f.push([sin(t) * 7.4 * k, yy + 0.008 + (i / 60) * 0.21, cos(t) * 7.4 * k]); } p.tubo("liso", f, 0.0035, { ...OURO, seg: 6 }); p.torno("liso", [[0, 0], [0.026, 0.01], [0.036, 0.036], [0.026, 0.062], [0, 0.072]], 0, yy + 0.09, 0, { cor: "#b88a3a", luz: 1.2, seg: 24 }); }), [1.45, 1.45, 1.45]);
    if (!p.lod) { O.em(p, "copoLapis", w / 2 - 0.14, y, d / 2 - 0.16); O.em(p, "papeis", -w / 2 + 0.16, y, 0.2, 0.05); O.em(p, "amostras", w / 2 - 0.18, y, -0.3, -0.4); }
  };
  PECAS.refletor_difusor = (p, [w, h]) => { volta(3, (a) => { p.tubo("liso", [[0, 0.5, 0], [sin(a) * 0.36, 0.04, cos(a) * 0.36]], 0.01, G); p.cil("liso", 0.016, 0.03, sin(a) * 0.36, 0, cos(a) * 0.36, { ...A.borracha, seg: 10 }); }); p.cil("liso", 0.014, h - 0.7, 0, 0.12, 0, { ...A.inox, cor: "#6d7075" }); p.cil("liso", 0.024, 0.06, 0, 0.9, 0, A.fosco); p.em([0, h - 1.22, 0.04], [0.08, 0, 0], () => { p.cx("liso", w, 1.2, 0.05, 0, 0, 0, { r: 0.012, s: 1, ...A.fosco }); p.cx("tecido", w - 0.05, 1.15, 0.03, 0, 0.025, 0.026, { r: 0.012, s: 1, bojo: 0.01, cor: "#e9e4d9" }); p.cx("liso", w - 0.12, 1.08, 0.002, 0, 0.06, 0.0505, { r: 0, cor: "#fff3e2", luz: 1.8 }); p.cx("liso", 0.2, 0.2, 0.1, 0, 0.5, -0.07, { r: 0.016, s: 1, ...A.fosco }); }); };

  /* ---------- Cortinas: arco na fachada, por dentro do vidro ---------- */
  raiz.Mobilia._.cortina = (p, c) => {
    const t0 = (c.t0 * PI) / 180, t1 = (c.t1 * PI) / 180, R = c.r - 0.06, h = c.h, faixa = (a, b, y0, y1, onda, passo, mat, o) => {
      const L = (b - a) * R, n = max(6, round(L / passo)), V = [], I = [];
      for (const s of [1, -1]) { const k = V.length; for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n, f = onda ? sin((i / n) * L * onda.f) : 0, g = onda ? cos((i / n) * L * onda.f) * onda.a * onda.f : 0, r = R + f * (onda ? onda.a : 0); const N = [-sin(t) + g * cos(t) * 0.9, 0, -cos(t) - g * sin(t) * 0.9], l = hypot(...N); for (const y of [y0, y1]) V.push([sin(t) * r, y, cos(t) * r, (s * N[0]) / l, 0, (s * N[2]) / l, i * passo * (onda ? 1.5 : 1), y]); } for (let i = 0; i < n; i++) { const q = k + i * 2; s > 0 ? I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3) : I.push(q, q + 2, q + 1, q + 2, q + 3, q + 1); } }
      p.por(mat, V, I, o);
    };
    const n = max(1, round(((t1 - t0) * R) / 2.4)), trilho = (y, e, o) => p.torno("liso", [[R - e, 0], [R + e, 0], [R + e, 0.04], [R - e, 0.04], [R - e, 0]], 0, y, 0, { ini: t0, arco: t1 - t0, seg: 200, ...o });
    if (c.tipo === "tela_solar") for (let i = 0; i < n; i++) { // rolos em alturas um pouco diferentes: alguém os usa
      const a = t0 + ((t1 - t0) * i) / n + 0.0015, b = t0 + ((t1 - t0) * (i + 1)) / n - 0.0015, y = h - h * (0.16 + ((i * 7) % 3) * 0.035); p.tubo("liso", [[sin(a) * R, h - 0.07, cos(a) * R], [sin(b) * R, h - 0.07, cos(b) * R]], 0.032, { ...G }); faixa(a, b, y, h - 0.07, null, 0.5, "vidro", { cor: "#8f8a80", op: 0.72, rug: 0.8 }); p.tubo("liso", [[sin(a) * R, y, cos(a) * R], [sin(b) * R, y, cos(b) * R]], 0.009, G);
    } else {
      const m = (t1 - t0) * (c.tipo === "cortina_blackout" ? 0.12 : 0.15), k = { cor: c.tipo === "cortina_blackout" ? "#3d3b3a" : "#cfc7b8" }, on = { a: 0.055, f: 2 * PI * 7.5 }; trilho(h - 0.05, 0.02, G); faixa(t0, t0 + m, 0.015, h - 0.045, on, p.lod ? 0.05 : 0.014, "tecido", k); faixa(t1 - m, t1, 0.015, h - 0.045, on, p.lod ? 0.05 : 0.014, "tecido", k);
    }
  };
})(window);
/* Montagem: lê a planta, junta tudo por material e repete o catálogo em instâncias. */
(function (raiz) {
  "use strict";
  const M = raiz.Mobilia, { PECAS, Forma, O, A, sorte, vidaMesa, neutra, materiais, cortina } = M._;
  const { PI, max, min, abs, round, hypot, sin, cos } = Math;

  // Peças que a Tecnologia desenha sozinha: aqui só entram na lista mob.tecnologia.
  const DELA = new Set(["projetor_planeta", "console_ultron", "trono_ultron", "emissor_jarvis", "fila_racks", "mesa_holografica", "mapa_holografico", "palco_holografico", "braco_robo", "holograma_jarvis", "posto_ultron"]);
  // Peças com corpo meu e luz dela: entram nas duas.
  const DUAS = new Set(["parede_telas", "painel_entregas", "docas_drones", "pista_drones", "tribuna_ultron", "console_comando", "painel_ultron", "parede_dados", "tela_linha_do_tempo", "painel_juiz", "coluna_memoria", "capsula_recarga_ultron", "nicho_armadura_jarvis", "nicho_recarga_dourado"]);
  const MESAS = new Set(["kleos", "clareza", "futuros", "estudio", "sala_jarvis"]);
  // Correção de frente dos modelos do catálogo, em graus (vazio = já olha para +z).
  const GIRO = (M._.GIRO = {});
  // Cor pedida pela planta sobre o couro caramelo do catálogo (multiplica a textura, linear).
  const TINTA = { "couro preto": [0.12, 0.17, 0.26], "couro tabaco": [0.5, 0.46, 0.42] };
  const teto = { alto: 80000, baixo: 26000 }; // triângulos por modelo repetido em um nível

  const pausa = () => new Promise((r) => setTimeout(r));

  /* Objetos sobre móveis que não são mesa de equipe. p já está na origem do móvel. */
  const SOBRE = {
    mesa_executiva: (p, [w, h, d]) => { O.em(p, "luminaria", w / 2 - 0.2, h, -d / 2 + 0.2, -0.9, { acab: A.latao }); O.em(p, "livros", w / 2 - 0.55, h, -d / 2 + 0.2, 0.2, { n: 3 }); O.em(p, "abertoCaderno", 0.62, h, 0.22, -0.12); O.em(p, "caneca", 0.36, h, -0.05, 2, { cor: "#26282b" }); O.em(p, "relogioMesa", -0.05, h, -d / 2 + 0.16); O.em(p, "planta", -w / 2 + 0.17, h, -d / 2 + 0.18, 0, { k: 1.25 }); O.em(p, "bandeja", -w / 2 + 0.24, h, 0.24, 0.1); },
    mesa_doutor: (p, [w, h, d]) => p.em([0, 0, 0], [0, PI, 0], () => { O.em(p, "luminaria", w / 2 - 0.18, h, -d / 2 + 0.2, -0.9); O.em(p, "livros", -w / 2 + 0.22, h, -d / 2 + 0.24, 0.1, { n: 5 }); O.em(p, "abertoCaderno", 0.0, h, 0.3, 0.1); O.em(p, "oculos", 0.0, h + 0.012, 0.13, 0.5); p.em([-w / 2 + 0.3, h, 0.25], null, () => O.caneca(p, { cor: "#4b5a52" }), [1.4, 1.4, 1.4]); O.em(p, "papeis", w / 2 - 0.3, h, 0.22, -0.2); O.em(p, "planta", -w / 2 + 0.55, h, -d / 2 + 0.16, 0, { k: 1.2 }); O.em(p, "copoLapis", 0.05, h, -d / 2 + 0.16); }),
    mesa_alta: (p, [w, h], i) => { O.em(p, "papeis", -w * 0.28, h, 0.05, 0.1); O.em(p, "caneca", -w * 0.1, h, -0.2, 1); O.em(p, "tablet", w * 0.12, h, 0.12, -0.15); O.em(p, "notas", w * 0.26, h, -0.08, 0.3); O.em(p, "garrafa", w * 0.36, h, 0.16); O.em(p, "maquete", w * 0.02, h, -0.2, 0.2); },
    aparador_baixo: (p, [w, h]) => { O.em(p, "livros", w * 0.33, h, 0, 0.1, { n: 4 }); O.em(p, "planta", w * 0.12, h, 0.02, 0, { k: 1.5, n: 24 }); O.em(p, "bandeja", -w * 0.38, h, 0.04, 0.1); },
    mesa_centro_redonda: (p, [, h]) => { O.em(p, "livros", -0.18, h, -0.08, 0.35, { n: 3 }); O.em(p, "planta", 0.2, h, -0.14, 0, { k: 1.4, n: 22 }); O.em(p, "bandeja", 0.12, h, 0.22, -0.3); },
    mesa_centro_retangular: (p, [, h, d]) => { O.em(p, "livros", 0, h, -d * 0.26, 0.2, { n: 3 }); O.em(p, "planta", 0.02, h, 0.05, 0, { k: 1.3, n: 20 }); O.em(p, "bandeja", 0, h, d * 0.3, PI / 2); },
    mesa_centro_pedra: (p, [w, h]) => { O.em(p, "livros", -w * 0.3, h, 0.08, 0.3, { n: 3 }); O.em(p, "planta", w * 0.02, h, -0.12, 0, { k: 1.6, n: 24 }); O.em(p, "bandeja", w * 0.28, h, 0.1, -0.2); },
    console_comando: (p, [, h], i) => { O.em(p, "caneca", i % 2 ? 0.62 : -0.62, h, 0.12, 1); if (i % 2) O.em(p, "caderno", -0.72, h - 0.0, 0.14, 0.35); else O.em(p, "fones", 0.7, h, 0.05, -0.4); },
    criado_mudo: () => {},
  };

  M.criar = async function (T, o = {}) {
    const planta = o.planta, base = o.base ?? "recursos/", dizer = o.progresso || (() => {});
    const Kit = raiz.Kit || {}, carregador = o.carregador || (Kit.GLTFLoader && new Kit.GLTFLoader().setMeshoptDecoder(Kit.MeshoptDecoder));
    const mat = materiais(T, base, o.materiais), catalogo = {}, modelos = {};
    const mob = { group: new T.Group(), niveis: {}, tecnologia: [], telas: [], capsulas: [], faltando: [], instancias: [], falhas: [], materiais: mat.mats };
    mob.group.name = "mobilia";
    const yN = (planta.meta && planta.meta.niveis_y) || {}, estado = {};
    const tempo = { value: 0 };
    // Coluna de memória: pontos vermelhos que sobem devagar pelo vidro preto.
    const memoria = new T.ShaderMaterial({
      uniforms: { uT: tempo, uLuz: mat.u.uLuz }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: "varying vec2 q;void main(){q=vec2(atan(position.x,position.z)/6.2832+.5,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 q;uniform float uT,uLuz;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}void main(){float c=floor(q.x*44.),v=.05+.16*h(vec2(c,1.));float y=q.y*26.-uT*v*26.;vec2 i=vec2(c,floor(y));float a=step(.72,h(i));vec2 d=vec2(fract(q.x*44.)-.5,fract(y)-.5);float s=smoothstep(.3,.12,length(d));float b=.35+.65*h(i+7.);gl_FragColor=vec4(vec3(1.,.016,.026)*s*a*b*3.4*uLuz,1.);}",
    });
    let simplifica = null;
    if (Kit.MeshoptSimplifier) { try { await Kit.MeshoptSimplifier.ready; simplifica = Kit.MeshoptSimplifier; } catch (e) { mob.falhas.push("simplificador: " + e.message); } }
    try { for (const m of (await (await fetch(base + "moveis/catalogo.json")).json()).modelos) catalogo[m.nome] = m; } catch (e) { mob.falhas.push("catalogo: " + e.message); }

    // ---- Modelo do catálogo: junta por material, em float, já na posição de repouso ----
    const modelo = (nome) => modelos[nome] || (modelos[nome] = (async () => {
      const espelho = nome.endsWith("~"), puro = nome.replace("~", ""), info = catalogo[puro];
      if (!info || !carregador) return null;
      let g;
      try { g = await carregador.loadAsync(base + "moveis/" + info.arquivo); } catch (e) { mob.falhas.push(puro + ": " + e.message); return null; }
      g.scene.updateMatrixWorld(true);
      const R = new T.Matrix4().makeRotationY(((GIRO[puro] || 0) * PI) / 180);
      if (espelho) R.premultiply(new T.Matrix4().makeScale(-1, 1, 1));
      const partes = new Map(), forma = new Forma(T);
      g.scene.traverse((q) => {
        if (!q.isMesh) return;
        const G = q.geometry, a = G.attributes, n = a.position.count, W = R.clone().multiply(q.matrixWorld), N = new T.Matrix3().getNormalMatrix(W), v = new T.Vector3();
        const P = new Float32Array(n * 3), Q = new Float32Array(n * 3), U = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(a.position, i).applyMatrix4(W).toArray(P, i * 3);
          if (a.normal) v.fromBufferAttribute(a.normal, i).applyMatrix3(N).normalize().toArray(Q, i * 3);
          if (a.uv) { U[i * 2] = a.uv.getX(i); U[i * 2 + 1] = a.uv.getY(i); }
        }
        const I = G.index ? Array.from(G.index.array) : Array.from({ length: n }, (_, i) => i), m = q.material;
        if (W.determinant() < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
        const tela = /tela|screen/i.test(q.name || "");
        if (tela) { const c = new T.Box3().setFromArray(P); (mob._telasCat = mob._telasCat || {})[nome] = c; }
        // Carro: grafite com couro tabaco. Vermelho na casa é só o sinal do Ultron.
        if (/^carro_/.test(nome)) for (const [e, c, g, t] of [[/Paint 1/, "#5d646b", 0.28, 0.55], [/Paint 2/, "#15171a", 0.3, 0.5], [/Interior 3/, "#5b3a22"], [/^Brake$/, "#8c9095", 0.3, 0.8], [/Glass/, "#1b2226"], [/Rim2|Mirror/, "#7d8186", 0.25, 0.9]]) if (e.test(m.name)) { m.color.set(c); if (g) (m.roughness = g), (m.metalness = t); }
        if (!m.map && !m.normalMap && !m.roughnessMap) {
          // parte sem textura vira o meu material por vértice: não custa desenho a mais
          const c = "#" + m.color.getHexString(T.SRGBColorSpace), vid = m.transparent && m.opacity < 0.95, V = [];
          for (let i = 0; i < n; i++) V.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2], 0, 0]);
          const em = m.emissive && !m.emissiveMap ? max(m.emissive.r, m.emissive.g, m.emissive.b) * (m.emissiveIntensity || 1) : 0;
          forma.por(vid ? "vidro" : "liso", V, I, { cor: em > 0.05 && !tela ? "#" + m.emissive.getHexString(T.SRGBColorSpace) : c, rug: m.roughness, met: m.metalness, op: vid ? m.opacity : 1, luz: em > 0.05 && !tela ? min(4, em * 2) : 0 });
          return;
        }
        const k = m.name + m.uuid;
        const L = partes.get(k) || { m, P: [], Q: [], U: [], I: [], n: 0 };
        L.P.push(P); L.Q.push(Q); L.U.push(U);
        for (const i of I) L.I.push(i + L.n);
        L.n += n;
        partes.set(k, L);
      });
      const junta = (l, k) => { const r = new Float32Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
      const P = [...partes.values()].map((L) => {
        const m = L.m;
        m.aoMap = null;
        for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
        if (m.transparent && !/vidro|glass|crystal/i.test(m.name) && m.map) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; }
        m.name = m.name || puro;
        return { m, pos: junta(L.P), nor: junta(L.Q), uv: junta(L.U), ind: new Uint32Array(L.I) };
      });
      return { nome, partes: P, forma, tris: P.reduce((s, x) => s + x.ind.length / 3, 0), dim: info.dimensoes_m, usos: new Set() };
    })());
    const reduz = (x, alvoTri, erro) => {
      const alvo = max(60, round(alvoTri)) * 3;
      if (!simplifica || x.ind.length <= alvo * 1.08) return x.ind;
      return simplifica.simplify(x.ind, x.pos, 3, alvo, erro)[0];
    };

    // ---- Peça própria: aplica a função e devolve a forma local ----
    const fazer = (m, lod, sem, extra) => {
      const p = new Forma(T, lod);
      p.rnd = sorte(sem);
      let f = PECAS[m.peca];
      if (!f) { f = neutra; if (!lod && !mob.faltando.some((x) => x.peca === m.peca)) mob.faltando.push({ peca: m.peca, dim: m.dim, comodo: m.comodo }); }
      f(p, m.dim, m.i || 0, m);
      if (extra) extra(p);
      return p;
    };
    const matriz = (m, esc) => new T.Matrix4().compose(new T.Vector3(m.x, m.y || 0, m.z), new T.Quaternion().setFromEuler(new T.Euler(0, ((m.yaw || 0) * PI) / 180, 0)), new T.Vector3(...(esc || [1, 1, 1])));

    // ---- Leitura da planta ----
    const itens = {}, conta = {};
    let slot = 0;
    for (const nivel in planta.niveis) {
      const L = (itens[nivel] = []);
      for (const c of planta.niveis[nivel].comodos)
        (c.moveis || []).forEach((q, ordem) => {
          const m = { ...q, dim: q.dim || (catalogo[q.peca] || {}).dimensoes_m || [0.6, 0.6, 0.6], nivel, comodo: c.id, ordem, sala: c, malhas: [] };
          m.i = conta[c.id + q.peca] = (conta[c.id + q.peca] ?? -1) + 1;
          if (DELA.has(q.peca) || DUAS.has(q.peca)) mob.tecnologia.push({ peca: q.peca, x: q.x, y: q.y, z: q.z, yaw: q.yaw, nivel, comodo: c.id, dim: m.dim, corpo: DUAS.has(q.peca) });
          mob.instancias.push(m);
          if (!DELA.has(q.peca)) L.push(m);
          else m.tecnologia = true;
          if (q.peca === "capsula_armadura") m.slot = slot++;
        });
    }

    // Junta as peças próprias de um nível em uma forma por material. lod 0 = perto, 1 = longe.
    const montarProprias = async (nivel, lod, registrar) => {
      const F = new Forma(T, lod), grupos = new Map(), id = new T.Matrix4();
      for (const m of itens[nivel]) {
        const proprio = m.peca in PECAS && PECAS[m.peca];
        if (!proprio && catalogo[m.peca] && (await modelo(m.peca))) continue;
        const sem = round(m.x * 97 + m.z * 31 + m.ordem * 7) + 1000, W = matriz(m);
        const mesa = m.peca === "mesa_trabalho" && MESAS.has(m.comodo);
        const vida = lod ? null : (p) => { if (mesa) vidaMesa(p, m.dim, m.comodo, m.i); };
        // peças iguais (sem objetos sorteados em cima) saem de um molde só
        const molde = /^(notebook|monitor_32|capsula_armadura|poltrona_cinema|console_comando|condensadora|mesa_redonda|disco_pouso)$/.test(m.peca) ? m.peca + m.dim : null;
        let f = molde && grupos.get(molde);
        if (!f) { f = fazer(m, lod, sem, vida); if (molde) grupos.set(molde, f); }
        const t0 = F.telas.length, e0 = F.especiais.length;
        F.anexar(f, W);
        if (registrar) {
          for (const t of F.telas.slice(t0)) t.de = m;
          for (const e of F.especiais.slice(e0)) e.de = m;
        } else F.especiais.length = e0;
      }
      for (const c of planta.niveis[nivel].comodos) for (const q of c.cortinas || []) if (q.r) cortina(F, q);
      if (!lod) {
        // Vida sobre os outros móveis, tapetes sob mesas de centro, lugares postos na reunião
        for (const m of itens[nivel]) {
          const p = new Forma(T, 0);
          p.rnd = sorte(round(m.x * 53 + m.z * 71) + 9);
          if (SOBRE[m.peca]) SOBRE[m.peca](p, m.dim, m.i);
          if (m.peca === "mesa_reuniao") {
            const a = (m.yaw * PI) / 180;
            for (const c of m.sala.moveis) {
              if (!/^cadeira/.test(c.peca)) continue;
              const dx = c.x - m.x, dz = c.z - m.z, x = dx * cos(a) - dz * sin(a), z = dx * sin(a) + dz * cos(a);
              const qx = max(-m.dim[0] / 2 + 0.24, min(m.dim[0] / 2 - 0.24, x)), qz = max(-m.dim[2] / 2 + 0.24, min(m.dim[2] / 2 - 0.24, z));
              if (hypot(x - qx, z - qz) > 0.9) continue;
              const y = Math.atan2(x - qx, z - qz), t = p.rnd();
              p.em([qx, m.dim[1], qz], [0, y, 0], () => { if (t < 0.35) O.em(p, "tablet", 0, 0, 0, p.rnd.entre(-0.1, 0.1)); else if (t < 0.7) O.em(p, "abertoCaderno", 0, 0, 0, p.rnd.entre(-0.1, 0.1)); else O.em(p, "caderno", 0, 0, 0, p.rnd.entre(-0.2, 0.2)); O.em(p, t < 0.5 ? "garrafa" : "caneca", 0.27, 0, -0.06, 1); });
            }
            O.em(p, "planta", 0, m.dim[1], 0, 0, { k: 1.7, n: 26 });
          }
          if (m.peca === "escrivaninha_nogueira") {
            const n = m.sala.moveis.find((q) => q.peca === "notebook" && hypot(q.x - m.x, q.z - m.z) < 0.7), y = n ? n.y : m.dim[1], r = p.rnd, s = m.i % 2 ? 1 : -1;
            O.em(p, "luminaria", s * 0.5, y, -0.1, -s * 0.8); O.em(p, r.um(["caderno", "tablet"]), -s * 0.42, y, 0.06, r.entre(-0.2, 0.2)); O.em(p, r.um(["caneca", "planta", "copoLapis"]), -s * 0.52, y, -0.14, 0);
          }
          if (p.tris) F.anexar(p, matriz(m));
        }
      }
      return F;
    };

    const geoDe = (B) => {
      const g = new T.BufferGeometry(), n = B.p.length / 3, N = new Int8Array(n * 4), C = new Uint8Array(n * 4), R = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { N[i * 4 + k] = round(B.n[i * 3 + k] * 127); C[i * 4 + k] = round(min(1, B.c[i * 4 + k]) ** (1 / 2.2) * 255); R[i * 4 + k] = round(min(1, max(0, B.r[i * 3 + k])) * 255); }
        C[i * 4 + 3] = round(B.c[i * 4 + 3] * 255);
      }
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(B.p), 3));
      g.setAttribute("normal", new T.BufferAttribute(N, 4, true));
      g.setAttribute("uv", new T.BufferAttribute(new Float32Array(B.u), 2));
      g.setAttribute("color", new T.BufferAttribute(C, 4, true));
      g.setAttribute("rm", new T.BufferAttribute(R, 4, true));
      g.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(B.i), 1) : new T.BufferAttribute(new Uint16Array(B.i), 1));
      return g;
    };
    // Corta os triângulos na cota de 2,40 m, como a casa: embaixo vai para "piso", em cima para "alto".
    const CORTE = 2.4;
    const corta = (B) => {
      const lados = [[], []], P = B.p, meio = (a, b) => {
        const t = (CORTE - P[a * 3 + 1]) / (P[b * 3 + 1] - P[a * 3 + 1]), n = P.length / 3;
        for (const [k, w] of [["p", 3], ["n", 3], ["u", 2], ["c", 4], ["r", 3]]) for (let i = 0; i < w; i++) B[k].push(B[k][a * w + i] + (B[k][b * w + i] - B[k][a * w + i]) * t);
        P[n * 3 + 1] = CORTE;
        return n;
      };
      for (let i = 0; i < B.i.length; i += 3) {
        const v = [B.i[i], B.i[i + 1], B.i[i + 2]], s = v.map((q) => P[q * 3 + 1] - CORTE);
        if (max(...s) <= 1e-4) { lados[0].push(...v); continue; }
        if (min(...s) >= -1e-4) { lados[1].push(...v); continue; }
        const d = s.map((x) => x > 0), k = d[0] === d[1] ? 2 : d[0] === d[2] ? 1 : 0, a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], x = meio(a, b), y = meio(a, c), so = d[k] ? 1 : 0;
        lados[so].push(a, x, y);
        lados[1 - so].push(x, b, c, x, c, y);
      }
      return lados.map((I) => {
        if (I.length === B.i.length && B.i.length) return { ...B, i: I };
        const m = new Map(), R = { p: [], n: [], u: [], c: [], r: [], i: [] };
        for (const q of I) { let n = m.get(q); if (n == null) { m.set(q, (n = m.size)); for (const [k, w] of [["p", 3], ["n", 3], ["u", 2], ["c", 4], ["r", 3]]) for (let i = 0; i < w; i++) R[k].push(B[k][q * w + i]); } R.i.push(n); }
        return R;
      });
    };
    const malhasDe = (F, g, nome) => Object.keys(F.b).flatMap((k) => corta(F.b[k]).map((B, i) => ({ B, k, onde: i ? "alto" : "piso" }))).filter((q) => q.B.i.length).map(({ B, k, onde }) => {
      const q = new T.Mesh(geoDe(B), mat.mats[k]);
      q.name = nome + k + "_" + onde;
      q.castShadow = q.receiveShadow = k !== "vidro";
      if (k === "vidro") q.renderOrder = 2;
      g[onde].add(q);
      return q;
    });

    // ---- Um nível inteiro ----
    const carregar = async (nivel) => {
      if (estado[nivel]) return mob.niveis[nivel];
      const g = { grupo: new T.Group(), piso: new T.Group(), alto: new T.Group() }, E = (estado[nivel] = { alto: [], baixo: null, inst: [], esp: [], modo: "alto" });
      g.grupo.name = "mobilia_" + nivel;
      for (const k of ["piso", "alto"]) { g[k].name = "mobilia_" + k + "_" + nivel; g[k].position.y = yN[nivel] ?? planta.niveis[nivel].y ?? 0; g.grupo.add(g[k]); }
      await Promise.all([...new Set(itens[nivel].filter((m) => !PECAS[m.peca] && catalogo[m.peca]).map((m) => m.peca))].map(modelo));
      const F = await montarProprias(nivel, 0, true);
      await pausa();
      // instâncias do catálogo: móveis da planta e plantas pedidas pelas peças
      const pilha = new Map(), poe = (nome, w, m) => { const l = pilha.get(nome) || []; l.push({ w, m }); pilha.set(nome, l); };
      for (const m of itens[nivel]) {
        if (PECAS[m.peca] || !catalogo[m.peca]) continue;
        const D = catalogo[m.peca].dimensoes_m, e = m.escala ? (Array.isArray(m.escala) ? m.escala : [m.escala, m.escala, m.escala]) : m.dim.map((v, i) => (abs(v / D[i] - 1) < 0.02 ? 1 : v / D[i]));
        const alto = (m.y || 0) >= 1.5;
        poe((alto ? "^" : "") + m.peca + (m.espelho_x ? "~" : ""), matriz(m, e), m);
        // cabo do pendente até o forro
        const topo = (m.y || 0) + m.dim[1], teto = Math.min(m.sala.pe_direito || 0, 9.9);
        if (alto && /^pendente/.test(m.peca) && teto - topo > 0.04) { F.tubo("liso", [[m.x, topo - 0.03, m.z], [m.x, teto, m.z]], 0.0028, { ...A.fosco, seg: 6 }); F.cil("liso", 0.05, 0.025, m.x, teto - 0.025, m.z, A.grafite); }
      }
      for (const q of F.glbs) poe((q.m.elements[13] > CORTE ? "^" : "") + q.nome, q.m, null);
      for (const [chave, l] of pilha) {
        const nome = chave.replace("^", ""), onde = chave[0] === "^" ? "alto" : "piso";
        const K = await modelo(nome);
        if (!K) continue;
        K.usos.add(nivel);
        if (K.forma.tris) for (const { w } of l) F.anexar(K.forma, w);
        for (const x of K.partes) {
          const f = x.ind.length / 3 / K.tris, qa = min(K.tris, /cadeira|banqueta|poltrona/.test(nome) ? 10000 : 1e9, (teto.alto * (/calathea|samambaia/.test(nome) ? 0.35 : 1)) / l.length), qb = min(K.tris * 0.5, max(350, teto.baixo / l.length));
          const cria = (ind) => { const G = new T.BufferGeometry(); for (const [k, v, s] of [["position", x.pos, 3], ["normal", x.nor, 3], ["uv", x.uv, 2]]) G.setAttribute(k, x["a" + k] || (x["a" + k] = new T.BufferAttribute(v, s))); G.setIndex(new T.BufferAttribute(ind, 1)); return G; };
          const G = cria(reduz(x, qa * f, /calathea|samambaia/.test(nome) ? 0.06 : 0.012)), q = new T.InstancedMesh(G, x.m, l.length);
          const tinge = l.some(({ m }) => m && TINTA[m.cor]);
          l.forEach(({ w, m }, i) => { q.setMatrixAt(i, w); if (tinge) q.setColorAt(i, new T.Color(...((m && TINTA[m.cor]) || [1, 1, 1]))); if (m) m.malhas.push({ malha: q, indice: i }); });
          q.instanceMatrix.needsUpdate = true;
          q.name = "catalogo_" + nome;
          q.castShadow = q.receiveShadow = true;
          if (x.m.transparent) (q.castShadow = false), (q.renderOrder = 1);
          q.computeBoundingSphere();
          q.userData = { peca: nome, comodos: l.map(({ m }) => m && m.comodo) };
          g[onde].add(q);
          E.inst.push({ q, alto: G, baixo: null, fazBaixo: () => cria(reduz(x, qb * f, 0.08)) });
        }
        await pausa();
      }
      E.alto = malhasDe(F, g, "");
      for (const s of F.especiais) {
        const K = Object.keys(s.forma.b)[0], q = new T.Mesh(geoDe(s.forma.b[K]), s.tipo === "memoria" ? memoria : mat.mats[K]);
        q.matrix.copy(s.m); q.matrix.decompose(q.position, q.quaternion, q.scale);
        q.name = "vidro_" + s.tipo; q.renderOrder = 2;
        q.userData = { peca: s.de.peca, comodo: s.de.comodo };
        if (s.tipo === "capsula") {
          q.userData.armourSlot = s.de.slot;
          mob.capsulas[s.de.slot] = { slot: s.de.slot, vidro: q, nivel, comodo: s.de.comodo, x: s.de.x, y: (s.de.y || 0) + 0.244, z: s.de.z, yaw: s.de.yaw, alturaLivre: s.de.dim[1] - 0.45, raioLivre: s.de.dim[0] / 2 - 0.14 };
        }
        s.de.malhas.push({ malha: q });
        q.geometry.computeBoundingBox();
        g[q.geometry.boundingBox.min.y >= CORTE - 0.01 ? "alto" : "piso"].add(q);
        E.esp.push(q);
      }
      // telas: âncoras invisíveis (não custam desenho; o raio do ponteiro ainda as acha)
      const plano = (mob._plano = mob._plano || new T.PlaneGeometry(1, 1)), ancora = (mob._ancora = mob._ancora || new T.MeshStandardMaterial({ color: "#050506", roughness: 0.3 }));
      for (const t of F.telas) {
        const q = new T.Mesh(plano, ancora), v = new T.Vector3(), r = new T.Quaternion(), e = new T.Vector3();
        t.m.decompose(v, r, e);
        const u = new T.Euler().setFromQuaternion(r, "YXZ"), L = t.de.sala.lugares || [];
        let lugar = null, melhor = 1.5;
        L.forEach((l, i) => { const D = hypot(l.x - t.de.x, l.z - t.de.z); if (l.modo === "mesa" && D < melhor) (melhor = D), (lugar = i); });
        q.position.copy(v); q.quaternion.copy(r); q.scale.set(t.w, t.h, 1); q.visible = false;
        q.name = "tela_" + t.tipo;
        const onde = v.y > CORTE ? "alto" : "piso";
        q.userData.tela = { comodo: t.de.comodo, lugar, tipo: t.tipo, nivel, peca: t.de.peca };
        g[onde].add(q);
        const reg = { pos: v.toArray(), yaw: u.y, incl: u.x, w: t.w, h: t.h, nivel, comodo: t.de.comodo, lugar, tipo: t.tipo, onde, malha: q };
        mob.telas.push(reg);
        t.de.malhas.push({ malha: q });
      }
      g.grupo.updateMatrixWorld(true);
      mob.niveis[nivel] = g;
      mob.group.add(g.grupo);
      return g;
    };

    mob.carregar = carregar;
    mob.comodo = (id) => mob.instancias.filter((m) => m.comodo === id);
    mob.detalhe = async (nivel, modo) => {
      const E = estado[nivel];
      if (!E || E.modo === modo) return;
      E.modo = modo;
      if (modo === "baixo" && !E.baixo) {
        E.baixo = [];
        const F = await montarProprias(nivel, 1, false);
        for (const m of itens[nivel]) if (!PECAS[m.peca] && catalogo[m.peca]) { const K = await modelo(m.peca); if (K && K.forma.tris) F.anexar(K.forma, matriz(m)); }
        E.baixo = malhasDe(F, mob.niveis[nivel], "baixo_");
        mob.niveis[nivel].grupo.updateMatrixWorld(true);
      }
      const b = E.modo === "baixo";
      E.alto.forEach((q) => (q.visible = !b));
      (E.baixo || []).forEach((q) => (q.visible = b));
      for (const s of E.inst) { if (b && !s.baixo) s.baixo = s.fazBaixo(); s.q.geometry = b ? s.baixo : s.alto; }
    };
    mob.medir = (nivel) => {
      let chamadas = 0, tri = 0;
      mob.niveis[nivel].grupo.traverse((q) => { if (!q.isMesh || !q.visible) return; chamadas++; tri += (q.geometry.index.count / 3) * (q.isInstancedMesh ? q.count : 1); });
      return { chamadas, triangulos: round(tri) };
    };
    mob.descartar = (nivel) => {
      const E = estado[nivel], g = mob.niveis[nivel];
      if (!E) return;
      [...E.alto, ...(E.baixo || []), ...E.esp].forEach((q) => q.geometry.dispose());
      E.inst.forEach((s) => { s.alto.dispose(); if (s.baixo) s.baixo.dispose(); s.q.dispose(); });
      for (const n in modelos) modelos[n].then((K) => { if (!K) return; K.usos.delete(nivel); if (K.usos.size) return; for (const x of K.partes) { for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) if (x.m[k]) x.m[k].dispose(); x.m.dispose(); } });
      mob.telas = mob.telas.filter((t) => t.nivel !== nivel);
      mob.instancias.forEach((m) => { if (m.nivel === nivel) m.malhas.length = 0; });
      for (const k of ["grupo", "piso", "alto"]) g[k].removeFromParent();
      delete mob.niveis[nivel];
      delete estado[nivel];
    };
    mob.update = (t) => { tempo.value = t; };
    // Força da luz própria (fitas, brasa, visores): 0 a 1,5.
    mob.luz = (v) => { mat.u.uLuz.value = v; };

    const lista = o.niveis || Object.keys(planta.niveis);
    for (let i = 0; i < lista.length; i++) { dizer(i / lista.length, "Mobília: nível " + lista[i]); await carregar(lista[i]); await pausa(); }
    await mat.pronto;
    dizer(1, "Mobília pronta");
    return mob;
  };
})(window);
