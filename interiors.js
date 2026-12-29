function buildVilla(lib) {
  const {
    T,
    V,
    pi,
    world,
    clock,
    night,
    group,
    obj,
    box,
    oval,
    drum,
    shadow,
    texture,
    halo,
    fx,
  } = lib;
  let seed = 43;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { maps, models, mirror } = fx;
  const mat = (color, roughness = 0.5, metalness = 0, options = {}) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      envMapIntensity: metalness > 0.4 ? 0.94 : 0.34,
      ...options,
    });
  function surface(
    key,
    color,
    rough,
    repeatX = 1,
    repeatY = 1,
    strength = 0.3,
  ) {
    const load = (suffix) => {
      let t = maps[key + suffix].clone();
      t.repeat.set(repeatX, repeatY);
      t.needsUpdate = true;
      return t;
    };
    return mat(color, rough, 0, {
      map: load("Diffuse"),
      normalMap: compactGPU ? null : load("nor_gl"),
      normalScale: new T.Vector2(strength, strength),
    });
  }
  const brass = mat(0x6a6d76, 0.25, 0.89),
    steel = mat(0x63666e, 0.32, 0.72),
    bronze = mat(0x3c3e46, 0.33, 0.68),
    black = mat(0x1d1e23, 0.43),
    ivory = mat(0xd6d8dd, 0.49);
  const marble = surface("stone", 0x8f9fcc, 0.39, 0.24, 0.24, 0.31),
    walnut = surface("walnut", 0x39343a, 0.46, 2, 1),
    oak = surface("walnut", 0x5d5a62, 0.36, 1, 1);
  const deck = surface("tile", 0x565d70, 0.245, 0.17, 0.17, 0.12),
    soffit = surface("walnut", 0x4d474d, 0.52, 0.22, 0.21),
    basalt = surface("cliff", 0x615d63, 0.81, 2, 1.3, 1.4),
    wall = surface("stone", 0x3f4148, 0.36);
  const neon = (color, k) =>
    new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
  const red = neon(0xec1016, 2.8),
    warm = neon(0xf01218, 2.3),
    hot = neon(0xfff0ea, 4),
    aqua = neon(0xec1016, 2.1);
  const glass = new T.MeshPhysicalMaterial({
    color: 0xb7d5ef,
    roughness: 0.095,
    metalness: 0.45,
    envMapIntensity: 1.28,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: T.DoubleSide,
  });
  if (compactGPU) {
    glass.forceSinglePass = true;
    glass.userData.batch = true;
  }
  const boxes = new Map();
  function soft(p, x, y, z, w, h, d, r, m) {
    const key = [w, h, d, r].join("/");
    if (!boxes.has(key))
      boxes.set(
        key,
        compactGPU
          ? new T.BoxGeometry(w, h, d)
          : new VillaKit.RoundedBoxGeometry(w, h, d, 3, r),
      );
    return obj(boxes.get(key), m, x, y, z, p);
  }
  function sweep(p, points, r, m, closed = false) {
    const c = new T.CatmullRomCurve3(points, closed);
    return obj(
      new T.TubeGeometry(
        c,
        compactGPU
          ? Math.max(6, points.length)
          : Math.max(40, points.length * 3),
        r,
        compactGPU ? 4 : 8,
        closed,
      ),
      m,
      0,
      0,
      0,
      p,
    );
  }
  function contour(x, z, w, d, r) {
    const a = x - w / 2,
      b = x + w / 2,
      c = -z - d / 2,
      e = -z + d / 2,
      s = new T.Shape();
    s.moveTo(a + r, c);
    s.lineTo(b - r, c);
    s.quadraticCurveTo(b, c, b, c + r);
    s.lineTo(b, e - r);
    s.quadraticCurveTo(b, e, b - r, e);
    s.lineTo(a + r, e);
    s.quadraticCurveTo(a, e, a, e - r);
    s.lineTo(a, c + r);
    s.quadraticCurveTo(a, c, a + r, c);
    return s;
  }
  function slab(p, shape, y, h, m, b = 0.022) {
    const g = new T.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: b > 0,
      bevelSegments: compactGPU ? 1 : 3,
      bevelThickness: b,
      bevelSize: b,
      curveSegments: compactGPU ? 9 : 22,
    });
    g.rotateX(-pi / 2);
    return obj(g, m, 0, y, 0, p);
  }
  function furnish(p, id, x, z, size, angle = 0, y = 0) {
    const scene = models[id].clone();
    const bounds = new T.Box3().setFromObject(scene),
      ext = bounds.getSize(new V()),
      center = bounds.getCenter(new V());
    const scale = size / ext.y,
      holder = group(p, x, y, z);
    scene.scale.setScalar(scale);
    scene.position.set(
      -center.x * scale,
      -bounds.min.y * scale,
      -center.z * scale,
    );
    holder.rotation.y = angle;
    holder.add(scene);
    if (y === 0) shadow(p, x, z, ext.x * scale * 1.9, ext.z * scale * 1.9);
    return holder;
  }
  // Local axes for the two angled work wings also define the walking targets.
  const wing = (p, x, z, yaw = 0) => {
    const g = group(p, x, 0, z);
    g.rotation.y = yaw;
    return g;
  };
  const floors = [group(), group(), group()],
    island = group(),
    roof = group();
  const social = wing(floors[0], 0, 10),
    ops = floors[1],
    top = wing(floors[2], 0, -10);
  const lab = wing(ops, -12, -2, 0.32),
    studio = wing(ops, 12, 0, -0.24);
  const rooms = [
    ["Jantar", "Lounge", "Oficina"],
    ["KLEOS", "Comando", "Clareza"],
    ["Jardim", "Executiva", "Suíte"],
  ];
  const centers = [
    [
      [-10, 9],
      [0, 10],
      [12, 11],
    ],
    [
      [-12, -2],
      [0, 0],
      [12, 0],
    ],
    [
      [-12, -11],
      [0, -10],
      [11, -10],
    ],
  ];
  const stone = mat(0xbfc2ca),
    graphite = mat(0x24252b),
    titanium = mat(0x66666a, 0.32, 0.68);
  const outline = new T.Shape();
  outline.moveTo(-19, 1);
  outline.bezierCurveTo(-20, 12, -10, 16, 2, 16);
  outline.bezierCurveTo(15.5, 16, 20.5, 14.5, 19, 3);
  outline.bezierCurveTo(21, -12, 21, -16, 12, -16);
  outline.bezierCurveTo(5, -16, 3, -14, -4, -14);
  outline.bezierCurveTo(-14, -14, -19, -10, -19, 1);
  slab(floors[0], outline, -0.94, 0.44, graphite);
  slab(floors[0], outline, -0.48, 0.39, stone, 0.025);
  slab(floors[0], outline, -0.075, 0.065, marble, 0);
  const edge = outline.getSpacedPoints(180).map((v) => new V(v.x, -0.55, -v.y));
  sweep(floors[0], edge, 0.045, red);
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i],
      b = edge[i + 1];
    if (a.z < 4) continue;
    for (const [y, h, m] of [
      [0.55, 1.1, glass],
      [1.11, 0.042, titanium],
      [0.07, 0.07, brass],
    ])
      box(
        (a.x + b.x) / 2,
        y,
        (a.z + b.z) / 2,
        a.distanceTo(b) + 0.01,
        h,
        0.045,
        m,
        floors[0],
      ).rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  }
  // Pavilion walls, deep reveals, fins, and separate roofs that retract in plan.
  function pavilion(p, w, h, title, side) {
    // Recessed flooring marks the threshold without a step in the circulation.
    slab(p, contour(0, -1.49, w - 0.25, 6.1, 1.27), -0.005, 0.011, brass, 0);
    slab(
      p,
      contour(0, -1.49, w - 0.42, 5.93, 1.2),
      0.007,
      0.008,
      side === -1 ? deck : side === 0 ? soffit : wall,
      0,
    );
    box(0, h / 2, -4.57, w, h, 0.48, walnut, p);
    box(0, h / 2, -4.29, w * 0.66, h - 0.28, 0.12, graphite, p);
    box(0, h - 0.2, -4.15, w - 0.36, 0.06, 0.15, warm, p);
    for (let s of [-1, 1]) {
      for (let j = 0; j < 8; j++)
        box(
          s * (w * 0.5 - 0.16 - j * 0.19),
          h / 2,
          -4.17,
          0.09,
          h,
          0.29,
          j % 4 ? oak : brass,
          p,
        );
      furnish(p, "potted_plant_04", s * (w / 2 - 0.8), -3.38, 1.7);
      if (!side || s === side) {
        box((s * w) / 2, h / 2, -0.86, 0.06, h, 7.4, glass, p);
        for (let z = -4.5; z <= 3; z += 2.45)
          box((s * w) / 2, h / 2, z, 0.12, h, 0.12, titanium, p);
      }
    }
    if (title) label(p, 0, h - 0.68, -4.12, title);
    const canopy = wing(roof, p.position.x, p.position.z, p.rotation.y);
    slab(canopy, contour(0, -0.9, w + 1.5, 9.8, 2.4), h, 0.34, stone);
    slab(
      canopy,
      contour(0, -0.9, w + 1.24, 9.57, 2.33),
      h - 0.11,
      0.09,
      soffit,
    );
    slab(canopy, contour(0, -0.9, w + 0.7, 9.1, 2.2), h + 0.35, 0.05, graphite);
    slab(canopy, contour(0, -0.9, w - 1.3, 7.1, 2), h + 0.41, 0.03, titanium);
  }
  pavilion(lab, 11, 4.25, "KLEOS", -1);
  pavilion(studio, 11, 4.05, "CLAREZA", 1);
  pavilion(top, 11.4, 4.9, "DIRETORIA", 0);
  const suite = wing(floors[2], 11, -9.7, -0.14);
  pavilion(suite, 10, 3.7, "", 1);
  rug(suite, 0, -0.2, 7.6, 5);
  soft(suite, 0, 0.84, -3.82, 6.2, 1.63, 0.53, 0.15, walnut);
  soft(suite, 0, 0.28, -1.33, 4.4, 0.49, 4.73, 0.21, graphite);
  soft(suite, 0, 0.65, -1.33, 4.2, 0.38, 4.56, 0.16, ivory);
  soft(suite, 0, 0.87, -0.46, 4.24, 0.21, 2.89, 0.1, wall);
  for (const s of [-1, 1]) {
    soft(suite, s, 1, -2.81, 1.81, 0.32, 0.94, 0.15, stone);
    consoleTable(suite, 2.86 * s, -2.8, 0.55, 0.55, 0.66);
    oval(suite, s * 2.86, 1, -2.8, 0.29, 0.29, 0.29, warm);
  }
  mural(suite, 0, -4.13, "#ff4a5a", 0);
  // Garden court and an open kitchen adjoining the dining zone.
  const garden = wing(floors[2], -12, -11);
  drum(0, 0.13, 0, 4.2, 0.26, graphite, garden, 0.73);
  drum(0, 0.28, 0, 4, 0.06, wall, garden, 0.72);
  for (let k = 0; k < 10; k++)
    furnish(
      garden,
      "fern_02",
      Math.cos(k * 2.4) * 2.8,
      Math.sin(k * 2.4) * 1.7,
      1 + rand(),
      k,
      0.3,
    );
  for (let i = 0; i < 7; i++)
    box(-5.2, 0.035, -3 + i * 1.1, 2.1, 0.09, 0.9, stone, garden);
  const kitchen = wing(floors[0], -15, 4.9, 1.36);
  soft(kitchen, 0, 0.52, 0, 6, 1.04, 1.35, 0.16, walnut);
  soft(kitchen, 0, 1.1, 0, 6.3, 0.16, 1.6, 0.08, stone);
  box(-1.2, 1.2, 0, 1.43, 0.04, 1, graphite, kitchen);
  bouquet(kitchen, 1.7, 1.2, 0);
  for (let j = -1; j <= 1; j++)
    consoleTable(kitchen, j * 1.5, 1.46, 0.42, 0.42, 0.72);
  // Sweeping loggia wraps the seaward elevation. The high atrium stays open.
  const arc = (a, y, r = 1) =>
    new V(17 * r * Math.sin(a) - 1, y, 4 + 10.9 * r * Math.cos(a));
  function band(a, b, y, h, width, m) {
    const s = new T.Shape();
    for (const [start, end, r] of [
      [a, b, 1],
      [b, a, 1 - width],
    ]) {
      for (let j = 0; j <= 64; j++) {
        const v = arc(start + ((end - start) * j) / 64, 0, r);
        if (!j && r === 1) s.moveTo(v.x, -v.z);
        else s.lineTo(v.x, -v.z);
      }
    }
    slab(roof, s, y, h, m, 0.01);
  }
  band(-1.85, 0.48, 4.45, 0.44, 0.43, stone);
  band(-1.85, 0.48, 4.35, 0.09, 0.43, soffit);
  band(-1.85, 0.48, 4.91, 0.08, 0.4, titanium);
  for (let a of [-1.74, -1.25, -0.82, -0.32, 0.32]) {
    const v = arc(a, 0, 0.91);
    drum(v.x, 2.21, v.z, 0.15, 4.42, titanium, floors[0]);
    drum(v.x, 0.29, v.z, 0.19, 0.58, brass, floors[0]);
  }
  for (let r of [0.6, 0.96])
    sweep(
      roof,
      Array.from({ length: 40 }, (_, j) =>
        arc(-1.84 + (2.29 * j) / 39, 4.34, r),
      ),
      0.035,
      warm,
    );
  chandelier(roof, -10, 8.8, 9);
  // The oculus ties the wings together above the command hub.
  const annulus = new T.Shape();
  annulus.absarc(0, 0.72, 5.92, 0, 2 * pi, false);
  const eye = new T.Path();
  eye.absarc(0, 0.72, 3.84, 0, 2 * pi, true);
  annulus.holes.push(eye);
  slab(roof, annulus, 4.52, 0.42, stone);
  slab(roof, annulus, 4.43, 0.08, walnut);
  for (const side of [-1, 1]) {
    drum(side * 4.12, 2.22, -3.42, 0.32, 4.44, graphite, ops);
    drum(side * 4.12, 1, -3.42, 0.33, 0.04, red, ops);
  }
  // Built-in planting shields the workshop from the workstations.
  for (const [x, z, yaw] of [
    [-10.65, 5.61, 0.13],
    [14.15, 5.47, -0.09],
    [9.75, 5.47, -0.09],
  ]) {
    const bed = wing(floors[0], x, z, yaw);
    slab(bed, contour(0, 0, 3.2, 0.94, 0.46), 0, 0.4, stone);
    slab(bed, contour(0, 0, 3, 0.85, 0.4), 0.41, 0.025, graphite, 0);
    for (let n = -2; n <= 2; n++)
      furnish(bed, "fern_02", n * 0.51, 0, 0.36 + rand() * 0.21, n, 0.4);
  }
  function label(p, x, y, z, text) {
    const map = texture(1024, 128, (c, w, h) => {
      c.font = "500 54px Segoe UI";
      c.textAlign = "center";
      c.fillStyle = "#ffe4e4";
      c.fillText(text.toUpperCase().split("").join("  "), w / 2, 86);
    });
    obj(
      new T.PlaneGeometry(5.35, 0.669),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        color: new T.Color(1.6, 1.6, 1.6),
      }),
      x,
      y,
      z,
      p,
    );
  }
  function chandelier(p, x, z, count) {
    drum(x, 4.448, z, count * 0.174, 0.047, brass, p);
    for (let j = 0; j < count; j++) {
      let a = j * 2.4,
        r = 0.11 + Math.sqrt(j) * 0.39,
        h = 3.14 + rand() * 0.81,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      drum(X, (h + 4.44) / 2, Z, 0.009, 4.44 - h, steel, p);
      drum(X, h + 0.137, Z, 0.054, 0.129, brass, p);
      oval(p, X, h, Z, 0.156, 0.156, 0.156, glass);
      oval(p, X, h, Z, 0.049, 0.091, 0.049, hot);
      halo(p, X, h, Z, 0.93, 0.93, 0xffd0c6, 0.35);
    }
  }
  function rug(p, x, z, w, d) {
    const carpet = surface("leather", 0x80838c, 0.9, 3, 3, 0.75);
    drum(x, 0.017, z, w / 2, 0.027, carpet, p, d / w);
  }
  function consoleTable(p, x, z, r, d, h = 0.8) {
    const a = d / r;
    shadow(p, x, z, r * 3.2, d * 3.2);
    drum(x, h * 0.49, z, r * 0.72, h * 0.96, bronze, p, a);
    drum(x, 0.11, z, r * 0.733, 0.08, brass, p, a);
    drum(x, h - 0.07, z, r * 0.97, 0.081, brass, p, a);
    drum(x, h, z, r, 0.089, wall, p, a);
  }
  function bouquet(p, x, y, z) {
    oval(p, x, y + 0.194, z, 0.217, 0.233, 0.217, ivory);
    drum(x, y + 0.36, z, 0.137, 0.112, brass, p);
    for (let i = 0; i < 13; i++) {
      let a = i * 2.4,
        X = x + Math.cos(a) * 0.32,
        Z = z + Math.sin(a) * 0.34,
        Y = y + 0.64 + rand() * 0.29;
      sweep(p, [new V(x, y + 0.39, z), new V(X, Y, Z)], 0.009, bronze);
      for (let j = 0; j < 4; j++)
        oval(
          p,
          X + 0.068 * Math.cos((j * pi) / 2),
          Y,
          Z + 0.069 * Math.sin((j * pi) / 2),
          0.062,
          0.042,
          0.068,
          ivory,
        ).rotation.x = j * 0.74;
    }
  }
  rug(social, 0, -1.38, 8.5, 4.51);
  furnish(social, "sofa_02", 0.07, -2.72, 1.485);
  for (let s of [-1, 1])
    furnish(
      social,
      "mid_century_lounge_chair",
      s * 3.21,
      -1.06,
      1.21,
      -s * 1.12,
    );
  consoleTable(social, 0, -0.61, 1.49, 0.75, 0.46);
  bouquet(social, 0.41, 0.515, -0.64);
  for (let j = 0; j < 3; j++)
    box(
      -0.58,
      0.567 + 0.059 * j,
      -0.64,
      0.62,
      0.056,
      0.403,
      [brass, ivory, steel][j],
      social,
    ).rotation.y = j * 0.13;
  consoleTable(social, -10.17, -1.21, 3.03, 1.21);
  for (let i = 0; i < 8; i++) {
    let a = (i * pi) / 4;
    furnish(
      social,
      "dining_chair_02",
      -10.17 + 3.56 * Math.sin(a),
      -1.21 + 1.88 * Math.cos(a),
      1.34,
      a + pi,
    );
    let X = -10.17 + 2.36 * Math.sin(a),
      Z = -1.21 + 0.94 * Math.cos(a);
    box(X, 0.852, Z, 0.53, 0.016, 0.339, black, social).rotation.y = a;
    drum(X + 0.33, 0.954, Z, 0.067, 0.21, glass, social);
  }
  bouquet(social, -10.17, 0.84, -1.21);
  // Backlit sculptural panels in the reception spaces.
  function mural(p, x, z, tint, kind) {
    const w = 4.96,
      h = 1.56;
    const map = texture(1536, 480, (ctx, width, height) => {
      let g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, "#0d1015");
      g.addColorStop(0.4, "#201c21");
      g.addColorStop(1, "#3a1b22");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = tint;
      for (let n = 0; n < 74; n++) {
        ctx.globalAlpha = 0.42 + 0.44 * Math.cos(n * 0.22);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let j = 0; j < width; j += 3) {
          let y =
            kind === 0
              ? 248 +
                101 * Math.sin(j * 0.006 + n * 0.031) * Math.cos(j * 0.004) -
                n +
                41
              : 250 +
                106 * Math.sin(j * 0.005 - n * 0.024) +
                52 * Math.cos(j * 0.011 + n * 0.014) +
                n * 0.75;
          ctx.lineTo(j, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(kind === 0 ? 811 : 479, 227, 118, 0, pi * 2);
      ctx.stroke();
    });
    box(x, 2.016, z, w + 0.083, h + 0.083, 0.12, brass, p);
    obj(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      2.016,
      z + 0.067,
      p,
    );
  }
  const screens = new Map();
  function display(p, x, y, z, w, h, theme, id = 0, angle = 0) {
    const base = group(p, x, y, z);
    base.rotation.y = angle;
    soft(base, 0, 0, 0, w + 0.096, h + 0.098, 0.077, 0.034, steel);
    const key = theme + ":" + id;
    if (!screens.has(key)) {
      const color = ["#ff7a5c", "#ff2b45", "#e8ebf2"][theme];
      const map = texture(1024, 512, (c, W, H) => {
        c.fillStyle = ["#1d0d0b", "#23060c", "#10131a"][theme];
        c.fillRect(0, 0, W, H);
        c.fillStyle = color;
        c.font = "bold 28px Segoe UI";
        c.fillText(
          ["K L E O S", "U L T R O N", "C L A R E Z A"][theme],
          39,
          56,
        );
        c.font = "18px Consolas";
        c.fillText(
          "0" + (id + 1) + "    /    " + ["ENGINE", "CORE", "SYSTEM"][theme],
          769,
          54,
        );
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(36, 80);
        c.lineTo(988, 80);
        c.stroke();
        for (let k = 0; k < 2; k++) {
          let mid = 175 + k * 194;
          c.fillStyle = color;
          c.globalAlpha = 0.09;
          c.fillRect(38, mid - 67, 265, 154);
          for (let n = 0; n < 6; n++) {
            c.globalAlpha = rand() * 0.57 + 0.24;
            c.fillRect(58, mid - 44 + n * 20, 48 + rand() * 167, 5);
          }
        }
        c.globalAlpha = 0.23;
        for (let j = 0; j < 13; j++) c.fillRect(340, 114 + j * 28, 647, 1);
        for (let i = 0; i < 24; i++) c.fillRect(349 + i * 27, 111, 1, 342);
        c.globalAlpha = 1;
        if (id % 4 === 0) {
          c.globalAlpha = 0.77;
          for (let j = 0; j < 26; j++) {
            c.beginPath();
            for (let k = 0; k < 78; k++) {
              let X = k * 8,
                Y =
                  405 -
                  j * 6 -
                  (88 + 19 * Math.cos(j * 0.25)) *
                    Math.exp(-(((k - 27 - id * 2 + j * 0.55) / 9) ** 2)) -
                  41 * Math.exp(-(((k - j * 0.61 - 49) / 11) ** 2)) +
                  17 * Math.sin(0.18 * k - 0.23 * j);
              c.lineTo(350 + X, Y);
            }
            c.stroke();
          }
        } else if (id % 4 === 3) {
          let points = Array.from({ length: 24 }, () => [
            363 + rand() * 590,
            129 + rand() * 295,
          ]);
          for (let [x, y] of points) {
            c.globalAlpha = 0.34;
            c.beginPath();
            for (let [u, v] of points)
              if (Math.hypot(x - u, y - v) < 135) {
                c.moveTo(x, y);
                c.lineTo(u, v);
              }
            c.stroke();
            c.globalAlpha = 1;
            c.beginPath();
            c.arc(x, y, 6, 0, pi * 2);
            c.fill();
          }
        } else if (id % 4 === 1) {
          c.translate(661, 275);
          for (let r = 1; r <= 5; r++) {
            c.beginPath();
            c.strokeStyle = color;
            c.globalAlpha = 0.14 * r;
            for (let j = 0; j <= 8; j++) {
              let a = (j * pi) / 4;
              c.lineTo(Math.cos(a) * 42 * r, Math.sin(a) * 33 * r);
            }
            c.stroke();
          }
          c.globalAlpha = 0.88;
          c.lineWidth = 4;
          c.beginPath();
          for (let j = 0; j < 8; j++) {
            let a = (j * pi) / 4,
              n = rand() * 100 + 70;
            c.lineTo(n * Math.cos(a), n * 0.87 * Math.sin(a));
          }
          c.closePath();
          c.stroke();
          c.globalAlpha = 0.28;
          c.fill();
        } else {
          c.lineWidth = 4;
          for (let j = 0; j < 3; j++) {
            c.beginPath();
            c.globalAlpha = 1 - j * 0.3;
            for (let i = 0; i <= 63; i++)
              c.lineTo(
                349 + i * 10,
                367 -
                  j * 49 -
                  1.73 * i +
                  Math.sin(i * 0.27 + id + j) * 43 +
                  rand() * 47,
              );
            c.stroke();
          }
        }
      });
      screens.set(
        key,
        new T.MeshBasicMaterial({ map, color: new T.Color(1.75, 1.75, 1.75) }),
      );
    }
    obj(new T.PlaneGeometry(w, h), screens.get(key), 0, 0, 0.042, base);
    return base;
  }
  for (let [p, x, j] of [
    [lab, 0, 0],
    [studio, 0, 2],
    [top, 0, 1],
  ]) {
    shadow(p, x, -1.81, 11, 4);
    const c = j === 0 ? warm : j === 1 ? red : aqua;
    if (j === 1) {
      slab(p, contour(x, -2.4, 8.66, 2.55, 1.2), 0.871, 0.11, walnut);
      slab(p, contour(x, -2.4, 8.64, 2.55, 1.2), 0.825, 0.032, brass);
      for (let s of [-1, 1])
        drum(x + 2.33 * s, 0.427, -2.37, 0.62, 0.84, bronze, p, 1.22);
      bouquet(p, 0, 1.02, -2.54);
    } else {
      for (let side of [-1, 1]) {
        const X = x + side * 2;
        soft(
          p,
          X,
          0.921,
          -1.8,
          3.938,
          0.167,
          1.347,
          0.072,
          j === 2 ? marble : steel,
        );
        soft(p, X, 0.846, -1.131, 3.905, 0.022, 0.037, 0.009, c);
        if (j === 2) soft(p, X, 0.42, -1.89, 1.34, 0.83, 0.79, 0.15, marble);
      }
    }
    for (let k = 0; k < 4; k++) {
      let X = x - 3 + 2 * k;
      if (j === 0) soft(p, X, 0.412, -2.03, 0.562, 0.819, 0.831, 0.045, steel);
      box(X, 1.23, -1.792, 0.081, 0.48, 0.081, brass, p);
      box(X, 1.012, -1.78, 0.51, 0.022, 0.27, steel, p);
      display(
        p,
        X,
        j === 1 ? 1.42 : 1.63,
        -1.68,
        j === 1 ? 1.08 : 1.571,
        j === 1 ? 0.53 : 0.774,
        j,
        k,
      );
      box(X, 1.023, -1.297, 0.714, 0.047, 0.252, steel, p);
      for (let n = 0; n < 4; n++)
        for (let col = -6; col <= 6; col++)
          box(
            X + col * 0.049,
            1.05,
            -1.377 + n * 0.056,
            0.043,
            0.013,
            0.041,
            j === 2 ? ivory : bronze,
            p,
          );
      halo(
        p,
        X,
        1.42,
        -1.536,
        2.05,
        1.2,
        [0xff4a36, 0xff143a, 0xb04858][j],
        0.18,
      );
    }
    if (p === lab && j === 0)
      for (let s of [-1, 1])
        display(p, x + 1.46 * s, 2.28, -4.238, 2.5, 1.18, j, s + 6);
    if (j === 2) display(p, x + 0.24, 2.37, -4.02, 3.64, 1.011, 2, 6);
  }
  for (let s of [-1, 1]) {
    furnish(top, "modern_arm_chair_01", s * 4.34, 0.51, 1.16, -s * 1.25);
    furnish(top, "potted_plant_04", s * 4.4, -3.48, 1.52);
  }
  // Workshop. ULTRON waits on the assembly ring, beside the armour bay and the
  // board that lists real deliveries from GitHub.
  const shop = group(social, 10.7, 0, 0.4);
  const bay = (inset) => contour(0, 0, 10.5 - inset, 7 - inset, 2.7 - inset / 2);
  slab(shop, bay(0), 0.002, 0.012, titanium, 0);
  slab(shop, bay(0.16), 0.004, 0.016, deck, 0);
  mirror(shop, bay(0.5), 0.024);
  sweep(
    shop,
    bay(0.32)
      .getSpacedPoints(120)
      .slice(0, -1)
      .map((v) => new V(v.x, 0.03, -v.y)),
    0.02,
    red,
    true,
  );
  const spot = new V(0, 0, 0.5);
  drum(spot.x, 0.02, spot.z, 1.32, 0.03, graphite, shop);
  for (const [r, m] of [
    [1.3, red],
    [1.02, titanium],
    [0.62, red],
  ])
    ring(shop, spot.x, 0.04, spot.z, r, m, 0.017);
  for (let k = 0; k < 12; k++) {
    const a = (k * pi) / 6;
    box(
      spot.x + 1.16 * Math.sin(a),
      0.038,
      spot.z + 1.16 * Math.cos(a),
      0.03,
      0.012,
      0.17,
      k % 3 ? steel : red,
      shop,
    ).rotation.y = a;
  }
  // Assembly arms stay behind the ring, so the way out is clear. They move, so they
  // live outside the floors, whose repeated meshes are merged into instances.
  const rig = group(world, 10.7, 0, 10.4);
  const arms = [-1, 1].map((s) => {
    const base = group(rig, s * 1.85, 0, -0.42);
    shadow(shop, s * 1.85, -0.42, 1.5, 1.5);
    drum(0, 0.11, 0, 0.4, 0.22, graphite, base);
    drum(0, 0.235, 0, 0.33, 0.03, red, base);
    const turn = group(base, 0, 0.25, 0);
    drum(0, 0.13, 0, 0.23, 0.26, titanium, turn);
    const lower = group(turn, 0, 0.3, 0);
    const pivot = (p, r, w) => {
      drum(0, 0, 0, r, w, steel, p).rotation.z = pi / 2;
      drum(0, 0, 0, r * 0.55, w + 0.02, red, p).rotation.z = pi / 2;
    };
    pivot(lower, 0.17, 0.32);
    soft(lower, 0, 0.55, 0, 0.18, 1.02, 0.22, 0.05, ivory);
    soft(lower, 0, 0.55, 0.115, 0.05, 0.7, 0.02, 0.008, red);
    const upper = group(lower, 0, 1.12, 0);
    pivot(upper, 0.13, 0.27);
    soft(upper, 0, 0.42, 0, 0.13, 0.76, 0.15, 0.04, ivory);
    const wrist = group(upper, 0, 0.84, 0);
    pivot(wrist, 0.09, 0.2);
    drum(0, 0.13, 0, 0.055, 0.2, steel, wrist);
    for (const k of [-1, 1])
      soft(wrist, k * 0.055, 0.29, 0, 0.025, 0.17, 0.06, 0.008, titanium);
    turn.rotation.y = -s * 0.95;
    lower.rotation.x = 0.28;
    upper.rotation.x = 1.25;
    wrist.rotation.x = 0.75;
    return { s, turn, lower, upper, wrist };
  });
  // Four armour capsules. buildCrew places the prototypes inside.
  const vitrine = glass.clone();
  vitrine.opacity = 0.07;
  const capsules = [0, 1, 2, 3].map((k) => {
    const x = -3.1 + k * 1.26,
      z = -2.72;
    drum(x, 0.09, z, 0.56, 0.18, graphite, shop);
    drum(x, 0.19, z, 0.5, 0.02, red, shop);
    drum(x, 2.62, z, 0.56, 0.2, graphite, shop);
    drum(x, 2.51, z, 0.3, 0.02, hot, shop);
    drum(x, 1.35, z, 0.53, 2.32, vitrine, shop);
    box(x, 1.35, z - 0.53, 0.5, 2.4, 0.06, walnut, shop);
    box(x, 1.35, z - 0.49, 0.03, 2.2, 0.02, red, shop);
    halo(shop, x, 1.3, z - 0.3, 1.5, 2.9, 0xff1a30, 0.2);
    return shop.localToWorld(new V(x, 0.2, z));
  });
  box(-1.21, 2.79, -2.86, 5.2, 0.14, 0.86, titanium, shop);
  box(-1.21, 2.78, -2.42, 5.1, 0.03, 0.03, red, shop);
  // Delivery board.
  const boardBase = group(shop, 3.05, 0, -2.6);
  boardBase.rotation.y = -0.16;
  soft(boardBase, 0, 1.6, -0.06, 3.5, 2.36, 0.12, 0.04, graphite);
  for (const s of [-1, 1]) box(s * 1.3, 0.24, -0.06, 0.12, 0.48, 0.3, titanium, boardBase);
  box(0, 0.36, 0.01, 3.3, 0.025, 0.03, red, boardBase);
  const board = document.createElement("canvas");
  board.width = compactGPU ? 768 : 1280;
  board.height = board.width * 0.64;
  const boardMap = new T.CanvasTexture(board);
  boardMap.colorSpace = T.SRGBColorSpace;
  boardMap.anisotropy = 8;
  obj(
    new T.PlaneGeometry(3.4, 2.176),
    new T.MeshBasicMaterial({ map: boardMap, color: new T.Color(1.5, 1.5, 1.5) }),
    0,
    1.6,
    0.012,
    boardBase,
  );
  // Workbench facing the terrace.
  soft(shop, 3.5, 0.86, 1.2, 2.3, 0.09, 0.95, 0.04, graphite);
  soft(shop, 3.5, 0.81, 1.69, 2.2, 0.02, 0.02, 0.006, red);
  for (const s of [-1, 1]) soft(shop, 3.5 + s * 0.85, 0.41, 1.2, 0.3, 0.82, 0.7, 0.04, steel);
  display(shop, 2.95, 1.32, 0.95, 0.98, 0.55, 1, 1, 0.1);
  display(shop, 4.05, 1.32, 0.95, 0.98, 0.55, 1, 3, -0.1);
  // Light lines join every wing to the command table.
  for (const points of [
    [[-3.9, -0.4], [-5.4, -0.3], [-7, -0.55]],
    [[3.9, -0.4], [5.2, 0.1], [7, 0.35]],
    [[0, -4.05], [0, -5], [0, -6.1]],
    [[1.6, 2.35], [3.4, 2.75], [5.2, 4], [6.15, 6.4], [6.3, 7.4]],
  ])
    for (const s of [-0.09, 0.09])
      sweep(
        floors[0],
        points.map(([x, z], i) => {
          const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return new V(x - (s * (b[1] - a[1])) / l, 0.012, z + (s * (b[0] - a[0])) / l);
        }),
        0.016,
        red,
      );
  // Navigation globe. Coastlines come from Natural Earth's 1:110m land polygons.
  const globe = group(ops, 0, 2.51, -0.709);
  const land = texture(2048, 1024, (c, w, h) => {
    c.fillStyle = "#fff";
    c.beginPath();
    for (const coords of window.ultronAssets.land) {
      coords.forEach(([x, y], i) =>
        c[i ? "lineTo" : "moveTo"](((x + 180) / 360) * w, ((90 - y) / 180) * h),
      );
      c.closePath();
    }
    c.fill();
  });
  const geo = new T.SphereGeometry(
    1.391,
    compactGPU ? 48 : 96,
    compactGPU ? 24 : 48,
  );
  obj(
    geo,
    new T.ShaderMaterial({
      uniforms: { map: { value: land } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 st;varying float rim;void main(){st=uv;vec4 p=modelViewMatrix*vec4(position,1.);rim=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D map;varying vec2 st;varying float rim;void main(){
 float mask=texture2D(map,st).a;
 float dots=1.-smoothstep(.2,.44,length(fract(st*vec2(234.,117.))-.5));
 vec2 cell=abs(fract(st*vec2(24.,12.))-.5);
 float grid=smoothstep(.472,.495,max(cell.x,cell.y));
 float c=mask*(.47+dots*1.91)+pow(rim,3.)*2.4+grid*.47;
 gl_FragColor=vec4(vec3(.19,.001,.006)+c*vec3(1.32,.081,.098),min(1.,.66+c*.22));}`,
    }),
    0,
    0,
    0,
    globe,
  );
  function ring(p, x, y, z, r, m, thickness = 0.017) {
    let o = obj(
      new T.TorusGeometry(
        r,
        thickness,
        compactGPU ? 4 : 8,
        compactGPU ? 72 : 144,
      ),
      m,
      x,
      y,
      z,
      p,
    );
    o.rotation.x = pi / 2;
    return o;
  }
  ring(globe, 0, 0, 0, 1.67, red, 0.009).rotation.y = 0.18;
  ring(globe, 0, 0, 0, 1.925, red, 0.007).rotation.y = -0.15;
  ring(roof, 0, 4.443, -0.72, 3.84, red, 0.041);
  ring(roof, 0, 4.449, -0.72, 3.96, red, 0.03);
  ring(ops, 0, 0.025, -0.73, 3.925, red, 0.023).scale.y = 0.78;
  consoleTable(ops, 0, -0.73, 3.361, 2.01, 0.824);
  ring(ops, 0, 0.88, -0.73, 1.571, red);
  ring(ops, 0, 0.88, -0.73, 1.411, red);
  for (let j = 0; j < 8; j++) {
    let a = (j - 3.5) * 0.383;
    display(
      ops,
      Math.sin(a) * 2.79,
      1.14,
      -0.73 + 1.55 * Math.cos(a),
      0.747,
      0.399,
      1,
      j,
      a * 0.67,
    ).rotation.x = -0.37;
  }
  for (let s of [-1, 1]) {
    display(ops, s * 2.41, 2.47, -2.64, 1.38, 0.778, 1, s + 2, -s * 0.23);
    display(ops, s * 2.39, 3.45, -2.84, 1.36, 0.69, 1, s + 3, -s * 0.23);
    furnish(ops, "modern_arm_chair_01", s * 3.37, 0.515, 1.157, -s * 1.97);
  }
  // Flush stone medallion below the holographic table.
  drum(0, -0.002, -0.73, 3.97, 0.025, graphite, ops, 0.79);
  ring(ops, 0, 0.028, -0.73, 4.11, brass, 0.027).scale.y = 0.78;
  const core = new T.PointLight(0xff1423, 14, 6.3);
  core.position.set(0, 2.3, -0.39);
  ops.add(core);
  halo(ops, 0, 2.39, -1.01, 7, 6, 0xff1527, 0.37);
  // One continuous headland. Shared profile for the plateau, strata and foot of the cliff.
  const shore = (x) =>
    -22 +
    33 * Math.exp(-((x / 25) ** 2)) +
    3 * Math.sin(x * 0.097 + 0.34) +
    2 * Math.sin(x * 0.32);
  const ground = surface("cliff", 0x57553e, 0.96, 3, 4);
  function strip(rows, material) {
    const pos = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= 240; i++) {
      const x = i - 120;
      for (let j = 0; j < rows.length; j++) {
        const [y, z] = rows[j](x);
        pos.push(x, y, z);
        uv.push(x / 9, (y + z * 0.35) / 8);
        let n = i * rows.length + j;
        if (i && j)
          idx.push(
            n - rows.length - 1,
            n - rows.length,
            n,
            n - rows.length - 1,
            n,
            n - 1,
          );
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    obj(g, material, 0, 0, 0, island);
  }
  const lip = (x) => [-1, shore(x)];
  strip(
    [
      (x) => [10 + 5 * Math.sin(x * 0.127) + 2 * Math.sin(x * 0.41), -130],
      (x) => [
        -1 + Math.max(0, Math.abs(x) - 26) * 0.05 * (1.3 + Math.sin(0.34 * x)),
        -43,
      ],
      lip,
    ],
    ground,
  );
  strip(
    [
      lip,
      ...[2, 5, 8, 12, 16].map((h) => (x) => [
        -h,
        shore(x) + 0.19 * h + 1.6 * rand(),
      ]),
    ],
    basalt,
  );
  box(0, -0.54, -39, 5, 0.89, 53, graphite, island);
  for (let s of [-1, 1])
    box(s * 2.42, -0.08, -39, 0.12, 0.06, 53, stone, island);
  const sea = new T.ShaderMaterial({
    uniforms: { clock, night },
    vertexShader: `
    varying vec2 p;
    void main(){vec4 v=modelMatrix*vec4(position,1.);p=v.xz;gl_Position=projectionMatrix*viewMatrix*v;}`,
    fragmentShader: `varying vec2 p;uniform float clock,night;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*41343.71);}
    float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
    void main(){
      float x=p.x;
      float d=p.y+22.-33.*exp(-x*x/625.)-3.*sin(x*.097+.34)-2.*sin(x*.32)-3.;
      float n=noise(p*vec2(.5,1.4)+clock*.31)+.45*noise(p*vec2(1.8,4.)-clock*.41);
      float f=sin(d*2.6+clock*1.75+n*4.);
      vec3 c=mix(vec3(.019,.063,.095),vec3(.058,.29,.29),exp(-abs(d)*.067))*(.46+n*.75);
      c+=vec3(.61,.71,.66)*smoothstep(.84,1.22,n+f*.37)*exp(-abs(d)*.19);
      c+=vec3(.7,.45,.28)*smoothstep(1.12,1.41,n)*.55;
      c=mix(c,vec3(.68,.42,.33),smoothstep(33.,115.,length(p)));gl_FragColor=vec4(c*mix(vec3(1.),vec3(.16,.24,.39),night),1.);
    }`,
  });
  obj(new T.PlaneGeometry(350, 350), sea, 0, -12, 0, island).rotation.x =
    -pi / 2;
  const crag = new T.IcosahedronGeometry(1, compactGPU ? 0 : 2),
    attr = crag.attributes.position;
  for (let n = 0; n < attr.count; n++) {
    const v = new V().fromBufferAttribute(attr, n);
    const h =
      0.94 +
      0.083 * Math.sin(v.y * 7 + v.x * 3) * Math.sin(v.z * 6) +
      0.059 * Math.sin(v.x * 16 + v.z * 5);
    v.multiplyScalar(h);
    attr.setXYZ(n, v.x, v.y, v.z);
  }
  crag.computeVertexNormals();
  for (let i = 0; i < 130; i++) {
    const x = (i - 65) * 0.86;
    const rock = obj(crag, basalt, x, -8.3, shore(x) + 1.6 + rand(), island);
    rock.scale.set(1 + rand() * 2, 4 + rand() * 2.5, 1 + rand() * 2.1);
    rock.rotation.y = i;
    const foot = obj(crag, basalt, x, -12.8, shore(x) + 3 + rand() * 6, island);
    foot.scale.set(1 + rand(), 0.9 + rand() * 2, 1 + rand() * 2);
  }
  const foliage = mat(0x374634, 0.9),
    sage = mat(0x627055, 0.9);
  for (let i = 0; i < 450; i++) {
    const x = rand() * 105 - 52,
      z = shore(x) - rand() * 45;
    if (z < -45 || Math.abs(x) < 3 || (Math.abs(x) < 22 && z > -19 && z < 19))
      continue;
    const h = 1 + rand() * 3;
    const m = obj(crag, i % 3 ? foliage : sage, x, -1, z, island);
    m.scale.set(h, h * 0.7, h * 0.8);
    if (i % 2 === 0) {
      for (const side of [-1, 1]) {
        const crown = obj(
          crag,
          side > 0 ? foliage : sage,
          x + side * h * 0.56,
          -0.12 + h * 0.22,
          z + h * 0.24,
          island,
        );
        crown.scale.set(h * 0.62, h * 0.38, h * 0.53);
        crown.rotation.y = i;
      }
    }
    if (i % 7 === 0) {
      drum(x, 1, z, 0.21, 4, walnut, island);
      for (let j = 0; j < 3; j++)
        obj(crag, foliage, x, 2 + j, z, island).scale.set(
          2 - j * 0.5,
          1.85,
          1.9 - j * 0.5,
        );
    }
  }
  return {
    rooms,
    centers,
    floors,
    roof,
    globe,
    island,
    mat,
    soft,
    brass,
    steel,
    bronze,
    black,
    neon,
    sweep,
    lab,
    studio,
    top,
    glass,
    capsules,
    arms,
    board,
    boardMap,
    spot: shop.localToWorld(spot.clone()),
  };
}
