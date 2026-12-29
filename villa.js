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
  const { rooms, levels, centers, roof, globe, island, ground, ops, upper, cellar, cellarLive, fittings } =
    architecture;
  const deep = { value: 0 };
  lighting(T, [ground, ops, upper, cellar, roof, island, fittings], night, deep);
  const crew = buildCrew(lib, architecture),
    commander = architecture.commander;
  portraits(T, renderer, world, [commander, ...crew]);
  renderer.shadowMap.enabled = !compactGPU;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  world.add(sun.target);
  sun.castShadow = !compactGPU;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { near: 0.5, far: 95 });
  renderer.shadowMap.autoUpdate = false;
  // The shadow map covers only what the camera shows, so close views stay sharp.
  const sunlit = { x: 1e9, y: 0, z: 0, size: 0 };
  function aimSun(x, y, z, size) {
    const step = size / 4;
    [x, y, z] = [x, y, z].map((n) => Math.round(n / step) * step);
    if (sunlit.x === x && sunlit.y === y && sunlit.z === z && sunlit.size === size) return;
    Object.assign(sunlit, { x, y, z, size });
    sun.target.position.set(x, y, z);
    sun.position.set(x + 18, y + 29, z + 34);
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size });
    sun.shadow.camera.updateProjectionMatrix();
  }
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
  // The routine decides who walks where. People start at the ring or at the front door.
  const routine = buildRoutine(T),
    { spots, nodes } = routine;
  const people = [commander, ...crew];
  const active = [commander];
  const planner = buildPlanner(T, routine, active);
  commander.stay = 25;
  for (const v of people) {
    v.node = nodes.get(v.boss ? "anel" : "porta");
    v.root.position.copy(v.node.p);
  }
  const SEATS = { kleos: 10, clareza: 4, mesa: 10 };
  const roomOf = (project) => (project === "kleos" || project === "clareza" ? project : "mesa");
  // Puts somebody straight at a place, used when the page opens.
  function settle(v, id) {
    const s = spots.get(id);
    v.node = nodes.get(id);
    v.dest = id;
    v.path = [];
    v.sit = s.seat ? 1 : 0;
    v.leaving = false;
    v.stay = 6 + Math.random() * 30;
    v.root.position.copy(s.seat || s.at);
    v.root.rotation.y = s.yaw;
  }
  // Matches bodies to the real team. A new agent comes in through the front door.
  let booted = false,
    arrivals = null,
    // C3PO's presence seal is transient only (owner wants a clean screen):
    // it shows for a few seconds when he starts working, then hides itself.
    c3poSeal = { key: "", until: 0 };
  function cast() {
    let changed = false;
    const members = AGENTS.filter((a) => a.slot !== undefined);
    for (const v of crew)
      if (v.a && !members.includes(v.a)) {
        v.a = null;
        v.job = null;
        v.root.visible = false;
        active.splice(active.indexOf(v), 1);
      }
    for (const a of members) {
      const v = crew[a.slot],
        fresh = v.a !== a;
      v.a = a;
      a.portrait = v.portrait;
      const s = agentStatus(a),
        room = ["working", "demo"].includes(s.state) && s.project ? roomOf(s.project) : null;
      if (!room) v.job = null;
      else if (!v.job?.startsWith(room + ":")) {
        const taken = new Set(crew.map((o) => o !== v && o.job));
        const pick = (r) =>
          Array.from({ length: SEATS[r] }, (_, k) => r + ":" + k).find((id) => !taken.has(id));
        const previous = v.job;
        v.job = pick(room) || (previous?.startsWith("mesa:") ? previous : pick("mesa")) || null;
        if (previous === v.job && !fresh) continue;
        if (v.job && (!arrivals || a === JARVIS || a === C3PO)) arrivals = v;
      }
      if (!fresh) continue;
      changed = true;
      active.push(v);
      if (booted || v.job) {
        Object.assign(v, { node: nodes.get("porta"), dest: "porta", path: [], sit: 0, leaving: false, stay: 0 });
        v.root.position.copy(v.node.p);
        v.fresh = true;
      } else {
        const rest = [...spots.values()].filter((x) => x.kind === "rest" && planner.free(x.id, v));
        settle(v, v.job || rest[Math.floor(Math.random() * rest.length)].id);
      }
    }
    if (changed) render();
  }
  const working = () => {
    const s = agentStatus(commander.a);
    return s.state === "working" || (s.state === "demo" && !!s.project);
  };
  let demoStart = 0;
  let touring = false;
  $("demo").onclick = () => {
    choose();
    $("detail").replaceChildren();
    demo = demo
      ? null
      : {
          ultron: "mansao",
          stage: 0,
        };
    demoStart = clock.value;
    // The simulation starts with an empty house and ends with the real team back in it.
    setTeam([]);
    cast();
    booted = !!demo;
    if (!demo) {
      readTeam();
      cast();
      booted = true;
    }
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
  window.replayFinance = () => {
    if(demo)return;
    $("demo").click();
    if(!demo)return;
    demo.finance=true;
    demo.jarvis="clareza";
    AGENTS.splice(3);
    cast();
    financialCrew.forEach(([key,name,role],n)=>{
      const member={...GPT_CREW[n],key,name,role};
      demo[member.id]="clareza";
      AGENTS.push(member);
    });
    cast();
    $("demo").textContent="■ Sair da reprodução · Clareza";
    render();
    showAgent(AGENTS[3]);
  };
  if(location.hash==="#clareza")setTimeout(()=>window.replayFinance(),1500);
  const target = new V(),
    pan = new V();
  let angle = 0.57,
    pitch = 0.77,
    zoom = 1,
    focus = null,
    floor = null,
    view = "home",
    // Ver on an armour vitrine: the camera looks at that glass until the
    // owner picks another view.
    armourView = null;
  let story = "ground";
  function choose(f = null, j = null, mode = "home") {
    selected = null;
    armourView = null;
    $("detail").classList.remove("show");
    // Pressing the plan again goes through the three levels.
    if (mode === "plan")
      story = view === "plan" ? { ground: "upper", upper: "cellar", cellar: "ground" }[story] : "ground";
    floor = f;
    focus = j;
    view = mode;
    pan.set(0, 0, 0);
    angle =
      j !== null
        ? f === 0 && j === 0
          ? 0.45
          : f === 0 && j === 2
            ? -0.45
            : f === 2 && j > 1
              ? j === 4 ? 0 : 0.2
              : f === 3
                ? 0
                : 0.12
        : { plan: 0, side: 0.34 }[mode] ?? 0.5;
    pitch = j !== null ? (f === 3 ? 0.62 : f === 2 && j === 4 ? 0.95 : 0.55) : { plan: 1.569, side: 0.2 }[mode] ?? 0.72;
    zoom = 1;
    $("rooms").value = j === null ? "" : f + ":" + j;
    for (const id of ["home", "plan", "side", "commandView", "arsenal"])
      $(id).classList.toggle("active", id === mode && (j === null || mode !== "home"));
    $("sceneLabel").textContent =
      j !== null
        ? rooms[f][j]
        : mode === "plan"
          ? { ground: "Planta · térreo", upper: "Planta · andar superior", cellar: "Planta · subsolo" }[story] +
            " · clique de novo para trocar"
          : "Arraste para girar · Shift + arraste para mover";
  }
  for (const mode of ["home", "plan", "side"])
    $(mode).onclick = () => choose(null, null, mode);
  $("commandView").onclick = () => choose(0, 1, "commandView");
  $("arsenal").onclick = () => choose(3, 0, "arsenal");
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
  // [start, caption, target XYZ, distance, start and end yaw, elevation, hide the upper floor]
  const duration = 114;
  const shots = [
    [0, "A casa na falésia", 0, 1, 0, 78, 0.95, 0.4, 0.3],
    [8, "A equipe chega", 0, 1, -11, 22, 0.5, -0.15, 0.62, true],
    [15, "Comando", 0, 1.8, 0.4, 14, -0.45, 0.35, 0.34],
    [24, "KLEOS · dez lugares", -15.4, 1.2, -0.4, 16, 0.75, 0.3, 0.48],
    [36, "Diretoria", 0, 6.4, -15.6, 13, -0.35, 0.3, 0.42],
    [50, "Suíte master", 13.2, 6.2, -16.4, 12, -0.4, 0.15, 0.48],
    [57, "Quartos", -11, 6.2, -16.4, 14, 0.4, -0.1, 0.55],
    [64, "Elevador", 0, 3, -6, 21, -0.6, 0.5, 0.42],
    [72, "Sala", 0, 1, 12, 13, 0.55, -0.35, 0.5],
    [79, "Cozinha e jantar", -12.4, 1, 10.4, 14, 0.2, 0.75, 0.55],
    [86, "Varanda", 13, 0.9, 11, 12, -0.6, 0.2, 0.45],
    [92, "Jogos e academia", 0, 1, -15, 19, -0.25, 0.25, 0.62, true],
    [99, "Arsenal do ULTRON", 0, -3.9, 0.4, 24, -0.5, 0.45, 0.5],
    [107, "ULTRON", 0, 1, 0, 82, 0.3, 0.75, 0.6],
  ];
  function direct(elapsed) {
    const index = shots.findLastIndex((shot) => shot[0] <= elapsed);
    const [start, title, x, y, z, r, from, to, elevation, open] = shots[index];
    const u = (elapsed - start) / ((shots[index + 1]?.[0] || duration) - start);
    const progress = u * u * (3 - 2 * u);
    const radius =
      r *
      (1 + 0.095 * (index === shots.length - 1 ? progress : 1 - progress)) *
      Math.max(1, 1.57 / cam.aspect);
    const yaw = from + (to - from) * progress;
    if ($("chapter").textContent !== title) $("chapter").textContent = title;
    $("timeline").style.transform = "scaleX(" + elapsed / duration + ")";
    return { aim: new V(x, y, z), radius, yaw, elevation, open };
  }
  rooms.forEach((list, i) => {
    const group = document.createElement("optgroup");
    group.label = levels[i];
    list.forEach((name, j) => group.append(new Option(name, i + ":" + j)));
    $("rooms").append(group);
  });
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
  const author = (x) => x.name || ROLES[x.role]?.[0] || "Apoio";
  const record = Historico.mount({
    button: $("history"),
    entries: () => journal,
    who: author,
    project: pName,
    color: (x) =>
      AGENTS.find((a) => a.name === author(x))?.color ||
      (x.role === "ultron" ? "#e21b38" : TEAM_COLORS[Object.keys(ROLES).indexOf(x.role)] || "#8b93a6"),
  });
  // The second programmer of the day is "Código 2", but the record may only say "Código".
  const recordOf = (a) =>
    !a || a.id === "ultron" ? "" : record.has(a.name) ? a.name : Object.values(ROLES).find((r) => r[1] === a.role)?.[0] || a.name;
  const names = Nomes.mount({ T, cam, rooms, centers, go: (f, j) => choose(f, j) });
  Voz.mount({
    rooms: () =>
      [...$("rooms").options].filter((o) => o.value).map((o) => ({ value: o.value, name: o.textContent })),
    history: () => journal,
    act(want) {
      touched = performance.now();
      if (want.do === "room") {
        $("rooms").value = want.room;
        $("rooms").onchange({ target: $("rooms") });
      } else if (want.do === "view") {
        if (want.view !== "home" || view !== "home" || focus !== null || selected) $(want.view).click();
      } else if (["follow", "status"].includes(want.do) && want.agent) showAgent(agentBy(want.agent));
      else if (want.do === "zoom") scale(want.by > 0 ? 0.65 : 1.5);
      else if (want.do === "light") {
        if (want.night !== dark) $("light").click();
      } else if (want.do === "tour") $("tour").click();
      else if (want.do === "task") {
        $("open").click();
        $("command").value = want.text.slice(0, 1800);
      } else if (want.do === "history") record.open({ who: recordOf(agentBy(want.agent)) });
      else if (want.do === "eyes") return false;
    },
  });
  $("minus").onclick = () => scale(1.2);
  $("plus").onclick = () => scale(0.8);
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(e.deltaY * 0.001));
  };
  const pointers = new Map();
  let drag = 0;
  canvas.onpointerdown = (e) => {
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
    }
    try { canvas.setPointerCapture(e.pointerId); } catch { return; }
    pointers.set(e.pointerId, e);
    drag = pointers.size > 1 || e.buttons === 2 ? 100 : 0;
  };
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    if (e.pointerType === "mouse" && !e.buttons) return cancelPointer(e);
    touched = performance.now();
    let dx = e.clientX - last.clientX,
      dy = e.clientY - last.clientY;
    drag += Math.hypot(dx, dy);
    const right = (e.buttons & 2) !== 0;
    if (right) {
      e.preventDefault();
      e.stopPropagation();
      if (selected && (dx || dy)) {
        selected = null;
        $("detail").classList.remove("show");
      }
    }
    if (!selected && (pointers.size === 2 || e.shiftKey || right)) {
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
    } else if (!e.shiftKey && !right) {
      angle -= dx * 0.006;
      pitch = T.MathUtils.clamp(pitch + dy * 0.006, 0.17, 1.569);
    }
    pointers.set(e.pointerId, e);
  };
  function cancelPointer(e) {
    pointers.delete(e.pointerId);
    drag = 100;
  }
  canvas.onlostpointercapture = canvas.onpointercancel = cancelPointer;
  window.addEventListener("blur", () => { pointers.clear(); drag = 100; });
  let lost = false;
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(frameRequest);
    pointers.clear();
    document.body.classList.remove("ready");
    $("loading").textContent = "Recuperando gráficos da Mansão…";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    quality = .55;
    resize();
    lost = false;
    previous = 0;
    frameRequest = requestAnimationFrame(frame);
  });
  // Clicking an armour in its vitrine offers Ver / Trocar (owner's
  // request): Ver focuses the camera on that glass; Trocar swaps it with
  // the armour ULTRON is wearing, which takes its place in the vitrine.
  function showArmour(slot) {
    const armour = architecture.armour,
      d = $("detail"),
      name = armour.names[armour.inSlot(slot)],
      worn = armour.names[armour.worn()];
    selected = null;
    const view = el("button", "Ver"),
      swap = el("button", "Trocar"),
      close = el("button", "Fechar");
    view.onclick = () => {
      const c = architecture.capsules[slot];
      armourView = { x: c.x, z: c.z };
      angle = c.yaw;
      pitch = 0.35;
      zoom = 1;
    };
    swap.onclick = () => {
      if (armour.swap(slot)) showArmour(slot);
    };
    close.onclick = () => d.classList.remove("show");
    d.replaceChildren(
      el("b", "Armadura · " + name),
      el("div", "Na vitrine do Arsenal. ULTRON veste: " + worn, "small"),
      view,
      swap,
      close,
    );
    d.classList.add("show");
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (drag > 5 || e.button !== 0) return;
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
    if (cellar.visible && architecture.armour) {
      const hit = ray.intersectObjects(architecture.armour.hitMeshes, false)[0];
      if (hit) {
        showArmour(hit.object.userData.armourSlot);
        return;
      }
    }
    const hit = crew.find((v) => v.a && v.root.visible && ray.intersectObject(v.root, true).length);
    if (hit) {
      showAgent(hit.a);
      return;
    }
    if (cellar.visible) return;
    // The upper floor is above, so it is tried first.
    let nearest = 7,
      match;
    for (const y of upper.visible ? [LEVEL.upper, 0] : [0]) {
      const point = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0), -y), new V());
      if (!point) continue;
      centers.forEach((row, i) =>
        row.forEach(([x, z, level], j) => {
          const d = Math.hypot(x - point.x, z - point.z);
          if (level === y && d < nearest) {
            nearest = d;
            match = [i, j];
          }
        }),
      );
      if (match) break;
    }
    if (match) choose(...match);
  };
  // Keep secondary mouse gestures inside the scene. Native browser shortcuts
  // may run before the page receives the corresponding event.
  function consumeRight(e) {
    if (e.type === "contextmenu" || e.button === 2 || (e.buttons & 2)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  for (const type of ["contextmenu", "auxclick", "mousedown", "mousemove", "mouseup", "dragstart"])
    canvas.addEventListener(type, consumeRight, { passive: false });
  const namesLayer = $("names");
  namesLayer.addEventListener("contextmenu", consumeRight);
  namesLayer.addEventListener("pointerdown", e => {
    if (e.button === 2) canvas.onpointerdown(e);
  });
  let quality = 1,
    frames = 0,
    windowStart = 0,
    patience = 3,
    fastWindows = 0;
  function resize() {
    if (!innerWidth || !innerHeight) return;
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    // Sharp by default: draws above the screen resolution, up to a sensible number of pixels.
    const pixels = innerWidth * innerHeight;
    const ratio = compactGPU
      ? Math.min(devicePixelRatio, 1.5, Math.sqrt(800000 / pixels))
      : Math.min(Math.max(devicePixelRatio, 1.25), 2, Math.sqrt(3500000 / pixels));
    renderer.setPixelRatio(ratio * quality);
    renderer.setSize(innerWidth, innerHeight, false);
    fx.resize();
  }
  resize();
  window.addEventListener("resize", resize);
  let previous = 0,
    touched = -1e9,
    escort = false,
    guest = 0,
    lastAgent = null;
  for (const type of ["pointerdown", "wheel", "keydown"])
    window.addEventListener(type, () => (touched = performance.now()), {
      capture: true,
      passive: true,
    });
  let beat = false;
  $("quality").value = compactGPU ? "light" : "high";
  $("quality").onchange = () => {
    try {
      localStorage.setItem("ultron-quality", $("quality").value);
    } catch {}
    location.reload();
  };
  let meterStart = 0,
    meterFrames = 0;
  $("showFps").onchange = () => {
    $("fps").hidden = !$("showFps").checked;
    $("fps").textContent = "Medindo…";
    meterStart = 0;
  };
  function frame(ms) {
    if (lost) return;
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
    if (!windowStart || ms - previous > 2500) {
      windowStart = ms;
      frames = 0;
    }
    frames++;
    if (ms - windowStart >= 1800) {
      const fps = (1000 * frames) / (ms - windowStart);
      fastWindows = fps > 57 ? fastWindows + 1 : 0;
      // Raising again after a drop is tried less and less, so the image does not pulse.
      const next =
        fps < 52
          ? Math.max(0.55, quality - (fps < 35 ? 0.2 : 0.1))
          : fastWindows >= patience
            ? Math.min(1, quality + 0.1)
            : quality;
      if (!pointers.size && ms - touched > 800 && Math.abs(next - quality) > 0.01) {
        if (next < quality) patience = Math.min(60, patience * 2);
        quality = next;
        resize();
        fastWindows = 0;
      }
      windowStart = ms;
      frames = 0;
    }
    const dt = Math.min(0.06, (ms - previous) / 1000),
      t = ms / 1000,
      k = previous ? 1 - Math.exp(-dt * 5) : 1;
    previous = ms;
    clock.value += dt;
    night.value += ((dark ? 1 : 0) - night.value) * k;
    sun.intensity = (1.73 - night.value * 1.28) * (deep.value ? 0.5 : 1);
    sky.intensity = (0.78 - night.value * 0.47) * (deep.value ? 0.6 : 1);
    globe.rotation.y = t * 0.32;
    if (demo) {
      const elapsed = clock.value - demoStart;
      if (elapsed >= duration) $("demo").click();
      else {
        // Nine agents are created, move to a meeting and then enjoy the house.
        const stage = elapsed > 64 ? 3 : elapsed > 30 ? 2 : elapsed > 7 ? 1 : 0;
        if (!demo.finance && stage !== demo.stage) {
          demo.stage = stage;
          const roles = Object.keys(ROLES);
          if (stage === 1) setTeam(roles.slice(0, 9).map((role, slot) => ({ slot, role })));
          for (let k = 0; k < 9; k++) demo["a" + k] = [null, "kleos", "executive", null][stage];
          render();
        }
      }
    }
    cast();
    booted = booted || syncedTeam;
    for (const v of crew) {
      if (!v.a) continue;
      planner.decide(v, v.job, dt);
      daily(v, spots, v.job, t, dt);
      // Newcomers appear at the door one by one.
      if (v.fresh && v.path.length && v.elapsed >= 0) v.fresh = false;
    }
    if (demo) { $("presence").hidden = true; $("presenceC3po").hidden = true; }
    for (const [boss, labelId] of [[JARVIS, "presence"], [C3PO, "presenceC3po"]]) {
      const j = crew[boss.slot];
      if (!j.a || demo) continue;
      const s = agentStatus(boss);
      const label = $(labelId);
      const project = j.job?.split(":")[0];
      const seated = j.dest === j.job && !j.path.length && j.sit > .97;
      // No permanent center-screen notice for C3PO (owner's request): his
      // seal only flashes for a few seconds when he starts working, then
      // the screen stays clean while he works and while he rests.
      let title = s.state === "working"
        ? boss.name + " · " + (j.job ? (seated ? "Na mesa · " : "A caminho · ") +
          (project === "mesa" ? "Diretoria" : pName(project)) : "Aguardando mesa")
        : s.state === "idle" && s.task && boss !== C3PO ? boss.name + " · " + s.task : "";
      if (boss === C3PO) {
        if (s.state === "working") {
          const key = [s.project, s.startedAt].join("|");
          if (key !== c3poSeal.key) c3poSeal = { key, until: ms + 6000 };
          if (ms > c3poSeal.until) title = "";
        } else c3poSeal.key = "";
      }
      if (label.textContent !== title || (title && label.hidden)) {
        label.textContent = title;
        label.hidden = !title;
      }
    }
    const ultron = commander,
      duty = agentStatus(ultron.a),
      called = working(),
      waiting = ultron.dest !== "desk";
    planner.decide(ultron, called ? "desk" : null, dt);
    command(ultron, spots, t, dt, called, duty);
    // Nobody at the controls: the camera goes along to the desk and lets go at the end.
    const untouched = !demo && ms - touched > 12000 && !$("panel").open;
    if (waiting && ultron.dest === "desk" && untouched && !selected && focus === null) {
      showAgent(ultron.a);
      escort = true;
    }
    // New agents: show their room while they arrive, then go back to ULTRON.
    if (arrivals && (!arrivals.job || !arrivals.a)) arrivals = null;
    if (arrivals && untouched) {
      if (untouched && (escort || guest || (!selected && focus === null))) {
        showAgent(arrivals.a);
        escort = false;
        guest = ms + 26000;
      }
      arrivals = null;
    }
    if (guest && (!untouched || ms > guest)) {
      guest = 0;
      if (untouched) {
        if (called) {
          showAgent(ultron.a);
          escort = true;
        } else choose();
      }
    }
    if (escort && (selected !== "ultron" || !untouched)) escort = false;
    if (escort && ultron.dest !== "desk" && !ultron.path.length) {
      escort = false;
      choose();
    }
    workshop(architecture, t, ultron.dest === "anel" && !ultron.path.length);
    let follow = people.find((v) => v.a && v.a.id === selected);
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
    const seated = follow === ultron && ultron.dest === "desk" && ultron.sit > 0.5,
      upright = cam.aspect < 0.8;
    const shot = touring ? direct(clock.value - demoStart) : null;
    roof.visible =
      (!follow && pitch < 0.37 && focus === null && zoom > 0.65 && !shot) ||
      (!!shot && shot.radius > 60 && shot.elevation < 0.37);
    const center = focus !== null ? centers[floor][focus] : [0, view === "home" ? -2.5 : -1.5, 0];
    if (focus === null && view === "plan") center[2] = LEVEL[story];
    pan.x = T.MathUtils.clamp(pan.x, -24 - center[0], 24 - center[0]);
    pan.z = T.MathUtils.clamp(pan.z, -20 - center[1], 18 - center[1]);
    const aim = shot
      ? shot.aim
      : armourView && !follow
        ? new V(armourView.x, centers[3][0][2] + 1.55, armourView.z)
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
                  new V(0, upright ? 2.05 : 1.17, 0),
            )
        : new V(center[0], center[2] + (focus === null ? 0 : 1.22), center[1]).add(pan);
    const radius = shot
      ? shot.radius
      : armourView && !follow
        ? Math.max(4.5, zoom * Math.max(5.5, 4.5 / cam.aspect))
        : follow
        ? Math.max(
            2.9,
            zoom * Math.max(seated ? 5.6 : 5, (seated ? 5.4 : 3.3) / cam.aspect),
          )
        : focus !== null
          ? Math.max(4, zoom * Math.max(1, 1.3 / cam.aspect) * center[3])
          : zoom *
            Math.max(
              innerHeight < 500 ? 88 : pitch > 1.3 ? 78 : 73,
              92 / cam.aspect,
            );
    // One story at a time: the arsenal replaces the house, and the upper floor opens
    // when the camera looks at something below it.
    const rider = !shot && follow ? follow.root.position.y : null,
      under = rider === null ? aim.y < -2.2 : rider < -2.6,
      cut = rider !== null && under !== cellar.visible;
    // The camera never rides through the slab: it waits on the floor being shown.
    if (rider !== null) aim.y = under ? Math.min(aim.y, -2.2) : Math.max(aim.y, 1.17);
    deep.value = under ? 1 : 0;
    cellar.visible = cellarLive.visible = under;
    ground.visible = ops.visible = island.visible = fittings.visible = globe.visible = !under;
    roof.visible = roof.visible && !under;
    const open = shot
      ? shot.open
      : follow
        ? rider < 4.3 && aim.z < -5.5
        : focus !== null
          ? center[4]
          : view === "plan" && story === "ground";
    upper.visible = !under && !open;
    for (const v of people) {
      const y = v.root.position.y;
      v.root.visible =
        (v.boss || (!!v.a && !v.fresh)) && (under ? y < -1.2 : y > -4 && (upper.visible || y < 4.4));
    }
    // Reflections pay off up close. From afar they are skipped.
    for (const m of fx.mirrors) m.visible = radius < 42;
    aimSun(target.x, target.y, target.z, radius > 42 ? 40 : 20);
    renderer.shadowMap.needsUpdate = (beat = !beat);
    const offset = innerWidth > 1120 && !touring ? -0.044 : 0;
    const yaw = shot ? shot.yaw : angle,
      elevation = shot ? shot.elevation : pitch;
    target.lerp(aim, shot || cut ? 1 : k);
    let pos = new V(
      Math.sin(yaw) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(yaw) * Math.cos(elevation),
    )
      .multiplyScalar(radius)
      .add(target);
    cam.position.lerp(pos, shot || cut || elevation > 1.55 ? 1 : k);
    cam.lookAt(target);
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      offset * innerWidth * 0.5,
      0,
      innerWidth,
      innerHeight,
    );

    cam.updateMatrixWorld();
    names({ far: !follow && !shot && focus === null, floor, focus, upper: upper.visible, under });
    fx.draw(yaw, elevation);
    document.body.classList.add("ready");
    frameRequest = requestAnimationFrame(frame);
  }
  let frameRequest = requestAnimationFrame(frame);
}
mansion(window.THREE).catch((error) => {
  console.error(error);
  $("loading").textContent =
    "Não foi possível iniciar a mansão. Confira a aceleração gráfica e o WebGL 2.";
});
