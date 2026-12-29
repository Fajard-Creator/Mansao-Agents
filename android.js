// Elliptical superellipse sections define rigid plates. Each joint keeps its own local pivot.
function buildCrew(lib, design) {
  const { T, V, pi, group, obj, drum, oval, shadow, texture } = lib;
  const { mat, soft, brass, steel, black, neon, sweep } = design;
  const rubber = mat(0x111217, 0.65, 0.13),
    alloy = mat(0x78808a, 0.24, 0.91),
    visor = mat(0x080c13, 0.112, 0.72);
  function plate(p, m, sections, round = 0.75) {
    const verts = [],
      idx = [],
      uv = [],
      n = compactGPU ? 12 : 24;
    const signed = (x) => Math.sign(x) * Math.pow(Math.abs(x), round);
    sections.forEach(([y, w, d, z = 0], j) => {
      for (let k = 0; k < n; k++) {
        let angle = (2 * pi * k) / n;
        verts.push(
          w * signed(Math.sin(angle)),
          y,
          z + d * signed(Math.cos(angle)),
        );
        uv.push(k / n, j / sections.length);
        let a = j * n + k,
          b = j * n + ((k + 1) % n);
        if (j > 0) idx.push(a - n, b - n, a, b - n, b, a);
      }
    });
    let top = (sections.length - 1) * n;
    for (let k = 1; k < n - 1; k++)
      idx.push(0, k + 1, k, top, top + k, top + k + 1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return obj(g, m, 0, 0, 0, p);
  }
  function axle(p, x, y, z, r, w, m) {
    let a = drum(x, y, z, r, w, m, p);
    a.rotation.z = pi / 2;
    return a;
  }
  function joint(p, s, r, w, accent) {
    axle(p, 0, 0, 0, r, w, rubber);
    axle(p, s * w * 0.5, 0, 0, r * 0.91, 0.014, alloy);
    axle(p, s * (w * 0.5 + 0.009), 0, 0, r * 0.67, 0.011, steel);
    axle(p, s * (w * 0.5 + 0.016), 0, 0, r * 0.3, 0.007, accent);
  }
  // Merge rigid parts in local space. The skeleton stays animated.
  const paint = mat(0xffffff, 0.68, 0.04, { vertexColors: true });
  function weld(p) {
    for (let child of p.children.slice()) if (child.isGroup) weld(child);
    const sets = new Map();
    for (let m of p.children.filter(
      (a) => a.isMesh && !a.material.transparent,
    )) {
      const key =
        compactGPU && m.material.isMeshStandardMaterial && !m.material.map
          ? paint
          : m.material;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(m);
    }
    for (let [material, parts] of sets) {
      if (parts.length < 2) continue;
      let geos = parts.map((m) => {
        m.updateMatrix();
        let g = m.geometry.index
          ? m.geometry.toNonIndexed()
          : m.geometry.clone();
        g.applyMatrix4(m.matrix);
        if (material === paint) {
          const rgb = new Float32Array(3 * g.attributes.position.count);
          for (let j = 0; j < rgb.length; j += 3)
            m.material.color.toArray(rgb, j);
          g.setAttribute("color", new T.BufferAttribute(rgb, 3));
        }
        m.removeFromParent();
        return g;
      });
      p.add(new T.Mesh(VillaKit.mergeGeometries(geos), material));
    }
  }
  // Front surface of a stack of superellipse sections, used to lay the face on the helmet.
  const helmet = [
    [-0.012, 0.05, 0.056, 0.05],
    [0.022, 0.078, 0.088, 0.044],
    [0.075, 0.112, 0.117, 0.026],
    [0.13, 0.13, 0.134, 0.01],
    [0.19, 0.132, 0.135, 0],
    [0.24, 0.118, 0.121, -0.004],
    [0.282, 0.085, 0.092, -0.008],
    [0.302, 0.045, 0.05, -0.01],
  ];
  function faceDepth(x, y) {
    let j = 1;
    while (j < helmet.length - 1 && helmet[j][0] < y) j++;
    const a = helmet[j - 1],
      b = helmet[j],
      u = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
    const [w, d, z] = [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * u);
    const sin = Math.pow(Math.min(1, Math.abs(x) / w), 1 / 0.75);
    return z + d * Math.pow(Math.sqrt(1 - sin * sin), 0.75);
  }
  // Rows of [x, lower y, upper y] make a strip that follows the helmet.
  function decal(p, rows, lift, m) {
    const verts = [],
      uv = [],
      idx = [];
    rows.forEach(([x, low, high], j) => {
      for (const y of [low, high]) {
        verts.push(x, y, faceDepth(x, y) + lift);
        uv.push(j / rows.length, y);
      }
      if (j) idx.push(2 * j - 2, 2 * j, 2 * j - 1, 2 * j - 1, 2 * j, 2 * j + 1);
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return obj(g, m, 0, 0, 0, p);
  }
  // Classic comic-book look: bare metal, slanted eyes, a jagged burning mouth and tall ear fins.
  function ultronHead(head, shell, dark, accent) {
    const cavity = new T.MeshBasicMaterial({ color: 0x120204 });
    plate(head, shell, helmet);
    const line = (n, f) =>
      Array.from({ length: n + 1 }, (_, k) => f((2 * k) / n - 1, k));
    const curve = (u) => 0.05 * u * u;
    decal(
      head,
      line(28, (u) => [0.101 * u, 0.032 + curve(u) + 0.012 * Math.abs(u), 0.088 + curve(u)]),
      0.0025,
      cavity,
    );
    decal(
      head,
      line(28, (u, k) => {
        const tooth = k % 4 < 2 ? k % 4 : 4 - (k % 4);
        const thin = 1 - 0.6 * u * u;
        const mid = 0.06 + curve(u) + 0.006 * Math.abs(u);
        return [
          0.094 * u,
          mid - 0.021 * thin + 0.0075 * tooth * thin,
          mid + 0.021 * thin - 0.0075 * (2 - tooth) * thin,
        ];
      }),
      0.005,
      accent,
    );
    for (let s of [-1, 1]) {
      const eye = (grow) =>
        Array.from({ length: 9 }, (_, k) => {
          const u = k / 8,
            x = 0.02 - grow + u * (0.088 + 2 * grow),
            base = 0.133 + 0.044 * u;
          const open = 0.027 * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * u)), 0.7);
          return [s * x, base - grow, base + open + grow];
        });
      const order = (rows) => (s > 0 ? rows : rows.reverse());
      decal(head, order(eye(0.007)), 0.0025, cavity);
      decal(head, order(eye(0)), 0.005, accent);
      // Heavy brow, seam to the crown and cheek line.
      const on = (x, y, lift = 0.004) => new V(s * x, y, faceDepth(x, y) + lift);
      sweep(head, [on(0.006, 0.152), on(0.06, 0.182), on(0.119, 0.214)], 0.0085, shell);
      sweep(head, [on(0.03, 0.19, 0), on(0.034, 0.235, 0), on(0.026, 0.281, 0)], 0.003, dark);
      sweep(head, [on(0.114, 0.12, 0), on(0.085, 0.05, 0), on(0.05, 0.012, 0)], 0.0035, dark);
      axle(head, 0.137 * s, 0.135, -0.015, 0.064, 0.036, dark);
      axle(head, 0.158 * s, 0.135, -0.015, 0.05, 0.012, shell);
      axle(head, 0.166 * s, 0.135, -0.015, 0.022, 0.008, accent);
      // Ear fins sweep up and back.
      const fin = new T.Shape();
      fin.moveTo(0.056, 0.095);
      fin.lineTo(0.052, 0.2);
      fin.lineTo(-0.03, 0.385);
      fin.lineTo(-0.056, 0.38);
      fin.lineTo(-0.046, 0.2);
      fin.lineTo(-0.056, 0.095);
      const g = new T.ExtrudeGeometry(fin, {
        depth: 0.016,
        bevelEnabled: !compactGPU,
        bevelSegments: 1,
        bevelThickness: 0.004,
        bevelSize: 0.004,
      });
      g.rotateY(-pi / 2);
      const m = obj(g, shell, s * 0.152 + 0.008, 0, -0.018, head);
      m.rotation.z = -s * 0.16;
    }
  }
  function robot(a, i, look = {}) {
    const root = group(),
      body = group(root, 0, 0.986, 0),
      spine = group(body, 0, 0.095, 0),
      head = group(spine, 0, 0.581, 0);
    // Index 0 is ULTRON: polished bare metal over dark joints, with a red glow.
    const shell = mat(
      [look.shell ?? 0xb4bac4, 0x524770, 0xb45d2c, 0xbcd5c3][i],
      i ? 0.265 : 0.2,
      [compactGPU ? 0.55 : 0.93, 0.68, 0.64, 0.32][i],
    );
    const trim = [mat(look.trim ?? 0x474b54, 0.3, 0.88), alloy, black, steel][i],
      accent = neon([0xff0d14, 0xc882ff, 0xff7114, 0x55ff9a][i], look.glow ?? 4.2);
    const width = [1.12, 0.91, 1.08, 0.94][i];
    spine.scale.x = width;
    shadow(root, 0, 0, 1.17, 0.794);
    plate(body, rubber, [
      [-0.096, 0.124, 0.083],
      [-0.051, 0.179, 0.122],
      [0.043, 0.176, 0.113],
      [0.125, 0.124, 0.09],
    ]);
    plate(body, trim, [
      [0.001, 0.171, 0.113],
      [0.025, 0.183, 0.129],
      [0.081, 0.169, 0.118],
      [0.086, 0.151, 0.103],
    ]);
    soft(body, 0, 0.04, 0.125, 0.097, 0.059, 0.021, 0.009, alloy);
    drum(0, 0.137, 0, 0.092, 0.245, steel, spine);
    for (let j = 0; j < 4; j++) {
      let w = 0.118 + j * 0.009;
      plate(spine, j === 3 ? shell : trim, [
        [j * 0.047, w - 0.006, 0.086],
        [0.029 + j * 0.047, w, 0.111],
        [0.043 + j * 0.047, w, 0.114],
      ]);
    }
    plate(spine, rubber, [
      [0.154, 0.13, 0.094],
      [0.32, 0.239, 0.142],
      [0.425, 0.214, 0.131],
      [0.523, 0.086, 0.085],
    ]);
    plate(spine, shell, [
      [0.226, 0.157, 0.12],
      [0.248, 0.183, 0.141],
      [0.351, 0.245, 0.166],
      [0.417, 0.244, 0.142],
      [0.475, 0.191, 0.112],
      [0.507, 0.096, 0.097],
    ]);
    plate(spine, steel, [
      [0.479, 0.143, 0.105],
      [0.5, 0.133, 0.106],
      [0.512, 0.109, 0.091],
    ]);
    for (let j = 0; j < 4; j++)
      drum(
        0,
        0.519 + j * 0.021,
        0,
        0.079,
        0.018,
        j === 1 ? alloy : rubber,
        spine,
      );
    for (let s of [-1, 1]) {
      sweep(
        spine,
        [
          new V(0.011 * s, 0.331, 0.169),
          new V(0.102 * s, 0.36, 0.155),
          new V(0.204 * s, 0.401, 0.109),
        ],
        0.008,
        trim,
      );
      sweep(
        spine,
        [
          new V(0.046 * s, 0.345, 0.166),
          new V(0.112 * s, 0.368, 0.149),
          new V(0.154 * s, 0.386, 0.136),
        ],
        0.0034,
        accent,
      );
      for (let k = 0; k < 3; k++)
        soft(
          spine,
          0.149 * s,
          0.267 + k * 0.014,
          0.116,
          0.043,
          0.006,
          0.013,
          0.002,
          steel,
        ).rotation.y = s * 0.62;
    }
    if (i === 0) {
      // Vents and a slit of the inner furnace instead of a name tag.
      for (let k = 0; k < 3; k++)
        soft(spine, 0, 0.4 - k * 0.028, 0.15 + k * 0.004, 0.1 - k * 0.026, 0.011, 0.016, 0.004, accent);
      for (let s of [-1, 1]) {
        plate(group(spine, s * 0.235, 0.395, 0), shell, [
          [0.005, 0.075, 0.105],
          [0.05, 0.098, 0.12],
          [0.092, 0.074, 0.094],
          [0.108, 0.034, 0.048],
        ]);
      }
    }
    const tag = i && texture(256, 128, (c, w, h) => {
      c.fillStyle = "#101218";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "white";
      c.textAlign = "center";
      c.font = "bold 54px Segoe UI";
      c.fillText(a.name.toUpperCase(), 128, 83);
    });
    if (i) soft(spine, 0, 0.402, 0.148, 0.119, 0.052, 0.013, 0.004, black);
    if (i) obj(
      new T.PlaneGeometry(0.108, 0.049),
      new T.MeshBasicMaterial({ map: tag }),
      0,
      0.403,
      0.156,
      spine,
    );
    soft(spine, 0, 0.352, -0.147, 0.227, 0.246, 0.099, 0.035, trim);
    for (let j = 0; j < 6; j++)
      soft(
        spine,
        0,
        0.29 + j * 0.021,
        -0.201,
        0.166,
        0.012,
        0.016,
        0.004,
        j === 4 ? accent : rubber,
      );
    if (i === 0) ultronHead(head, shell, trim, accent);
    else {
    plate(head, trim, [
      [0.006, 0.076, 0.065, 0.028],
      [0.04, 0.101, 0.095, 0.02],
      [0.119, 0.137, 0.133],
      [0.219, 0.121, 0.106],
      [0.247, 0.071, 0.069],
    ]);
    plate(head, shell, [
      [0.037, 0.071, 0.067, 0.05],
      [0.046, 0.081, 0.094, 0.055],
      [0.091, 0.116, 0.114, 0.031],
      [0.134, 0.136, 0.14],
      [0.225, 0.128, 0.123, -0.011],
      [0.269, 0.099, 0.109, -0.008],
      [0.287, 0.052, 0.059],
    ]);
    plate(head, visor, [
      [0.088, 0.075, 0.046, 0.098],
      [0.131, 0.128, 0.099, 0.058],
      [0.176, 0.139, 0.125, 0.03],
      [0.206, 0.123, 0.112, 0.035],
    ]);
    const lightBar = [
      [-0.121, 0.155, 0.097],
      [-0.082, 0.148, 0.145],
      [0, 0.143, 0.16],
      [0.082, 0.148, 0.145],
      [0.121, 0.155, 0.097],
    ];
    if (i === 1) {
      for (let s of [-1, 1])
        sweep(
          head,
          [
            new V(0.026 * s, 0.139, 0.162),
            new V(0.086 * s, 0.169, 0.143),
            new V(0.123 * s, 0.177, 0.102),
          ],
          0.007,
          accent,
        );
    } else if (i === 3) {
      for (let x of [-0.056, 0.056])
        oval(head, x, 0.153, 0.158, 0.023, 0.022, 0.007, accent);
    } else {
      sweep(
        head,
        lightBar.map((v) => new V(...v)),
        i === 2 ? 0.0095 : 0.005,
        accent,
      );
    }
    for (let s of [-1, 1]) {
      axle(head, 0.133 * s, 0.143, -0.019, 0.066, 0.036, steel);
      axle(head, 0.154 * s, 0.143, -0.019, 0.054, 0.011, shell);
      axle(head, 0.161 * s, 0.143, -0.019, 0.031, 0.008, alloy);
      axle(head, 0.168 * s, 0.143, -0.019, 0.018, 0.007, accent);
      if (i === 1 || i === 3)
        soft(
          head,
          s * 0.131,
          0.226,
          -0.072,
          0.019,
          i === 1 ? 0.195 : 0.124,
          0.039,
          0.009,
          trim,
        ).rotation.x = -0.45;
      for (let k = 0; k < 3; k++)
        soft(
          head,
          s * (0.024 + k * 0.015),
          0.059,
          0.15,
          0.006,
          0.022,
          0.006,
          0.002,
          trim,
        );
    }
    if (i === 2) soft(head, 0, 0.273, 0, 0.093, 0.047, 0.19, 0.023, steel);
    }
    const limbs = [-1, 1].map((s) => {
      const hip = group(body, 0.108 * s, -0.003, 0),
        knee = group(hip, 0, -0.449, 0),
        foot = group(knee, 0, -0.449, 0);
      joint(hip, s, 0.075, 0.136, alloy);
      drum(0, -0.235, 0, 0.061, 0.346, steel, hip);
      plate(hip, shell, [
        [-0.382, 0.062, 0.063, 0.002],
        [-0.348, 0.072, 0.084, 0.008],
        [-0.165, 0.096, 0.107],
        [-0.112, 0.091, 0.101],
        [-0.083, 0.068, 0.087],
      ]);
      soft(hip, s * 0.085, -0.202, 0.005, 0.024, 0.174, 0.067, 0.011, trim);
      soft(hip, s * 0.099, -0.173, 0.005, 0.006, 0.083, 0.012, 0.002, accent);
      joint(knee, s, 0.074, 0.12, alloy);
      soft(knee, 0, 0.001, 0.068, 0.115, 0.123, 0.049, 0.021, trim);
      drum(0, -0.243, 0, 0.047, 0.39, steel, knee);
      plate(knee, shell, [
        [-0.375, 0.055, 0.061],
        [-0.337, 0.066, 0.077],
        [-0.168, 0.087, 0.102, -0.019],
        [-0.107, 0.078, 0.094, -0.016],
        [-0.08, 0.063, 0.078],
      ]);
      soft(knee, 0, -0.219, 0.083, 0.063, 0.182, 0.019, 0.009, trim);
      joint(foot, s, 0.049, 0.105, alloy);
      soft(foot, 0, -0.059, 0.065, 0.155, 0.067, 0.292, 0.029, rubber);
      soft(foot, 0, -0.02, 0.044, 0.147, 0.099, 0.238, 0.041, trim);
      soft(foot, 0, -0.032, 0.149, 0.151, 0.061, 0.125, 0.022, shell);
      const arm = group(spine, 0.264 * s, 0.396, 0),
        elbow = group(arm, 0, -0.312, 0),
        hand = group(elbow, 0, -0.279, 0);
      joint(arm, s, 0.086, 0.11, brass);
      drum(0, -0.145, 0, 0.054, 0.28, steel, arm);
      plate(arm, shell, [
        [-0.106, 0.078, 0.089],
        [-0.072, 0.099, 0.101],
        [0.04, 0.099, 0.104],
        [0.083, 0.074, 0.08],
        [0.096, 0.041, 0.052],
      ]);
      axle(arm, s * 0.095, 0, 0, 0.039, 0.013, trim);
      axle(arm, s * 0.103, 0, 0, 0.023, 0.006, accent);
      plate(arm, trim, [
        [-0.262, 0.053, 0.058],
        [-0.211, 0.064, 0.078],
        [-0.116, 0.056, 0.064],
      ]);
      joint(elbow, s, 0.053, 0.094, alloy);
      drum(0, -0.151, 0, 0.046, 0.234, rubber, elbow);
      plate(elbow, shell, [
        [-0.238, 0.042, 0.044],
        [-0.203, 0.053, 0.063],
        [-0.096, 0.068, 0.079],
        [-0.049, 0.058, 0.067],
      ]);
      soft(elbow, 0.061 * s, -0.12, 0, 0.01, 0.098, 0.048, 0.004, steel);
      soft(elbow, 0.067 * s, -0.104, 0, 0.004, 0.048, 0.017, 0.001, accent);
      drum(0, -0.253, 0, 0.047, 0.019, alloy, elbow);
      soft(hand, 0, -0.044, 0, 0.069, 0.097, 0.104, 0.017, trim);
      soft(hand, s * 0.03, -0.041, 0, 0.019, 0.071, 0.091, 0.009, shell);
      // Concussion blaster in the palm.
      if (i === 0) axle(hand, -s * 0.038, -0.05, 0, 0.021, 0.008, accent);
      for (let k = 0; k < 4; k++) {
        const z = 0.036 - k * 0.024;
        soft(
          hand,
          -s * 0.009,
          -0.118,
          z,
          0.026,
          0.061,
          0.02,
          0.008,
          alloy,
        ).rotation.z = -s * 0.19;
        soft(
          hand,
          -s * 0.024,
          -0.158,
          z,
          0.023,
          0.041,
          0.019,
          0.007,
          rubber,
        ).rotation.z = -s * 0.66;
      }
      soft(
        hand,
        -0.031 * s,
        -0.081,
        0.058,
        0.031,
        0.083,
        0.033,
        0.011,
        trim,
      ).rotation.x = -0.43;
      return { s, hip, knee, foot, arm, elbow, hand };
    });
    weld(body);
    return { root, body, spine, head, limbs };
  }
  // The owner's armour swap (asked 2026-12-29): clicking a vitrine in the
  // arsenal offers Ver / Trocar. Trocar is a real swap: the armour in that
  // glass goes onto ULTRON and the one he was wearing takes its place in
  // the vitrine. No redesign: these are the looks already on display,
  // plus the polished one he starts in. The choice is remembered.
  const ARMOURS = [
    { name: "Prata polida", shell: 0xb4bac4, trim: 0x474b54 },
    { name: "Bronze envelhecido", shell: 0x7c6a58, trim: 0x2f2a28 },
    { name: "Branca e vermelha", shell: 0xd9dce2, trim: 0x8b1626 },
    { name: "Preta grafite", shell: 0x25262c, trim: 0x6a6d76 },
    { name: "Vermelha escura", shell: 0x7d1522, trim: 0x23242a },
    { name: "Dourada e vinho", shell: 0x9c7b3c, trim: 0x5a1019 },
    { name: "Azul aço", shell: 0x3c4658, trim: 0x9aa2b0 },
  ];
  const armourState = (() => {
    const fresh = () => ({
      worn: 0,
      slots: design.capsules.map((_, k) => (k % (ARMOURS.length - 1)) + 1),
    });
    try {
      const saved = JSON.parse(localStorage.getItem("ultron-armour-v1") || "null"),
        counts = ARMOURS.map(() => 0);
      if (
        !saved ||
        !Number.isInteger(saved.worn) ||
        !Array.isArray(saved.slots) ||
        saved.slots.length !== design.capsules.length ||
        ![saved.worn, ...saved.slots].every(
          (n) => Number.isInteger(n) && n >= 0 && n < ARMOURS.length,
        )
      )
        return fresh();
      for (const n of [saved.worn, ...saved.slots]) counts[n]++;
      // One of the starting armour, two of every earlier one, wherever they are.
      return counts.every((n, k) => n === (k ? 2 : 1)) ? saved : fresh();
    } catch {
      return fresh();
    }
  })();
  const commander = robot({ name: "ULTRON" }, 0, ARMOURS[armourState.worn]);
  commander.root.scale.setScalar(1.23);
  design.commander = Object.assign(commander, {
    a: agentBy("ultron"),
    i: 0,
    boss: true,
    phase: 0,
    path: [],
    elapsed: 0,
    moving: 0,
    work: 0,
    sit: 0,
    dest: "anel",
  });
  // Every armour is baked once for the vitrines (two copies at most on
  // display) and the instances are re-placed whenever a swap happens.
  {
    const displays = ARMOURS.map((look) => {
      const parts = new Map();
      const v = robot({ name: "" }, 0, { ...look, glow: 1.5 });
      for (const { s, arm, elbow } of v.limbs) {
        arm.rotation.z = s * 0.13;
        elbow.rotation.x = -0.16;
      }
      v.root.updateWorldMatrix(true, true);
      v.root.traverse((m) => {
        if (!m.isMesh || m.material.transparent) return;
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        if (!parts.has(m.material)) parts.set(m.material, []);
        parts.get(m.material).push(g);
      });
      v.root.removeFromParent();
      return [...parts].map(([material, geos]) => {
        const m = new T.InstancedMesh(VillaKit.mergeGeometries(geos), material, 2);
        m.frustumCulled = false;
        design.cellarLive.add(m);
        return m;
      });
    });
    const pose = new T.Object3D();
    pose.scale.setScalar(1.12);
    const placeArmours = () => {
      const counts = ARMOURS.map(() => 0);
      armourState.slots.forEach((armour, slot) => {
        const { x, z, yaw } = design.capsules[slot],
          k = counts[armour]++;
        pose.position.set(x, 0.22, z);
        pose.rotation.y = yaw;
        pose.updateMatrix();
        for (const m of displays[armour]) m.setMatrixAt(k, pose.matrix);
      });
      displays.forEach((meshes, armour) => {
        for (const m of meshes) {
          m.count = counts[armour];
          m.instanceMatrix.needsUpdate = true;
        }
      });
    };
    placeArmours();
    // Invisible cylinders over each vitrine, so clicking the glass (not
    // just the armour inside it) opens the Ver / Trocar options.
    const hitMaterial = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    const hitMeshes = design.capsules.map(({ x, z }, slot) => {
      const m = drum(x, 1.55, z, 0.74, 2.9, hitMaterial, design.cellarLive);
      m.userData.armourSlot = slot;
      return m;
    });
    const copyPose = (from, to) => {
      to.position.copy(from.position);
      to.rotation.copy(from.rotation);
      to.scale.copy(from.scale);
    };
    design.armour = {
      names: ARMOURS.map((a) => a.name),
      hitMeshes,
      worn: () => armourState.worn,
      inSlot: (slot) => armourState.slots[slot],
      swap(slot) {
        if (!Number.isInteger(slot) || slot < 0 || slot >= armourState.slots.length)
          return false;
        [armourState.worn, armourState.slots[slot]] = [
          armourState.slots[slot],
          armourState.worn,
        ];
        // Same articulated body, new armour: rebuild and keep the pose,
        // so walking, sitting and working carry on without a jump.
        const old = {
            root: commander.root,
            body: commander.body,
            spine: commander.spine,
            head: commander.head,
            limbs: commander.limbs,
          },
          fresh = robot({ name: "ULTRON" }, 0, ARMOURS[armourState.worn]);
        fresh.root.scale.setScalar(1.23);
        copyPose(old.root, fresh.root);
        fresh.root.visible = old.root.visible;
        copyPose(old.body, fresh.body);
        copyPose(old.spine, fresh.spine);
        copyPose(old.head, fresh.head);
        old.limbs.forEach((limb, k) => {
          for (const joint of ["hip", "knee", "foot", "arm", "elbow", "hand"])
            copyPose(limb[joint], fresh.limbs[k][joint]);
        });
        fresh.root.traverse((m) => {
          if (
            m.isMesh &&
            m.material.isMeshStandardMaterial &&
            !m.material.transparent
          )
            m.receiveShadow = m.castShadow = true;
        });
        old.root.parent?.add(fresh.root);
        old.root.removeFromParent();
        Object.assign(commander, fresh);
        placeArmours();
        try {
          localStorage.setItem("ultron-armour-v1", JSON.stringify(armourState));
        } catch {}
        return true;
      },
    };
  }
  // ULTRON's own place at the command table.
  const place = group(design.fittings, 0, 0, ULTRON_SEAT - 1.93);
  drum(0, 0.03, 1.98, 0.31, 0.045, steel, place);
  drum(0, 0.26, 1.98, 0.045, 0.44, alloy, place);
  soft(place, 0, 0.5, 1.96, 0.56, 0.085, 0.52, 0.035, black);
  soft(place, 0, 0.549, 1.96, 0.5, 0.022, 0.46, 0.01, mat(0x8e1626, 0.7));
  soft(place, 0, 0.72, 2.27, 0.07, 0.4, 0.035, 0.012, alloy);
  soft(place, 0, 1.0, 2.29, 0.5, 0.44, 0.05, 0.022, black);
  soft(place, 0, 0.885, 1.42, 1.16, 0.034, 0.4, 0.015, steel);
  soft(place, 0, 0.88, 1.622, 1.1, 0.012, 0.008, 0.003, neon(0xff0d14, 2.4));
  soft(place, 0, 0.914, 1.45, 0.72, 0.022, 0.21, 0.009, black);
  for (let n = 0; n < 4; n++)
    for (let col = -6; col <= 6; col++)
      soft(
        place,
        col * 0.051,
        0.93,
        1.375 + n * 0.05,
        0.043,
        0.012,
        0.041,
        0.004,
        n === 1 && col % 4 === 0 ? neon(0xff0d14, 1.6) : steel,
      );
  commander.desk = workDesk({ T, group, world: place });

  // C3PO is a golden protocol droid in the film mould: domed helmet head,
  // round photoreceptor eyes, a grille mouth, exposed abdomen wiring and
  // plated, jointed limbs (one shin silver, as in the films). It keeps the
  // exact pivots of a person, so gait, sitting and held props are shared.
  function protocolDroid(body, spine, head, badge) {
    const gold = mat(0xd9a82e, 0.27, 0.96),
      goldDark = mat(0x9c7418, 0.38, 0.92),
      goldPale = mat(0xf2cd6b, 0.2, 0.96),
      silver = mat(0xb7bcc4, 0.3, 0.92),
      eye = neon(0xffb52e, 3.2);
    // Pelvis shell, then an exposed midriff: dark core, coloured wiring.
    plate(body, gold, [
      [-0.105, 0.128, 0.088],
      [-0.04, 0.172, 0.118],
      [0.045, 0.168, 0.112],
      [0.105, 0.128, 0.09],
    ]);
    plate(body, goldDark, [
      [0.055, 0.15, 0.104],
      [0.085, 0.158, 0.11],
      [0.115, 0.138, 0.096],
    ]);
    drum(0, 0.06, 0, 0.088, 0.3, rubber, spine);
    [0xb3232a, 0x2456a8, 0xd8b62a, 0x2a7a4a, 0x22242a].forEach((c, k) => {
      const x = -0.062 + k * 0.031;
      sweep(
        spine,
        [
          new V(x, -0.01, 0.082),
          new V(x * 1.25, 0.07, 0.098),
          new V(x * 0.8, 0.155, 0.088),
        ],
        0.0085,
        mat(c, 0.55, 0.1),
      );
    });
    for (let j = 0; j < 3; j++)
      drum(0, 0.005 + j * 0.055, 0, 0.104 - j * 0.006, 0.016, goldDark, spine);
    // Chest plating with a raised band, central disc and the name badge.
    plate(
      spine,
      gold,
      [
        [0.15, 0.148, 0.1],
        [0.21, 0.19, 0.126],
        [0.34, 0.208, 0.132],
        [0.425, 0.19, 0.112],
        [0.475, 0.118, 0.086],
      ],
      0.82,
    );
    plate(
      spine,
      goldPale,
      [
        [0.3, 0.196, 0.128],
        [0.36, 0.204, 0.13],
        [0.405, 0.196, 0.12],
      ],
      0.82,
    );
    soft(spine, 0, 0.34, -0.128, 0.24, 0.26, 0.05, 0.02, goldDark);
    const disc = drum(0, 0.335, 0.13, 0.034, 0.016, goldDark, spine);
    disc.rotation.x = pi / 2;
    const discCore = drum(0, 0.335, 0.14, 0.016, 0.01, eye, spine);
    discCore.rotation.x = pi / 2;
    for (let s of [-1, 1])
      sweep(
        spine,
        [
          new V(0.03 * s, 0.42, 0.112),
          new V(0.12 * s, 0.4, 0.122),
          new V(0.185 * s, 0.345, 0.096),
        ],
        0.005,
        goldDark,
      );
    soft(spine, -0.105, 0.255, 0.122, 0.086, 0.044, 0.012, 0.004, goldDark);
    soft(spine, -0.105, 0.256, 0.131, 0.063, 0.01, 0.004, 0.001, badge);
    // Segmented neck rings under the helmet.
    for (let j = 0; j < 4; j++)
      drum(0, 0.482 + j * 0.024, 0, 0.064 - j * 0.003, 0.017, j % 2 ? rubber : goldDark, spine);
    // Domed helmet with a paler face mask.
    plate(
      head,
      gold,
      [
        [-0.035, 0.062, 0.07, 0.018],
        [0.01, 0.098, 0.104, 0.012],
        [0.08, 0.118, 0.122, 0.004],
        [0.155, 0.122, 0.124],
        [0.225, 0.108, 0.112, -0.004],
        [0.275, 0.078, 0.084, -0.006],
        [0.3, 0.038, 0.044, -0.006],
      ],
      0.86,
    );
    plate(
      head,
      goldPale,
      [
        [0, 0.082, 0.09, 0.03],
        [0.08, 0.1, 0.105, 0.028],
        [0.16, 0.102, 0.106, 0.024],
        [0.23, 0.088, 0.094, 0.018],
      ],
      0.86,
    );
    // Round photoreceptor eyes in dark sockets, under a brow ridge.
    for (let s of [-1, 1]) {
      oval(head, s * 0.052, 0.145, 0.11, 0.036, 0.038, 0.02, rubber);
      oval(head, s * 0.052, 0.145, 0.124, 0.025, 0.027, 0.013, eye);
      sweep(
        head,
        [
          new V(0.018 * s, 0.192, 0.122),
          new V(0.055 * s, 0.2, 0.118),
          new V(0.092 * s, 0.188, 0.096),
        ],
        0.006,
        goldDark,
      );
      // Ear discs with a glowing centre.
      axle(head, s * 0.12, 0.13, -0.01, 0.044, 0.026, goldDark);
      axle(head, s * 0.136, 0.13, -0.01, 0.029, 0.012, gold);
      axle(head, s * 0.144, 0.13, -0.01, 0.013, 0.008, eye);
    }
    // Nose ridge and the fine vertical grille of the mouth.
    soft(head, 0, 0.088, 0.126, 0.02, 0.068, 0.018, 0.006, goldDark);
    soft(head, 0, 0.018, 0.11, 0.098, 0.054, 0.02, 0.006, rubber);
    for (let k = 0; k < 7; k++)
      soft(head, -0.036 + k * 0.012, 0.018, 0.122, 0.005, 0.044, 0.006, 0.002, goldPale);
    soft(head, 0, 0.018, 0.124, 0.092, 0.006, 0.005, 0.002, goldDark);
    // Crown seam.
    sweep(
      head,
      [new V(-0.1, 0.205, 0.066), new V(0, 0.262, 0.09), new V(0.1, 0.205, 0.066)],
      0.004,
      goldDark,
    );
    return [-1, 1].map((s) => {
      const hip = group(body, 0.098 * s, -0.003, 0),
        knee = group(hip, 0, -0.449, 0),
        foot = group(knee, 0, -0.449, 0),
        arm = group(spine, 0.229 * s, 0.396, 0),
        elbow = group(arm, 0, -0.312, 0),
        hand = group(elbow, 0, -0.279, 0);
      joint(hip, s, 0.07, 0.12, goldDark);
      plate(hip, gold, [
        [-0.4, 0.058, 0.062],
        [-0.3, 0.078, 0.086],
        [-0.12, 0.09, 0.098],
        [-0.05, 0.08, 0.09],
      ]);
      soft(hip, s * 0.082, -0.22, 0, 0.018, 0.2, 0.06, 0.008, goldDark);
      joint(knee, s, 0.066, 0.11, goldDark);
      oval(knee, 0, -0.01, 0.06, 0.052, 0.058, 0.03, goldPale);
      // One silver shin, as in the films.
      plate(knee, s > 0 ? silver : gold, [
        [-0.4, 0.05, 0.054],
        [-0.28, 0.066, 0.076],
        [-0.1, 0.074, 0.084],
        [-0.045, 0.062, 0.072],
      ]);
      joint(foot, s, 0.042, 0.09, goldDark);
      soft(foot, 0, -0.045, 0.055, 0.13, 0.055, 0.26, 0.02, gold);
      soft(foot, 0, -0.055, 0.16, 0.12, 0.04, 0.09, 0.016, goldPale);
      soft(foot, 0, -0.08, 0.05, 0.132, 0.018, 0.27, 0.008, rubber);
      // Ball shoulder, plated arm segments, articulated hand.
      oval(arm, 0, 0.01, 0, 0.088, 0.092, 0.088, gold);
      joint(arm, s, 0.062, 0.1, goldDark);
      plate(arm, gold, [
        [-0.27, 0.046, 0.05],
        [-0.18, 0.06, 0.066],
        [-0.06, 0.068, 0.074],
        [0.02, 0.06, 0.066],
      ]);
      joint(elbow, s, 0.05, 0.09, goldDark);
      plate(elbow, gold, [
        [-0.25, 0.04, 0.044],
        [-0.16, 0.056, 0.062],
        [-0.05, 0.062, 0.068],
        [0.01, 0.052, 0.058],
      ]);
      drum(0, -0.262, 0, 0.042, 0.03, goldDark, elbow);
      soft(hand, 0, -0.05, 0, 0.066, 0.09, 0.09, 0.016, gold);
      for (let k = 0; k < 4; k++) {
        const z = 0.033 - k * 0.022;
        soft(hand, -s * 0.006, -0.112, z, 0.022, 0.052, 0.017, 0.007, goldPale).rotation.z =
          -s * 0.16;
        soft(hand, -s * 0.018, -0.148, z, 0.02, 0.038, 0.016, 0.006, goldDark).rotation.z =
          -s * 0.55;
      }
      soft(hand, -0.03 * s, -0.075, 0.052, 0.026, 0.072, 0.028, 0.01, gold).rotation.x = -0.4;
      return { s, hip, knee, foot, arm, elbow, hand };
    });
  }
  // Bodies wait unseen until an agent is created. Ten different people.
  return Array.from({ length: TEAM_COLORS.length }, (_, i) => {
    const root = group(),
      body = group(root, 0, 0.986, 0),
      spine = group(body, 0, 0.095, 0),
      head = group(spine, 0, 0.581, 0);
    const skin = mat([0xc17a51, 0xe2ac85, 0x814933, 0xb96b42, 0x5b3324, 0xd9a07a][(i * 5) % 6], 0.78),
      hair = mat([0x271b19, 0x46241c, 0x181419, 0x8a5a33, 0x9a9aa2][(i * 2) % 5], 0.9),
      shirt = mat(new T.Color(TEAM_COLORS[i]), 0.74),
      pants = mat([0x29292c, 0x353344, 0x333844, 0x3a3230][i % 4], 0.78),
      sole = mat(0xd8cec0),
      badge = neon(i === JARVIS.slot ? 0x44baff : i === C3PO.slot ? 0xf2b705 : 0xe21b38, 1.8);
    shadow(root, 0, 0, 1.2, 0.86);
    const droid = i === C3PO.slot;
    let limbs = droid ? protocolDroid(body, spine, head, badge) : null;
    if (!droid) {
    plate(body, pants, [
      [-0.097, 0.137, 0.094],
      [0, 0.188, 0.128],
      [0.1, 0.156, 0.111],
    ]);
    plate(
      spine,
      shirt,
      [
        [-0.054, 0.183, 0.134],
        [0.11, 0.165, 0.118],
        [0.32, 0.213, 0.138],
        [0.407, 0.214, 0.109],
        [0.463, 0.094, 0.083],
      ],
      0.95,
    );
    drum(0, 0.495, 0, 0.076, 0.18, skin, spine);
    drum(0, 0.457, 0, 0.096, 0.043, shirt, spine);
    soft(spine, -0.105, 0.315, 0.127, 0.086, 0.044, 0.012, 0.004, pants);
    soft(spine, -0.105, 0.316, 0.136, 0.063, 0.01, 0.004, 0.001, badge);
    plate(
      head,
      skin,
      [
        [-0.076, 0.052, 0.061, 0.044],
        [-0.035, 0.092, 0.103, 0.02],
        [0.042, 0.121, 0.115, 0.012],
        [0.12, 0.123, 0.116, 0.003],
        [0.19, 0.084, 0.089],
      ],
      0.9,
    );
    oval(head, 0, 0.145, -0.021, 0.14, 0.107, 0.14, hair);
    oval(head, 0, 0.078, -0.075, 0.129, 0.142, 0.084, hair);
    oval(head, -0.039, 0.166, 0.068, 0.116, 0.057, 0.068, hair).rotation.z =
      0.29;
    if (i % 4 === 1) oval(head, 0, 0.182, -0.144, 0.093, 0.094, 0.09, hair);
    if (i % 4 === 3) oval(head, 0, 0.008, -0.132, 0.118, 0.22, 0.064, hair);
    if (i % 8 === 2) oval(head, 0, -0.042, 0.03, 0.098, 0.061, 0.093, hair);
    oval(head, 0, 0.031, 0.128, 0.018, 0.034, 0.024, skin);
    oval(head, 0, -0.012, 0.126, 0.036, 0.005, 0.006, mat(0x693127));
    limbs = [-1, 1].map((s) => {
      oval(head, s * 0.12, 0.042, 0, 0.018, 0.034, 0.023, skin);
      oval(head, s * 0.05, 0.059, 0.123, 0.013, 0.014, 0.009, rubber);
      oval(head, s * 0.052, 0.092, 0.12, 0.031, 0.006, 0.007, hair).rotation.z =
        -s * 0.1;
      if (i % 4 === 3)
        oval(head, s * 0.119, 0.007, 0.011, 0.01, 0.014, 0.011, brass);
      const hip = group(body, 0.098 * s, -0.003, 0),
        knee = group(hip, 0, -0.449, 0),
        foot = group(knee, 0, -0.449, 0),
        arm = group(spine, 0.229 * s, 0.396, 0),
        elbow = group(arm, 0, -0.312, 0),
        hand = group(elbow, 0, -0.279, 0);
      plate(
        hip,
        pants,
        [
          [-0.48, 0.072, 0.082],
          [-0.27, 0.088, 0.095],
          [-0.061, 0.092, 0.117],
          [0.04, 0.088, 0.099],
        ],
        0.94,
      );
      plate(
        knee,
        pants,
        [
          [-0.423, 0.058, 0.062],
          [-0.19, 0.075, 0.084],
          [0.03, 0.072, 0.084],
        ],
        0.94,
      );
      oval(foot, 0, -0.026, 0.041, 0.077, 0.066, 0.142, rubber);
      oval(foot, 0, -0.069, 0.046, 0.078, 0.022, 0.148, sole);
      oval(arm, 0, -0.109, 0, 0.075, 0.189, 0.085, shirt);
      drum(0, -0.25, 0, 0.061, 0.149, shirt, arm);
      plate(
        elbow,
        skin,
        [
          [-0.285, 0.033, 0.036],
          [-0.104, 0.052, 0.056],
          [0.015, 0.057, 0.061],
        ],
        1,
      );
      oval(hand, 0, -0.061, 0.008, 0.041, 0.083, 0.052, skin);
      oval(hand, -s * 0.033, -0.052, 0.046, 0.019, 0.047, 0.018, skin);
      return { s, hip, knee, foot, arm, elbow, hand };
    });
    }
    weld(body);
    // C3PO stays solid polished gold, like the film droid: no hologram shell.
    if (i === JARVIS.slot) {
      // One shared projection for the articulated body. Keep held objects solid.
      const gold = false;
      const projection = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec3 n;
          varying vec3 eye;
          varying float height;
          void main() {
            vec4 p = modelViewMatrix * vec4(position, 1.);
            n = normalMatrix * normal;
            eye = -p.xyz;
            height = (modelMatrix * vec4(position, 1.)).y;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `
          varying vec3 n;
          varying vec3 eye;
          varying float height;
          void main() {
            float rim = pow(1. - clamp(abs(dot(normalize(n), normalize(eye))), 0., 1.), 2.);
            float line = .5 + .5 * sin(height * 158.);
            line = mix(line, .5, smoothstep(.008, .03, fwidth(height)));
            vec3 tint = mix(${gold ? "vec3(.42,.24,.01)" : "vec3(.012,.18,.92)"}, ${gold ? "vec3(1.,.82,.22)" : "vec3(.24,.88,1.)"}, rim);
            gl_FragColor = vec4(tint * (.79 + .32 * line), .49 + .29 * rim + .13 * line);
            #include <colorspace_fragment>
          }`,
        extensions: { derivatives: true },
      });
      body.traverse(part => { if (part.isMesh) part.material = projection; });
    }
    // Things to hold, one set per activity.
    const [left, right] = limbs.map((l) => l.hand);
    const props = {
      cup: group(right, 0, -0.085, 0.06),
      read: group(body, 0, 0.3, 0.37),
      play: group(right, 0, -0.07, 0.03),
      lift: group(right, 0, -0.08, 0.02),
      lift2: group(left, 0, -0.08, 0.02),
      cook: group(right, 0, -0.08, 0.03),
    };
    drum(0, 0, 0, 0.034, 0.1, mat(0xf0e9e2, 0.3), props.cup);
    drum(0, 0.049, 0, 0.029, 0.006, mat(0x2a130b, 0.2), props.cup);
    soft(props.read, 0, 0, 0, 0.25, 0.17, 0.012, 0.005, black);
    soft(props.read, 0, 0, -0.008, 0.225, 0.146, 0.004, 0.001, neon(0xff5560, 1.1));
    props.read.rotation.x = 0.75;
    drum(0, 0.12, 0, 0.011, 1.5, mat(0xc08a58, 0.4), props.play);
    for (const g of [props.lift, props.lift2]) {
      axle(g, 0, 0, 0, 0.013, 0.2, alloy);
      for (const s of [-1, 1]) axle(g, s * 0.095, 0, 0, 0.055, 0.055, steel);
    }
    drum(0, -0.09, 0, 0.009, 0.26, brass, props.cook);
    for (const g of Object.values(props)) g.visible = false;
    root.visible = false;
    return {
      a: null, i, root, body, spine, head, limbs, props,
      phase: i, path: [], elapsed: 0, dest: "porta", sit: 0, moving: 0, work: 0,
    };
  });
}
function gait(v, t, dt, step, dest) {
  const { i, body, spine, head, limbs, root, path } = v;
  const stair = v.tread;
  v.phase = stair ? stair.phase * Math.PI : v.phase + step * 4.46;
  v.moving += ((step > 0 ? 1 : 0) - v.moving) * (1 - Math.exp(-dt * 12));
  v.work +=
    ((dest !== "idle" && !path.length ? 1 : 0) - v.work) *
    (1 - Math.exp(-dt * 6));
  let w = v.moving,
    work = v.work,
    phase = v.phase;
  const sway = Math.sin(t * 1.41 + i);
  body.position.y = stair
    ? 0.844 + 0.014 * Math.cos(phase * 2)
    : 0.982 - w * (0.026 + 0.054 * Math.sin(phase) ** 2);
  body.position.x = 0.023 * w * Math.cos(phase) + 0.009 * sway * (1 - w);
  spine.rotation.y = -0.143 * w * Math.sin(phase) + 0.066 * sway * (1 - w);
  spine.rotation.x = 0.061 * w + 0.08 * work + 0.018 * Math.sin(2.32 * t + i);
  head.rotation.y =
    (0.21 * Math.sin(0.89 * t + i) + 0.106 * sway) * (1 - w) -
    0.57 * spine.rotation.y;
  head.rotation.x = 0.14 * work + 0.058 * Math.sin(t * 1.31 + i) - 0.05 * w;
  for (let { s, hip, knee, foot, arm, elbow, hand } of limbs) {
    const swing = s * Math.sin(phase) * w,
      lift = Math.max(0, s * Math.cos(phase)) * w;
    let forward = swing * 0.335 + s * 0.036 * (1 - w);
    let height = lift * 0.119;
    if (stair) {
      // Each foot is planted for one tread and clears the next riser during swing.
      const { phase: q, dir, flight, stairPoint } = stair;
      const base =
        2 * Math.floor((q + 0.5 - (s > 0 ? 0 : 1)) / 2) + (s > 0 ? 0 : 1);
      const swingTime = Math.max(0, q - base - 0.5);
      const f = swingTime * swingTime * (3 - 2 * swingTime);
      const anchor = (n) => {
        const a = Math.max(0, Math.min(26, n + 0.5)) / 26;
        return stairPoint(flight, dir === 1 ? a : 1 - a);
      };
      const contact = anchor(base).lerp(anchor(base + 2), f);
      forward =
        (contact.x - root.position.x) * Math.sin(root.rotation.y) +
        (contact.z - root.position.z) * Math.cos(root.rotation.y);
      height =
        contact.y - root.position.y + 0.145 * Math.sin(Math.PI * swingTime);
    }
    const drop = body.position.y - 0.099 - height;
    const bend = 2 * Math.acos(Math.min(1, Math.hypot(forward, drop) / 0.898));
    hip.rotation.x = -Math.atan2(forward, drop) - bend / 2;
    hip.rotation.z = 0.044 * s;
    knee.rotation.x = bend;
    foot.rotation.x = -hip.rotation.x - bend + (stair ? 0 : 0.23 * lift);
    foot.rotation.z = -hip.rotation.z;
    // Solve upper and lower arm rotation from the wrist target above the keys.
    const tap = 0.5 + 0.5 * Math.sin(10 * t + s * 2 + i);
    const reach =
      0.447 -
      0.147 +
      0.021 * Math.sin(3 * t + s) -
      Math.sin(spine.rotation.x) * 0.396;
    const down = body.position.y + 0.095 + 0.396 - (1.079 + 0.032 * tap);
    const flex = Math.acos(
      Math.max(
        -1,
        Math.min(
          1,
          (reach ** 2 + down ** 2 - 0.312 ** 2 - 0.279 ** 2) /
            (2 * 0.312 * 0.279),
        ),
      ),
    );
    const shoulder =
      -Math.atan2(reach, down) +
      Math.atan2(0.279 * Math.sin(flex), 0.312 + 0.279 * Math.cos(flex)) -
      spine.rotation.x;
    arm.rotation.z = s * ((0.107 + 0.035 * sway) * (1 - work) - 0.136 * work);
    arm.rotation.x = (0.423 * swing + 0.091) * (1 - work) + shoulder * work;
    elbow.rotation.x =
      (-0.237 - 0.36 * w + 0.032 * sway) * (1 - work) - flex * work;
    hand.rotation.x =
      (1 - work) * 0.09 * sway +
      work * (-Math.PI / 2 - shoulder + flex - spine.rotation.x + 0.087);
    hand.rotation.z = -s * work * 1.37;
  }
}

// Two holographic panels at ULTRON's place. The left one shows the task and its
// steps, the right one a live view for the kind of work in progress.
function workDesk({ T, world, group }) {
  const panel = (x, w, h, yaw) => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = Math.round((640 * h) / w);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const holder = group(world, x, 1.62, 1.12);
    holder.rotation.y = yaw;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map,
        color: new T.Color(1.55, 1.55, 1.55),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    mesh.renderOrder = 5;
    holder.add(mesh);
    holder.visible = false;
    return { holder, mesh, map, ctx: c.getContext("2d"), W: c.width, H: c.height };
  };
  return { task: panel(-1.02, 1.3, 0.86, 0.42), live: panel(1.02, 1.3, 0.86, -0.42), next: 0 };
}
function drawDesk(desk, duty, t) {
  const kind = activityOf(duty),
    ember = "#ff3448",
    pale = "#ffe9ea";
  const frame = ({ ctx: c, W, H }, title) => {
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#14060ae8";
    c.fillRect(0, 0, W, H);
    c.strokeStyle = ember;
    c.lineWidth = 5;
    c.strokeRect(3, 3, W - 6, H - 6);
    c.fillStyle = ember;
    c.font = "bold 27px Segoe UI, sans-serif";
    c.fillText(title, 28, 48);
    c.fillRect(28, 64, W - 56, 2);
  };
  const lines = (c, text, x, y, width, gap, max) => {
    let row = "",
      count = 0;
    for (const word of text.split(/\s+/)) {
      if (row && c.measureText(row + " " + word).width > width) {
        if (++count === max) {
          c.fillText(row + "…", x, y);
          return y + gap;
        }
        c.fillText(row, x, y);
        y += gap;
        row = word;
      } else row = row ? row + " " + word : word;
    }
    c.fillText(row, x, y);
    return y + gap;
  };
  {
    const p = desk.task,
      c = p.ctx,
      steps = stepsOf(duty);
    frame(p, "ULTRON · " + pName(duty.project).toUpperCase());
    c.fillStyle = pale;
    c.font = "600 31px Segoe UI, sans-serif";
    let y = lines(c, (duty.task || "Tarefa em andamento").slice(0, 160), 28, 108, p.W - 56, 38, 3) + 8;
    const current = steps.findIndex((s) => !s.done);
    c.font = "24px Segoe UI, sans-serif";
    steps.forEach((s, i) => {
      if (y > p.H - 48) return;
      c.fillStyle = s.done || i === current ? ember : "#a88a90";
      c.strokeStyle = c.fillStyle;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(40, y - 8, 9, 0, 7);
      if (s.done) c.fill();
      else c.stroke();
      if (i === current) {
        c.beginPath();
        c.arc(40, y - 8, 14, t * 4, t * 4 + 4);
        c.stroke();
      }
      c.fillStyle = s.done || i === current ? pale : "#a88a90";
      c.fillText(s.t, 66, y);
      y += 35;
    });
    if (steps.length) {
      const part = steps.filter((s) => s.done).length / steps.length;
      c.fillStyle = "#ffffff26";
      c.fillRect(28, p.H - 26, p.W - 56, 7);
      c.fillStyle = ember;
      c.fillRect(28, p.H - 26, (p.W - 56) * part, 7);
    }
  }
  const p = desk.live,
    { ctx: c, W, H } = p;
  frame(p, ACTIVITIES[kind].toUpperCase());
  const noise = (n) => Math.abs(Math.sin(n * 91.7) * 437.5) % 1;
  if (kind === "code") {
    // Lines of code scroll while the last one is being typed.
    const top = Math.floor(t * 0.9),
      typed = (t * 0.9) % 1;
    for (let r = 0; r < 9; r++) {
      const n = top + r,
        last = r === 8;
      let x = 78 + 30 * Math.floor(noise(n) * 4);
      c.fillStyle = "#8a6069";
      c.font = "19px Consolas, monospace";
      c.fillText(String(n + 1), 28, 107 + r * 35);
      let room = (last ? typed : 1) * 420;
      for (let k = 0; k < 4 && room > 0; k++) {
        const w = Math.min(room, 36 + noise(n * 7 + k) * 105);
        c.fillStyle = [pale, ember, "#c9ced8", "#b9606c"][Math.floor(noise(n + k * 3) * 4)];
        c.fillRect(x, 93 + r * 35, w, 13);
        x += w + 12;
        room -= w + 12;
      }
      if (last && Math.sin(t * 9) > 0) {
        c.fillStyle = pale;
        c.fillRect(x, 88 + r * 35, 10, 23);
      }
    }
  } else if (kind === "review") {
    // Cards of evidence inspected one at a time by a moving lens.
    const at = Math.floor(t / 1.6) % 6;
    for (let k = 0; k < 6; k++) {
      const x = 30 + (k % 3) * 196,
        y = 88 + Math.floor(k / 3) * 156;
      c.fillStyle = k === at ? "#ff344844" : "#ffffff12";
      c.fillRect(x, y, 182, 142);
      for (let b = 0; b < 6; b++) {
        c.fillStyle = k === at ? ember : "#a85562";
        const h = 14 + noise(k * 11 + b) * 78;
        c.fillRect(x + 16 + b * 26, y + 122 - h, 17, h);
      }
    }
    c.strokeStyle = pale;
    c.lineWidth = 6;
    c.beginPath();
    const X = 121 + (at % 3) * 196 + 24 * Math.sin(t * 3),
      Y = 155 + Math.floor(at / 3) * 156 + 14 * Math.cos(t * 3);
    c.arc(X, Y, 40, 0, 7);
    c.moveTo(X + 29, Y + 29);
    c.lineTo(X + 58, Y + 58);
    c.stroke();
  } else if (kind === "test") {
    // Checks light up in sequence and start again.
    const lit = Math.floor(t * 5) % 60;
    for (let k = 0; k < 48; k++) {
      const x = 46 + (k % 8) * 72,
        y = 102 + Math.floor(k / 8) * 49;
      c.fillStyle = k < lit ? ember : "#ffffff1c";
      c.fillRect(x, y, 46, 32);
      if (k === lit) {
        c.strokeStyle = pale;
        c.lineWidth = 4;
        c.strokeRect(x - 3, y - 3, 52, 38);
      }
    }
  } else if (kind === "art") {
    // The helmet is drawn line by line.
    const strokes = [
      [[-88, 60], [-100, -40], [-80, -110], [-30, -140], [30, -140], [80, -110], [100, -40], [88, 60], [45, 130], [-45, 130], [-88, 60]],
      [[-104, -10], [-122, -40], [-128, -185], [-100, -80]],
      [[104, -10], [122, -40], [128, -185], [100, -80]],
      [[-82, -42], [-16, -4], [-28, 16], [-74, -14], [-82, -42]],
      [[82, -42], [16, -4], [28, 16], [74, -14], [82, -42]],
      [[-76, 34], [-50, 62], [-34, 48], [-17, 72], [0, 54], [17, 72], [34, 48], [50, 62], [76, 34], [48, 92], [30, 82], [12, 104], [-12, 104], [-30, 82], [-48, 92], [-76, 34]],
    ];
    let left = (t * 9) % 62;
    c.strokeStyle = ember;
    c.lineWidth = 6;
    c.lineJoin = "round";
    for (const line of strokes) {
      if (left <= 0) break;
      c.beginPath();
      line.slice(0, Math.ceil(left) + 1).forEach(([x, y]) => c.lineTo(W / 2 + x, 262 + y * 0.95));
      c.stroke();
      left -= line.length;
    }
  } else {
    // Commits travel along the branch.
    c.strokeStyle = "#a85562";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(50, 285);
    c.lineTo(W - 50, 285);
    c.moveTo(130, 285);
    c.bezierCurveTo(210, 285, 190, 165, 270, 165);
    c.lineTo(400, 165);
    c.bezierCurveTo(480, 165, 460, 285, 540, 285);
    c.stroke();
    c.fillStyle = ember;
    for (const [x, y] of [[80, 285], [280, 165], [390, 165], [555, 285]]) {
      c.beginPath();
      c.arc(x, y, 15, 0, 7);
      c.fill();
    }
    const u = (t * 0.5) % 1;
    c.fillStyle = pale;
    c.beginPath();
    c.arc(60 + u * 520, u < 0.2 || u > 0.92 ? 285 : 165, 10, 0, 7);
    c.fill();
  }
  desk.task.map.needsUpdate = desk.live.map.needsUpdate = true;
}

// One solution for both arms and legs: put the wrist in front of the shoulder.
// "reach" is ahead of the hip and "height" above the ground, both in body units.
function armTo(v, limb, reach, height, amount, bend = 0.1) {
  const { body, spine } = v,
    { s, arm, elbow, hand } = limb;
  const tilt = spine.rotation.x;
  const far = reach - Math.sin(tilt) * 0.396,
    down = body.position.y + 0.095 + 0.396 * Math.cos(tilt) - height;
  const flex = Math.acos(
    Math.max(-1, Math.min(1, (far ** 2 + down ** 2 - 0.312 ** 2 - 0.279 ** 2) / (2 * 0.312 * 0.279))),
  );
  const shoulder =
    -Math.atan2(far, down) +
    Math.atan2(0.279 * Math.sin(flex), 0.312 + 0.279 * Math.cos(flex)) -
    tilt;
  const mix = (part, axis, to) => (part.rotation[axis] += (to - part.rotation[axis]) * amount);
  mix(arm, "x", shoulder);
  mix(arm, "z", -s * bend);
  mix(elbow, "x", -flex);
  mix(hand, "x", -Math.PI / 2 - shoulder + flex - tilt + 0.1);
  mix(hand, "z", -s * 1.37);
}
function sitDown(v, height, amount) {
  const { body, spine, limbs } = v;
  body.position.x *= 1 - amount;
  body.position.y += (height + 0.1 - body.position.y) * amount;
  spine.rotation.y *= 1 - 0.8 * amount;
  for (const { s, hip, knee, foot } of limbs) {
    // On a high stool the feet hang.
    const drop = Math.min(0.86, body.position.y - 0.099),
      ahead = Math.min(0.43, Math.sqrt(0.8 - drop * drop));
    const forward = 0.036 * s + (ahead - 0.036 * s) * amount;
    const bend = 2 * Math.acos(Math.min(1, Math.hypot(forward, drop) / 0.898));
    hip.rotation.x = -Math.atan2(forward, drop) - bend / 2;
    knee.rotation.x = bend;
    foot.rotation.x = -hip.rotation.x - bend;
  }
}
// Moves somebody along the plan, onto the seat and off it again.
function live(v, spots, work, t, dt) {
  const { root } = v,
    s = spots.get(v.dest),
    before = root.position.clone();
  let turn = follow(v, dt);
  const there = !v.path.length;
  if (there && s) {
    const stay = s.seat && !v.leaving && (!work || work === v.dest);
    v.sit = Math.max(0, Math.min(1, v.sit + (stay ? dt : -dt) / 1.3));
    if (s.seat) root.position.lerpVectors(s.at, s.seat, v.sit * v.sit * (3 - 2 * v.sit));
    turn = s.yaw + (s.seat || s.act ? 0 : 0.24 * Math.sin(t * 0.5 + v.i));
  }
  const step = v.lifting || (there && v.sit) ? 0 : before.distanceTo(root.position);
  if (turn !== null) {
    const gap = Math.atan2(Math.sin(turn - root.rotation.y), Math.cos(turn - root.rotation.y));
    root.rotation.y += gap * (1 - Math.exp(-dt * 10));
  }
  return { spot: there ? s : null, step };
}
// Everyday poses of the team, at work and at rest.
function daily(v, spots, work, t, dt) {
  const { spot, step } = live(v, spots, work, t, dt);
  const act = spot?.act,
    run = act === "run";
  if (spot?.lift) v.root.position.y = spot.lift;
  gait(v, t, dt, run ? dt * 2.5 : step, "idle");
  const at = spot && (!spot.seat || v.sit > 0.98) ? 1 : 0;
  v.busy = (v.busy || 0) + (at - (v.busy || 0)) * (1 - Math.exp(-dt * 5));
  const s = v.sit * v.sit * (3 - 2 * v.sit),
    busy = act || spot?.seat ? v.busy : 0;
  for (const [id, g] of Object.entries(v.props)) g.visible = busy > 0.3 && id.replace("2", "") === act;
  if (s) {
    sitDown(v, spot.h, s);
    v.spine.rotation.x += ((act === "type" ? 0.1 : -0.06) - v.spine.rotation.x) * s;
  }
  if (!busy || run) return;
  const { head, spine, limbs, i } = v,
    q = t + i * 1.7,
    hip = v.body.position.y;
  const wave = (speed, k = 0) => Math.sin(q * speed + k);
  for (const limb of limbs) {
    const k = limb.s,
      right = k === 1;
    if (act === "type") {
      armTo(v, limb, 0.37 + 0.02 * wave(2.3, k), 0.772 + 0.022 * wave(9, k * 2), busy);
    } else if (act === "talk") {
      const speak = Math.max(0, wave(0.35)) * (right ? 1 : 0.4);
      armTo(v, limb, 0.4 + 0.05 * wave(2.1, k), 0.79 + speak * (0.24 + 0.07 * wave(3.1)), busy);
    } else if (act === "cup" && right) {
      const sip = Math.pow(Math.max(0, wave(0.55)), 3);
      armTo(v, limb, 0.36 - 0.13 * sip, hip + 0.2 + 0.36 * sip, busy, 0.1 + 0.25 * sip);
      limb.hand.rotation.z *= 1 - busy;
      limb.hand.rotation.x += (0.5 * sip - limb.arm.rotation.x - limb.elbow.rotation.x - spine.rotation.x - limb.hand.rotation.x) * busy;
    } else if (act === "read") armTo(v, limb, 0.35, hip + 0.29, busy, -0.02);
    else if (act === "arcade") armTo(v, limb, 0.39 + 0.02 * wave(7, k), 0.985 + 0.012 * wave(13, k * 2), busy);
    else if (act === "cook")
      armTo(v, limb, (right ? 0.44 : 0.36) + (right ? 0.05 * wave(4) : 0), right ? 1.24 + 0.02 * wave(4, 1.6) : 1.05, busy);
    else if (act === "sea") armTo(v, limb, 0.36, 1.13, busy, 0.16);
    else if (act === "play") {
      if (right) {
        armTo(v, limb, 0.34, 1.12, busy, 0.1);
        limb.hand.rotation.z *= 1 - busy;
        limb.hand.rotation.x += (-limb.arm.rotation.x - limb.elbow.rotation.x - spine.rotation.x - limb.hand.rotation.x) * busy;
      }
    } else if (act === "lift") {
      const curl = 0.5 + 0.5 * wave(2.2, right ? 0 : Math.PI);
      limb.arm.rotation.x += (-0.1 - limb.arm.rotation.x) * busy;
      limb.elbow.rotation.x += (-0.25 - 1.75 * curl - limb.elbow.rotation.x) * busy;
    } else if (spot?.seat) armTo(v, limb, 0.31, hip + 0.15, busy, 0.04);
  }
  if (act === "read" || act === "type" || act === "cook")
    head.rotation.x += ((act === "read" ? 0.36 : 0.12) - head.rotation.x) * busy;
}

// ULTRON works seated at the command table. "goal" is true while a task is running.
function command(v, spots, t, dt, goal, duty) {
  const { desk } = v;
  // The panels open once ULTRON is seated and close before the chair is left.
  const open = Math.max(0, v.sit * 4 - 3);
  for (const p of [desk.task, desk.live]) {
    p.holder.visible = open > 0.01;
    p.holder.scale.set(1, Math.max(0.02, open), 1);
    p.holder.position.y = 1.62 + 0.012 * Math.sin(t * 1.1 + p.holder.position.x);
    p.mesh.material.opacity = 0.94 * open;
  }
  if (goal) v.duty = duty;
  if (open > 0.01 && t > desk.next) {
    desk.next = t + (compactGPU ? 0.25 : 0.1);
    drawDesk(desk, v.duty, t);
  }
  const { root, body, spine, head, limbs } = v;
  const ease = (x) => x * x * (3 - 2 * x);
  const { spot, step } = live(v, spots, goal ? "desk" : null, t, dt);
  gait(v, t, dt, step / root.scale.x, "idle");
  if (spot?.act === "bench")
    for (const limb of limbs)
      armTo(v, limb, 0.42 + 0.04 * Math.sin(3 * t + limb.s), 0.83 + 0.02 * Math.sin(8 * t + 2 * limb.s), 1);
  const s = ease(v.sit);
  if (!s) return;
  const mix = (a, b) => a + (b - a) * s;
  body.position.x *= 1 - s;
  body.position.y = mix(body.position.y, 0.552);
  spine.rotation.x = mix(spine.rotation.x, 0.1 + 0.014 * Math.sin(1.7 * t));
  spine.rotation.y *= 1 - 0.8 * s;
  head.rotation.x = mix(head.rotation.x, 0.09 + 0.03 * Math.sin(0.9 * t));
  // Typing suits code. Other work is mostly done by hand on the live panel.
  const kind = activityOf(v.duty),
    beat = (t % 7) / 7,
    span = kind === "code" ? 0.24 : 0.68;
  const swipe =
    beat < span ? Math.min(1, 6 * beat, 6 * (span - beat)) * s : 0;
  const glance = Math.sin(0.43 * t);
  head.rotation.y = mix(
    head.rotation.y,
    (swipe ? 0 : 0.3 * glance) - 0.5 * ease(swipe),
  );
  head.rotation.x -= 0.16 * ease(swipe);
  for (const limb of limbs) {
    const { s: k, hip, knee, foot, arm, elbow, hand } = limb;
    // Same two-bone leg solution as the walk, with the foot ahead of the hip.
    const forward = mix(0.036 * k, 0.43),
      drop = body.position.y - 0.099;
    const bend = 2 * Math.acos(Math.min(1, Math.hypot(forward, drop) / 0.898));
    hip.rotation.x = -Math.atan2(forward, drop) - bend / 2;
    knee.rotation.x = bend;
    foot.rotation.x = -hip.rotation.x - bend;
    // Wrists hover above the keyboard and alternate while typing.
    const tap = 0.5 + 0.5 * Math.sin(9 * t + k * 2);
    const reach =
      0.335 + 0.018 * Math.sin(2.3 * t + k) - Math.sin(spine.rotation.x) * 0.396;
    const down = 0.552 + 0.095 + 0.396 - (0.822 + 0.024 * tap);
    const flex = Math.acos(
      Math.max(
        -1,
        Math.min(
          1,
          (reach ** 2 + down ** 2 - 0.312 ** 2 - 0.279 ** 2) /
            (2 * 0.312 * 0.279),
        ),
      ),
    );
    const shoulder =
      -Math.atan2(reach, down) +
      Math.atan2(0.279 * Math.sin(flex), 0.312 + 0.279 * Math.cos(flex)) -
      spine.rotation.x;
    arm.rotation.x = mix(arm.rotation.x, shoulder);
    arm.rotation.z = mix(arm.rotation.z, -0.1 * k);
    elbow.rotation.x = mix(elbow.rotation.x, -flex);
    hand.rotation.x = mix(
      hand.rotation.x,
      -Math.PI / 2 - shoulder + flex - spine.rotation.x + 0.1,
    );
    hand.rotation.z = mix(hand.rotation.z, -k * 1.37);
    // The model faces the table, so its left arm is the one beside the live panel.
    if (k === -1 && swipe) {
      const e = ease(swipe),
        to = (part, axis, value) =>
          (part.rotation[axis] += (value - part.rotation[axis]) * e);
      to(arm, "x", -1.24 + 0.09 * Math.sin(3.1 * t));
      to(arm, "z", -0.46 + 0.2 * Math.sin(2.2 * t));
      to(elbow, "x", -0.5 + 0.14 * Math.sin(3.1 * t));
      to(hand, "x", -0.2);
      to(hand, "z", 0);
    }
  }
}

// Workshop life: the arms tune the armour while ULTRON waits, and the board lists
// the latest public deliveries read from GitHub.
function workshop({ arms, board, boardMap }, t, present) {
  for (const { s, turn, lower, upper, wrist } of arms) {
    const q = t * 0.7 + s * 1.3;
    const ease = 0.03;
    const go = (part, axis, value) =>
      (part.rotation[axis] += (value - part.rotation[axis]) * ease);
    go(turn, "y", present ? -s * (1.1 + 0.16 * Math.sin(q)) : -s * 0.35);
    go(lower, "x", present ? 0.3 + 0.1 * Math.sin(q * 1.3) : -0.25);
    go(upper, "x", present ? 1.2 + 0.18 * Math.sin(q * 0.9 + 1) : 2.2);
    go(wrist, "x", present ? 0.7 + 0.3 * Math.sin(q * 1.7) : 0.6);
  }
  if (t < (board.next || 0)) return;
  board.next = t + 2;
  const items = PROJECTS.flatMap((p) =>
    (snapshots.get(p.id) || []).map((e) => ({ ...e, project: p.name })),
  )
    .sort((a, b) => b.time - a.time)
    .slice(0, 6);
  const key = items.map((e) => e.key).join() + (demo ? "demo" : "");
  if (key === board.key) return;
  board.key = key;
  const c = board.getContext("2d"),
    k = board.width / 1280,
    H = 819;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = "#0d0a0f";
  c.fillRect(0, 0, 1280, H + 1);
  c.fillStyle = "#ff3448";
  c.font = "bold 50px Segoe UI, sans-serif";
  c.fillText("ENTREGAS", 48, 82);
  c.font = "26px Segoe UI, sans-serif";
  c.fillStyle = "#a88a90";
  c.textAlign = "right";
  c.fillText("GitHub · mais recentes", 1232, 78);
  c.textAlign = "left";
  c.fillStyle = "#ff3448";
  c.fillRect(48, 108, 1184, 4);
  if (!items.length) {
    c.fillStyle = "#ffe9ea";
    c.font = "34px Segoe UI, sans-serif";
    c.fillText("Aguardando a leitura do GitHub", 48, 190);
  }
  const fit = (text, width) => {
    if (c.measureText(text).width <= width) return text;
    while (text && c.measureText(text + "…").width > width) text = text.slice(0, -1);
    return text + "…";
  };
  items.forEach((e, n) => {
    const y = 172 + n * 110;
    c.fillStyle = n ? "#ffffff0a" : "#ff344826";
    c.fillRect(48, y - 44, 1184, 98);
    c.fillStyle = "#ff3448";
    c.fillRect(48, y - 44, 7, 98);
    c.font = "bold 25px Segoe UI, sans-serif";
    c.fillText(fit(e.project + "  ·  " + e.kind, 760), 78, y - 6);
    c.fillStyle = "#a88a90";
    c.font = "24px Segoe UI, sans-serif";
    c.textAlign = "right";
    c.fillText(
      new Date(e.time).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
      1212,
      y - 6,
    );
    c.textAlign = "left";
    c.fillStyle = "#ffe9ea";
    c.font = "32px Segoe UI, sans-serif";
    c.fillText(fit(e.message, 1120), 78, y + 34);
  });
  boardMap.needsUpdate = true;
}

// Render portraits with the same materials and facial geometry as the live rig.
function portraits(T, renderer, world, crew) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(31, 1, 0.02, 3);
  scene.environment = world.environment;
  const key = new T.DirectionalLight(0xffe4d4, 1.72),
    rim = new T.DirectionalLight(0x9dcbff, 3);
  key.position.set(2, 4, 1);
  rim.position.set(-2, 3, -3);
  scene.add(key, rim, new T.HemisphereLight(0xbddaff, 0x987556, 0.5));
  renderer.setSize(128, 128, false);
  cam.position.set(-0.235, 1.837, 0.712);
  cam.lookAt(0, 1.746, 0);
  for (const v of crew) {
    const boss = v.boss,
      clone = v.body.clone();
    scene.background = new T.Color(boss ? v.a.color : TEAM_COLORS[v.i]).multiplyScalar(0.081);
    scene.add(clone);
    // ULTRON's fins need a wider frame.
    cam.fov = boss ? 41 : 31;
    cam.updateProjectionMatrix();
    cam.lookAt(0, boss ? 1.83 : 1.746, 0);
    renderer.render(scene, cam);
    v.portrait = renderer.domElement.toDataURL();
    if (boss) v.a.portrait = v.portrait;
    scene.remove(clone);
  }
  render();
}
