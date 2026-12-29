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
  const brass = mat(0xd99b5c, 0.25, 0.89),
    steel = mat(0x27252b, 0.32, 0.72),
    bronze = mat(0x8c5336, 0.33, 0.68),
    black = mat(0x151216, 0.43),
    ivory = mat(0xede2ce, 0.49);
  const marble = surface("stone", 0xb2a599, 0.39, 0.24, 0.24, 0.31),
    walnut = surface("walnut", 0xb5866d, 0.46, 2, 1),
    oak = surface("walnut", 0xc88b63, 0.36, 1, 1);
  const deck = surface("tile", 0x726762, 0.245, 0.17, 0.17, 0.12),
    soffit = surface("walnut", 0xa36544, 0.52, 0.22, 0.21),
    basalt = surface("cliff", 0x615d63, 0.81, 2, 1.3, 1.4),
    wall = surface("stone", 0x4f4847, 0.36);
  const neon = (color, k) =>
    new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
  const red = neon(0xff0613, 4.4),
    warm = neon(0xffbe72, 2.1),
    hot = neon(0xffdeb0, 4),
    aqua = neon(0x70edff, 2.1);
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
  const building = group(),
    stairs = group(),
    island = group();
  const floors = [0, 5, 10, 15].map((y) => group(building, 0, y, 0));
  const [social, ops, top, roof] = floors;
  const rooms = [
    ["Reuniões", "Lounge", "Piscina"],
    ["KLEOS", "Comando", "Clareza"],
    ["Reserva A", "Executiva", "Reserva B"],
  ];
  function outline(i, inset = 0) {
    const right = [20.8, 17.35, 20.55, 15.94][i] - inset,
      front = [5.9, 5.25, 5.3, 5.87][i] - inset,
      left = -17.9 + inset;
    const s = new T.Shape();
    s.moveTo(left, -1.4);
    s.bezierCurveTo(left, -4.7, left + 1, -front, -13, -front);
    // Recess the centre between projecting lobes, keeping the circulation lane clear.
    const arc = (x1, z1, x2, z2, x3, z3) =>
      s.bezierCurveTo(x1, -z1 + inset, x2, -z2 + inset, x3, -z3 + inset);
    if (i === 0) {
      arc(-5, 5.85, -4, 4.31, 2.2, 5.18);
      arc(8, 6.2, 13, 9.76, 17.68, 7.66);
    } else if (i === 1) {
      arc(-7, 5.3, -6, 9.35, 0.32, 9.35);
      arc(6.58, 9.35, 6.12, 4.35, 13.31, 4.75);
    } else if (i === 2) {
      arc(-10, 5.3, -8, 7.1, -4.1, 6.94);
      arc(1, 6.76, 3.69, 4.23, 7.81, 5.12);
      arc(10, 5.57, 13, 8.46, 17.19, 6.84);
    } else {
      arc(-6, 9.83, -2, 6.7, 3.08, 5.4);
      arc(8, 4.15, 10, 4.52, 12.3, 3.65);
    }
    s.bezierCurveTo(right - 0.6, -front + 0.65, right, -2, right, 0.3);
    s.bezierCurveTo(right, 4.3, right - 1, 5.5, right - 5, 5.5);
    s.lineTo(-13, 5.5);
    s.bezierCurveTo(left + 1, 5.5, left, 4.1, left, -1.4);
    return s;
  }
  // Curved roof with a varying section, continuous copper edge and a timber soffit.
  function canopy() {
    const segments = compactGPU ? 54 : 110;
    const at = (u, v, h) => {
      const x = -17.85 + 34.02 * u;
      const crest =
        2.48 * Math.exp(-(((x + 6.5) / 6.1) ** 2)) +
        0.86 * Math.exp(-(((x - 12) / 3.6) ** 2));
      const span = Math.sqrt(Math.max(0.001, 1 - Math.pow(2 * u - 1, 10)));
      return new V(
        x,
        -0.47 + crest * (0.28 + 0.72 * v) + h,
        (v * 2 - 1) * span * (5.42 + 1.2 * crest) + v * 0.61,
      );
    };
    function band(v1, h1, v2, h2, m) {
      const positions = [],
        uv = [],
        index = [];
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        for (const [v, h] of [
          [v1, h1],
          [v2, h2],
        ]) {
          positions.push(...at(u, v, h).toArray());
          uv.push(34 * u, v * 10 + h);
        }
        const k = i * 2;
        if (i) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const material = m.clone();
      material.side = T.DoubleSide;
      obj(g, material, 0, 0, 0, roof);
    }
    band(0, 0, 1, 0, soffit);
    band(0, 0.45, 1, 0.45, marble);
    band(1, 0, 1, 0.45, marble);
    band(0, 0, 0, 0.45, bronze);
    for (let v of [0.95, 0.82])
      sweep(
        roof,
        Array.from({ length: segments + 1 }, (_, i) =>
          at(i / segments, v, -0.046),
        ),
        v === 0.95 ? 0.051 : 0.019,
        v === 0.95 ? red : warm,
      );
    for (let i = 1; i < segments; i += compactGPU ? 2 : 1) {
      const a = at(i / segments, 0.1, -0.035),
        b = at(i / segments, 0.947, -0.035);
      const strut = box(
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        (a.z + b.z) / 2,
        0.058,
        0.087,
        a.distanceTo(b),
        oak,
        roof,
      );
      strut.rotation.x = -Math.atan2(b.y - a.y, b.z - a.z);
    }
    for (const x of [-15, -5, 5, 15]) {
      const a = at((x + 17.85) / 34.02, 0.56, 0);
      drum(x, (a.y - 0.6) / 2, 0.72, 0.078, a.y + 0.61, brass, roof);
    }
  }
  canopy();
  // The outer ribs twist around the pool and carry the projecting sun terrace.
  for (let j = 0; j < 9; j++) {
    const t = j / 8;
    const path = [
      new V(18.4 - 0.7 * t, 0, -2.2 + 5.4 * t),
      new V(19.7 - 1.6 * t, 3.4, -1 + 6 * t),
      new V(18.5 - 1.3 * t, 6.8, -2 + 7.4 * t),
      new V(16.2 - 4 * t, 9.6, 0.8 + 5.7 * t),
    ];
    sweep(stairs, path, 0.125, j % 4 === 0 ? brass : oak);
    if (j === 8)
      sweep(
        stairs,
        path.map((p) => p.clone().add(new V(0, 0, 0.13))),
        0.026,
        warm,
      );
  }
  for (const [parent, x, z] of [
    [top, 16.65, 4.48],
    [ops, -3.4, 6.55],
    [social, 15, 6.33],
  ]) {
    slab(parent, contour(x, z, 3.12, 1.04, 0.49), 0, 0.46, marble);
    slab(parent, contour(x, z, 2.93, 0.92, 0.44), 0.46, 0.04, wall);
    for (let k = -2; k <= 2; k++)
      furnish(
        parent,
        "fern_02",
        x + k * 0.54,
        z,
        1.38 - 0.27 * Math.abs(k),
        k * 2,
        0.33,
      );
  }
  const poolShape = contour(12.5, 1.15, 10.1, 6.9, 2.7);
  for (let [i, p] of floors.entries()) {
    if (i === 3) continue;
    let edge = outline(i),
      inner = outline(i, 0.13);
    slab(p, edge, -0.355, 0.246, marble, 0.045);
    slab(p, inner, -0.445, 0.1, bronze);
    slab(p, outline(i, 0.19), -0.492, 0.039, soffit);
    let points = outline(i, 0.065)
      .getSpacedPoints(155)
      .slice(0, -1)
      .map((a) => new V(a.x, -0.415, -a.y));
    sweep(p, points, 0.029, red, true);
    if (i > 0) {
      const rail = points.filter((v) => v.z > 4.1 && v.x > -13);
      const vertices = [],
        indices = [];
      rail.forEach(({ x, z }, k) => {
        vertices.push(x, 0.045, z, x, 0.94, z);
        if (k)
          indices.push(
            k * 2 - 2,
            k * 2 - 1,
            k * 2,
            k * 2,
            k * 2 - 1,
            k * 2 + 1,
          );
        if (k % 3 === 0 || k === rail.length - 1)
          drum(x, 0.47, z, 0.023, 0.94, bronze, p);
      });
      const pane = new T.BufferGeometry();
      pane.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      pane.setIndex(indices);
      pane.computeVertexNormals();
      obj(pane, glass, 0, 0, 0, p);
      sweep(
        p,
        rail.map(({ x, z }) => new V(x, 0.94, z)),
        0.034,
        brass,
      );
    }
    let surfaceShape = outline(i, 0.07);
    slab(p, surfaceShape, -0.08, 0.059, i === 3 ? steel : deck, 0.014);
    const ceiling = slab(p, outline(i, 0.32), 4.488, 0.065, soffit, 0.006);
    ceiling.name = "ceiling";
    mirror(p, outline(i, 0.1), 0.005);
    for (let x of [-15.68, -5.12, 5.12, 15.68]) {
      if (!i && x > 15) continue;
      box(x, 2.24, -1.78, 0.028, 4.47, 6.65, glass, p);
      for (let z of [-4.96, -3.35, -1.68, 0, 1.54]) {
        box(x, 2.24, z, 0.078, 4.47, 0.074, steel, p);
        box(x + 0.043, 2.24, z, 0.013, 4.47, 0.07, brass, p);
      }
      box(x, 4.32, -1.76, 0.125, 0.14, 6.62, bronze, p);
      box(x, 0.097, -1.76, 0.117, 0.18, 6.62, steel, p);
    }
    for (let j = 0; j < 3; j++) {
      let x = (j - 1) * 10.24;
      if (i === 1 && j === 2) {
        // A winter garden and a ribbed limestone screen frame the view from Clareza.
        for (let k = 0; k <= 12; k++) {
          let X = 5.12 + k * 0.853;
          box(X, 2.23, -4.86, 0.045, 4.46, 0.094, brass, p);
          if (k < 12) box(X + 0.425, 2.23, -4.86, 0.844, 4.46, 0.023, glass, p);
        }
        for (let side of [-1, 1]) {
          const centre = x + side * 3.6;
          soft(p, centre, 0.27, -3.75, 2.45, 0.53, 1.16, 0.16, marble);
          for (let n = 0; n < 4; n++)
            furnish(
              p,
              "potted_plant_04",
              centre + side * (n - 1.5) * 0.51,
              -3.76,
              1.43 + Math.sin(n * 2) * 0.62,
              n + side,
              0.4,
            );
        }
        for (let k = -11; k <= 11; k++)
          box(x + k * 0.178, 2.23, -4.36, 0.141, 4.44, 0.25, marble, p);
        soft(p, x, 3.22, -4.11, 3.97, 0.65, 0.153, 0.06, steel);
        label(p, x, 3.23, -4, "Clareza");
        for (let s of [-1, 1]) {
          const light = ring(p, x + 2 * s, 3.69, -1.32, 1.49, aqua, 0.021);
          light.scale.y = 0.45;
          for (let d of [-1, 1])
            drum(x + 2 * s + d * 1.48, 4.068, -1.32, 0.009, 0.75, steel, p);
        }
        continue;
      }
      if (i === 1 && j === 0) {
        // Blackened steel, vertical rack bays and an amber light frame for the game lab.
        box(x, 2.23, -4.87, 10.24, 4.48, 0.2, black, p);
        for (let side of [-1, 1]) {
          for (let k = 0; k < 2; k++) {
            const X = x + side * (3.54 + k * 0.88);
            soft(p, X, 2.21, -4.24, 0.825, 4.33, 0.83, 0.054, steel);
            for (let row = 0; row < 18; row++) {
              const y = 0.29 + 0.224 * row;
              box(X, y, -3.794, 0.721, 0.189, 0.055, black, p);
              for (let d = 0; d < 4; d++)
                box(
                  X - 0.247 + d * 0.065,
                  y,
                  -3.762,
                  0.032,
                  0.022,
                  0.012,
                  (row + d * k) % 3 ? warm : bronze,
                  p,
                );
              box(X + 0.153, y, -3.755, 0.294, 0.066, 0.019, steel, p);
            }
          }
          sweep(
            p,
            [
              new V(x + 2.92 * side, 0.06, -4),
              new V(x + 2.92 * side, 2.98, -4),
              new V(x + 2.11 * side, 3.96, -4),
              new V(x, 3.98, -4),
            ],
            0.021,
            warm,
          );
          for (let k = 0; k < 4; k++) {
            box(
              x + 2.22 * side,
              4.401,
              -3.9 + k * 1.5,
              3.74,
              0.04,
              0.058,
              warm,
              p,
            ).rotation.y = side * 0.17;
          }
        }
        label(p, x, 3.38, -4.46, "KLEOS");
        continue;
      }
      if (i === 0 && j === 2) {
        for (let k = 0; k < 7; k++) {
          box(5.08 + k * 1.71, 2.24, -4.87, 0.061, 4.49, 0.095, steel, p);
          if (k < 6)
            box(5.935 + k * 1.71, 2.24, -4.89, 1.69, 4.46, 0.018, glass, p);
        }
        for (let k = 0; k < 3; k++)
          furnish(
            p,
            "potted_plant_02",
            6.1 + k * 0.84,
            -4.11,
            1.77 + k * 0.52,
            k,
          );
        box(10.23, 0.09, -4.87, 10.22, 0.175, 0.15, bronze, p);
        continue;
      }
      box(x, 2.21, -4.87, 10.25, 4.51, 0.24, walnut, p);
      box(x, 2.23, -4.6, 6.38, 4.47, 0.22, wall, p);
      for (let s of [-1, 1]) {
        for (let k = 0; k < 8; k++)
          box(
            x + s * (2.93 + k * 0.104),
            2.22,
            -4.36,
            0.052,
            4.45,
            0.14,
            k === 0 ? brass : oak,
            p,
          );
        box(x + s * 2.92, 2.25, -4.415, 0.025, 4.47, 0.05, warm, p);
        if (i === 0 && j === 1) {
          box(x + s * 4.28, 2.22, -4.48, 1.49, 4.46, 0.21, oak, p);
          drum(x + 4.07 * s, 0.94, -3.48, 0.024, 1.84, brass, p);
          drum(x + 4.07 * s, 0.072, -3.48, 0.335, 0.12, steel, p);
          drum(x + 4.07 * s, 1.81, -3.48, 0.421, 0.46, warm, p);
          halo(p, x + 4.07 * s, 1.86, -2.99, 2.2, 2.2, 0xffbd83, 0.33);
        } else if (i !== 2 || j === 1) shelf(p, x + s * 4.27, j + i);
        else box(x + s * 4.31, 2.2, -4.58, 1.11, 4.39, 0.1, bronze, p);
      }
      box(x, 4.31, -4.19, 9.85, 0.055, 0.1, warm, p);
      box(x, 0.116, -4.25, 10.2, 0.21, 0.18, steel, p);
      box(x, 0.21, -4.17, 10.16, 0.017, 0.037, brass, p);
      if (i !== 1 || j !== 1) label(p, x, 3.14, -4.39, rooms[i][j]);
      if (i === 2 && j !== 1) {
        for (let k = 0; k < 29; k++) {
          let u = k * 0.164 - 2.296;
          box(
            x + u,
            1.68,
            -4.412,
            0.039,
            0.344 + 1.36 * Math.pow(Math.sin(u * 1.1), 2),
            0.035,
            bronze,
            p,
          );
        }
      }
      for (let k = -2; k <= 2; k++) {
        drum(x + k * 1.92, 4.45, 1.7, 0.115, 0.058, steel, p);
        drum(x + k * 1.92, 4.413, 1.7, 0.083, 0.021, hot, p);
      }
      if (i !== 1 || j !== 1)
        chandelier(
          p,
          x + (i === 0 && j === 0 ? -2.61 : 2.8),
          -0.73,
          i === 0 && j === 0 ? 5 : 3,
        );
    }
    for (let s of [-1, 1]) {
      if (i !== 0 || s === -1)
        furnish(p, "potted_plant_02", s * 15.56, 1.7, 2.22, i + 0.36);
      furnish(p, "potted_plant_04", s * 5.14, 1.65, 1.69, 1.3 * i);
    }
  }
  function label(p, x, y, z, text) {
    const map = texture(1024, 128, (c, w, h) => {
      c.font = "500 54px Segoe UI";
      c.textAlign = "center";
      c.fillStyle = "#ffdfb5";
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
      halo(p, X, h, Z, 0.93, 0.93, 0xffb760, 0.35);
    }
  }
  function shelf(p, x, n) {
    box(x, 2.18, -4.43, 1.56, 4.35, 0.54, black, p);
    for (let i = 0; i < 6; i++) {
      let y = 0.16 + i * 0.687;
      box(x, y, -4.11, 1.51, 0.074, 0.57, walnut, p);
      box(x, y + 0.046, -3.88, 1.5, 0.015, 0.012, warm, p);
      if ((i + n) % 3 === 1) {
        let r = 0.165 + 0.07 * rand();
        oval(p, x - 0.2, y + 0.27, -3.99, r, 0.228, r, brass);
        drum(x - 0.2, y + 0.448, -3.99, 0.107, 0.151, bronze, p);
        for (let k = 0; k < 3; k++)
          box(
            x + 0.365,
            y + 0.09 + k * 0.071,
            -3.99,
            0.442,
            0.065,
            0.293,
            [ivory, black, oak][k],
            p,
          );
      } else {
        for (let k = 0; k < 9; k++) {
          let h = 0.24 + rand() * 0.32,
            u = x - 0.59 + k * 0.119;
          box(
            u,
            y + 0.041 + h / 2,
            -3.99,
            0.101,
            h,
            0.286,
            [ivory, bronze, oak, steel, walnut][Math.floor(rand() * 5)],
            p,
          );
          box(u, y + 0.113, -3.841, 0.082, 0.011, 0.014, brass, p);
        }
      }
    }
  }
  // Curved limestone fascia, continuous from the plinth to the canopy.
  function ribbon(path, width, depth, m) {
    const pts = new T.CatmullRomCurve3(path).getPoints(128);
    const a = [],
      idx = [],
      uv = [];
    for (let i = 0; i < pts.length; i++) {
      let d = pts[Math.min(i + 1, 128)]
        .clone()
        .sub(pts[Math.max(0, i - 1)])
        .normalize();
      for (let [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        a.push(
          pts[i].x + (d.y * width * u) / 2,
          pts[i].y - (d.x * width * u) / 2,
          pts[i].z + (v * depth) / 2,
        );
        uv.push(i / 21, (u + v) * 0.16);
      }
      for (let n = 0; n < 4 && i < 128; n++) {
        let x = i * 4 + n,
          y = i * 4 + ((n + 1) % 4);
        idx.push(x, y, x + 4, y, y + 4, x + 4);
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    geom.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    let copy = m.clone();
    copy.side = T.DoubleSide;
    return obj(geom, copy, 0, 0, 0, stairs);
  }
  const outlinePath = [
    [-13.2, -0.26, 5.87],
    [-16.86, 0.18, 5.17],
    [-18, 1.6, 4.18],
    [-17.3, 3.18, 4.27],
    [-14.92, 5.31, 4.82],
    [-14.44, 6.97, 4.88],
    [-15.28, 8.67, 4.69],
    [-17.58, 10.79, 4.41],
    [-17.95, 12.5, 4.21],
    [-16.54, 14.15, 5.05],
    [-13.3, 14.75, 5.87],
  ].map((a) => new V(...a));
  ribbon(outlinePath, 0.445, 0.69, marble);
  const accent = outlinePath.map((v) => v.clone().add(new V(0.15, 0, 0.36)));
  sweep(stairs, accent, 0.042, red);
  function stairPoint(f, t) {
    return new V(
      -13.66 + (f ? 1 : -1) * 2.1 * Math.cos(t * pi),
      5 * (f + t),
      5.57 + 2.6 * Math.sin(t * pi),
    );
  }
  for (let i = 0; i < 3; i++)
    soft(
      stairs,
      i === 1 ? -11.56 : -15.76,
      i * 5 - 0.147,
      5.17,
      1.93,
      0.29,
      1.58,
      0.11,
      walnut,
    );
  for (let f = 0; f < 2; f++) {
    const rail = [[], []];
    for (let j = 0; j <= 26; j++) {
      let t = j / 26,
        v = stairPoint(f, t);
      const a = Math.atan2(
        (f ? -1 : 1) * 2.1 * Math.sin(t * pi),
        2.6 * Math.cos(t * pi),
      );
      if (j < 26) {
        const pt = stairPoint(f, t + 0.5 / 26),
          step = group(stairs, pt.x, pt.y, pt.z);
        step.rotation.y = a;
        box(0, -0.153, 0, 1.71, 0.271, 0.49, walnut, step);
        box(0, -0.032, 0, 1.74, 0.062, 0.496, marble, step);
        box(0, -0.061, -0.249, 1.72, 0.026, 0.018, warm, step);
      }
      for (let i = 0; i < 2; i++) {
        let d = (i ? 1 : -1) * 0.822,
          X = v.x + d * Math.cos(a),
          Z = v.z - d * Math.sin(a);
        if (j % 2 === 0) drum(X, v.y + 0.44, Z, 0.015, 0.91, brass, stairs);
        rail[i].push(new V(X, v.y + 0.91, Z));
      }
    }
    for (let side of rail) {
      sweep(stairs, side, 0.042, brass);
      sweep(
        stairs,
        side.map((v) => v.clone().add(new V(0, -0.827, 0))),
        0.084,
        bronze,
      );
    }
  }

  // Split the residential lounge and the project floors by furniture, lighting and working instruments.
  function rug(p, x, z, w, d) {
    const carpet = surface("leather", 0xddc4a8, 0.9, 3, 3, 0.75);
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
      g.addColorStop(1, "#423127");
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
  mural(social, 0, -4.21, "#ffcf84", 0);
  mural(social, -10.24, -4.21, "#e6c49f", 1);
  mural(top, 0, -4.21, "#ff5340", 1);
  // Turquoise infinity edge and independent moving reflections.
  slab(social, contour(12.5, 1.15, 10.42, 7.21, 2.78), 0.02, 0.12, marble);
  slab(social, contour(12.5, 1.15, 10.2, 7.01, 2.72), 0.14, 0.041, aqua, 0.007);
  mirror(social, poolShape, 0.203, true);
  for (let i = 0; i < 3; i++) {
    let x = 9.12 + i * 2.37;
    soft(social, x, 0.262, -3.31, 2.05, 0.147, 1.19, 0.066, walnut);
    soft(social, x, 0.43, -3.31, 2.03, 0.242, 1.16, 0.104, ivory);
    soft(social, x, 0.78, -3.83, 2.04, 0.9, 0.24, 0.089, ivory).rotation.x =
      -0.26;
    soft(
      social,
      x - 0.53,
      0.789,
      -3.58,
      0.63,
      0.59,
      0.29,
      0.132,
      oak,
    ).rotation.z = 0.15;
  }
  const screens = new Map();
  function display(p, x, y, z, w, h, theme, id = 0, angle = 0) {
    const base = group(p, x, y, z);
    base.rotation.y = angle;
    soft(base, 0, 0, 0, w + 0.096, h + 0.098, 0.077, 0.034, steel);
    const key = theme + ":" + id;
    if (!screens.has(key)) {
      const color = ["#ffac58", "#ff303e", "#55e0cb"][theme];
      const map = texture(1024, 512, (c, W, H) => {
        c.fillStyle = ["#1f130d", "#23060c", "#041518"][theme];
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
    [ops, -10, 0],
    [ops, 10, 2],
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
        [0xff9236, 0xff143a, 0x23edff][j],
        0.18,
      );
    }
    if (p === ops && j === 0)
      for (let s of [-1, 1])
        display(p, x + 1.46 * s, 2.28, -4.238, 2.5, 1.18, j, s + 6);
    if (j === 2) display(p, x + 0.24, 2.37, -4.02, 3.64, 1.011, 2, 6);
  }
  for (let s of [-1, 1]) {
    furnish(top, "modern_arm_chair_01", s * 3.86, 0.95, 1.16, -s * 1.25);
    furnish(top, "potted_plant_04", s * 4.4, -3.48, 1.52);
  }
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
  const geo = new T.SphereGeometry(1.391, 128, 64);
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
    let o = obj(new T.TorusGeometry(r, thickness, 8, 144), m, x, y, z, p);
    o.rotation.x = pi / 2;
    return o;
  }
  ring(globe, 0, 0, 0, 1.67, red, 0.009).rotation.y = 0.18;
  ring(globe, 0, 0, 0, 1.925, red, 0.007).rotation.y = -0.15;
  ring(ops, 0, 4.443, -0.72, 3.84, red, 0.041);
  ring(ops, 0, 4.449, -0.72, 2.66, red, 0.03);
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
  const core = new T.PointLight(0xff1423, 14, 6.3);
  core.position.set(0, 2.3, -0.39);
  ops.add(core);
  halo(ops, 0, 2.39, -1.01, 7, 6, 0xff1527, 0.37);
  // The cliff tapers towards the water under the cantilever.
  const crag = new T.IcosahedronGeometry(1, compactGPU ? 1 : 5),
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
  for (let i = 0; i < (compactGPU ? 34 : 84); i++) {
    const x = rand() * 28 - 17;
    const m = obj(
      crag,
      basalt,
      x,
      -6.17 - rand() * 4,
      rand() * 6.4 - 3.38,
      island,
    );
    m.scale.set(1.64 + rand() * 3, 4.75 + rand() * 1.04, 2.08 + rand() * 2.11);
    m.rotation.y = i;
  }
  for (let i = 0; i < (compactGPU ? 5 : 12); i++) {
    const x = -16 + rand() * 26;
    const b = furnish(
      island,
      "fern_02",
      x,
      4.19,
      0.71 + rand() * 0.6,
      i,
      -1.55 - rand() * 2.81,
    );
    b.rotation.x = 0.43;
  }
  // Clusters on three ledges give the side glazing real parallax.
  for (let j = 0; j < 3; j++) {
    const X = -23.5 - j * 3.2,
      Z = -4 - j * 4,
      Y = 6 + j * 2.1;
    const rock = obj(crag, basalt, X, Y - 9, Z, island);
    rock.scale.set(3.54, 10, 5.6);
    for (let i = 0; i < (compactGPU ? 2 : 7); i++) {
      const plants = furnish(
        island,
        "fern_02",
        X + rand() * 3 - 1.2,
        Z + rand() * 5 - 2.5,
        1.85 + rand(),
        i,
        Y - 0.81 + rand(),
      );
      plants.rotation.z = rand() * 0.5 - 0.25;
    }
    furnish(island, "potted_plant_02", X, Z, 5.32, 1 + j, Y - 1.09);
  }
  return {
    rooms,
    floors,
    stairs,
    stairPoint,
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
  };
}
