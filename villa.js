async function mansion(T) {
  const canvas = $("world"),
    world = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.08, 350),
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
  const night = { value: 0 },
    pi = Math.PI,
    V = T.Vector3,
    stone = 0xc9a88d,
    wood = 0x633525,
    ink = 0x20202a,
    brass = 0xcc9056,
    red = 0xff1834,
    lamp = 0xffd39a;
  const sun = new T.DirectionalLight(0xffdab4, 2),
    sky = new T.HemisphereLight(0xffe9dc, 0xbc8f93, 1.35);
  sun.position.set(6, 9, 6);
  world.add(sun, sky);
  function group(parent = world, x = 0, y = 0, z = 0) {
    let o = new T.Group();
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  }
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 32),
    ball = new T.SphereGeometry(1, 20, 16);
  function obj(g, c, x, y, z, parent = world, opacity = 1) {
    let mat = c.isMaterial
      ? c
      : new T.MeshStandardMaterial({
          color: c,
          roughness: 0.54,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1,
        });
    const m = new T.Mesh(g, mat);
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  function box(x, y, z, w, h, d, c, p, o) {
    let m = obj(cube, c, x, y, z, p, o);
    m.scale.set(w, h, d);
    return m;
  }
  function drum(x, y, z, r, h, c, p, depth = 1) {
    let m = obj(tube, c, x, y, z, p);
    m.scale.set(r, h, r * depth);
    return m;
  }
  function oval(p, x, y, z, w, h, d, c) {
    let m = obj(ball, c, x, y, z, p);
    m.scale.set(w, h, d);
    return m;
  }
  function glow(m) {
    m.material = new T.MeshBasicMaterial({ color: m.material.color });
    return m;
  }
  function texture(w, h, paint) {
    let c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h);
    let t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  let haze = texture(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.23, "#ffffff77");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function halo(p, x, y, z, w, h, color, opacity = 0.55) {
    let m = new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        color,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.position.set(x, y, z);
    m.scale.set(w, h, 1);
    p.add(m);
  }
  function shadow(p, x, z, w, d) {
    let m = obj(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: haze,
        color: 0,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
      x,
      0.047,
      z,
      p,
    );
    m.rotation.x = -pi / 2;
  }

  const clock = { value: 0 };
  const fx = await studio(T, renderer, world, cam, clock, night);
  const lib = {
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
  };
  const architecture = buildVilla(lib);
  const { rooms, floors, stairs, stairPoint, globe, island } = architecture;
  lighting(T, [...floors, stairs, island], night);
  const crew = buildCrew(lib, architecture);
  portraits(T, renderer, world, crew);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  world.add(sun.target);
  sun.target.position.set(0, 6, 0);
  sun.position.set(10, 16, 19);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 2048);
  Object.assign(sun.shadow.camera, {
    left: -21,
    right: 21,
    top: 13,
    bottom: -13,
    near: 0.5,
    far: 55,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.014;
  world.traverse((m) => {
    if (
      !m.isMesh ||
      !m.material.isMeshStandardMaterial ||
      m.material.transparent
    )
      return;
    m.receiveShadow = true;
    m.castShadow = true;
  });
  // Routes connect clear aisles and individual work positions. Finish the current route before turning back.
  function route(v, dest) {
    const { path, i, root, idle } = v;
    const lane = 3.06 + i * 0.3,
      x = root.position.x,
      up = dest !== "idle",
      y = root.position.y;
    const goal =
      dest === "executive"
        ? new V(i * 2 - 3, 10, -0.59)
        : up
          ? new V((dest === "kleos" ? -10 : 10) + i * 2 - 3, 5, -0.59)
          : idle;
    path.push(new V(x, y, lane));
    const direction = Math.sign(goal.y - y);
    for (let level = y / 5; level !== goal.y / 5; level += direction) {
      const flight = direction > 0 ? level : level - 1;
      const start = stairPoint(flight, direction > 0 ? 0 : 1),
        end = stairPoint(flight, direction > 0 ? 1 : 0);
      if (level === y / 5) path.push(new V(start.x, y, lane), start);
      for (let j = 1; j <= 52; j++)
        path.push(stairPoint(flight, direction > 0 ? j / 52 : 1 - j / 52));
      if (end.y === goal.y) path.push(new V(end.x, goal.y, lane));
    }
    path.push(new V(goal.x, goal.y, lane), goal);
    v.dest = dest;
  }
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  function animate(v, t, dt) {
    const { root, body, head, limbs, i, path } = v,
      s = agentStatus(v.a);
    let dest =
      s.state === "demo" && s.project === "executive"
        ? "executive"
        : ["working", "demo"].includes(s.state) && projectBy(s.project)
          ? s.project
          : "idle";
    if (!path.length && v.dest !== dest) route(v, dest);
    let turn = dest === "idle" ? 0.24 * Math.sin(t * 0.8 + i) : pi,
      step = 0;
    if (path.length) {
      let dir = path[0].clone().sub(root.position),
        len = dir.length();
      turn = Math.atan2(dir.x, dir.z);
      step = Math.min(len, dt * 2.45);
      const next = root.position.clone().addScaledVector(dir.normalize(), step);
      if (
        crew.some(
          (other) =>
            other !== v &&
            other.root.position.distanceTo(next) < 0.79 &&
            other.root.position.distanceTo(next) <
              other.root.position.distanceTo(root.position) &&
            (other.path.length === 0 || other.i < i),
        )
      )
        step = 0;
      else root.position.copy(next);
      if (step >= len) path.shift();
    }
    root.rotation.y += wrap(turn - root.rotation.y) * (1 - Math.exp(-dt * 10));
    gait(v, t, dt, step, dest);
  }
  let demoStart = 0,
    saved = [];
  function switchCast() {
    if (!demo) {
      saved = crew.map((v) => ({
        position: v.root.position.clone(),
        path: v.path,
        dest: v.dest,
      }));
      for (const v of crew) {
        v.root.position.copy(v.idle);
        v.path = [];
        v.dest = "idle";
      }
    } else
      crew.forEach((v, i) => {
        const old = saved[i];
        v.root.position.copy(old.position);
        v.path = old.path;
        v.dest = old.dest;
      });
  }
  let touring = false;
  $("demo").onclick = () => {
    switchCast();
    demo = demo
      ? null
      : { atlas: "kleos", nyx: "clareza", forge: "kleos", iris: "clareza" };
    demoStart = clock.value;
    if (!demo && touring) {
      touring = false;
      document.body.classList.remove("touring");
      choose();
    }
    $("tour").disabled = !!demo;
    $("demo").classList.toggle("active", !!demo);
    $("demo").textContent = demo ? "■  Sair da simulação" : "▷  Demonstração";
    for (const control of $("form").elements) control.disabled = !!demo;
    $("open").disabled = !!demo;
    render();
  };
  let target = new V(0, 7, 0),
    angle = 0,
    pitch = 0.062,
    zoom = 1,
    focus = null,
    floor = null;
  function choose(f = null, j = null) {
    selected = null;
    $("detail").classList.remove("show");
    floor = f;
    focus = j;
    angle = 0;
    pitch = f === null ? 0.062 : 0.129;
    zoom = 1;
    $("rooms").value = j === null ? "" : f + ":" + j;
    $("home").classList.toggle("active", f === null);
    document
      .querySelectorAll("[data-floor]")
      .forEach((b) =>
        b.classList.toggle("active", Number(b.dataset.floor) === f),
      );
    $("sceneLabel").textContent =
      j !== null
        ? rooms[f][j] + (f === 2 && j !== 1 ? " · Sala disponível" : "")
        : f === null
          ? "Arraste para girar · Role para aproximar"
          : "Selecione uma sala para entrar";
  }
  $("home").onclick = () => choose();
  $("tour").onclick = () => {
    choose();
    $("demo").click();
    touring = true;
    document.body.classList.add("touring");
  };
  $("exitTour").onclick = () => {
    if (touring) $("demo").click();
  };
  document.addEventListener("keydown", (e) => {
    if (touring && e.key === "Escape") $("exitTour").click();
  });
  // Continuous camera moves within each shot, with deliberate cuts between rooms.
  // [start, caption, level, target XYZ, distance, start and end yaw, elevation]
  const shots = [
    [0, "Mansão de agentes", null, 0, 7.12, 0, 39, -0.166, 0.04, 0.061],
    [
      5.7,
      "Acesso às operações",
      null,
      -13.45,
      3.44,
      5.78,
      13,
      0.33,
      -0.05,
      0.071,
    ],
    [12, "KLEOS", 1, -10, 6.56, -1, 9, 0.415, 0.08, 0.139],
    [18, "Clareza", 1, 10, 6.51, -1, 9.54, -0.38, 0.11, 0.154],
    [25, "Centro de comando", 1, 0, 7.16, -0.45, 8.66, -0.33, 0.19, 0.08],
    [32, "Operações", null, -5, 7.56, 1.12, 28, 0.16, -0.17, 0.062],
    [39, "Sala executiva", 2, 0, 11.79, -0.7, 10.6, -0.32, 0.13, 0.116],
    [
      48,
      "Espaço para novos projetos",
      2,
      10.17,
      11.91,
      -1,
      11.82,
      -0.25,
      0.26,
      0.082,
    ],
    [54, "Terraço", 0, 11.56, 1.26, 1.34, 11.54, -0.45, -0.13, 0.202],
    [61, "Circulação", null, -13, 5.12, 5.72, 18.4, -0.14, 0.315, 0.02],
    [69, "Lounge", 0, 0, 1.29, 0, 11.84, 0.29, -0.06, 0.124],
    [77, "ULTRON", null, 0, 7.1, 0, 40, 0.137, -0.064, 0.065],
  ];
  function direct(elapsed) {
    const index = shots.findLastIndex((shot) => shot[0] <= elapsed);
    const [start, title, level, x, y, z, r, from, to, elevation] = shots[index];
    const u = (elapsed - start) / ((shots[index + 1]?.[0] || 85) - start);
    const progress = u * u * (3 - 2 * u);
    const radius =
      r *
      (1 + 0.095 * (index === shots.length - 1 ? progress : 1 - progress)) *
      Math.max(1, 1.57 / cam.aspect);
    const yaw = from + (to - from) * progress;
    if ($("chapter").textContent !== title) $("chapter").textContent = title;
    $("timeline").style.transform = "scaleX(" + elapsed / 85 + ")";
    return { aim: new V(x, y, z), radius, yaw, elevation, level };
  }
  document
    .querySelectorAll("[data-floor]")
    .forEach((b) => (b.onclick = () => choose(Number(b.dataset.floor))));
  rooms.forEach((list, i) =>
    list.forEach((name, j) =>
      $("rooms").add(new Option("0" + (i + 1) + " · " + name, i + ":" + j)),
    ),
  );
  $("rooms").onchange = (e) =>
    e.target.value
      ? choose(...e.target.value.split(":").map(Number))
      : choose();
  let sound;
  $("sound").onclick = async () => {
    if (!sound) {
      sound = new AudioContext();
      const buffer = sound.createBuffer(
          1,
          sound.sampleRate * 8,
          sound.sampleRate,
        ),
        data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const waves = sound.createBufferSource(),
        filter = sound.createBiquadFilter(),
        gain = sound.createGain(),
        swell = sound.createOscillator(),
        depth = sound.createGain();
      waves.buffer = buffer;
      waves.loop = true;
      filter.frequency.value = 710;
      gain.gain.value = 0.098;
      swell.frequency.value = 0.14;
      depth.gain.value = 0.046;
      swell.connect(depth).connect(gain.gain);
      waves.connect(filter).connect(gain).connect(sound.destination);
      waves.start();
      swell.start();
    }
    const active = $("sound").getAttribute("aria-pressed") !== "true";
    if (active) await sound.resume();
    else await sound.suspend();
    $("sound").setAttribute("aria-pressed", String(active));
    $("sound").classList.toggle("active", active);
  };
  let dark = false;
  $("light").onclick = () => {
    dark = !dark;
    $("light").textContent = dark ? "☾  Noite" : "☀  Entardecer";
  };
  function scale(k) {
    zoom = T.MathUtils.clamp(k * zoom, 0.29, 2);
  }
  $("minus").onclick = () => scale(1.2);
  $("plus").onclick = () => scale(0.8);
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(e.deltaY * 0.001));
  };
  const pointers = new Map();
  let drag = 0;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    drag = 0;
  };
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    let dx = e.clientX - last.clientX,
      dy = e.clientY - last.clientY;
    drag += Math.hypot(dx, dy);
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p !== last);
      const dist = (p) =>
        Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY);
      scale(dist(last) / Math.max(1, dist(e)));
      drag = 100;
    } else {
      angle = T.MathUtils.clamp(angle - dx * 0.004, -1.32, 1.32);
      pitch = T.MathUtils.clamp(pitch + dy * 0.004, -0.09, 1.18);
    }
    pointers.set(e.pointerId, e);
  };
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (drag > 5) return;
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (2 * e.clientX) / innerWidth - 1,
        1 - (2 * e.clientY) / innerHeight,
      ),
      cam,
    );
    const hit = crew.find((v) => ray.intersectObject(v.root, true).length);
    if (hit) {
      showAgent(hit.a);
      return;
    }
    let point = new V();
    if (
      ray.ray.intersectPlane(new T.Plane(new V(0, 0, 1), 0), point) &&
      Math.abs(point.x) < 15 &&
      point.y >= 0 &&
      point.y < 15
    )
      choose(Math.floor(point.y / 5), Math.round(point.x / 10) + 1);
  };
  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.setSize(innerWidth, innerHeight, false);
    fx.resize();
  }
  resize();
  window.addEventListener("resize", resize);
  let previous = 0,
    lastAgent = null;
  function frame(ms) {
    const dt = Math.min(0.06, (ms - previous) / 1000),
      t = ms / 1000,
      k = previous ? 1 - Math.exp(-dt * 5) : 1;
    previous = ms;
    clock.value += dt;
    night.value += ((dark ? 1 : 0) - night.value) * k;
    sun.intensity = 1.27 - night.value * 1.13;
    sky.intensity = 0.48 - night.value * 0.32;
    globe.rotation.y = t * 0.32;
    if (demo) {
      const elapsed = clock.value - demoStart;
      if (elapsed > 85) $("demo").click();
      else if (elapsed > 55 && demo.atlas !== null) {
        for (let v of crew) demo[v.a.id] = null;
        render();
      } else if (elapsed > 27 && elapsed <= 55 && demo.atlas !== "executive") {
        for (let v of crew) demo[v.a.id] = "executive";
        render();
      }
    }
    crew.forEach((v) => animate(v, t, dt));
    let follow = crew.find((v) => v.a.id === selected);
    if (selected !== lastAgent) {
      zoom = 1;
      angle = 0;
      pitch = selected || floor !== null ? 0.16 : 0.062;
      lastAgent = selected;
    }
    const shot = touring ? direct(clock.value - demoStart) : null;
    let f = shot
      ? shot.level
      : follow
        ? Math.floor((follow.root.position.y + 0.01) / 5)
        : floor;
    floors.forEach((p, i) => {
      p.visible = f === null || i <= f;
      const ceiling = p.getObjectByName("ceiling");
      if (ceiling)
        ceiling.visible =
          f === i &&
          (shot
            ? shot.aim.y + shot.radius * Math.sin(shot.elevation)
            : cam.position.y) <
            5 * i + 4.45;
    });
    stairs.visible = f === null || (!!follow && follow.root.position.z > 3.5);
    const wide = innerWidth > 1120,
      offset = wide ? -0.025 : 0;
    const aim = shot
      ? shot.aim
      : follow
        ? follow.root.position.clone().add(new V(0, 1, 0))
        : new V(
            focus === null ? 0 : 10 * (focus - 1),
            floor === null ? 7.1 : 5 * floor + 1.8,
            focus === null ? 0 : -0.65,
          );
    const radius = shot
      ? shot.radius
      : zoom *
        (follow
          ? Math.max(4.76, 3 / cam.aspect)
          : focus !== null
            ? Math.max(11.6, 18.5 / cam.aspect)
            : Math.max(f === null ? 34 : 20, (wide ? 73 : 72) / cam.aspect));
    const yaw = shot ? shot.yaw : angle,
      elevation = shot ? shot.elevation : pitch;
    target.lerp(aim, shot ? 1 : k);
    let pos = new V(
      Math.sin(yaw) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(yaw) * Math.cos(elevation),
    )
      .multiplyScalar(radius)
      .add(target);
    cam.position.lerp(pos, shot ? 1 : k);
    cam.lookAt(target);
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      offset * innerWidth * 0.5,
      0,
      innerWidth,
      innerHeight,
    );

    fx.draw(yaw, elevation);
    document.body.classList.add("ready");
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
mansion(window.THREE).catch((error) => {
  console.error(error);
  $("loading").textContent =
    "Não foi possível iniciar a mansão. Confira a aceleração gráfica e o WebGL 2.";
});
