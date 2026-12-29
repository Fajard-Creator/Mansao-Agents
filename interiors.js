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
  const screens = new Map();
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
  // Local axes for the angled work wings also define the walking targets.
  const wing = (p, x, z, yaw = 0) => {
    const g = group(p, x, 0, z);
    g.rotation.y = yaw;
    return g;
  };
  const curve = (points, closed = true) =>
    new T.CatmullRomCurve3(points.map(([x, z]) => new V(x, 0, z)), closed, "centripetal");
  const shapeOf = (points, n = 160) =>
    new T.Shape(curve(points).getSpacedPoints(n).slice(0, -1).map((v) => new T.Vector2(v.x, -v.z)));
  const stone = mat(0xbfc2ca),
    white = mat(0xdfe1e6, 0.42),
    graphite = mat(0x24252b),
    titanium = mat(0x66666a, 0.32, 0.68);

  // Three levels. Ground and command share a floor, the upper floor and the
  // arsenal can be shown or hidden on their own.
  const UP = LEVEL.upper,
    DOWN = LEVEL.cellar;
  const ground = group(),
    ops = group(),
    upper = group(world, 0, UP, 0),
    cellar = group(world, 0, DOWN, 0),
    // Meshes that move, or that must not be merged with the floor.
    cellarLive = group(world, 0, DOWN, 0),
    fittings = group(),
    island = group(),
    roof = group();
  const placed = (p, id) => wing(p, ...WINGS[id].slice(0, 3));
  const [lab, studio, lounge, dining, kitchen, terrace, games, gym] = [
    "lab", "studio", "lounge", "dining", "kitchen", "terrace", "games", "gym",
  ].map((id) => placed(ground, id));
  const top = placed(upper, "top");
  const rooms = [
    ["KLEOS", "Comando", "Clareza"],
    ["Cozinha", "Jantar", "Sala", "Terraço", "Jogos", "Academia"],
    ["Diretoria", "Suíte master", "Quarto 1", "Quarto 2", "Banheiros"],
    ["Arsenal"],
  ];
  const levels = ["Trabalho", "Casa · térreo", "Casa · andar superior", "Subsolo"];
  // x, z, floor height, framing distance and, for covered rooms, hide the floor above.
  const centers = [
    [[-15.6, -0.6, 0, 16.5], [0, 0.6, 0, 15], [15, -0.8, 0, 13.5]],
    [[-15.2, 9.2, 0, 11], [-9.8, 11.8, 0, 11], [0, 12, 0, 12], [13, 11, 0, 11.5], [-6.7, -15.6, 0, 13, true], [6.7, -15.6, 0, 13, true]],
    [[0, -16, UP, 13], [13.1, -16, UP, 13], [-15.2, -16, UP, 11], [-7, -16, UP, 11], [-10.9, -16, UP, 10]],
    [[0, 0.4, DOWN, 23]],
  ];

  // Ground slab: one continuous curve over the cliff.
  const plan = [
    [-24.5, -2], [-23.2, 6], [-18, 12.5], [-9, 16.6], [1, 17.6], [11, 16.6], [19, 12.5],
    [23, 6], [24, -3], [23, -12], [19.5, -19], [11, -21.3], [0, -21.6], [-11, -21.3],
    [-19, -19], [-23, -11],
  ];
  const outline = shapeOf(plan, 220);
  slab(ground, outline, -0.94, 0.44, graphite);
  slab(ground, outline, -0.48, 0.39, white, 0.025);
  slab(ground, outline, -0.075, 0.065, marble, 0);
  const edge = curve(plan).getSpacedPoints(200);
  sweep(ground, edge.slice(0, -1).map((v) => new V(v.x, -0.55, v.z)), 0.045, red, true);
  // Glass guard: a sheet, a rail and a base along any line.
  function guard(p, points, from = () => true) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i],
        b = points[i + 1];
      if (!from(a, b)) continue;
      const l = a.distanceTo(b) + 0.01,
        turn = -Math.atan2(b.z - a.z, b.x - a.x);
      for (const [y, h, m] of [[0.55, 1.1, glass], [1.11, 0.042, titanium], [0.05, 0.07, brass]])
        box((a.x + b.x) / 2, a.y + y, (a.z + b.z) / 2, l, h, 0.045, m, p).rotation.y = turn;
    }
  }
  guard(ground, edge, (a) => a.z > 4.5);

  // Work pavilions: deep back wall, fins, glass on the outer side and their own roof.
  function pavilion(p, { w, h, title, side = 0, front = 1.56, floor = wall, canopy = true }) {
    const depth = front + 4.55,
      mid = (front - 4.55) / 2;
    slab(p, contour(0, mid, w - 0.1, depth, 0.9), -0.005, 0.011, brass, 0);
    slab(p, contour(0, mid, w - 0.28, depth - 0.18, 0.84), 0.007, 0.008, floor, 0);
    box(0, h / 2, -4.57, w, h, 0.48, walnut, p);
    box(0, h / 2, -4.29, w * 0.7, h - 0.28, 0.12, graphite, p);
    box(0, h - 0.2, -4.15, w - 0.36, 0.06, 0.15, warm, p);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 7; j++)
        box(s * (w * 0.5 - 0.16 - j * 0.19), h / 2, -4.17, 0.09, h, 0.29, j % 4 ? oak : brass, p);
      if (!side || s === side) {
        const l = depth - 0.4;
        box((s * w) / 2, h / 2, mid, 0.06, h, l, glass, p);
        for (let k = 0; k <= 3; k++)
          box((s * w) / 2, h / 2, mid - l / 2 + (l * k) / 3, 0.12, h, 0.12, titanium, p);
      }
    }
    if (title) label(p, 0, h - 0.62, -4.12, title);
    if (!canopy) return;
    const cover = wing(roof, p.position.x, p.position.z, p.rotation.y);
    slab(cover, contour(0, mid, w + 1.9, depth + 2.6, 3), h, 0.42, white, 0.09);
    slab(cover, contour(0, mid, w + 1.5, depth + 2.2, 2.8), h - 0.1, 0.09, soffit);
    slab(cover, contour(0, mid, w - 0.6, depth + 0.2, 2.2), h + 0.43, 0.06, titanium);
    sweep(
      cover,
      contour(0, mid, w + 1.94, depth + 2.64, 3).getSpacedPoints(100).slice(0, -1).map((v) => new V(v.x, h + 0.02, -v.y)),
      0.035, red, true,
    );
  }
  // A place to work seated: desk, screen, keyboard and chair. z is the seat.
  function chair(p, x, z, yaw, seat = black) {
    const g = wing(p, x, z, yaw);
    drum(0, 0.03, 0, 0.27, 0.04, steel, g);
    drum(0, 0.22, 0, 0.035, 0.38, steel, g);
    soft(g, 0, 0.42, 0.02, 0.48, 0.07, 0.46, 0.03, seat);
    soft(g, 0, 0.8, 0.26, 0.44, 0.56, 0.05, 0.022, seat);
    soft(g, 0, 0.6, 0.27, 0.06, 0.4, 0.03, 0.012, titanium);
    return g;
  }
  function workplace(p, x, z, theme, id) {
    const accent = theme === 2 ? hot : red;
    const d = z - 0.72;
    soft(p, x, 0.69, d, 1.82, 0.055, 0.84, 0.025, theme === 2 ? white : graphite);
    soft(p, x, 0.655, d + 0.4, 1.74, 0.014, 0.014, 0.004, accent);
    for (const s of [-1, 1]) soft(p, x + s * 0.8, 0.33, d, 0.05, 0.66, 0.7, 0.02, steel);
    box(x, 0.83, d - 0.22, 0.05, 0.28, 0.05, steel, p);
    soft(p, x, 0.722, d - 0.2, 0.34, 0.012, 0.2, 0.004, steel);
    display(p, x, 1.14, d - 0.17, 1.2, 0.58, theme, id);
    soft(p, x, 0.727, d + 0.32, 0.52, 0.018, 0.17, 0.006, theme === 2 ? steel : black);
    soft(p, x, 0.738, d + 0.32, 0.47, 0.006, 0.12, 0.002, theme === 2 ? ivory : steel);
    chair(p, x, z, 0);
  }
  // KLEOS: ten places, six at the back and four at the front, with an aisle between.
  pavilion(lab, { w: 12.6, h: 4.3, title: "KLEOS", side: -1, front: 4.9, floor: deck });
  DESKS.kleos.forEach(([x, z], k) => workplace(lab, x, z, 0, k % 8));
  for (const s of [-1, 1]) display(lab, s * 2.4, 2.55, -4.2, 4.2, 1.5, 0, s + 6);
  furnish(lab, "potted_plant_04", -5.7, 4.1, 1.5);
  furnish(lab, "potted_plant_04", 5.4, 4.2, 1.3);
  // Clareza: four places and a small sitting corner.
  pavilion(studio, { w: 10, h: 4.1, title: "CLAREZA", side: 1, front: 3.4, floor: wall });
  DESKS.clareza.forEach(([x, z], k) => workplace(studio, x, z, 2, k));
  display(studio, 0, 2.45, -4.18, 4.4, 1.3, 2, 6);
  furnish(studio, "potted_plant_04", 4.4, 2.6, 1.45);
  rug(studio, 2.1, 2, 3.6, 2);
  consoleTable(studio, 2.1, 2, 0.6, 0.5, 0.46);
  for (const s of [-1, 1]) furnish(studio, "mid_century_lounge_chair", 2.1 + s * 1.35, 2, 1.02, (-s * pi) / 2);

  // Command: the round heart of the house. Every wing opens to this circle.
  drum(0, -0.002, 0, 5.95, 0.025, graphite, ops);
  mirror(ops, contour(0, 0, 11.86, 11.86, 5.92), 0.024);
  ring(ops, 0, 0.026, 0, 5.9, red, 0.032);
  ring(ops, 0, 0.026, 0, 5.62, titanium, 0.02);
  ring(ops, 0, 0.022, 0, 7.75, brass, 0.02);
  for (let k = 0; k < 48; k++) {
    const a = (k * pi) / 24;
    box(5.76 * Math.sin(a), 0.016, 5.76 * Math.cos(a), 0.035, 0.012, 0.2, k % 4 ? steel : red, ops).rotation.y = a;
  }
  consoleTable(ops, 0, 0, 4.4, 2.9, 0.824);
  for (const r of [1.5, 1.95, 2.25]) ring(ops, 0, 0.885, 0, r, red);
  for (let j = 0; j < 12; j++) {
    const a = (j - 5.5) * 0.36;
    if (Math.abs(a) < 0.8) continue;
    display(ops, Math.sin(a) * 3.75, 1.16, 2.38 * Math.cos(a), 0.86, 0.46, 1, j % 8, a * 0.74).rotation.x = -0.34;
  }
  for (const s of [-1, 1]) {
    furnish(ops, "modern_arm_chair_01", s * 4.95, 1.3, 1.157, -s * 1.97);
    for (const [y, r] of [[2.5, 5.05], [3.4, 5.15]])
      display(ops, s * 3.3, y, -Math.sqrt(r * r - 10.9), 1.75, 0.8, 1, s + (y > 3 ? 4 : 2), -s * 0.4);
  }
    // Navigation globe. Coastlines come from Natural Earth's 1:110m land polygons.
  const globe = group(ops, 0, 3.05, 0);
  globe.scale.setScalar(1.42);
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

  ring(globe, 0, 0, 0, 1.67, red, 0.009).rotation.y = 0.18;
  ring(globe, 0, 0, 0, 1.86, red, 0.007).rotation.y = -0.15;
  const core = new T.PointLight(0xff1423, 24, 9);
  core.position.set(0, 2.6, 0.4);
  ops.add(core);
  halo(ops, 0, 3, -0.6, 10, 8.4, 0xff1527, 0.36);
  // Light lines run from the circle to every wing.
  for (const points of [
    [[-5.9, 1.3], [-7.2, 1.7], [-8.6, 1.9]],
    [[5.9, 0.9], [7.4, 1], [9.2, 0.8]],
    [[0, 5.95], [0, 7.2], [0, 9]],
    [[-3.9, 4.5], [-5.8, 6.6], [-7.6, 8.8]],
    [[3.9, 4.5], [6.6, 7], [9.6, 9]],
    [[0, -5.95], [0, -6.8], [0, -7.7]],
  ])
    for (const s of [-0.09, 0.09])
      sweep(
        ground,
        points.map(([x, z], i) => {
          const a = points[Math.max(0, i - 1)],
            b = points[Math.min(points.length - 1, i + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return new V(x - (s * (b[1] - a[1])) / l, 0.012, z + (s * (b[0] - a[0])) / l);
        }),
        0.016, red,
      );

  // Lift: a glass drum through the three levels, open on the sides people use.
  function shaft(p, h, openings) {
    const [x, z] = SHAFT;
    drum(x, 0.022, z, 1.22, 0.03, graphite, p);
    ring(p, x, 0.04, z, 1.16, red, 0.026);
    ring(p, x, 0.04, z, 0.62, titanium, 0.014);
    ring(p, x, h - 0.06, z, 1.18, red, 0.03);
    ring(p, x, h, z, 1.18, titanium, 0.06);
    const gap = 0.56;
    openings.forEach((a, k) => {
      const next = openings[(k + 1) % openings.length] + (k === openings.length - 1 ? pi * 2 : 0);
      const start = a + gap,
        span = next - a - 2 * gap;
      const pane = obj(
        new T.CylinderGeometry(1.15, 1.15, h, compactGPU ? 10 : 28, 1, true, start, span),
        glass, x, h / 2, z, p,
      );
      pane.renderOrder = 1;
      for (const b of [start, start + span])
        box(x + 1.15 * Math.sin(b), h / 2, z + 1.15 * Math.cos(b), 0.07, h, 0.07, titanium, p).rotation.y = b;
    });
  }
  shaft(ops, UP - 0.55, [-pi / 2, pi / 2]);

  // Lounge. Sofa and armchairs are sized to the people, like the terrace
  // bench (seat ~0.45 high): at the old heights (1.485 / 1.21) the cushions
  // were so deep and high that sitters perched on the front edge.
  rug(lounge, 0, 0.15, 9.4, 5.6);
  furnish(lounge, "sofa_02", 0, -2.1, 1.02);
  for (const s of [-1, 1]) furnish(lounge, "mid_century_lounge_chair", s * 3.35, 0.35, 1.02, -s * 1.3);
  consoleTable(lounge, 0, 0.82, 1.35, 0.62, 0.46);
  bouquet(lounge, 0.41, 0.515, 0.8);
  for (let j = 0; j < 3; j++)
    box(-0.58, 0.567 + 0.059 * j, 0.8, 0.62, 0.056, 0.403, [brass, ivory, steel][j], lounge).rotation.y = j * 0.13;
  // Dining for eight.
  rug(dining, 0, 0, 8, 5.4);
  consoleTable(dining, 0, 0, 2.7, 1.12);
  bouquet(dining, 0, 0.84, 0);
  for (const [x, z, yaw] of CHAIRS) furnish(dining, "dining_chair_02", x, z, 1.34, yaw);
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4 + 0.3,
      X = 2 * Math.sin(a),
      Z = 0.75 * Math.cos(a);
    drum(X, 0.852, Z, 0.17, 0.014, ivory, dining);
    drum(X + 0.27, 0.93, Z, 0.045, 0.17, glass, dining);
  }
  // Kitchen: island with stools, and a tall wall with fridge and oven.
  soft(kitchen, 0, 0.47, 0, 4.4, 0.94, 1.1, 0.07, walnut);
  soft(kitchen, 0, 0.97, 0.08, 4.7, 0.09, 1.42, 0.035, white);
  soft(kitchen, 0, 0.05, 0.56, 4.3, 0.02, 0.02, 0.006, red);
  box(-1.1, 1.02, -0.05, 1.05, 0.015, 0.62, black, kitchen);
  for (const [x, z] of [[-1.35, -0.2], [-0.85, -0.2], [-1.35, 0.1], [-0.85, 0.1]]) ring(kitchen, x, 1.03, z, 0.09, red, 0.007);
  box(1.05, 1.02, 0, 0.75, 0.02, 0.45, steel, kitchen);
  sweep(kitchen, [new V(1.05, 1.02, -0.32), new V(1.05, 1.42, -0.32), new V(1.05, 1.45, -0.1), new V(1.05, 1.33, -0.06)], 0.018, titanium);
  for (let j = -1; j <= 1; j++) {
    drum(j * 1.35, 0.36, 1.12, 0.035, 0.7, steel, kitchen);
    drum(j * 1.35, 0.03, 1.12, 0.22, 0.04, steel, kitchen);
    drum(j * 1.35, 0.72, 1.12, 0.21, 0.07, black, kitchen);
  }
  soft(kitchen, 0, 0.47, -2.45, 5.2, 0.94, 0.7, 0.04, graphite);
  soft(kitchen, 0, 0.965, -2.43, 5.24, 0.05, 0.76, 0.02, white);
  soft(kitchen, 2.15, 1.1, -2.45, 0.95, 2.2, 0.74, 0.04, titanium);
  box(2.15, 1.1, -2.07, 0.012, 2.05, 0.02, black, kitchen);
  soft(kitchen, 2.3, 1.15, -2.06, 0.03, 0.8, 0.04, 0.01, red);
  soft(kitchen, -2.15, 1.1, -2.45, 0.9, 2.2, 0.74, 0.04, graphite);
  box(-2.15, 1.42, -2.07, 0.62, 0.44, 0.02, black, kitchen);
  box(-2.15, 1.42, -2.058, 0.5, 0.02, 0.01, hot, kitchen);
  drum(0.5, 1.15, -2.4, 0.12, 0.3, steel, kitchen);
  // Terrace: fire pit and a round bench, open towards the house.
  drum(0, 0.018, 0, 3.6, 0.03, deck, terrace);
  ring(terrace, 0, 0.034, 0, 3.55, red, 0.022);
  drum(0, 0.2, 0, 0.86, 0.4, graphite, terrace);
  ring(terrace, 0, 0.41, 0, 0.8, titanium, 0.05);
  drum(0, 0.4, 0, 0.72, 0.03, neon(0xff2a08, 1.5), terrace);
  for (let k = 0; k < 14; k++)
    oval(terrace, 0.52 * Math.sin(k * 2.4) * (0.4 + rand() * 0.8), 0.44, 0.52 * Math.cos(k * 2.4) * (0.4 + rand() * 0.8), 0.1, 0.07, 0.1, black);
  halo(terrace, 0, 0.9, 0, 3.4, 2.9, 0xff4a18, 0.45);
  const flame = new T.ShaderMaterial({
    uniforms: { clock },
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: "varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 st;uniform float clock;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*41343.71);}
      float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(h(a),h(a+vec2(1,0)),b.x),mix(h(a+vec2(0,1)),h(a+1.),b.x),b.y);}
      void main(){vec2 p=st;float w=n(vec2(p.x*4.,p.y*3.-clock*2.4))+.5*n(vec2(p.x*9.,p.y*6.-clock*4.));
      float body=smoothstep(.5,.05,abs(p.x-.5+.16*(w-.7)*p.y)/(1.04-p.y));float a=body*smoothstep(1.,.15,p.y+.42*w*p.y)*smoothstep(0.,.08,p.y);
      gl_FragColor=vec4(mix(vec3(2.6,.25,.05),vec3(3.,1.5,.5),a*a),a);}`,
  });
  for (let k = 0; k < 3; k++) {
    const f = obj(new T.PlaneGeometry(1.25, 1.35), flame, 0, 1.05, 0, terrace);
    f.rotation.y = (k * pi) / 3 + 0.2;
    f.renderOrder = 4;
  }
  function bench(y, h, r0, r1, m, a = 2.45) {
    const s = new T.Shape();
    s.absarc(0, 0, r1, -a, a, false);
    s.absarc(0, 0, r0, a, -a, true);
    const g = slab(terrace, s, y, h, m, 0.03);
    return g;
  }
  bench(0.03, 0.36, 2.02, 2.86, graphite);
  bench(0.4, 0.09, 2.0, 2.72, ivory);
  bench(0.4, 0.52, 2.74, 2.92, walnut);
  for (const a of [0.2, 1.5, 2.6]) furnish(terrace, "potted_plant_04", 3.95 * Math.sin(a), 3.95 * Math.cos(a), 1.35);
  // Planting beside the work wings.
  for (const [x, z, yaw] of [[-20.6, 7.2, 0.5], [19.6, 6.4, -0.4], [21.6, -8.6, 1.35], [-21.2, -9.6, -1.2]]) {
    const bed = wing(ground, x, z, yaw);
    slab(bed, contour(0, 0, 3.6, 1.1, 0.5), 0, 0.4, white);
    slab(bed, contour(0, 0, 3.4, 0.95, 0.44), 0.41, 0.025, graphite, 0);
    for (let n = -2; n <= 2; n++) furnish(bed, "fern_02", n * 0.6, 0, 0.6 + rand() * 0.4, n, 0.4);
  }

  // Under the upper floor: games on the left, gym on the right, front door between.
  pavilion(games, { w: 10.4, h: 4.5, title: "JOGOS", floor: soffit, canopy: false });
  const table = wing(games, -1.9, -0.9);
  soft(table, 0, 0.72, 0, 2.75, 0.2, 1.5, 0.05, walnut);
  soft(table, 0, 0.825, 0, 2.5, 0.02, 1.26, 0.006, mat(0x7a1220, 0.95));
  for (const x of [-1.15, 1.15]) for (const z of [-0.5, 0.5]) drum(x, 0.31, z, 0.08, 0.62, titanium, table);
  for (const [x, z, m] of [[0.7, 0, ivory], [-0.6, 0.1, red], [-0.5, -0.25, black], [0.1, 0.35, hot], [-0.9, -0.05, steel]]) oval(table, x, 0.87, z, 0.035, 0.035, 0.035, m);
  box(0, 2.9, -0.9, 1.9, 0.05, 0.16, hot, wing(games, -1.9, 0));
  for (const [k, x] of [[0, 2], [1, 3.55]]) {
    soft(games, x, 0.95, -3.55, 0.9, 1.9, 0.8, 0.05, graphite);
    soft(games, x, 0.88, -3.02, 0.86, 0.07, 0.42, 0.02, steel);
    display(games, x, 1.4, -3.12, 0.74, 0.5, 0, k + 1).rotation.x = -0.16;
    box(x, 1.82, -3.13, 0.8, 0.12, 0.02, red, games);
    for (const s of [-1, 1]) box(x + s * 0.46, 0.95, -3.14, 0.02, 1.8, 0.02, red, games);
    for (const s of [-1, 0, 1]) oval(games, x + s * 0.16, 0.94, -2.95, 0.035, 0.03, 0.035, s ? red : hot);
  }
  mural(games, 2.75, -4.21, "#ff4a5a", 1);
  pavilion(gym, { w: 10.4, h: 4.5, title: "ACADEMIA", floor: deck, canopy: false });
  for (const x of TREADMILLS) {
    soft(gym, x, 0.1, -1.3, 0.86, 0.16, 1.9, 0.04, graphite);
    box(x, 0.185, -1.3, 0.62, 0.012, 1.75, black, gym);
    for (const s of [-1, 1]) {
      box(x + s * 0.4, 0.65, -2.1, 0.05, 1.1, 0.05, titanium, gym);
      box(x + s * 0.4, 1.05, -1.85, 0.05, 0.05, 0.6, titanium, gym);
      box(x + s * 0.4, 0.19, -1.3, 0.02, 0.01, 1.7, red, gym);
    }
    display(gym, x, 1.38, -2.08, 0.62, 0.36, 1, 2);
  }
  display(gym, -0.4, 2.6, -4.2, 3.6, 1.25, 1, 5);
  const rack = wing(gym, 3.3, -3.4);
  for (const y of [0.45, 0.95]) {
    box(0, y, 0, 2.3, 0.05, 0.4, steel, rack);
    for (let k = 0; k < 5; k++) {
      const x = -0.92 + k * 0.46;
      for (const s of [-1, 1]) drum(x, y + 0.11, s * 0.13, 0.085, 0.1, k % 2 ? graphite : titanium, rack).rotation.x = pi / 2;
      drum(x, y + 0.11, 0, 0.02, 0.2, titanium, rack).rotation.x = pi / 2;
    }
  }
  for (const s of [-1, 1]) box(s * 1.12, 0.55, 0, 0.06, 1.1, 0.42, graphite, rack);
  soft(gym, 3.3, 0.44, -0.7, 0.42, 0.1, 1.5, 0.04, mat(0x7a1220, 0.7));
  for (const z of [-1.25, -0.15]) box(3.3, 0.2, z, 0.4, 0.4, 0.06, steel, gym);
  // Front door, where the road arrives.
  for (const s of [-1, 1]) {
    box(s * 1.42, 2.25, -19.4, 0.16, 4.5, 0.3, titanium, ground);
    box(s * 1.28, 2.2, -19.4, 0.03, 4.3, 0.05, red, ground);
    box(s * 0.62, 2.1, -19.55, 1.2, 4.2, 0.06, glass, ground);
  }
  box(0, 4.4, -19.4, 3, 0.2, 0.34, titanium, ground);
  soft(ground, 0, 0.012, -16.6, 2.1, 0.014, 5.2, 0.005, surface("leather", 0x7a1220, 0.95, 1, 3, 0.7));

  // Upper floor: a crescent that embraces the circle, with rooms side by side.
  const crescent = (r, tip, back, wide) => {
    const s = new T.Shape(),
      a = 0.99;
    s.moveTo(-wide, back - 1.2);
    s.lineTo(-wide, 9.9);
    s.quadraticCurveTo(-wide + 0.2, 9.1, -wide + 2, 8.9);
    s.lineTo(-11.8, 8.7);
    s.quadraticCurveTo(-10.2, 8.4, -tip, 5.7);
    s.quadraticCurveTo(-tip + 0.6, 4.5, -r * Math.sin(a), r * Math.cos(a));
    s.absarc(0, 0, r, pi / 2 + a, pi / 2 - a, true);
    s.quadraticCurveTo(tip - 0.6, 4.5, tip, 5.7);
    s.quadraticCurveTo(10.2, 8.4, 11.8, 8.7);
    s.lineTo(wide - 2, 8.9);
    s.quadraticCurveTo(wide - 0.2, 9.1, wide, 9.9);
    s.lineTo(wide, back - 1.2);
    s.quadraticCurveTo(wide, back, wide - 1.2, back);
    s.lineTo(-wide + 1.2, back);
    s.quadraticCurveTo(-wide, back, -wide, back - 1.2);
    return s;
  };
  const loft = crescent(8.35, 8.9, 20.2, 18.6);
  slab(upper, loft, -0.52, 0.3, white, 0.06);
  slab(upper, loft, -0.2, 0.12, graphite, 0.02);
  slab(upper, loft, -0.06, 0.05, marble, 0);
  const rim = loft.getSpacedPoints(260).map((v) => new V(v.x, 0, -v.y));
  const front = (v) => v.z > -9.5;
  // The run of the front edge starts and ends at the back corners.
  const run = [];
  {
    const first = rim.findIndex(front);
    for (let k = first; k < rim.length && front(rim[k]); k++) run.push(rim[k]);
  }
  sweep(upper, run.map((v) => new V(v.x, -0.36, v.z)), 0.045, red);
  guard(upper, run, (a, b) => Math.hypot((a.x + b.x) / 2 - SHAFT[0], (a.z + b.z) / 2 - SHAFT[1]) > 1.28);
  shaft(upper, 3.6, [pi]);
  for (const s of [-1, 1]) {
    drum(s * 8.05, UP / 2 - 0.26, -5.35, 0.27, UP - 0.52, white, ops);
    drum(s * 8.05, 1, -5.35, 0.285, 0.04, red, ops);
    drum(s * 13, UP / 2 - 0.26, -10.4, 0.22, UP - 0.52, white, ops);
  }
  // Partitions. Rooms stay open to the gallery, as in a cutaway model.
  const H = 3.15;
  box(0, H / 2, -19.75, 36.6, H, 0.2, graphite, upper);
  for (const x of [-18.3, -12.3, -9.4, -4.7, 4.7, 8.3, 18.3]) {
    box(x, H / 2, -16.2, 0.16, H, 7.1, Math.abs(x) > 18 ? glass : white, upper);
    box(x, H + 0.02, -16.2, 0.18, 0.04, 7.1, red, upper);
    box(x, H / 2, -12.62, 0.2, H, 0.08, titanium, upper);
  }
  // Tall windows on the back wall and one floor per room.
  for (const [a, b, m] of [
    [-18.2, -12.4, soffit], [-12.2, -9.5, deck], [-9.3, -4.8, soffit],
    [-4.6, 4.6, wall], [4.8, 8.2, deck], [8.4, 18.2, soffit],
  ]) {
    box((a + b) / 2, 0.006, -16.15, b - a, 0.014, 7, m, upper);
    box((a + b) / 2, 0.012, -12.7, b - a, 0.016, 0.04, red, upper);
  }
  // Meeting room with ten seats.
  soft(top, 0, 0.7, 0, 6.6, 0.09, 1.5, 0.04, walnut);
  soft(top, 0, 0.64, 0, 6.4, 0.02, 1.36, 0.006, red);
  for (const s of [-1, 1]) soft(top, s * 2, 0.33, 0, 0.7, 0.64, 0.7, 0.06, bronze);
  for (const x of MEETING) for (const s of [-1, 1]) chair(top, x, s * 1.32, s > 0 ? 0 : pi, mat(0x7a1220, 0.7));
  for (const x of [-2.6, 0, 2.6]) drum(x, 0.752, 0, 0.12, 0.014, steel, top);
  display(top, 0, 1.95, -3.6, 5.4, 1.9, 1, 0);
  for (const s of [-1, 1]) furnish(top, "potted_plant_04", s * 4.15, -3.05, 1.4);
  // Bedrooms share a bed built from soft blocks.
  function bed(p, x, z, w, accent) {
    const g = wing(p, x, z);
    soft(g, 0, 0.85, -1.28, w + 1.3, 1.5, 0.16, 0.05, walnut);
    box(0, 1.62, -1.24, w + 1.1, 0.025, 0.03, red, g);
    soft(g, 0, 0.17, 0, w + 0.1, 0.26, 2.3, 0.06, graphite);
    soft(g, 0, 0.41, 0, w, 0.26, 2.2, 0.1, ivory);
    soft(g, 0, 0.535, 0.32, w + 0.05, 0.1, 1.6, 0.045, accent);
    for (const s of w > 1.7 ? [-1, 1] : [0]) soft(g, s * w * 0.25, 0.62, -0.82, Math.min(0.8, w * 0.44), 0.17, 0.46, 0.08, white);
    for (const s of [-1, 1]) {
      soft(g, s * (w / 2 + 0.38), 0.24, -0.95, 0.46, 0.46, 0.42, 0.03, graphite);
      drum(s * (w / 2 + 0.38), 0.62, -0.95, 0.05, 0.3, titanium, g);
      oval(g, s * (w / 2 + 0.38), 0.83, -0.95, 0.12, 0.12, 0.12, hot);
    }
    return g;
  }
  const cloth = mat(0x7a1220, 0.92),
    slate = mat(0x4a4e5a, 0.92);
  rug(upper, 13.2, -16.4, 5.6, 4.6);
  bed(upper, 13.2, -18.2, 2.3, cloth);
  mural(upper, 13.2, -19.58, "#ff4a5a", 0);
  furnish(upper, "mid_century_lounge_chair", 16.7, -14.6, 1.21, -2.2);
  furnish(upper, "potted_plant_04", 17.4, -18.7, 1.6);
  soft(upper, 9.1, 1.05, -17.6, 0.62, 2.1, 3.2, 0.04, walnut);
  bed(upper, -15.35, -18.2, 1.7, slate);
  soft(upper, -17.7, 1.05, -15.3, 0.6, 2.1, 1.9, 0.04, walnut);
  workplace(upper, -13.55, -14.6, 1, 3);
  bed(upper, -7.05, -18.2, 1.5, cloth);
  soft(upper, -9.0, 1.05, -15.1, 0.6, 2.1, 1.8, 0.04, graphite);
  furnish(upper, "potted_plant_04", -5.2, -14.2, 1.2);
  // Two bathrooms: basin with a lit mirror, shower and toilet.
  for (const [x, w] of [[-10.85, 2.7], [6.5, 3.4]]) {
    soft(upper, x - 0.35, 0.78, -19.35, w - 1.2, 0.14, 0.55, 0.05, white);
    soft(upper, x - 0.35, 0.4, -19.4, w - 1.3, 0.6, 0.42, 0.03, walnut);
    box(x - 0.35, 1.65, -19.62, w - 1.3, 1.1, 0.03, titanium, upper);
    box(x - 0.35, 2.24, -19.6, w - 1.3, 0.03, 0.04, hot, upper);
    box(x, 1.1, -15.4, w - 0.5, 2.2, 0.04, glass, upper);
    drum(x, 2.35, -14.6, 0.17, 0.03, titanium, upper);
    box(x, 0.02, -14.6, w - 0.5, 0.02, 1.4, graphite, upper);
    soft(upper, x + w / 2 - 0.42, 0.22, -17.4, 0.4, 0.42, 0.58, 0.12, white);
    soft(upper, x + w / 2 - 0.2, 0.62, -17.4, 0.16, 0.5, 0.44, 0.04, white);
  }

  // Arsenal: rock hall below the house with the assembly ring at its centre.
  const hall = (k) => {
    const s = new T.Shape();
    s.absellipse(0, 0, 12.6 + k, 11 + k, 0, pi * 2, false, 0);
    return s;
  };
  drum(0, -0.42, 0, 60, 0.2, mat(0x07080b, 1), cellar);
  slab(cellar, hall(1.3), -0.3, 0.28, basalt, 0.05);
  slab(cellar, hall(0), -0.02, 0.03, deck, 0);
  mirror(cellar, hall(-0.1), 0.024);
  sweep(cellar, hall(-0.35).getSpacedPoints(140).slice(0, -1).map((v) => new V(v.x, 0.03, -v.y)), 0.026, red, true);
  {
    const s = new T.Shape();
    s.absellipse(0, 0, 13.8, 12.2, -0.42, pi + 0.42, false, 0);
    s.absellipse(0, 0, 12.6, 11, pi + 0.42, -0.42, true, 0);
    slab(cellar, s, 0, 4.4, basalt, 0.05);
    const top = new T.Shape();
    top.absellipse(0, 0, 13.95, 12.35, -0.42, pi + 0.42, false, 0);
    top.absellipse(0, 0, 12.5, 10.9, pi + 0.42, -0.42, true, 0);
    slab(cellar, top, 4.4, 0.16, titanium, 0.02);
  }
  for (const y of [0.35, 4.25])
    sweep(
      cellar,
      Array.from({ length: 60 }, (_, k) => {
        const a = -0.42 + ((pi + 0.84) * k) / 59;
        return new V(12.5 * Math.cos(a), y, -10.9 * Math.sin(a));
      }),
      0.035, red,
    );
  shaft(cellar, 4.6, [0]);
  const spot = new V(0, 0, 1.5);
  drum(spot.x, 0.02, spot.z, 1.62, 0.03, graphite, cellar);
  for (const [r, m] of [[1.6, red], [1.25, titanium], [0.72, red]]) ring(cellar, spot.x, 0.04, spot.z, r, m, 0.02);
  for (let k = 0; k < 16; k++) {
    const a = (k * pi) / 8;
    box(spot.x + 1.42 * Math.sin(a), 0.038, spot.z + 1.42 * Math.cos(a), 0.035, 0.012, 0.2, k % 4 ? steel : red, cellar).rotation.y = a;
  }
  const arms = [-1, 1].map((s) => {
    const x = s * 2.15,
      z = spot.z - 0.95;
    shadow(cellar, x, z, 1.5, 1.5);
    const base = group(cellarLive, x, 0, z);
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
    const reach = group(lower, 0, 1.12, 0);
    pivot(reach, 0.13, 0.27);
    soft(reach, 0, 0.42, 0, 0.13, 0.76, 0.15, 0.04, ivory);
    const wrist = group(reach, 0, 0.84, 0);
    pivot(wrist, 0.09, 0.2);
    drum(0, 0.13, 0, 0.055, 0.2, steel, wrist);
    for (const k of [-1, 1]) soft(wrist, k * 0.055, 0.29, 0, 0.025, 0.17, 0.06, 0.008, titanium);
    turn.rotation.y = -s * 0.95;
    lower.rotation.x = 0.28;
    reach.rotation.x = 1.25;
    wrist.rotation.x = 0.75;
    return { s, turn, lower, upper: reach, wrist };
  });
  // Armour bays follow the wall. buildCrew places the prototypes inside.
  const vitrine = glass.clone();
  vitrine.opacity = 0.07;
  const capsules = [];
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const a = 0.62 + k * 0.3,
        x = s * 10.6 * Math.sin(a),
        z = 0.2 - 9 * Math.cos(a),
        yaw = Math.atan2(-x, 1.5 - z);
      const bay = wing(cellar, x, z, yaw);
      drum(0, 0.1, 0, 0.72, 0.2, graphite, bay);
      drum(0, 0.21, 0, 0.64, 0.02, red, bay);
      drum(0, 3.02, 0, 0.72, 0.24, graphite, bay);
      drum(0, 2.89, 0, 0.36, 0.02, hot, bay);
      drum(0, 1.55, 0, 0.68, 2.68, vitrine, bay);
      box(0, 1.5, -0.7, 0.9, 3, 0.1, graphite, bay);
      for (const e of [-1, 1]) box(e * 0.4, 1.5, -0.64, 0.035, 2.7, 0.02, red, bay);
      halo(cellar, x, 1.4, z, 1.9, 3.2, 0xff1a30, 0.16);
      capsules.push({ x, z, yaw });
    }
  // Light rings and lamps of the hall.
  for (const [x, z, power, color, y] of [
    [-5.6, 6.6, 60, 0xfff0e6, 3.6], [5.6, 6.6, 60, 0xfff0e6, 3.6], [0, 1.5, 16, 0xffe2dc, 4],
    [-7, -3.5, 45, 0xff5a5a, 3.4], [7, -3.5, 45, 0xff5a5a, 3.4],
  ]) {
    const l = new T.PointLight(color, power, 11);
    l.position.set(x, y, z);
    if (!compactGPU) cellar.add(l);
  }
  // Delivery board, left of the lift, and the workbench on its right.
  const boardBase = wing(cellar, -3.55, -8, 0.2);
  soft(boardBase, 0, 1.75, -0.06, 3.7, 2.5, 0.12, 0.04, graphite);
  for (const s of [-1, 1]) box(s * 1.35, 0.26, -0.06, 0.12, 0.52, 0.3, titanium, boardBase);
  box(0, 0.44, 0.01, 3.5, 0.025, 0.03, red, boardBase);
  const board = document.createElement("canvas");
  board.width = compactGPU ? 768 : 1280;
  board.height = board.width * 0.64;
  const boardMap = new T.CanvasTexture(board);
  boardMap.colorSpace = T.SRGBColorSpace;
  boardMap.anisotropy = 8;
  obj(new T.PlaneGeometry(3.6, 2.304), new T.MeshBasicMaterial({ map: boardMap, color: new T.Color(1.5, 1.5, 1.5) }), 0, 1.75, 0.012, boardBase);
  const work = wing(cellar, 3.6, -7.8, -0.2);
  soft(work, 0, 0.9, 0, 3, 0.09, 0.95, 0.04, graphite);
  soft(work, 0, 0.85, 0.48, 2.9, 0.02, 0.02, 0.006, red);
  for (const s of [-1, 1]) soft(work, s * 1.15, 0.43, 0, 0.35, 0.86, 0.75, 0.04, steel);
  display(work, -0.75, 1.42, -0.25, 1.2, 0.66, 1, 1);
  display(work, 0.75, 1.42, -0.25, 1.2, 0.66, 1, 3);
  soft(work, 0.1, 0.97, 0.2, 0.5, 0.05, 0.3, 0.015, titanium);
  // Two sports cars, only for the owner's eyes.
  car(-5.6, 6.6, 0.62, 0xb00d16);
  car(5.6, 6.6, -0.62, 0x202228);
  function car(x, z, yaw, colour) {
    const g = wing(cellar, x, z, yaw);
    drum(0, 0.022, 0, 2.75, 0.02, graphite, g);
    ring(g, 0, 0.036, 0, 2.7, red, 0.02);
    const paint = mat(colour, 0.2, 0.55, { envMapIntensity: 1.5 }),
      window = mat(0x05070b, 0.06, 0.6, { envMapIntensity: 1.6 }),
      tyre = mat(0x0c0c0e, 0.85);
    // Cross sections along the length: z, half width, bottom, top, squareness.
    function hull(rows, m, n = compactGPU ? 14 : 32) {
      const pos = [],
        uv = [],
        idx = [];
      rows.forEach(([d, w, low, high, e = 0.62], j) => {
        for (let k = 0; k < n; k++) {
          const a = (2 * pi * k) / n,
            q = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
          pos.push(w * q(Math.sin(a)), (low + high) / 2 + ((high - low) / 2) * q(Math.cos(a)), d);
          uv.push(k / n, j / rows.length);
          if (j) {
            const b = j * n + k,
              c = j * n + ((k + 1) % n);
            idx.push(b - n, b, c - n, c - n, b, c);
          }
        }
      });
      for (let k = 1; k < n - 1; k++) {
        idx.push(0, k, k + 1);
        const l = (rows.length - 1) * n;
        idx.push(l, l + k + 1, l + k);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return obj(geo, m, 0, 0, 0, g);
    }
    // Low wedge nose, wide hips, short tail.
    hull([
      [2.27, 0.62, 0.24, 0.36], [2.18, 0.82, 0.2, 0.46], [1.95, 0.95, 0.18, 0.6], [1.45, 0.99, 0.17, 0.72],
      [0.9, 0.95, 0.17, 0.8], [0.2, 0.92, 0.17, 0.82], [-0.5, 0.95, 0.17, 0.85], [-1.1, 1.01, 0.18, 0.88],
      [-1.6, 1.02, 0.2, 0.88], [-2.0, 0.95, 0.27, 0.85], [-2.18, 0.84, 0.36, 0.78],
    ], paint);
    hull([
      [1.18, 0.6, 0.66, 0.74], [0.75, 0.68, 0.64, 0.93], [0.25, 0.7, 0.64, 1.1], [-0.25, 0.69, 0.66, 1.14],
      [-0.75, 0.64, 0.68, 1.09], [-1.35, 0.54, 0.7, 0.97], [-1.8, 0.4, 0.72, 0.86],
    ], window);
    hull([[0.12, 0.6, 1.0, 1.125], [-0.2, 0.62, 1.02, 1.165], [-0.62, 0.57, 1.0, 1.125], [-0.95, 0.5, 0.96, 1.06]], paint);
    soft(g, 0, 0.17, 2.12, 1.66, 0.03, 0.3, 0.01, black);
    soft(g, 0, 0.27, -2.1, 1.6, 0.16, 0.2, 0.03, black);
    soft(g, 0, 1.03, -1.98, 1.86, 0.035, 0.3, 0.012, black);
    for (const s of [-1, 1]) {
      soft(g, s * 0.62, 0.93, -1.95, 0.05, 0.2, 0.18, 0.012, black);
      soft(g, s * 0.98, 0.42, -0.62, 0.06, 0.26, 0.62, 0.02, black);
      soft(g, s * 0.96, 0.22, 0, 0.06, 0.07, 2.3, 0.02, black);
      soft(g, s * 0.83, 0.85, 0.6, 0.24, 0.022, 0.05, 0.008, black);
      soft(g, s * 0.95, 0.89, 0.6, 0.17, 0.1, 0.09, 0.03, paint);
      // Fenders swell over the wheels.
      oval(g, s * 0.8, 0.47, 1.38, 0.235, 0.325, 0.52, paint);
      oval(g, s * 0.8, 0.52, -1.34, 0.245, 0.365, 0.6, paint);
      soft(g, s * 0.62, 0.52, 2.0, 0.42, 0.028, 0.1, 0.01, hot).rotation.set(0.35, s * 0.5, 0);
      drum(s * 0.35, 0.34, -2.17, 0.07, 0.1, titanium, g).rotation.x = pi / 2;
      for (const d of [1.38, -1.32]) {
        const wheel = group(g, s * 0.9, 0.345, d);
        const roll = (r, w, m, off = 0) => {
          const c = drum(s * off, 0, 0, r, w, m, wheel);
          c.rotation.z = pi / 2;
          return c;
        };
        roll(0.4, 0.2, black, -0.06);
        roll(0.345, 0.27, tyre);
        roll(0.255, 0.28, steel);
        roll(0.225, 0.285, black);
        roll(0.055, 0.3, titanium);
        for (let k = 0; k < 5; k++) {
          const spoke = box(s * 0.143, 0, 0, 0.012, 0.44, 0.045, titanium, wheel);
          spoke.rotation.x = (k * pi) / 5;
        }
        box(s * 0.12, 0.1, -0.17, 0.05, 0.14, 0.07, red, wheel);
      }
    }
    box(0, 0.66, -2.165, 1.5, 0.028, 0.03, red, g);
  }

  // Roofs. They appear from low angles, when the house is seen from outside.
  const topRoof = group(roof, 0, UP, 0);
  const lid = crescent(7.7, 9.3, 20.9, 19.4);
  slab(topRoof, lid, 3.62, 0.42, white, 0.12);
  slab(topRoof, crescent(7.95, 9.1, 20.5, 19), 3.52, 0.09, soffit);
  slab(topRoof, crescent(8.8, 8.7, 19.6, 17.6), 4.06, 0.08, titanium);
  sweep(topRoof, lid.getSpacedPoints(240).slice(0, -1).map((v) => new V(v.x, 3.6, -v.y)), 0.04, red, true);
  // Front loggia: a white crescent over lounge, dining and kitchen.
  function sector(r0, r1, a0, a1) {
    const s = new T.Shape();
    s.absarc(0, 0, r1, a0 - pi / 2, a1 - pi / 2, false);
    s.absarc(0, 0, r0, a1 - pi / 2, a0 - pi / 2, true);
    return s;
  }
  const from = -1.22,
    to = 0.5;
  slab(roof, sector(8.6, 16.4, from, to), 4.42, 0.46, white, 0.1);
  slab(roof, sector(8.8, 16.2, from + 0.02, to - 0.02), 4.32, 0.09, soffit);
  slab(roof, sector(9.6, 15.2, from + 0.08, to - 0.08), 4.9, 0.07, titanium);
  for (const r of [8.6, 16.42])
    sweep(roof, Array.from({ length: 70 }, (_, k) => {
      const a = from + ((to - from) * k) / 69;
      return new V(r * Math.sin(a), 4.4, r * Math.cos(a));
    }), 0.04, red);
  for (const [x, z] of COLUMNS) {
    drum(x, 2.2, z, 0.15, 4.4, white, ground);
    drum(x, 0.25, z, 0.18, 0.5, brass, ground);
  }
  chandelier(roof, 0, 12.4, 9);
  // Glass dome over the command circle.
  const dome = obj(new T.SphereGeometry(9.2, compactGPU ? 24 : 48, 12, 0, pi * 2, 0, 1.02), glass, 0, 0.35, 0, roof);
  dome.scale.y = 0.98;
  dome.position.y = 0.2;
  for (let k = 0; k < 12; k++) {
    const a = (k * pi) / 6;
    sweep(roof, Array.from({ length: 12 }, (_, j) => {
      const b = 1.02 - j * 0.085;
      return new V(9.2 * Math.sin(b) * Math.sin(a), 0.2 + 9.2 * 0.98 * Math.cos(b), 9.2 * Math.sin(b) * Math.cos(a));
    }), 0.05, white);
  }
    // One continuous headland. Shared profile for the plateau, strata and foot of the cliff.
  const shore = (x) =>
    -22 +
    36 * Math.exp(-((x / 32) ** 2)) +
    3 * Math.sin(x * 0.097 + 0.34) +
    2 * Math.sin(x * 0.32);
  const soil = surface("cliff", 0x57553e, 0.96, 3, 4);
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
        -1 + Math.max(0, Math.abs(x) - 32) * 0.05 * (1.3 + Math.sin(0.34 * x)),
        -43,
      ],
      lip,
    ],
    soil,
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
  box(0, -0.54, -47.5, 5, 0.89, 53, graphite, island);
  for (let s of [-1, 1])
    box(s * 2.42, -0.08, -47.5, 0.12, 0.06, 53, stone, island);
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
      float d=p.y+22.-36.*exp(-x*x/1024.)-3.*sin(x*.097+.34)-2.*sin(x*.32)-3.;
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
    const x = rand() * 116 - 58,
      z = shore(x) - rand() * 45;
    if (z < -45 || Math.abs(x) < 3 || (Math.abs(x) < 29 && z > -26 && z < 19))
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
    rooms, levels, centers, roof, globe, island, ground, ops, upper, cellar, cellarLive, fittings,
    mat, soft, brass, steel, bronze, black, neon, sweep, lab, studio, top, glass, capsules, arms,
    board, boardMap,
  };
}
