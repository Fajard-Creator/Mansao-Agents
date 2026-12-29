async function mansion(T) {
  await window.assetsReady;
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
    tube = new T.CylinderGeometry(1, 1, 1, compactGPU ? 10 : 32),
    ball = new T.SphereGeometry(1, compactGPU ? 10 : 20, compactGPU ? 7 : 16);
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
  const shadowPlane = new T.PlaneGeometry(),
    shadowMaterial = new T.MeshBasicMaterial({
      map: haze,
      color: 0,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
  shadowMaterial.userData.batch = compactGPU;
  function shadow(p, x, z, w, d) {
    let m = obj(shadowPlane, shadowMaterial, x, 0.047, z, p);
    m.rotation.x = -pi / 2;
    m.scale.set(w, d, 1);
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
  renderer.shadowMap.enabled = !compactGPU;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  world.add(sun.target);
  sun.target.position.set(0, 6, 0);
  sun.position.set(10, 16, 19);
  sun.castShadow = !compactGPU;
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
  // Each route reserves space over time, including the approaches to both landings.
  function route(v, dest) {
    const { i, root, idle } = v;
    const lane = 3.23 + i * 0.22,
      origin = root.position.clone();
    const goal =
      dest === "idle"
        ? idle
        : new V(
            { executive: 0, kleos: -10, clareza: 10 }[dest] + i * 2 - 3,
            dest === "executive" ? 10 : 5,
            -0.845,
          );
    let a = origin,
      time = 0;
    const path = [];
    function to(b, stair = null) {
      const distance = a.distanceTo(b);
      if (distance < 0.0001) return;
      const duration = stair?.duration || distance / 2.24;
      path.push({
        a,
        b,
        start: time,
        end: time + duration,
        velocity: b.clone().sub(a).divideScalar(duration),
        stair,
      });
      time += duration;
      a = b;
    }
    to(new V(a.x, a.y, lane));
    const dir = Math.sign(goal.y - origin.y);
    for (let level = origin.y / 5; level !== goal.y / 5; level += dir) {
      const flight = dir > 0 ? level : level - 1;
      const start = stairPoint(flight, dir > 0 ? 0 : 1);
      if (level === origin.y / 5) {
        to(new V(start.x, start.y, lane));
        to(start);
      }
      for (let j = 0; j < 52; j++) {
        to(stairPoint(flight, dir > 0 ? (j + 1) / 52 : 1 - (j + 1) / 52), {
          flight,
          dir,
          j,
          duration: 0.115,
        });
      }
      if (a.y === goal.y) to(new V(a.x, a.y, lane));
    }
    to(new V(goal.x, goal.y, lane));
    to(goal);
    // Minimum distance of two linearly moving points during each overlapping time interval.
    const delta = new V(),
      speed = new V();
    function conflicts(other, delay) {
      let j = 0,
        k = 0;
      const offset = other.elapsed + delay;
      while (j < path.length && k < other.path.length) {
        const p = path[j],
          q = other.path[k];
        const begin = Math.max(p.start, q.start - offset),
          end = Math.min(p.end, q.end - offset);
        if (begin <= end) {
          delta
            .copy(p.a)
            .sub(q.a)
            .addScaledVector(p.velocity, begin - p.start)
            .addScaledVector(q.velocity, q.start - offset - begin);
          speed.copy(p.velocity).sub(q.velocity);
          const closest = T.MathUtils.clamp(
            -delta.dot(speed) / (speed.lengthSq() || 1),
            0,
            end - begin,
          );
          if (delta.addScaledVector(speed, closest).lengthSq() < 0.98 ** 2)
            return true;
        }
        if (p.end < q.end - offset) j++;
        else k++;
      }
      return false;
    }
    let delay = 0;
    const active = crew.filter((o) => o !== v && o.path.length);
    while (active.some((o) => conflicts(o, delay))) delay += 0.25;
    v.elapsed = -delay;
    v.path = path;
    v.dest = dest;
  }
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  function destination(v) {
    const s = agentStatus(v.a);
    return s.state === "demo" && s.project === "executive"
      ? "executive"
      : ["working", "demo"].includes(s.state) && projectBy(s.project)
        ? s.project
        : "idle";
  }
  function animate(v, t, dt) {
    const { root, i } = v;
    if (i === 0) {
      // Reserve a whole batch before advancing the clock. Group upward and downward traffic.
      const trips = crew
        .map((o) => ({ o, goal: destination(o) }))
        .filter(({ o, goal }) => !o.path.length && o.dest !== goal);
      trips.sort(
        (a, b) => Number(a.goal === "idle") - Number(b.goal === "idle"),
      );
      for (const { o, goal } of trips) route(o, goal);
    }
    const dest = v.dest;
    let turn = v.path.length
      ? root.rotation.y
      : dest === "idle"
        ? 0.24 * Math.sin(t * 0.8 + i)
        : pi;
    let step = 0;
    v.tread = null;
    if (v.path.length && (v.elapsed += dt) >= 0) {
      const before = root.position.clone();
      while (v.path.length && v.elapsed >= v.path[0].end)
        root.position.copy(v.path.shift().b);
      const p = v.path[0];
      if (p) {
        const u = (v.elapsed - p.start) / (p.end - p.start);
        root.position.lerpVectors(p.a, p.b, u);
        turn = Math.atan2(p.velocity.x, p.velocity.z);
        if (p.stair) {
          const { j, dir, flight } = p.stair;
          v.tread = { phase: (j + u) / 2 - 0.5, dir, flight, stairPoint };
        }
      }
      step = before.distanceTo(root.position);
    }
    root.rotation.y += wrap(turn - root.rotation.y) * (1 - Math.exp(-dt * 12));
    gait(v, t, dt, step, dest);
  }
  let demoStart = 0,
    saved = [];
  function switchCast() {
    if (!demo) {
      saved = crew.map((v) => ({
        position: v.root.position.clone(),
        path: v.path,
        elapsed: v.elapsed,
        yaw: v.root.rotation.y,
        phase: v.phase,
        moving: v.moving,
        work: v.work,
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
        v.elapsed = old.elapsed;
        v.root.rotation.y = old.yaw;
        v.phase = old.phase;
        v.moving = old.moving;
        v.work = old.work;
      });
  }
  let touring = false;
  $("demo").onclick = () => {
    choose();
    $("detail").replaceChildren();
    switchCast();
    demo = demo
      ? null
      : { atlas: "kleos", nyx: "clareza", forge: "kleos", iris: "clareza" };
    demoStart = clock.value;
    if (!demo && touring) {
      touring = false;
      document.body.classList.remove("touring");
    }
    $("tour").disabled = !!demo;
    $("demo").classList.toggle("active", !!demo);
    $("demo").textContent = demo ? "■  Sair da simulação" : "▷  Demonstração";
    for (const control of $("form").elements) control.disabled = !!demo;
    $("open").disabled = !!demo;
    render();
  };
  let target = new V(0, 7, 0),
    angle = 0.254,
    pitch = 0.186,
    zoom = 1,
    focus = null,
    floor = null;
  function choose(f = null, j = null) {
    selected = null;
    $("detail").classList.remove("show");
    floor = f;
    focus = j;
    angle = f === null ? 0.254 : 0;
    pitch = f === null ? 0.186 : 0.129;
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
  const duration = 114;
  const shots = [
    [0, "Mansão de agentes", null, 0, 7.12, 0, 41, -0.124, 0.056, 0.061],
    [
      6,
      "Acesso às operações",
      null,
      -13.45,
      3.44,
      5.78,
      13,
      0.28,
      -0.08,
      0.071,
    ],
    [14, "Centro de comando", 1, 0, 7.16, -0.45, 9, -0.32, 0.2, 0.08],
    [21, "Laboratório KLEOS", 1, -10, 6.63, -1, 10, 0.26, -0.08, 0.14],
    [26, "Engenharia", 1, -12.91, 6.34, -1, 3.14, 0.92, 0.56, 0.19],
    [31, "Clareza", 1, 10, 6.55, -1, 10, -0.31, 0.09, 0.148],
    [35, "Análise", 1, 12.91, 6.38, -1, 3.08, -0.86, -0.56, 0.2],
    [39, "Operações", null, -3.8, 7.34, 0.84, 32, 0.17, -0.14, 0.079],
    [47, "Ala privativa", null, -13, 10.77, 5.55, 14.58, -0.16, 0.21, 0.046],
    [
      54,
      "Espaço para novos projetos",
      2,
      10.17,
      11.91,
      -1,
      11.82,
      -0.24,
      0.24,
      0.082,
    ],
    [60, "Reuniões", 0, -10.19, 1.5, -1.21, 10.79, 0.28, -0.28, 0.157],
    [66, "Terraço", 0, 11.56, 1.26, 1.34, 11.54, -0.405, -0.13, 0.202],
    [71, "Sala executiva", 2, 0, 11.61, -0.91, 10.65, -0.24, 0.22, 0.156],
    [78, "Circulação", null, -13, 8.57, 5.72, 15.78, -0.14, 0.22, 0.02],
    [90, "Escadaria", null, -13.4, 3.4, 5.72, 13.8, 0.22, -0.24, 0.09],
    [96, "Lounge", 0, 0, 1.36, -0.49, 12.42, 0.27, -0.02, 0.121],
    [
      101,
      "Costa ao entardecer",
      0,
      13.43,
      1.65,
      1.84,
      10.85,
      -0.71,
      -0.36,
      0.179,
    ],
    [107, "ULTRON", null, 0, 7.1, 0, 40, 0.137, -0.064, 0.065],
  ];
  function direct(elapsed) {
    const index = shots.findLastIndex((shot) => shot[0] <= elapsed);
    const [start, title, level, x, y, z, r, from, to, elevation] = shots[index];
    const u = (elapsed - start) / ((shots[index + 1]?.[0] || duration) - start);
    const progress = u * u * (3 - 2 * u);
    const radius =
      r *
      (1 + 0.095 * (index === shots.length - 1 ? progress : 1 - progress)) *
      Math.max(1, 1.57 / cam.aspect);
    const yaw = from + (to - from) * progress;
    if ($("chapter").textContent !== title) $("chapter").textContent = title;
    $("timeline").style.transform = "scaleX(" + elapsed / duration + ")";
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
  let quality = 1,
    frames = 0,
    windowStart = 0,
    fastWindows = 0;
  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    const limit = compactGPU
      ? Math.min(1.5, Math.sqrt(800000 / (innerWidth * innerHeight)))
      : 1.65;
    renderer.setPixelRatio(Math.min(devicePixelRatio, limit) * quality);
    renderer.setSize(innerWidth, innerHeight, false);
    fx.resize();
  }
  resize();
  window.addEventListener("resize", resize);
  let previous = 0,
    lastAgent = null;
  function frame(ms) {
    if (compactGPU) {
      if (!windowStart || ms - previous > 500) {
        windowStart = ms;
        frames = 0;
      }
      frames++;
      if (ms - windowStart >= 1800) {
        const fps = (1000 * frames) / (ms - windowStart);
        fastWindows = fps > 57 ? fastWindows + 1 : 0;
        const next =
          fps < 48
            ? Math.max(0.6, quality - 0.2)
            : fastWindows >= 4
              ? Math.min(1, quality + 0.2)
              : quality;
        if (Math.abs(next - quality) > 0.01) {
          quality = next;
          resize();
          fastWindows = 0;
        }
        windowStart = ms;
        frames = 0;
      }
    }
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
      if (elapsed >= duration) $("demo").click();
      else if (elapsed > 78 && demo.atlas !== null) {
        for (let v of crew) demo[v.a.id] = null;
        render();
      } else if (elapsed > 39 && elapsed <= 78 && demo.atlas !== "executive") {
        for (let v of crew) demo[v.a.id] = "executive";
        render();
      }
    }
    crew.forEach((v) => animate(v, t, dt));
    let follow = crew.find((v) => v.a.id === selected);
    if (selected !== lastAgent) {
      zoom = 1;
      angle = selected || floor !== null ? 0 : 0.254;
      pitch = selected || floor !== null ? 0.16 : 0.186;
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
            floor === null ? 7.92 : 5 * floor + 1.8,
            focus === null ? 0 : -0.65,
          );
    const radius = shot
      ? shot.radius
      : zoom *
        (follow
          ? Math.max(4.76, 3 / cam.aspect)
          : focus !== null
            ? Math.max(11.6, 18.5 / cam.aspect)
            : Math.max(
                f === null ? (innerHeight < 500 ? 50 : 42) : 20,
                (wide ? 79 : compactGPU && cam.aspect < 1 ? 67 : 73) /
                  cam.aspect,
              ));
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
