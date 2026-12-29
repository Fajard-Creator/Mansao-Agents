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
  function robot(a, i) {
    const root = group(),
      body = group(root, 0, 0.986, 0),
      spine = group(body, 0, 0.095, 0),
      head = group(spine, 0, 0.581, 0);
    const shell = mat(
      [0xd6d6ce, 0x524770, 0xb45d2c, 0xbcd5c3][i],
      0.265,
      [0.48, 0.68, 0.64, 0.32][i],
    );
    const trim = [steel, alloy, black, steel][i],
      accent = neon([0xe21b38, 0xc882ff, 0xff7114, 0x55ff9a][i], 3.9);
    const width = [1, 0.91, 1.08, 0.94][i];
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
    const tag = texture(256, 128, (c, w, h) => {
      c.fillStyle = "#101218";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "white";
      c.textAlign = "center";
      c.font = "bold 54px Segoe UI";
      c.fillText(a.name.toUpperCase(), 128, 83);
    });
    soft(spine, 0, 0.402, 0.148, 0.119, 0.052, 0.013, 0.004, black);
    obj(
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
    return { root, head };
  }
  const commander = robot({ name: "ULTRON" }, 0);
  commander.root.position.set(0, 0, 2.02);
  commander.root.scale.setScalar(1.23);
  design.commander = commander;
  return AGENTS.map((a, i) => {
    const root = group(),
      body = group(root, 0, 0.986, 0),
      spine = group(body, 0, 0.095, 0),
      head = group(spine, 0, 0.581, 0);
    const skin = mat([0xc17a51, 0xe2ac85, 0x814933, 0xb96b42][i], 0.78),
      hair = mat([0x271b19, 0x46241c, 0x181419, 0x271b17][i], 0.9),
      shirt = mat([0xd8cec0, 0x84334a, 0x92694b, 0x566270][i], 0.74),
      pants = mat([0x29292c, 0x353344, 0x333844, 0x29292c][i], 0.78),
      sole = mat(0xd8cec0),
      badge = neon(0xe21b38, 1.8);
    shadow(root, 0, 0, 1.2, 0.86);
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
    if (i === 1) oval(head, 0, 0.182, -0.144, 0.093, 0.094, 0.09, hair);
    if (i === 3) oval(head, 0, 0.008, -0.132, 0.118, 0.22, 0.064, hair);
    if (i === 2) oval(head, 0, -0.042, 0.03, 0.098, 0.061, 0.093, hair);
    oval(head, 0, 0.031, 0.128, 0.018, 0.034, 0.024, skin);
    oval(head, 0, -0.012, 0.126, 0.036, 0.005, 0.006, mat(0x693127));
    const limbs = [-1, 1].map((s) => {
      oval(head, s * 0.12, 0.042, 0, 0.018, 0.034, 0.023, skin);
      oval(head, s * 0.05, 0.059, 0.123, 0.013, 0.014, 0.009, rubber);
      oval(head, s * 0.052, 0.092, 0.12, 0.031, 0.006, 0.007, hair).rotation.z =
        -s * 0.1;
      if (i === 3)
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
    weld(body);
    const idle = new V(
      [-3.56, -1.44, 1.32, 3.38][i],
      0,
      [11.6, 11.8, 11.8, 11.6][i],
    );
    root.position.copy(idle);
    return {
      a,
      i,
      root,
      body,
      spine,
      head,
      limbs,
      idle,
      phase: i,
      path: [],
      dest: "idle",
      moving: 0,
      work: 0,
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
  for (let { a, body } of crew) {
    const clone = body.clone();
    scene.background = new T.Color(a.color).multiplyScalar(0.081);
    scene.add(clone);
    renderer.render(scene, cam);
    a.portrait = renderer.domElement.toDataURL();
    scene.remove(clone);
  }
  render();
}
