// What is seen from outside: everything here comes from planta.casca.
function CasaExterior(f) {
  const { T, planta: d, G, P, arco, radiais, retas, testeira, cesto, muro, caixilho, vidraca, tubo, guarda, niveis } = f,
    C = d.casca;
  if (!C) return;
  const fora = (chave) => cesto("fora", "casca", chave),
    BRANCO = "concreto_branco", LED = "led", NOG = "madeira_nogueira", H = C.nivel_h.y,
    circulo = (x, z, r, passo = 5) => arco(0, 360 - passo, r, passo).map(([a, b]) => [a + x, b + z]);

  // --- The ribbon ("o Fio"): four corners per point, joined as one smooth skin ---
  const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    unit = (a) => { const L = Math.hypot(...a) || 1; return [a[0] / L, a[1] / L, a[2] / L]; },
    vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function fita(q, chave) {
    const c = fora(chave), n = q.length, meio = q.map((k) => k.reduce(soma, [0, 0, 0]).map((v) => v / 4)), s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(...sub(meio[i], meio[i - 1])));
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4, nr = q.map((p, i) => {
        const ao = sub(meio[Math.min(n - 1, i + 1)], meio[Math.max(0, i - 1)]), v = unit(vet(ao, sub(p[k], p[j]))), fr = sub(p[j].map((a, m) => (a + p[k][m]) / 2), meio[i]);
        return v[0] * fr[0] + v[1] * fr[1] + v[2] * fr[2] < 0 ? v.map((a) => -a) : v;
      }), L = Math.hypot(...sub(q[0][k], q[0][j]));
      for (let i = 0; i + 1 < n; i++) c.quad(q[i][j], q[i + 1][j], q[i + 1][k], q[i][k], nr[i], nr[i + 1], nr[i + 1], nr[i], [s[i], 0], [s[i + 1], 0], [s[i + 1], L], [s[i], L]);
    }
    for (const [i, o] of [[0, 1], [n - 1, n - 2]]) { const v = unit(sub(meio[i], meio[o])); c.quad(...q[i], v, v, v, v, [0, 0], [0, 1], [1, 1], [1, 0]); }
  }
  for (const l of ["linha_a", "linha_b"]) {
    const q = C.fio.cantos[l], p = C.fio[l].pontos;
    fita(q, BRANCO);
    // Ultron's line of light runs along the outer face, near the bottom.
    const h = C.fio.led.altura / 2, e = C.fio.led.saliencia;
    fita(q.map(([alto, baixo], i) => {
      const u = unit(sub(alto, baixo)), m = baixo.map((v, k) => v + (alto[k] - v) * 0.1), n = [p[i][5], 0, p[i][6]], em = (o, a) => m.map((v, k) => v + n[k] * o + u[k] * a);
      return [em(e, h), em(e, -h), em(-0.01, -h), em(-0.01, h)];
    }), LED);
  }

  // --- Glass skin, cut where the sliding doors are ---
  const portasDe = (id) => d.niveis[id].aberturas.filter((a) => /_fachada$/.test(a.parede) && /^correr|pivotante/.test(a.tipo));
  const dentro = (t, a, b) => { const k = (((t - a) % 360) + 360) % 360; return k > 0.2 && k < b - a - 0.2 ? a + k : null; };
  function pele(id, t0, t1, r, y0, y1, parte = null, passo = C.vidro.montante.passo) {
    if (t1 < t0) t1 += 360;
    const cortes = portasDe(id).map((a) => ({ t: dentro(Math.atan2(a.x, a.z) / G, t0, t1), h: Math.asin(a.larg / 2 / r) / G, a })).filter((c) => c.t !== null).sort((a, b) => a.t - b.t);
    let t = t0;
    const pano = (a, b, ya, yb) => {
      if (b - a < 0.15) return;
      const p = arco(a, b, r, 1.5), n = radiais(p);
      vidraca(id, p, n, ya, yb, parte);
      caixilho(id, p, n, ya, yb, { passo, larg: C.vidro.montante.secao[0], prof: C.vidro.montante.secao[1], parte });
    };
    for (const c of cortes) {
      pano(t, c.t - c.h, y0, y1);
      pano(c.t - c.h, c.t + c.h, niveis[id].y + c.a.alt, y1);
      t = c.t + c.h;
    }
    pano(t, t1, y0, y1);
  }
  for (const v of C.vidro.trechos) pele(v.nivel, v.t0, v.t1, v.r, v.y0, v.nivel === "4" ? H - 0.2 : v.y1);
  const o = C.olho, N = C.vidro.pele_norte;
  {
    const p = arco(o.t0, o.t1, o.vidro.r, 1.5), n = radiais(p), y3 = d.niveis["3"].y;
    for (const [id, a, b] of [["2", o.y0, y3 - 0.45], ["3", y3 - 0.45, o.y1]]) {
      vidraca(id, p, n, a, b);
      caixilho(id, p, n, a, b, { passo: (30 * G * o.vidro.r) / (o.vidro.montantes - 1), larg: 0.08, prof: 0.22 });
    }
    const k = Object.keys(d.niveis).filter((i) => d.niveis[i].y >= 0);
    k.forEach((id, i) => pele(id, N.t0, N.t1, N.r, d.niveis[id].y, d.niveis[k[i + 1]]?.y ?? N.y1));
  }

  // --- Slender walnut blades to the west ---
  for (const b of C.brises) {
    const n = Math.round(((b.t1 - b.t0) * G * b.r) / b.passo), y = d.niveis[b.nivel].y;
    for (let k = 0; k <= n; k++) {
      const t = b.t0 + ((b.t1 - b.t0) * k) / n, [x, z] = P(t, b.r);
      cesto(b.nivel, "casca", NOG).caixa(x, y + b.altura / 2, z, b.secao[0], b.altura - 0.02, b.secao[1], (t + b.giro) * G);
    }
  }

  // --- Guards, one per edge ---
  for (const [id, L] of Object.entries(C.guardas))
    for (const g of L) {
      const Y = niveis[id].y;
      if (g.id === "estrado") continue; // comes with the throne
      const partes = [];
      if (g.pts) partes.push(g.pts);
      else {
        let ini = null;
        const n = Math.ceil((g.t1 - g.t0) / 2);
        for (let k = 0; k <= n; k++) {
          const t = g.t0 + ((g.t1 - g.t0) * k) / n;
          if ((g.vaos || []).some(([a, b]) => (((t - a) % 360) + 360) % 360 < b - a)) ini = null;
          else (ini ||= partes[partes.push([]) - 1]).push([P(t, g.r)[0] + (g.centro?.[0] || 0), P(t, g.r)[1] + (g.centro?.[1] || 0)]);
        }
      }
      for (const p of partes) if (p.length > 1) guarda(id, p, g.pts && g.pts.length < 3 ? retas(p) : radiais(p, ...(g.centro || [0, 0])), Y, g.h, "piso");
    }
  // Planting along the edges that people see from the sea.
  for (const [id, a, b, r0, r1] of [["T", -42, 42, 21.35, 21.75], ["1", 258, 297, 22.1, 22.5]]) {
    const A = arco(a, b, r0), B = arco(a, b, r1), y = niveis[id].y + 0.36, c = cesto(id, "casca", "folhagem");
    c.plano(A, B, y, y);
    c.faixa(A, radiais(A).map(([x, z]) => [-x, -z]), y - 0.36, y);
    c.faixa(B, radiais(B), y - 0.36, y);
  }

  // --- Roof: thin edge, thick heart, walnut soffit ---
  const cob = C.coroa.cobertura;
  for (const q of C.nivel_h.poligonos) {
    const b = q.borda, e = cob.borda_fina;
    fora(BRANCO).poligono(T, b, q.furos, H);
    fora(NOG).poligono(T, b, q.furos, H - e, -1);
    testeira(fora(BRANCO), b, H - e, H);
    for (const h of q.furos) testeira(fora(BRANCO), h, H - 0.42, H, -1);
  }
  for (const v of C.nivel_h.volumes) {
    const y = H + v.altura, q = v.dim
      ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [v.x + (a * v.dim[0]) / 2, v.z + (b * v.dim[1]) / 2])
      : [...arco(v.t0, v.t1, v.r0), ...arco(v.t1, v.t0, v.r1)];
    testeira(fora("rocha_parede"), q, H, y);
    fora(BRANCO).poligono(T, q, [], y);
  }
  for (const a of C.coroa.alas)
    for (let t = a.t0; t <= a.t1; t += C.coroa.montantes.passo_graus) {
      const [x, z] = P(t, C.coroa.montantes.r - 0.12);
      cesto("4", "casca", BRANCO).faixa(arco(0, 360, 0.07, 45).map(([p, q]) => [p + x, q + z]), radiais(arco(0, 360, 1, 45)), niveis["4"].y, H - 0.18);
    }

  // --- Lantern: the planet's lighthouse ---
  {
    const L = C.lanterna, r = L.r, anel = (y0, y1, esp, chave) => {
      const e = arco(0, 360, r + esp / 2, 4), i = arco(0, 360, r - esp / 2, 4), c = fora(chave);
      c.faixa(e, radiais(e), y0, y1); c.faixa(i, radiais(i).map(([x, z]) => [-x, -z]), y0, y1); c.plano(e, i, y1, y1, 1); c.plano(e, i, y0, y0, -1);
    };
    anel(L.anel_baixo.y0, L.anel_baixo.y1, L.anel_baixo.esp, BRANCO);
    anel(L.anel_alto.y0, L.anel_alto.y1, L.anel_alto.esp, BRANCO);
    anel(L.anel_alto.led_y - 0.03, L.anel_alto.led_y + 0.03, L.anel_alto.esp + 0.04, LED);
    const p = arco(0, 360, r, 4);
    fora("vidro").faixa(p, radiais(p), L.anel_baixo.y1, L.anel_alto.y0);
    for (let k = 0; k < L.caixilho.quantidade; k++) { const t = (360 * k) / L.caixilho.quantidade, [x, z] = P(t, r + 0.03); fora("grafite").caixa(x, (L.anel_baixo.y1 + L.anel_alto.y0) / 2, z, L.caixilho.secao[0], L.anel_alto.y0 - L.anel_baixo.y1, L.caixilho.secao[1], t * G); }
    for (const t of L.montante.eixos) { const [x, z] = P(t, r - 0.1); fora("grafite").faixa(arco(0, 360, L.montante.diam / 2, 45).map(([a, b]) => [a + x, b + z]), radiais(arco(0, 360, 1, 45)), H, L.anel_alto.y0); }
    // Shallow glass dome on slim ribs.
    const D = L.domo, R = (D.r * D.r + D.flecha * D.flecha) / (2 * D.flecha), al = (s) => D.y0 + Math.sqrt(R * R - s * s) - (R - D.flecha), c = fora("vidro");
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 48; k++) {
        const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => { const s = (D.r * a) / 8, [x, z] = P(b * 7.5, s); return { p: [x, al(s), z], n: [x / R, Math.sqrt(R * R - s * s) / R, z / R] }; });
        c.quad(...q.map((v) => v.p), ...q.map((v) => v.n), [0, 0], [1, 0], [1, 1], [0, 1]);
      }
    for (let k = 0; k < D.nervuras; k++) tubo("fora", "casca", "grafite", Array.from({ length: 9 }, (_, i) => { const s = (D.r * i) / 8, [x, z] = P(15 + 30 * k, s); return [x, al(s), z]; }), 0.045, 6);
  }

  // --- Heliport ---
  {
    const h = C.nivel_h.heliponto, b = circulo(h.x, h.z, h.r), y = h.topo, disco = (r0, r1, chave, dy) => fora(chave).plano(arco(0, 360, r1).map(([x, z]) => [x + h.x, z + h.z]), arco(0, 360, r0).map(([x, z]) => [x + h.x, z + h.z]), y + dy, y + dy);
    fora("concreto_liso|#5c5f63").poligono(T, b, [], y);
    fora(NOG).poligono(T, b, [], y - h.esp, -1);
    testeira(fora(BRANCO), b, y - h.esp, y);
    disco(6.55, 6.68, LED, 0.012);
    disco(4.1, 4.4, "tinta", 0.01);
    for (const [x, w, l] of [[-1.05, 0.45, 3.4], [1.05, 0.45, 3.4], [0, 1.7, 0.45]]) fora("tinta").caixa(h.x + x, y + 0.004, h.z, w, 0.02, l);
    const rede = (r, dy) => arco(0, 360, r, 5).map(([x, z]) => [x + h.x, z + h.z]);
    fora("grelha").plano(rede(h.r), rede(h.r + h.tela.larg), y - 0.12, y + 0.35);
    for (const e of h.escoras) tubo("fora", "casca", "grafite", [e.de, [0, 1, 2].map((i) => (e.de[i] + e.para[i]) / 2), e.para], e.secao[0] / 2, 8);
    const r = h.rampa, z0 = h.z + h.r - 0.2;
    fora("concreto_liso|#5c5f63").plano([[-r.larg / 2, z0], [r.larg / 2, z0]], [[-r.larg / 2, z0 + r.comp], [r.larg / 2, z0 + r.comp]], y, r.de + 0.01);
  }

  // --- Entrance: canopy, name and slit ---
  {
    const m = C.marquise, x = (m.x0 + m.x1) / 2, z = (m.z0 + m.z1) / 2, w = m.x1 - m.x0, l = m.z1 - m.z0, y = m.y + m.esp;
    fora(BRANCO).caixa(x, m.y + m.esp / 2, z, w, m.esp, l);
    fora(NOG).caixa(x, m.y - 0.012, z, w - 0.1, 0.03, l - 0.1);
    fora(LED).caixa(x, m.y - 0.035, z, 0.03, 0.02, l - 0.1);
    for (const s of [-1, 1]) tubo("fora", "casca", "aco", [[s * 3.2, y, m.z0 + 1.2], [s * 4.1, (y + 7) / 2, (m.z0 - 18.2) / 2], [s * 5.12, 7, -19.1]], 0.028, 6);
    const J = C.laminas_entrada;
    for (let k = 0; k < J.quantidade; k++) {
      const t = J.t0 + ((J.t1 - J.t0) * (k + 0.5)) / J.quantidade, [a, b] = P(t, J.r);
      cesto(J.nivel, "casca", NOG).caixa(a, (J.y0 + J.y1) / 2, b, J.larg, J.y1 - J.y0 - 0.04, J.esp, (t + J.poses.meia) * G);
    }
    for (const s of C.sinais) {
      if (s.tipo === "led") { const [a, b] = P(s.theta, s.r); fora(LED).caixa(a, (s.y0 + s.y1) / 2, b, s.larg, s.y1 - s.y0, 0.06, s.theta * G); continue; }
      // Plain steel letters with the red glow behind them.
      const e = 0.2, tr = { U: [[0, 0, e, 1], [0.8, 0, 1, 1], [0, 0, 1, e]], L: [[0, 0, e, 1], [0, 0, 0.92, e]], T: [[0, 1 - e, 1, 1], [0.5 - e / 2, 0, 0.5 + e / 2, 1]], R: [[0, 0, e, 1], [0, 1 - e, 0.95, 1], [0.75, 0.42, 0.95, 1], [0, 0.42, 0.95, 0.42 + e]], O: [[0, 0, e, 1], [0.8, 0, 1, 1], [0, 0, 1, e], [0, 1 - e, 1, 1]], N: [[0, 0, e, 1], [0.8, 0, 1, 1]] },
        n = s.texto.length, passo = s.comp / n, larg = passo * 0.72;
      [...s.texto].forEach((c, i) => {
        const u = (i - (n - 1) / 2) * passo, t = s.theta + u / s.r / G, yaw = t * G, em = (a, r) => { const [x0, z0] = P(t, r); return [x0 + a * Math.cos(yaw), z0 - a * Math.sin(yaw)]; };
        for (const [x0, y0, x1, y1] of tr[c] || [])
          for (const [chave, r, g, p] of [["aco", s.r + 0.1, 0, s.prof], [LED, s.r, 0.035, 0.03]]) { const [a, b] = em(((x0 + x1) / 2 - 0.5) * larg, r); fora(chave).caixa(a, s.y + ((y0 + y1) / 2) * s.alt, b, (x1 - x0) * larg + g, (y1 - y0) * s.alt + g, p, yaw); }
        const diag = { R: [0.5, 0.42, 0.85, 0], N: [0.1, 1, 0.9, 0] }[c];
        if (diag) for (const [chave, r, g] of [["aco", s.r + 0.1, 0], [LED, s.r + 0.02, 0.02]]) { const [a0, a1, b0, b1] = diag, w = e * 0.5, q = [[a0 - w - g, a1], [a0 + w + g, a1], [b0 + w + g, b1], [b0 - w - g, b1]].map(([a, h]) => { const [x, z] = em((a - 0.5) * larg, r + s.prof / 2); return [x, s.y + h * s.alt, z]; }), nz = [Math.sin(yaw), 0, Math.cos(yaw)]; fora(chave).quad(...q, nz, nz, nz, nz, [0, 0], [1, 0], [1, 1], [0, 1]); }
      });
    }
  }

  // --- Clifftop belvedere where the ribbon begins ---
  {
    const m = C.muro_banco.mirante, b = circulo(m.x, m.z, m.r), g = m.guarda;
    fora("granito|#6d6f73").poligono(T, b, [], m.y);
    testeira(fora(BRANCO), b, m.y - m.esp, m.y);
    testeira(fora(LED), circulo(m.x, m.z, m.r + 0.015), m.y - m.esp - 0.04, m.y - m.esp + 0.01);
    fora("grafite").poligono(T, b, [], m.y - m.esp, -1);
    const p = arco(g.t0, g.t1, g.r, 4).map(([x, z]) => [x + m.x, z + m.z]);
    guarda("fora", p, radiais(p, m.x, m.z), m.y, g.h, "casca");
  }
}
if (typeof module !== "undefined") module.exports = CasaExterior;
