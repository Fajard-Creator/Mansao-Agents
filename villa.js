async function mansion(T) {
  await window.assetsReady;
  const canvas = $("world"),
    world = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.65, 350),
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
  const sun = new T.DirectionalLight(0xffffef, 2),
    sky = new T.HemisphereLight(0xe5efff, 0xbc8f93, 1.35);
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
  const fx = await window.studio(T, renderer, world, cam, clock, night);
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
  const { rooms, centers, floors, roof, globe, island, lab, studio, top } =
    architecture;
  lighting(T, [...floors, roof, island], night);
  const crew = buildCrew(lib, architecture);
  portraits(T, renderer, world, [architecture.commander, ...crew]);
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
  const commander = architecture.commander;
  function route(v, dest) {
    const boss = v === commander;
    const { i, root, idle } = v;
    const lane = 3.55 + i * 0.24,
      origin = root.position.clone(),
      pace = boss ? 1.85 : 2.24;
    const station = (id) =>
      id === "executive" ? top : projectBy(id)?.room === "lab" ? lab : studio;
    const at = (id, z) => station(id).localToWorld(new V(i * 2 - 3, 0, z));
    let a = origin,
      time = 0;
    const path = [];
    function to(b) {
      const distance = a.distanceTo(b);
      if (distance < 0.0001) return;
      const duration = distance / pace;
      path.push({
        a,
        b,
        start: time,
        end: time + duration,
        velocity: b.clone().sub(a).divideScalar(duration),
      });
      time += duration;
      a = b;
    }
    // Use clear lateral aisles around the command table and the lounge.
    function approach(id) {
      const side = i < 2 ? -1 : 1;
      const aisle = side * 5;
      if (id === "idle")
        return [
          new V(idle.x, 0, 12.87),
          new V(aisle, 0, 12.87),
          new V(aisle, 0, lane),
        ];
      if (id === "executive")
        return [at(id, 2.8), new V(aisle, 0, -7.2), new V(aisle, 0, lane)];
      const b = at(id, 2.1);
      return [b, new V(b.x, 0, lane)];
    }
    if (boss) {
      // One track joins the workshop and the chair, so he can also turn back halfway.
      const { stops } = v,
        left = v.path.length;
      const low =
        v.dest === "idle" ? Math.max(0, left - 1) : stops.length - 1 - Math.max(1, left);
      const ahead =
        dest === "idle" ? stops.slice(0, low + 1).reverse() : stops.slice(low + 1);
      for (const pt of ahead) to(pt);
    } else {
      for (const pt of approach(v.dest)) to(pt);
      for (const pt of approach(dest).reverse()) to(pt);
      to(dest === "idle" ? idle : at(dest, -0.845));
    }
    // Minimum distance of two linearly moving points during each overlapping time interval.
    const delta = new V(),
      speed = new V();
    function conflicts(other, delay) {
      let j = 0,
        k = 0;
      const offset = other.elapsed + delay;
      const room = boss || other === commander ? 1.15 : 0.98;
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
          if (delta.addScaledVector(speed, closest).lengthSq() < room ** 2)
            return true;
        }
        if (p.end < q.end - offset) j++;
        else k++;
      }
      return false;
    }
    let delay = 0;
    const active = [...crew, commander].filter((o) => o !== v && o.path.length);
    while (active.some((o) => conflicts(o, delay))) delay += 0.25;
    // Turning back is only allowed when the way is clear at once.
    if (boss && v.path.length && delay) return;
    v.elapsed = -delay;
    v.path = path;
    v.dest = dest;
  }
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  function destination(v) {
    const s = agentStatus(v.a);
    return s.state === "demo" && s.project === "executive"
      ? "executive"
      : ["working", "observing", "demo"].includes(s.state) &&
          projectBy(s.project)
        ? s.project
        : "idle";
  }
  // ULTRON leaves the workshop when a task starts and returns when it ends.
  function dispatch(goal) {
    const v = commander,
      dest = goal ? "desk" : "idle";
    if (v.dest !== dest && !v.sit) route(v, dest);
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
        : pi +
          (dest === "executive"
            ? 0
            : projectBy(dest)?.room === "lab"
              ? lab.rotation.y
              : studio.rotation.y);
    let step = 0;
    if (v.path.length) {
      const before = root.position.clone();
      turn = follow(v, dt) ?? turn;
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
      : {
          ultron: "mansao",
          atlas: "kleos",
          nyx: "clareza",
          forge: "kleos",
          iris: "clareza",
        };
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
  const target = new V(),
    pan = new V();
  let angle = 0.57,
    pitch = 0.77,
    zoom = 1,
    focus = null,
    floor = null,
    view = "home";
  function choose(f = null, j = null, mode = "home") {
    selected = null;
    $("detail").classList.remove("show");
    floor = f;
    focus = j;
    view = mode;
    pan.set(0, 0, 0);
    angle =
      j !== null
        ? f === 1 && j === 0
          ? 0.32
          : f === 1 && j === 2
            ? -0.24
            : 0.12
        : mode === "plan"
          ? 0
          : mode === "side"
            ? 1.46
            : 0.57;
    pitch =
      j !== null
        ? 0.51
        : mode === "plan"
          ? 1.569
          : mode === "side"
            ? 0.27
            : 0.77;
    zoom = 1;
    $("rooms").value = j === null ? "" : f + ":" + j;
    for (const id of ["home", "plan", "side", "commandView"])
      $(id).classList.toggle("active", id === mode);
    $("sceneLabel").textContent =
      j !== null
        ? rooms[f][j]
        : "Arraste para girar · Shift + arraste para mover";
  }
  for (const mode of ["home", "plan", "side"])
    $(mode).onclick = () => choose(null, null, mode);
  $("commandView").onclick = () => choose(1, 1, "commandView");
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
    [0, "A casa na falésia", null, 0, 0, 1, 64, 1.3, 0.62, 0.37],
    [8, "Da sala ao trabalho", 0, 0, 1, 9, 19, 0.5, -0.15, 0.72],
    [15, "Comando", 1, 0, 1.8, 0.48, 11, -0.45, 0.35, 0.28],
    [23, "Laboratório KLEOS", 1, -12, 1.4, -3, 12, 0.66, 0.15, 0.38],
    [32, "Estúdio Clareza", 1, 12, 1.5, -1, 12, -0.6, 0.1, 0.42],
    [39, "Circulação", 1, 0, 0, -2, 46, 0.35, 0, 1.31],
    [53, "Diretoria", 2, 0, 1.6, -11, 12, -0.28, 0.25, 0.32],
    [62, "Jardim", 2, -12, 1, -11, 17, 0.74, 0.21, 0.6],
    [70, "Suíte", 2, 11, 1, -10, 14, -0.47, 0.09, 0.51],
    [78, "Átrio central", 1, 0, 1, 0, 29, -0.65, 0.65, 0.91],
    [89, "Jantar", 0, -10, 1, 9, 12, 0.12, -0.56, 0.54],
    [97, "Oficina", 0, 10.7, 1.2, 9.4, 13, -0.35, 0.45, 0.34],
    [105, "ULTRON", null, 0, 0, 1, 65, 0.1, 0.8, 0.72],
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
    zoom = T.MathUtils.clamp(k * zoom, 0.14, 1.45);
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
    drag = pointers.size > 1 || e.buttons === 2 ? 100 : 0;
  };
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    let dx = e.clientX - last.clientX,
      dy = e.clientY - last.clientY;
    drag += Math.hypot(dx, dy);
    if (!selected && (pointers.size === 2 || e.shiftKey || e.buttons === 2)) {
      const k =
        ((zoom * (focus === null ? 41 : 10)) / innerHeight) *
        (pointers.size === 2 ? 0.5 : 1);
      pan.x -= k * (Math.cos(angle) * dx + Math.sin(angle) * dy);
      pan.z -= k * (-Math.sin(angle) * dx + Math.cos(angle) * dy);
    }
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p !== last);
      const dist = (p) =>
        Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY);
      scale(dist(last) / Math.max(1, dist(e)));
      drag = 100;
    } else if (!e.shiftKey && e.buttons !== 2) {
      angle -= dx * 0.006;
      pitch = T.MathUtils.clamp(pitch + dy * 0.006, 0.17, 1.569);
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
    if (ray.intersectObject(architecture.commander.root, true).length) {
      $("open").click();
      return;
    }
    const hit = crew.find((v) => ray.intersectObject(v.root, true).length);
    if (hit) {
      showAgent(hit.a);
      return;
    }
    const point = ray.ray.intersectPlane(
      new T.Plane(new V(0, 1, 0), 0),
      new V(),
    );
    if (!point) return;
    let nearest = 7,
      match;
    centers.forEach((row, i) =>
      row.forEach(([x, z], j) => {
        const d = Math.hypot(x - point.x, z - point.z);
        if (d < nearest) {
          nearest = d;
          match = [i, j];
        }
      }),
    );
    if (match) choose(...match);
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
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
    touched = -1e9,
    escort = false,
    lastAgent = null;
  for (const type of ["pointerdown", "wheel", "keydown"])
    window.addEventListener(type, () => (touched = performance.now()), {
      capture: true,
      passive: true,
    });
  let meterStart = 0,
    meterFrames = 0;
  $("showFps").onchange = () => {
    $("fps").hidden = !$("showFps").checked;
    $("fps").textContent = "Medindo…";
    meterStart = 0;
  };
  function frame(ms) {
    if (!$("fps").hidden) {
      if (!meterStart || ms - previous > 2500) {
        meterStart = ms;
        meterFrames = 0;
      } else if (++meterFrames && ms - meterStart >= 1500) {
        $("fps").textContent =
          Math.round((1000 * meterFrames) / (ms - meterStart)) + " FPS";
        meterStart = ms;
        meterFrames = 0;
      }
    }
    if (compactGPU) {
      if (!windowStart || ms - previous > 2500) {
        windowStart = ms;
        frames = 0;
      }
      frames++;
      if (ms - windowStart >= 1800) {
        const fps = (1000 * frames) / (ms - windowStart);
        fastWindows = fps > 57 ? fastWindows + 1 : 0;
        const next =
          fps < 54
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
    sun.intensity = 1.73 - night.value * 1.28;
    sky.intensity = 0.78 - night.value * 0.47;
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
    const ultron = architecture.commander,
      duty = agentStatus(ultron.a);
    const called =
      duty.state === "working" ||
      duty.state === "observing" ||
      (duty.state === "demo" && !!duty.project);
    const waiting = ultron.dest === "idle";
    dispatch(called);
    command(ultron, t, dt, called, duty);
    // Nobody at the controls: the camera goes along to the desk and lets go at the end.
    const untouched = !demo && ms - touched > 12000 && !$("panel").open;
    if (waiting && ultron.dest === "desk" && untouched && !selected && focus === null) {
      showAgent(ultron.a);
      escort = true;
    }
    if (escort && (selected !== "ultron" || !untouched)) escort = false;
    if (escort && ultron.dest === "idle" && !ultron.path.length) {
      escort = false;
      choose();
    }
    workshop(architecture, t, ultron.dest === "idle" && !ultron.path.length);
    let follow = [ultron, ...crew].find((v) => v.a.id === selected);
    if (!selected && lastAgent && !touring) choose(floor, focus, view);
    if (selected !== lastAgent) {
      zoom = 1;
      if (selected) {
        angle = selected === "ultron" ? 0.2 : 0.46;
        pitch = 0.4;
      }
      lastAgent = selected;
    }
    // Seated, ULTRON shares the frame with both panels and stays clear of the card.
    const seated = follow === ultron && ultron.sit > 0.5,
      upright = cam.aspect < 0.8;
    const shot = touring ? direct(clock.value - demoStart) : null;
    roof.visible =
      !follow && pitch < 0.37 && focus === null && zoom > 0.65 && !shot;
    const center = focus === null ? [0, 0] : centers[floor][focus];
    pan.x = T.MathUtils.clamp(pan.x, -16 - center[0], 16 - center[0]);
    pan.z = T.MathUtils.clamp(pan.z, -13 - center[1], 13 - center[1]);
    const aim = shot
      ? shot.aim
      : follow
        ? follow.root.position
            .clone()
            .add(
              seated
                ? new V(
                    upright ? 0 : 0.75 * Math.cos(angle),
                    upright ? 1.95 : 1.3,
                    -0.4 - (upright ? 0 : 0.75 * Math.sin(angle)),
                  )
                : // On a phone the card covers the top, so he walks lower in the frame.
                  new V(0, upright && follow === ultron ? 2.05 : 1.17, 0),
            )
        : new V(center[0], focus === null ? 0 : 1.22, center[1]).add(pan);
    const radius = shot
      ? shot.radius
      : follow
        ? Math.max(
            2.9,
            zoom * Math.max(seated ? 5.6 : 5, (seated ? 5.4 : 3.3) / cam.aspect),
          )
        : focus !== null
          ? Math.max(4, zoom * Math.max(13, 17 / cam.aspect))
          : zoom *
            Math.max(
              innerHeight < 500 ? 84 : pitch > 1.3 ? 72 : 75,
              72 / cam.aspect,
            );
    const offset = innerWidth > 1120 && !touring ? -0.044 : 0;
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
    cam.position.lerp(pos, shot || elevation > 1.55 ? 1 : k);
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
