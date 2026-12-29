// The board of the armoury: the last deliveries with the score given by ULTRON.
function deliveries(T, w, h) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const x = c.getContext("2d"),
    map = new T.CanvasTexture(c),
    mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }));
  map.colorSpace = T.SRGBColorSpace;
  let last = null;
  return {
    mesh,
    update() {},
    draw(list) {
      const some = list.filter((e) => typeof e.score === "number").slice(0, 6),
        key = JSON.stringify(some.map((e) => [e.at, e.score, e.task || e.t]));
      if (key === last) return;
      last = key;
      x.fillStyle = "#0b0c0f";
      x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = "#ff4659";
      x.font = "700 34px Inter, system-ui, sans-serif";
      x.fillText("ENTREGAS", 48, 72);
      x.fillRect(48, 92, 90, 4);
      x.font = "500 28px Inter, system-ui, sans-serif";
      if (!some.length) {
        x.fillStyle = "#b9b4b2";
        x.fillText("Nenhuma entrega avaliada", 48, 160);
      }
      some.forEach((e, i) => {
        const y = 156 + i * 80;
        let text = String(e.task || e.t || "Entrega");
        x.fillStyle = "#f4efec";
        while (x.measureText(text).width > 760) text = text.slice(0, -2);
        x.fillText(text, 48, y);
        x.textAlign = "right";
        x.fillStyle = e.score >= 9 ? "#ff8b96" : "#d9c9a5";
        x.fillText(e.score.toLocaleString("pt-BR", { minimumFractionDigits: 1 }), c.width - 48, y);
        x.textAlign = "left";
        x.fillStyle = "#ffffff1c";
        x.fillRect(48, y + 24, c.width - 96, 2);
      });
      map.needsUpdate = true;
    },
  };
}

// The page of the mansion: joins house, technology, landscape, light, people and camera,
// and wires them to the controls of index.html and to the real status read by control.js.
async function mansion(T) {
  const query = new URLSearchParams(location.search),
    canvas = $("world"),
    version = "?v=" + (build || ""),
    tell = (text) => ($("loading").textContent = "ULTRON  /  " + text),
    json = async (file) => {
      const r = await fetch(file + version);
      if (!r.ok) throw Error(file + " " + r.status);
      return r.json();
    },
    // Lets the browser paint the loading text between heavy steps.
    breathe = () => new Promise((ok) => setTimeout(ok, 0));
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.3, 9000),
    renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  // The graphics card may be taken away while loading too. Starting again is the safe way back.
  let lost = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    document.body.classList.remove("ready");
    tell("Recuperando gráficos da Mansão…");
    const again = +sessionStorage.getItem("ultron-lost") || 0;
    sessionStorage.setItem("ultron-lost", String(Date.now()));
    // Twice in a short time: the next start is the light one, for this visit only.
    if (Date.now() - again < 180000) sessionStorage.setItem("ultron-calm", "1");
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());

  tell("Lendo a planta…");
  const [plan, ways, land] = await Promise.all([json("casa/planta.json"), json("casa/navegacao.json"), json("casa/terra.json")]);
  const light = compactGPU || !!sessionStorage.getItem("ultron-calm");
  tell("Erguendo o prédio…");
  await breathe();
  const fx = MansaoRender.criar(T, renderer, world, cam, { qualidade: light ? "leve" : "alta", fps: 60, dpr: compactGPU ? 1.5 : 2 });
  const lamps = fx.campo(plan);
  ENT.ACAB.concreto.cor = [0.06, 0.062, 0.068];
  ENT.ACAB.concreto.rug = 0.5;
  // The plan measures its edges from the sea to the east. The land counts from the east to the sea.
  const fromEast = ({ raios_5graus: r }) => r.map((_, i) => r[(r.length + 18 - i) % r.length]);
  const [house, outside] = await Promise.all([
    Casa.criar(T, { planta: plan, base: "recursos/", tex: "recursos/casa/", fx, aviso: () => {} }),
    criarEntorno(T, { renderer, base: "recursos/entorno/tex/", q: compactGPU ? 0.2 : light ? 0.35 : 0.6, casa: { ...ENT.CASA, laje: fromEast(plan.casca.lajes.T), subsolo: fromEast(plan.casca.lajes.S) } }),
  ]);
  world.add(house.grupo);

  // --- Furniture and technology -------------------------------------------------------------
  tell("Mobiliando as salas…");
  await breathe();
  const core = Tecnologia.nucleo(T),
    gear = [],
    use = (piece, parent = house.grupo, floor = null) => {
      parent.add(piece.group);
      gear.push({ piece, floor });
      return piece;
    };
  const levels = plan.niveis,
    order = house.ids; // from the basement up
  for (const id of order) {
    use(Tecnologia.portas(T, { nucleo: core, lista: Tecnologia.portasDaPlanta(plan, id) }), house.niveis[id].piso, id);
    if (id !== "S") use(Tecnologia.redeLED(T, { nucleo: core, planta: plan, niveis: [id] }), house.niveis[id].casca, id);
  }
  const planet = use(Tecnologia.planeta(T, { nucleo: core, terra: land })),
    stage = plan.comando_ultron.estrado,
    post = use(Tecnologia.posto(T, { nucleo: core })),
    glass = plan.elevadores[0],
    lift = use(Tecnologia.elevador(T, { nucleo: core, abre: (glass.theta * Math.PI) / 180 })),
    disc = use(Tecnologia.plataforma(T, { nucleo: core }));
  post.group.position.set(stage.x, 0, stage.z);
  post.group.rotation.y = Math.PI;
  lift.group.position.set(glass.x, 0, glass.z);
  disc.group.position.set(plan.plataforma_ultron.x, 0, plan.plataforma_ultron.z);
  {
    const shape = new T.CylinderGeometry(0.055, 0.055, 0.02, 16),
      m = new T.MeshStandardMaterial({ color: 0, emissive: 0xffd6ae, emissiveIntensity: 14 }),
      at = new T.Matrix4();
    for (const id of order) {
      const some = lamps.luminarias.filter((x) => x.nivel === id);
      if (!some.length) continue;
      const discs = new T.InstancedMesh(shape, m, some.length);
      some.forEach((x, i) => discs.setMatrixAt(i, at.makeTranslation(x.x, x.y - 0.012, x.z)));
      house.niveis[id].teto.add(discs);
    }
  }
  const inside = (id, part = "piso") => house.niveis[id][part],
    // Puts a piece at a place of the plan: [level, x, z, yaw in degrees, height over the floor].
    stand = (piece, id, x, z, yaw = 0, y = 0) => {
      piece.group.position.set(x, levels[id].y + y, z);
      piece.group.rotation.y = (yaw * Math.PI) / 180;
      return use(piece, inside(id), id);
    };
  const furniture = await Mobilia.criar(T, { planta: plan, base: "recursos/" });
  for (const id of order) {
    inside(id).add(furniture.niveis[id].piso);
    inside(id, "alto").add(furniture.niveis[id].alto);
  }
  const clear = fx.vidro({ opacity: 0.03 });
  for (const c of furniture.capsulas) if (c) c.vidro.material = clear;
  // Screens: each desk shows the work of whoever sits there; the walls show the whole team.
  const desks = new Map(), // seat → [screens, index]
    boards = [];
  for (const id of order)
    for (const part of ["piso", "alto"]) {
      const list = furniture.telas.filter((s) => s.nivel === id && s.onde === part && !["parede", "entregas"].includes(s.tipo));
      if (!list.length) continue;
      const screens = Tecnologia.telas(T, { nucleo: core, lista: list, escala: light ? 0.5 : 1 });
      screens.group.position.y = levels[id].y;
      use(screens, inside(id, part), id);
      list.forEach((s, k) => {
        if (s.lugar === null) return;
        const seat = id + ":" + s.comodo + ":lugar" + s.lugar;
        desks.set(seat, [...(desks.get(seat) || []), [screens, k]]);
      });
    }
  const walls = furniture.instancias.filter((m) => /^(parede_telas|tela_linha_do_tempo|parede_dados|painel_juiz)$/.test(m.peca));
  for (const m of walls) {
    const [w, h, d] = m.dim,
      board = Tecnologia.painelEquipe(T, { nucleo: core, largura: w - 0.08, altura: h - 0.08, y: h / 2 }),
      a = (m.yaw * Math.PI) / 180;
    stand(board, m.nivel, m.x + Math.sin(a) * (d / 2), m.z + Math.cos(a) * (d / 2), m.yaw, m.y || 0);
  }
  for (const m of furniture.instancias.filter((q) => q.peca === "painel_entregas")) {
    const board = deliveries(T, 2.3, 1.45);
    board.mesh.position.set(0, 1.35, 0.14);
    const g = new T.Group();
    g.add(board.mesh);
    stand({ group: g, update: board.update }, m.nivel, m.x, m.z, m.yaw);
    boards.push(board);
  }
  // Machines of the plan.
  const casaInfo = Tecnologia.casaDaPlanta(plan, "T"),
    holo = (o) => Tecnologia.mesaHolografica(T, { nucleo: core, casa: casaInfo, ...o });
  stand(Tecnologia.servidores(T, { nucleo: core }), "T", -12.341, -7.125, 330);
  stand(holo({ forma: "reta" }), "1", 13.904, 2.032, 82.5);
  stand(holo({ forma: "reta" }), "1", -11.821, -6.825, 240);
  const terrace = holo({ forma: "redonda" });
  stand(terrace, "4", 3.532, 14.166, 15);
  stand(Tecnologia.avaliacao(T, { nucleo: core }), "1", 0, 13.7, 0);
  for (const x of [-2.6, 2.6]) stand(Tecnologia.braco(T, { nucleo: core, fase: x }), "S", x, 0.1, x < 0 ? 90 : -90);
  stand(Tecnologia.baseJarvis(T, { nucleo: core, raio: 0.8 }), "T", -4, 2.9, 110);
  stand(Tecnologia.baseJarvis(T, { nucleo: core, raio: 0.5 }), "1", -11.947, -9.207, 0);
  stand(Tecnologia.baseJarvis(T, { nucleo: core, raio: 0.4 }), "1", -2.35, 16.75, 150);
  // The red rings on the floor of the armoury.
  {
    const red = new T.MeshStandardMaterial({ color: 0, emissive: 0xff0509, emissiveIntensity: 6 });
    for (const r of [3.35, 8.3]) {
      const ring = new T.Mesh(new T.RingGeometry(r, r + 0.02, 160).rotateX(-Math.PI / 2), red);
      ring.position.y = levels.S.y + 0.016;
      inside("S").add(ring);
    }
  }
  // Two drones watch the roof garden and the sea side.
  use(Tecnologia.drones(T, { nucleo: core, rotas: [
    Array.from({ length: 8 }, (_, i) => [21 * Math.sin(i * 0.785), 16 + 2.5 * Math.sin(i * 1.57), 21 * Math.cos(i * 0.785)]),
    Array.from({ length: 6 }, (_, i) => [9.8 * Math.sin(-i * 1.047), 24.6 + Math.sin(i * 2.1), 9.8 * Math.cos(-i * 1.047)]),
  ] }), house.grupo);

  // --- ULTRON, JARVIS, C3PO and the armours ---------------------------------------------------
  const { lib, design } = robotKit(T),
    cellar = new T.Group();
  cellar.position.y = levels.S.y;
  house.niveis.S.piso.add(cellar);
  design.capsules = plan.vitrines.map(({ theta, r }) => {
    const a = (theta * Math.PI) / 180;
    return { x: r * Math.sin(a), z: r * Math.cos(a), yaw: a + Math.PI };
  });
  design.cellarLive = cellar;
  const machines = buildCrew(lib, design),
    commander = design.commander;
  lib.world.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = !o.material.transparent));
  cellar.traverse((o) => o.isMesh && !o.userData.armourSlot && (o.castShadow = o.receiveShadow = !o.material.transparent));

  // --- Where people walk ------------------------------------------------------------------------
  const map = Planta.read(plan, { ways }),
    loco = Locomocao.create(map.walk),
    crowd = new T.Group();
  world.add(crowd);
  const MODELS = [...Pessoas.ELENCO, null, ...Pessoas.RESERVAS];
  const dark = { on: false };
  const life = Vida.create({
    T, loco, seats: map.seats, map, parent: crowd, night: () => (dark.on ? 1 : 0),
    adopt: (o) => {
      fx.adotar(o);
      return o;
    },
  });
  const ultron = life.add({ slot: "ultron", boss: true, robot: commander, size: 1.23, owner: "ultron" });
  ultron.a = agentBy("ultron");
  const crew = TEAM_COLORS.map((_, slot) =>
    slot === JARVIS.slot || slot === C3PO.slot
      ? life.add({ slot, robot: machines[slot], size: 1.06, owner: slot === JARVIS.slot ? "jarvis" : "c3po" })
      : life.add({ slot, model: MODELS[slot], owner: MODELS[slot], size: MODELS[slot] === "doutor" ? 1.2 : 1 }),
  );
  life.settle(ultron, "S:arsenal:lugar0");
  ultron.stay = 25;
  const FACES = "recursos/pessoas/retratos/";
  ultron.a.portrait = FACES + "ultron.webp" + version;
  // ULTRON and JARVIS have sculpted bodies. If a file never comes, the house keeps the drawn one.
  const sculpt = async (v, name, make, shine, look) => {
    try {
      const loader = new Kit.GLTFLoader();
      loader.setMeshoptDecoder(Kit.MeshoptDecoder);
      const body = make(T, await loader.loadAsync("recursos/" + name + "/" + name + ".glb"), look);
      body.root.traverse((m) => {
        if (m.isMesh && m.material.metalness > 0.5) m.material.envMapIntensity = shine;
      });
      fx.adotar(body.root);
      body.root.visible = false;
      crowd.add(body.root);
      v.giant = body;
    } catch (e) {
      console.warn("corpo de " + name, e);
    }
  };
  ultron.plain = () => design.armour.form === "casa";
  const sculptures = Promise.all([
    sculpt(ultron, "ultron", window.criaUltron, 0.8, { cor: { aco: 0x7d828b, titanio: 0xb4b9c2, grafite: 0x1f2024 } }),
    sculpt(crew[JARVIS.slot], "jarvis", window.criaJarvis, 0.9),
  ]);
  // The two beams over the throne. With the basement open they light the armoury and the chamber of ULTRON.
  const beams = [];
  for (const s of [-1, 1]) {
    const beam = new T.SpotLight(0xffe4c4, 260, 26, 0.07, 0.4, 2);
    beam.position.set(stage.x + s * 2.6, 24.5, stage.z - 3);
    beam.target.position.set(stage.x, 2.3, stage.z);
    beam.castShadow = s === 1 && !light;
    house.grupo.add(beam, beam.target);
    beams.push(beam);
  }

  // --- The team -------------------------------------------------------------------------------------
  // Matches bodies to the real team. A new agent comes in through the front door.
  let booted = false,
    arrivals = null,
    // C3PO's presence seal is transient only: it shows for a few seconds when the work starts.
    c3poSeal = { key: "", until: 0 };
  function cast() {
    let changed = false;
    const members = AGENTS.filter((a) => a.slot !== undefined);
    for (const v of crew)
      if (v.a && !members.includes(v.a)) {
        v.a = null;
        life.leave(v);
      }
    for (const a of members) {
      const v = crew[a.slot],
        fresh = v.a !== a;
      v.a = a;
      const s = agentStatus(a),
        project = ["working", "demo"].includes(s.state) && s.project ? s.project : null;
      const before = v.job;
      if (!project) {
        // The work is over: up from the desk in a moment, one after the other.
        if (v.job) v.stay = Math.min(v.stay, 1 + Math.random() * 8);
        v.job = null;
      } else if (!v.job || v.jobFor !== project) {
        v.jobFor = project;
        v.job = null;
        v.job = life.desk(v, project);
        if (booted && v.job && v.job !== before && (!arrivals || a === JARVIS || a === C3PO)) {
          arrivals = v;
          core.origem.set(0, 1.2, stage.z);
          core.ordem(now, {});
          fx.pulsar(1);
        }
      }
      if (!fresh) continue;
      changed = true;
      life.load(v);
      a.portrait = FACES + (a === JARVIS ? "jarvis" : a === C3PO ? "c3po" : v.model) + ".webp" + version;
      if (booted) life.enter(v);
      else {
        v.away = false;
        life.settle(v, v.job || life.pick(v));
      }
    }
    if (changed) render();
  }
  const working = () => {
    const s = agentStatus(ultron.a);
    return s.state === "working" || (s.state === "demo" && !!s.project);
  };

  // --- Camera ----------------------------------------------------------------------------------------
  const zone = {};
  for (const id of order) for (const c of levels[id].comodos) zone[id + ":" + c.id] = c.zona;
  const visits = map.rooms.filter((r) => zone[r.id] !== "servico" && !/vazio/i.test(r.id));
  const command = map.rooms.find((r) => r.id === "T:comando"),
    throne = { x: 0, z: 1.2, eye: 3.4, r: 9.4, yaw: Math.PI, pitch: 0.12 };
  Object.assign(command, throne);
  const bodies = () => [ultron, ...crew].filter((v) => !v.away);
  const actor = (id) => bodies().find((v) => v.a?.id === id);
  let armourView = null;
  const nav = Navegacao.create({
    floors: map.floors, ramps: map.ramps, lifts: map.lifts, rooms: map.rooms, home: { ...map.home, y: 9, r: map.home.r * 1.14 },
    max: 150,
    calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
    agent: (id) => life.seen(actor(id)),
    pick,
    on: heard,
  });
  nav.attach(canvas, window, [$("names")]);
  const byId = (id) => map.rooms.find((r) => r.id === id);
  const ray = new T.Raycaster();
  const within = (poly, x, z) => {
    let ok = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[i],
        [bx, bz] = poly[j];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) ok = !ok;
    }
    return ok;
  };
  // What is under the pointer: an armour, somebody, a room, or a storey seen from outside.
  function pick(nx, ny) {
    ray.setFromCamera(new T.Vector2(nx, ny), cam);
    const { origin: o, direction: d } = ray.ray,
      whole = shown.mode === "casa";
    if (whole) {
      for (let t = 5; t < 320; t += 0.4) {
        const x = o.x + d.x * t,
          y = o.y + d.y * t,
          z = o.z + d.z * t;
        if (Math.hypot(x, z) > 17.6 || y < -0.4 || y > levels["4"].y + 3.4) continue;
        const f = [...order].reverse().find((id) => levels[id].y <= y + 0.4);
        return { storey: f };
      }
      return null;
    }
    if (shown.floor === "S") {
      const hit = ray.intersectObjects(design.armour.hitMeshes, false)[0];
      if (hit) return { armour: hit.object.userData.armourSlot };
    }
    let best = null,
      near = Infinity;
    const a = new T.Vector3(),
      b = new T.Vector3(),
      onRay = new T.Vector3(),
      onBody = new T.Vector3();
    for (const v of bodies()) {
      if (!v.root.visible) continue;
      const s = life.seen(v);
      a.set(s.x, s.y + 0.2, s.z);
      b.set(s.x, s.y + (s.seated ? 1.25 : 1.75) * v.size, s.z);
      const gap = ray.ray.distanceSqToSegment(a, b, onRay, onBody),
        far = onRay.distanceTo(o);
      if (gap < 0.1 && far < near) (near = far), (best = v);
    }
    const f = levels[shown.floor],
      t = (f.y - o.y) / d.y,
      point = t > 0 && t < 400 ? { x: o.x + d.x * t, y: f.y, z: o.z + d.z * t } : null;
    if (best && (!point || near < t + 1.5)) return best === ultron ? { ultron: true } : { agent: best.a.id };
    const room = point && map.rooms.find((r) => r.floor === shown.floor && r.poly && within(r.poly, point.x, point.z));
    return point && { point, room: room?.id };
  }
  function heard(e) {
    if (e.type === "click") {
      const h = e.hit;
      if (!h || touring) return;
      if (h.ultron) $("open").click();
      else if (h.agent) showAgent(agentBy(h.agent));
      else if (h.armour !== undefined) showArmour(h.armour);
      else if (h.storey) nav.floor(h.storey);
      else if (h.room && nav.mode === "orbit" && nav.place.id !== h.room) visit(h.room);
    } else if (e.type === "shot") $("chapter").textContent = e.title;
    else if (e.type === "help") $("sceneLabel").textContent = HELP;
    else if (e.type === "move" || e.type === "floor") label();
  }
  const HELP = "Arraste: girar · botão direito: mover · roda: zoom · R/F: andar · C: andar pela casa · O: olhos";
  // The panel follows the camera, whoever moved it: button, key, voice or hand.
  function label() {
    const { mode, place, floorId } = nav,
      room = place.kind === "room" && byId(place.id),
      a = nav.agent && agentBy(nav.agent);
    $("rooms").value = room && [...$("rooms").options].some((o) => o.value === room.id) ? room.id : "";
    const active = {
      home: place.kind === "home",
      plan: place.kind === "top",
      side: place.kind === "side",
      commandView: room?.id === "T:comando",
      arsenal: room?.id === "S:arsenal",
      walk: mode === "walk",
    };
    for (const id in active) $(id).classList.toggle("active", active[id]);
    for (const b of $("floors").children) b.classList.toggle("active", b.dataset.id === floorId && mode !== "walk");
    $("sceneLabel").textContent = room
      ? room.name
      : mode === "walk"
        ? "W A S D ou clique para andar · arraste para olhar · R/F: elevador · Esc: sair"
        : mode === "eyes"
          ? "Pelos olhos de " + (a?.name || "agente") + " · Esc: sair"
          : mode === "follow"
            ? a?.name || ""
            : place.kind === "top"
              ? "Planta · " + levels[floorId].nome + " · clique de novo para trocar"
              : floorId
                ? levels[floorId].nome
                : HELP;
    if (mode === "orbit" && selected) {
      selected = null;
      $("detail").classList.remove("show");
    }
    lastAgent = selected;
  }
  const close = () => {
    selected = lastAgent = null;
    $("detail").classList.remove("show");
  };
  function visit(id) {
    close();
    nav.room(id);
  }
  $("home").onclick = () => (close(), nav.home());
  $("side").onclick = () => (close(), nav.side());
  // Pressing the plan again goes through the storeys.
  $("plan").onclick = () => {
    close();
    const now = nav.place.kind === "top" ? order.indexOf(nav.floorId) : order.indexOf(nav.floorId ?? "T") - 1;
    nav.top(order[(now + 1) % order.length]);
  };
  $("commandView").onclick = () => visit("T:comando");
  $("arsenal").onclick = () => visit("S:arsenal");
  $("walk").onclick = () => {
    if (nav.mode === "walk") return nav.back();
    const from = nav.mode === "orbit" && nav.place.kind === "home" ? { x: 0, z: -13, y: 0, floor: "T", yaw: 0 } : undefined;
    close();
    nav.walk(from);
    canvas.focus?.();
  };
  // From the card of an agent, in control.js.
  window.seeThrough = (id) => (nav.mode === "eyes" && nav.agent === id ? nav.follow(id) : nav.eyes(id));
  for (const id of [...order].reverse()) {
    const b = el("button", id);
    b.dataset.id = id;
    b.title = levels[id].nome;
    b.onclick = () => (close(), nav.floor(id));
    $("floors").append(b);
  }
  for (const id of [...order].reverse()) {
    const group = document.createElement("optgroup");
    group.label = levels[id].nome;
    for (const r of visits) if (r.floor === id) group.append(new Option(r.name, r.id));
    if (group.children.length) $("rooms").append(group);
  }
  $("rooms").onchange = (e) => (e.target.value ? visit(e.target.value) : $("home").click());
  $("minus").onclick = () => nav.zoom(1.25);
  $("plus").onclick = () => nav.zoom(0.8);

  // --- Presentation -------------------------------------------------------------------------------------
  let touring = false,
    demoStart = 0;
  $("demo").onclick = () => {
    close();
    $("detail").replaceChildren();
    demo = demo ? null : { ultron: "mansao", stage: 0 };
    demoStart = now;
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
      nav.home();
    }
    $("tour").disabled = !!demo;
    $("demo").classList.toggle("active", !!demo);
    $("demo").textContent = demo ? "■  Sair da simulação" : "▷  Demonstração";
    for (const control of $("form").elements) control.disabled = !!demo;
    $("open").disabled = !!demo;
    render();
  };
  window.replayFinance = () => {
    if (demo) return;
    $("demo").click();
    if (!demo) return;
    demo.finance = true;
    demo.jarvis = "clareza";
    AGENTS.splice(3);
    cast();
    financialCrew.forEach(([key, name, role], n) => {
      const member = { ...GPT_CREW[n], key, name, role };
      demo[member.id] = "clareza";
      AGENTS.push(member);
    });
    cast();
    $("demo").textContent = "■ Sair da reprodução · Clareza";
    render();
    showAgent(AGENTS[3]);
  };
  if (location.hash === "#clareza") setTimeout(() => window.replayFinance(), 1500);
  // [seconds, title, storey cut open (or null), room or point, distance, yaw from, yaw to, elevation]
  const rad = Math.PI / 180;
  const SHOTS = [
    [9, "A casa na falésia", null, [0, 6, 0], 92, 40, 10, 0.3],
    [8, "Comando", null, [0, 3.2, 1.4], 9, 160, 192, 0.1],
    [9, "O planeta", null, [0, 9.5, 0], 9.5, 215, 150, 0.12],
    [9, "KLEOS", "T", "T:kleos", 14, 0, 25, 0.55],
    [8, "Clareza Financeira", "T", "T:clareza", 12, 0, -25, 0.55],
    [8, "Diretoria", "1", "1:diretoria", 13, 0, 22, 0.55],
    [7, "Laboratório", "1", "1:lab", 11, 0, -22, 0.55],
    [8, "Cozinha e jantar", "2", "2:cozinha", 14, 0, 25, 0.6],
    [7, "Academia", "2", "2:academia", 12, 0, -22, 0.55],
    [7, "Quartos", "3", "3:quarto_1", 15, 0, 20, 0.7],
    [8, "Jogos e observatório", "4", "4:jogos", 15, 0, -25, 0.6],
    [9, "Arsenal do ULTRON", "S", "S:arsenal", 17, 0, 40, 0.6],
    [10, "ULTRON", null, [0, 7, 0], 96, 185, 150, 0.16],
  ];
  const film = SHOTS.map(([time, title, floor, spot, r, from, to, pitch]) => {
    const room = typeof spot === "string" ? byId(spot) : null,
      base = room ? room.yaw : 0,
      at = room ? { x: room.x, y: levels[room.floor].y + 1.1, z: room.z } : { x: spot[0], y: spot[1], z: spot[2] };
    return { title, time, floor, fov: room ? 38 : spot[1] > 5 && r > 50 ? 32 : 58, from: { ...at, r: r * 1.08, yaw: base + from * rad, pitch }, to: { r, yaw: base + to * rad } };
  });
  const duration = film.reduce((n, s) => n + s.time, 0);
  $("tour").onclick = () => {
    $("demo").click();
    touring = true;
    document.body.classList.add("touring");
    nav.cinema(film, { end: () => touring && $("demo").click() });
  };
  $("exitTour").onclick = () => {
    if (touring) $("demo").click();
  };
  document.addEventListener("keydown", (e) => {
    if (touring && e.key === "Escape") $("exitTour").click();
  });

  let sound;
  $("sound").onclick = async () => {
    if (!sound) {
      sound = new AudioContext();
      const buffer = sound.createBuffer(1, sound.sampleRate * 8, sound.sampleRate),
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
  const music = Musica.mount($("music"));
  $("light").onclick = () => {
    dark.on = !dark.on;
    fx.noite = dark.on ? 1 : 0;
    $("light").textContent = dark.on ? "☾  Noite" : "☀  Entardecer";
  };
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
  const names = Nomes.mount({
    T, cam,
    // The whole house shows its storeys. An open storey shows its rooms.
    tags: [
      ...order.filter((id) => id !== "S").map((id) => ({ kind: "floor", id, floor: id, name: levels[id].nome, x: 0, y: levels[id].y + 1.6, z: 0, edge: 19.5 })),
      ...visits.map((r) => ({ kind: "room", id: r.id, floor: r.floor, name: r.name, x: r.id === "T:comando" ? 0 : r.x, y: levels[r.floor].y + 2.7, z: r.id === "T:comando" ? 0 : r.z })),
    ],
    go: (tag) => (tag.kind === "floor" ? (close(), nav.floor(tag.id)) : visit(tag.id)),
  });
  Voz.mount({
    hush(on) {
      music.hush(on);
      if (sound && $("sound").getAttribute("aria-pressed") === "true") sound[on ? "suspend" : "resume"]();
    },
    orders: { on: () => bridge, ready: Bridge.ready, has: Bridge.has, send: sendOrder, cancel: Bridge.cancel },
    rooms: () => [...$("rooms").options].filter((o) => o.value).map((o) => ({ value: o.value, name: o.textContent })),
    history: () => journal,
    act(want) {
      touched = performance.now();
      if (want.do === "room") visit(want.room);
      else if (want.do === "view") $(want.view).click();
      else if (["follow", "status"].includes(want.do) && want.agent) showAgent(agentBy(want.agent));
      else if (want.do === "zoom") nav.zoom(want.by > 0 ? 0.65 : 1.5);
      else if (want.do === "light") {
        if (want.night !== dark.on) $("light").click();
      } else if (want.do === "tour") $("tour").click();
      else if (want.do === "task") {
        $("open").click();
        $("command").value = want.text.slice(0, 1800);
      } else if (want.do === "history") record.open({ who: recordOf(agentBy(want.agent)) });
      else if (want.do === "eyes") {
        const a = agentBy(want.agent || selected || "ultron");
        if (!a) return false;
        showAgent(a);
        lastAgent = selected;
        return nav.eyes(a.id);
      }
    },
  });
  // From the card of ULTRON: his final form, or the armour that waits for him.
  window.armourButton = () => {
    const { armour } = design,
      final = armour.form === "final",
      b = el("button", final ? "Vestir: " + armour.names[armour.worn()] : "Voltar à forma final");
    b.hidden = !ultron.giant;
    b.onclick = () => {
      armour.wear(final ? "casa" : "final");
      showAgent(ultron.a);
    };
    return b;
  };
  // Clicking an armour in its vitrine offers Ver / Trocar (owner's request): Ver focuses the
  // camera on that glass; Trocar swaps it with the armour ULTRON is wearing.
  function showArmour(slot) {
    const armour = design.armour,
      d = $("detail"),
      view = el("button", "Ver"),
      swap = el("button", "Trocar"),
      shut = el("button", "Fechar");
    view.onclick = () => {
      const c = design.capsules[slot];
      nav.fly({ x: c.x, y: levels.S.y, z: c.z }, 4.6);
      nav.look({ yaw: c.yaw, pitch: 0.22 });
      d.classList.add("show");
    };
    swap.onclick = () => {
      if (!armour.swap(slot)) return;
      ultron.root = commander.root;
      crowd.add(ultron.root);
      fx.adotar(commander.root);
      fx.adotar(cellar);
      showArmour(slot);
    };
    shut.onclick = () => d.classList.remove("show");
    d.replaceChildren(
      el("b", "Armadura · " + armour.names[armour.inSlot(slot)]),
      el("div", "Na vitrine do Arsenal. ULTRON veste: " + (armour.form === "final" ? "Forma final" : armour.names[armour.worn()]), "small"),
      view, swap, shut,
    );
    d.classList.add("show");
  }

  // --- Page ----------------------------------------------------------------------------------------------------
  function resize() {
    if (!innerWidth || !innerHeight) return;
    fx.tamanho(innerWidth, innerHeight, devicePixelRatio);
    core.tela(innerWidth, innerHeight);
    nav.resize(innerWidth, innerHeight);
  }
  window.addEventListener("resize", resize);
  let touched = -1e9,
    escort = false,
    guest = 0,
    lastAgent = null;
  for (const type of ["pointerdown", "wheel", "keydown"])
    window.addEventListener(type, () => (touched = performance.now()), { capture: true, passive: true });
  $("quality").value = light ? "light" : "high";
  $("quality").onchange = () => {
    try {
      localStorage.setItem("ultron-quality", $("quality").value);
      sessionStorage.removeItem("ultron-calm");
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
  function meter(ms) {
    if ($("fps").hidden) return;
    if (!meterStart || ms - meterStart > 4000) {
      meterStart = ms;
      meterFrames = 0;
    } else if (++meterFrames && ms - meterStart >= 1500) {
      $("fps").textContent = Math.round((1000 * meterFrames) / (ms - meterStart)) + " FPS";
      meterStart = ms;
      meterFrames = 0;
    }
  }

  function aim(below) {
    const chamber = levels.S.comodos.find((c) => c.id === "quarto_ultron").centro,
      floor = levels.S.y;
    beams.forEach((b, i) => {
      if (below) {
        const [x, z] = i ? chamber : [0, 0];
        b.position.set(x, floor + (i ? 7 : 11), z);
        b.target.position.set(x, floor, z);
        Object.assign(b, { angle: i ? 0.75 : 0.85, penumbra: 0.7, intensity: i ? 420 : 1500, distance: 30 });
      } else {
        const s = i ? 1 : -1;
        b.position.set(stage.x + s * 2.6, 24.5, stage.z - 3);
        b.target.position.set(stage.x, 2.3, stage.z);
        Object.assign(b, { angle: 0.07, penumbra: 0.4, intensity: 260, distance: 26 });
      }
    });
  }
  // How much of the house is drawn: everything, or cut open at one storey.
  const shown = { mode: "", floor: "T" };
  function reveal(view) {
    const inside = view.mode === "eyes" || view.mode === "walk",
      hall = nav.place.kind === "room" && nav.place.id === "T:comando" && view.r < 12.5 && view.pitch < 0.5;
    let mode = "casa",
      floor = "T";
    if (inside) {
      mode = "olhos";
      floor = nav.map.at(view.y - 1.2).id;
    } else if (hall) mode = "olhos";
    else if (view.floor) {
      mode = "andar";
      floor = view.floor;
    } else if (view.mode === "cinema") mode = "olhos";
    if (mode === shown.mode && floor === shown.floor) return;
    shown.mode = mode;
    shown.floor = floor;
    house.ver(mode, floor);
    const k = order.indexOf(floor),
      cut = mode === "andar";
    // The planet hangs between the 1st and the 3rd storey. Seen with the house open below it, it comes down small.
    planet.group.visible = !cut || floor === "T" || k >= order.indexOf("1");
    const small = cut && floor === "T";
    planet.group.scale.setScalar(small ? 0.42 : 1);
    planet.group.position.y = small ? 3.6 - 11.7 * 0.42 : 0;
    post.group.visible = lift.group.visible = !(cut && floor === "S");
    crowd.visible = true;
    outside.visible = !(cut && floor === "S");
    fx.piso(house.niveis[floor].polidos, house.niveis[floor].y);
    aim(cut && floor === "S");
    // From outside the little house of light on the terrace would be only a red stain.
    terrace.maquete.visible = mode !== "casa";
    // From outside nothing that moves casts a visible shadow: it is redrawn now and then.
    fx.sombraCalma = mode === "casa" ? 40 : 0;
    fx.piscarOlho();
    // The basement is under the rock. From outside it shows through the flight deck and the garage.
    if (floor !== "S") house.niveis.S.grupo.visible = mode === "casa";
    fx.espelho.ocultar = [];
    // Full furniture only on the storey in sight. The others are seen from far, or not at all.
    for (const id of order) {
      const far = mode === "casa" || light || id !== floor;
      furniture.niveis[id].piso.visible = furniture.niveis[id].alto.visible = mode === "casa" ? id !== "S" && !compactGPU : cut ? id === floor : Math.abs(order.indexOf(id) - k) < 2 || mode === "olhos";
      furniture.detalhe(id, far ? "baixo" : "alto");
      // A polished floor mirrors its own storey. The furniture of the others stays out of the reflection.
      if (id !== floor) fx.espelho.ocultar.push(furniture.niveis[id].piso, furniture.niveis[id].alto);
    }
  }

  // The seals of the two vice-presidents.
  function seals(ms) {
    if (demo) {
      $("presence").hidden = $("presenceC3po").hidden = true;
      return;
    }
    for (const [boss, id] of [[JARVIS, "presence"], [C3PO, "presenceC3po"]]) {
      const v = crew[boss.slot];
      if (!v.a) continue;
      const s = agentStatus(boss),
        there = v.phase === "la" && v.dest === v.job;
      let title =
        s.state === "working"
          ? boss.name + " · " + (v.job ? (there ? "Na mesa · " : "A caminho · ") + byId(life.seats.get(v.job).room)?.name : "Aguardando mesa")
          : s.state === "idle" && s.task && boss !== C3PO
            ? boss.name + " · " + s.task
            : "";
      if (boss === C3PO) {
        if (s.state === "working") {
          const key = [s.project, s.startedAt].join("|");
          if (key !== c3poSeal.key) c3poSeal = { key, until: ms + 6000 };
          if (ms > c3poSeal.until) title = "";
        } else c3poSeal.key = "";
      }
      const box = $(id);
      if (box.textContent !== title || (title && box.hidden)) {
        box.textContent = title;
        box.hidden = !title;
      }
    }
  }

  const KINDS = { code: "codigo", review: "pesquisa", test: "testes", art: "graficos", publish: "codigo" },
    // [screens, index] → who is on it now
    onScreen = new Map();
  let news = {},
    newsAt = -1;
  // The last delivery ULTRON judged.
  function verdict() {
    const x = journal.find((e) => typeof e.score === "number");
    return x ? { titulo: x.t || x.task || pName(x.project), autor: author(x), aprovado: x.score >= 9, nota: x.score, criterios: [] } : null;
  }
  // What the screens of the house say: only what was really read.
  function screens() {
    const duty = agentStatus(ultron.a),
      on = working();
    const room = (v) => (v.dest && byId(life.seats.get(v.dest).room)?.name) || "";
    casaInfo.atual = shown.floor;
    news = {
      equipe: crew.filter((v) => v.a).map((v) => {
        const s = agentStatus(v.a),
          busy = !!v.job;
        return { nome: v.a.name, funcao: v.a.role, estado: busy ? "trabalhando" : "livre", projeto: busy ? pName(s.project) : "", onde: room(v), tarefa: s.task || "", tipo: KINDS[activityOf(s)] };
      }),
      casa: casaInfo,
      tarefa: on ? duty.task || "" : "",
      passos: on ? stepsOf(duty).map((s) => ({ t: s.t, feito: s.done })) : [],
      veredito: verdict(),
    };
    // Whoever works comes first: the screens hold ten people.
    news.equipe.sort((a, b) => (b.estado === "trabalhando") - (a.estado === "trabalhando"));
    const at = new Map(crew.filter((v) => v.a && v.phase === "la").map((v) => [v.dest, news.equipe.findIndex((m) => m.nome === v.a.name)]));
    for (const [seat, list] of desks) {
      const i = at.get(seat) ?? -1;
      if (onScreen.get(seat) === i) continue;
      onScreen.set(seat, i);
      for (const [screens, k] of list) screens.trocar(k, i < 10 ? i : -1);
    }
    for (const b of boards) b.draw(journal);
  }

  let now = 0; // seconds of the house, stopped while the page is hidden
  function guide(ms) {
    // Nobody at the controls: the camera goes along to the desk and lets go at the end.
    const free = !demo && ms - touched > 12000 && !nav.busy && !$("panel").open && !$("journal")?.open && nav.mode !== "walk" && nav.mode !== "eyes",
      resting = !selected && nav.place.kind === "home",
      called = working();
    const post = life.desk(ultron, "mansao");
    if (called && ultron.job !== post) {
      ultron.job = post;
      if (free && resting) {
        showAgent(ultron.a);
        escort = true;
      }
    } else if (!called) ultron.job = null;
    // New agents: show their room while they arrive, then go back to ULTRON.
    if (arrivals && (!arrivals.job || !arrivals.a)) arrivals = null;
    if (arrivals) {
      if (free && (escort || guest || resting)) {
        showAgent(arrivals.a);
        escort = false;
        guest = ms + 26000;
      }
      arrivals = null;
    }
    if (guest && (!free || ms > guest)) {
      guest = 0;
      if (free) {
        if (called) {
          showAgent(ultron.a);
          escort = true;
        } else $("home").click();
      }
    }
    if (escort && (selected !== "ultron" || !free)) escort = false;
    if (escort && ultron.phase === "la" && ultron.dest === ultron.job && ultron.sit > 0.99 && (escort = +escort + 1) > 240) {
      escort = false;
      $("home").click();
    }
    // Somebody was chosen in the list or by voice, or the card was closed.
    if (selected !== lastAgent) {
      lastAgent = selected;
      if (selected) {
        if (nav.agent !== selected) nav.follow(selected);
      } else if (nav.mode === "follow" || nav.mode === "eyes") nav.home();
    }
  }
  function rehearse() {
    const elapsed = now - demoStart;
    $("timeline").style.transform = "scaleX(" + Math.min(1, elapsed / duration) + ")";
    if (elapsed >= duration + 4 && !touring) return $("demo").click();
    // Nine agents are created, move to a meeting and then enjoy the house.
    const stage = elapsed > 64 ? 3 : elapsed > 34 ? 2 : elapsed > 7 ? 1 : 0;
    if (demo.finance || stage === demo.stage) return;
    demo.stage = stage;
    if (stage === 1) setTeam(Object.keys(ROLES).slice(0, 9).map((role, slot) => ({ slot, role })));
    for (let k = 0; k < 9; k++) demo["a" + k] = [null, "kleos", "executive", null][stage];
    render();
  }

  const cabins = { panoramico: lift, plataforma: disc },
    points = Array.from({ length: 12 }, () => new T.Vector3());
  function update(dt, ms) {
    now += dt;
    if (demo) rehearse();
    cast();
    booted = booted || syncedTeam;
    guide(ms);
    life.step(dt, now);
    seals(ms);
    nav.step(dt);
    nav.apply(cam);
    cam.updateMatrixWorld();
    const view = nav.view;
    reveal(view);
    $("fade").style.opacity = view.fade || 0;
    // Who is drawn: nobody from a storey that was cut away.
    const k = order.indexOf(shown.floor),
      people = [];
    for (const v of bodies()) {
      const s = life.seen(v);
      v.root.visible = shown.mode !== "andar" || order.indexOf(nav.map.at(s.y + 0.3).id) <= k;
      if (people.length < 12) people.push(points[people.length].set(s.x, s.y, s.z));
    }
    const viewed = view.mode === "eyes" ? actor(view.agent) : null;
    if (viewed !== update.head) {
      update.head?.person?.primeiraPessoa(false);
      if (update.head?.robot) update.head.robot.head.visible = true;
      update.head?.giant?.ossos.head.scale.setScalar(1);
      viewed?.person?.primeiraPessoa(true);
      if (viewed?.robot) viewed.robot.head.visible = false;
      viewed?.giant?.ossos.head.scale.setScalar(0.001);
      update.head = viewed;
    }
    // Doors and lights answer to whoever walks, visitor included.
    if (view.walker) people[people.length < 12 ? people.length : 11] = points[11].set(view.walker.x, view.walker.y, view.walker.z);
    loco.visit(view.walker ? { ...view.walker, radius: 0.3 } : null);
    for (const l of loco.lifts) {
      const cabin = cabins[l.id];
      if (!cabin) continue;
      const to = l.to?.y ?? l.to ?? l.y;
      cabin.ir(l.stops.reduce((b, n, i) => (Math.abs(n.y - to) < Math.abs(l.stops[b].y - to) ? i : b), 0));
      cabin.seguir(l.y);
    }
    if (now - newsAt > 1) {
      newsAt = now;
      screens();
    }
    core.gente(people);
    core.update(now);
    const mood = working() ? "trabalhando" : "calmo",
      data = { ...news, olhar: cam.position, posicao: "comando", noite: dark.on, falando: !$("speech").hidden };
    for (const { piece, floor } of gear) if (!floor || house.niveis[floor].grupo.visible) piece.update(now, mood, data);
    furniture.update(now);
    // ULTRON moves the jaw while he answers. JARVIS opens the face plate for whoever calls him.
    const words = $("speech").hidden ? 0 : 0.35 + 0.35 * Math.abs(Math.sin(now * 9) * Math.sin(now * 3.7));
    ultron.giant?.falar(words);
    crew[JARVIS.slot].giant?.abrir(selected === "jarvis" && !crew[JARVIS.slot].job ? 1 : 0);
    for (const l of loco.lifts) if (cabins[l.id]) cabins[l.id].cabine.position.y = l.y;
    house.update(now, dt, people);
    outside.update(now, cam);
    names({ mode: shown.mode, view: nav.mode, floor: shown.floor, place: nav.place, touring, eye: cam.position });
  }

  // --- Start -----------------------------------------------------------------------------------------------------
  tell("Acendendo as luzes…");
  await breathe();
  fx.adotar(house.grupo);
  fx.adotar(crowd);
  fx.entorno(outside);
  resize();
  await Pessoas.iniciar("recursos/pessoas/");
  cast();
  await Promise.race([Promise.all([sculptures, ...crew.filter((v) => v.a).map((v) => life.load(v))]), new Promise((ok) => setTimeout(ok, 12000))]);
  update(0.016, performance.now());
  await renderer.compileAsync(world, cam).catch(() => {});
  let previous = 0;
  function frame(ms) {
    if (lost) return;
    requestAnimationFrame(frame);
    meter(ms);
    const dt = previous ? Math.min(0.1, (ms - previous) / 1000) : 0.016;
    previous = ms;
    update(dt, ms);
    fx.quadro(dt);
  }
  // Tests open the page with ?teste: time only moves when they say so.
  window.house = { T, plan, life, nav, loco, fx, crew, ultron, shown, visit, cam, world, home: house, design, update, get now() { return now; }, get booted() { return booted; } };
  if (query.has("teste")) {
    let clock = performance.now();
    window.house.fly = (s, rate = 30) => {
      for (let i = 0; i < s * rate; i++) update(1 / rate, (clock += 1000 / rate));
    };
    window.house.draw = (dt = 0.05) => {
      update(dt, (clock += dt * 1000));
      fx.quadro(dt);
      return fx.estado();
    };
  } else requestAnimationFrame(frame);
  document.body.classList.add("ready");
}
mansion(window.THREE).catch((error) => {
  console.error(error);
  $("loading").textContent = "Não foi possível iniciar a mansão. Confira a aceleração gráfica e o WebGL 2.";
});
