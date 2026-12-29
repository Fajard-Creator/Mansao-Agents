// Who lives in the house and what each one does. Routes and steps come from locomocao.js,
// bodies from pessoas.js (people) and robos.js (ULTRON, JARVIS and C3PO).
// Nobody ever disappears: without work they rest, eat, train, read or walk around.
const Vida = (() => {
  // What to do at a place: animation, height of the table and what the hand holds.
  const SEATED = {
    digitar: ["digitar", 0.74],
    comandar: ["digitar", 0.74],
    montar: ["digitar", 0.8],
    piano: ["digitar", 0.72],
    microscopio: ["pensar"],
    conversar: ["pensar"],
    xadrez: ["pensar"],
    avaliar: ["mesa", 0.74],
    planejar: ["mesa", 0.9],
    xicara: ["mesa", 0.74],
    contemplar: ["sentado1"],
    assistir: ["sentado2"],
    ler: ["sentado2", 0, "tablet"],
  };
  const STANDING = {
    apresentar: ["falar1"],
    orientar: ["falar2"],
    analisar: ["painel"],
    verificar: ["painel"],
    ofertas: ["painel"],
    fliperama: ["painel"],
    ensaiar: ["painel"],
    maquete: ["planta"],
    avaliar: ["bracos_cruzados"],
    filmar: ["bracos_cruzados"],
    cafe: ["beber", 0, "xicara"],
    mar: ["parapeito"],
    correr: ["correr"],
    lutar: ["boxe"],
    levantar: ["rosca", 0, "halteres"],
    halteres: ["rosca", 0, "halteres"],
    cozinhar: ["mexer", 0, "colher"],
    regar: ["mexer"],
    arrumar: ["bancada"],
    telescopio: ["olhar"],
    jogar: ["bracos_cruzados"],
  };
  const LYING = { dormir: "deitado", deitar: "deitado", supino: "supino" };
  // Places that belong to a kind of work, in the order they are filled.
  const ROOMS = {
    kleos: ["T:kleos"],
    clareza: ["T:clareza"],
    mansao: ["T:comando", "T:futuros", "1:diretoria"],
    executive: ["1:diretoria"],
    outros: ["T:futuros", "1:diretoria"],
  };
  const ease = (x) => x * x * (3 - 2 * x),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function create({ T, loco, seats, map, parent, robots, models = [], adopt = (o) => o, random = Math.random, night = () => 0 }) {
    const all = [],
      list = [...seats.values()],
      door = [...loco.nodes.keys()].find((k) => k === "T:exterior:hall") || [...loco.nodes.keys()].find((k) => /^T:exterior/.test(k));
    for (const s of list) {
      const n = loco.nodes.get(s.id);
      s.floor = n.y; // where the feet are
      s.high = Math.max(0, s.y - n.y); // seat above the feet
      s.lies = s.mode === "cama" && s.act in LYING;
      s.sits = !s.lies && (s.mode === "mesa" || s.mode === "sofa" || s.mode === "cama");
    }
    // One standing work spot in the middle of each project room, so a full
    // summoned crew (Claude team, GPT crew and both vice-presidents) fits in
    // the room itself instead of spilling to desks across the house.
    for (const room of ["T:kleos", "T:clareza"]) {
      const n = loco.nodes.get(room);
      if (!n || seats.has(room)) continue;
      const s = { id: room, room, x: n.x, z: n.z, y: n.y, yaw: 0, mode: "pe", act: "conversar", kind: "trabalho", owner: null, floor: n.y, high: 0, lies: false, sits: false };
      seats.set(room, s);
      list.push(s);
    }
    const props = tools(T);

    function add({ slot, boss = false, robot = null, model = null, size = 1, owner = null, at = door }) {
      const v = {
        slot, boss, robot, model, size, owner, a: null, person: null, job: null, dest: null, next: null,
        phase: "la", stay: 0, sit: 0, away: true, hold: null, lookAt: 0,
        root: robot ? robot.root : new T.Group(),
      };
      v.p = loco.add("m" + slot, at, { boss, size, radius: boss ? 0.36 : 0.27, solid: false });
      if (robot) Object.assign(robot, { i: boss ? 0 : slot, phase: boss ? 0 : slot, moving: 0, work: 0, path: [], busy: 0 });
      parent.add(v.root);
      v.root.visible = false;
      all.push(v);
      return v;
    }
    // The body of a person is only loaded when that person is really created.
    function load(v) {
      if (v.robot || v.loading || !v.model) return v.loading;
      return (v.loading = Pessoas.criar(v.model).then(
        (person) => {
          person.grupo.rotation.order = "YXZ";
          v.person = person;
          v.root.add(person.grupo);
          adopt(person.grupo);
          if (v.phase === "la" && v.dest) pose(v, true);
          return v;
        },
        (e) => {
          console.warn("pessoa " + v.model, e);
          v.loading = null;
        },
      ));
    }
    const taken = (id, but) => all.some((o) => o !== but && !o.away && (o.dest === id || o.next === id || o.job === id));
    const mine = (s, v) => (s.owner ? s.owner === v.owner : s.kind !== "ultron" && s.kind !== "jarvis");
    const free = (s, v) => mine(s, v) && !taken(s.id, v);

    // A place to work for a project. Overflow goes to the next room of the list.
    function desk(v, project) {
      if (v.boss) return list.find((s) => s.act === "comandar" && s.owner === "ultron")?.id || null;
      if (project === "mansao" && v.owner && v.robot) {
        const s = list.find((s) => s.owner === v.owner && (v.owner === "jarvis" ? s.room === "T:comando" : s.act === "digitar"));
        if (s && free(s, v)) return s.id;
      }
      for (const room of ROOMS[project] || ROOMS.outros) {
        const s = list.find((s) => s.room === room && s.kind === "trabalho" && s.sits && !s.owner && !taken(s.id, v));
        if (s) return s.id;
      }
      // Overflow stays in the room, standing at a work spot, before a desk across the house.
      for (const room of ROOMS[project] || ROOMS.outros) {
        const s = list.find((s) => s.room === room && s.kind === "trabalho" && !s.owner && !taken(s.id, v));
        if (s) return s.id;
      }
      // Still in the room: a sofa place beats a desk across the house.
      for (const room of ROOMS[project] || ROOMS.outros) {
        const s = list.find((s) => s.room === room && !s.owner && !taken(s.id, v));
        if (s) return s.id;
      }
      return list.find((s) => s.kind === "trabalho" && s.sits && !s.owner && !taken(s.id, v))?.id || null;
    }
    const worksAt = (id, project) => (ROOMS[project] || ROOMS.outros).some((r) => id?.startsWith(r + ":"));

    function pick(v) {
      const good = list.filter((s) => {
        if (s.id === v.dest || !free(s, v)) return false;
        if (v.boss) return s.kind === "ultron";
        if (v.robot && s.owner === v.owner) return true;
        if (v.robot && (s.sits ? s.act === "xicara" : true)) return false; // machines do not eat nor sleep
        if (s.kind !== "descanso") return false;
        return s.act !== "dormir" || (night() > 0.5 && random() < 0.5);
      });
      if (!good.length) return null;
      // Mostly near where they are, now and then across the house.
      const here = good.filter((s) => Math.abs(s.floor - v.p.y) < 1);
      const from = here.length && random() < 0.45 ? here : good;
      return from[Math.floor(random() * from.length)].id;
    }

    const seat = (v) => seats.get(v.dest);
    function send(v, id) {
      const s = seats.get(id);
      v.next = null;
      v.dest = id;
      v.phase = "indo";
      v.sit = 0;
      v.near = false;
      v.steps = null;
      drop(v);
      v.sent = loco.go(v.p, id, { yaw: s.yaw, pace: v.boss ? 1.15 : v.job ? 1.32 : 1.05 + 0.2 * random() });
    }
    // Nobody walks through the chair: between its back and its front there is a stop at its side.
    function around(v, s, to) {
      const ux = Math.sin(s.yaw),
        uz = Math.cos(s.yaw),
        from = v.p,
        ahead = (q) => (q.x - s.x) * ux + (q.z - s.z) * uz,
        across = (q) => (q.x - s.x) * uz - (q.z - s.z) * ux;
      if (ahead(from) * ahead(to) >= 0) return [];
      const out = 0.62,
        spot = (k) => ({ x: s.x + uz * out * k, z: s.z - ux * out * k }),
        side = across(from) + across(to),
        first = Math.abs(side) > 0.1 ? Math.sign(side) : 1,
        open = (k) => map.walk.clear(s.floor, spot(k).x, spot(k).z, 0.16),
        k = open(first) || !open(-first) ? first : -first;
      return [spot(k)];
    }
    // The next of the short steps next to a chair. False when there is none left.
    function stepOn(v) {
      const q = v.steps?.shift();
      if (!q) return false;
      const far = Math.hypot(q.x - v.p.x, q.z - v.p.z);
      loco.shift(v.p, { yaw: Math.atan2(q.x - v.p.x, q.z - v.p.z), ...q }, Math.max(0.5, far / 0.85));
      return true;
    }
    // Straight to a place, for when the page opens.
    function settle(v, id) {
      const s = seats.get(id);
      loco.place(v.p, id, s.yaw);
      Object.assign(v, { dest: id, next: null, phase: "la", sent: true, stay: 6 + random() * 40, sit: 1, away: false });
      drop(v);
      if (v.person) pose(v, true);
    }
    function enter(v) {
      loco.place(v.p, door, 0);
      Object.assign(v, { dest: null, next: null, phase: "la", stay: 0, sit: 0, away: false });
      drop(v);
    }
    function leave(v) {
      v.away = true;
      v.job = v.dest = v.next = null;
      v.root.visible = false;
    }
    const drop = (v) => {
      if (v.hold) for (const o of v.hold) o.removeFromParent();
      v.hold = null;
    };
    // The animation of whoever has arrived.
    function pose(v, now = false) {
      const s = seat(v),
        p = v.person;
      if (!p || !s) return;
      const fade = now ? 0 : 0.45;
      p.assento = null;
      p.mesa = null;
      p.dorme = false;
      if (s.lies) {
        const clip = LYING[s.act];
        p.salta((g) => {
          g.position.set(s.x, clip === "supino" ? s.floor : s.floor + s.high, s.z);
          g.rotation.set(0, s.yaw, 0);
        });
        p.dorme = s.act === "dormir";
        if (clip === "supino") p.assento = s.high;
        p.tocar(clip, { fade });
      } else if (s.sits) {
        const [clip, table = 0, hold] = SEATED[s.act] || ["sentado" + (1 + (v.slot % 2))];
        p.mesa = table || null;
        if (now) {
          p.assento = s.high;
          p.grupo.position.set(s.x, s.floor, s.z);
          p.grupo.rotation.set(0, s.yaw, 0);
          p.tocar(clip, { fade: 0 });
        } else p.sentarEm(new T.Vector3(s.x, s.floor, s.z), s.yaw, { altura: s.high, fim: clip });
        if (hold) carry(v, hold);
      } else {
        let [clip, , hold] = STANDING[s.act] || ["parado" + (1 + (v.slot % 2))];
        if (!Pessoas.clipes[p.sexo][clip]) clip = "olhar";
        p.tocar(clip, clip === "correr" ? { vel: 2.4, fade } : { fade });
        if (hold) carry(v, hold);
      }
    }
    function carry(v, kind) {
      drop(v);
      v.hold = props[kind]().map((o, k) => {
        v.person.encaixe(k ? "L" : kind === "tablet" ? "L" : "R").add(o);
        return adopt(o);
      });
    }

    function decide(v, dt) {
      const want = v.job && v.job !== v.dest ? v.job : null;
      // The work ended before they reached the desk: they turn to somewhere to rest.
      if (v.job) v.errand = v.job;
      else if (v.errand) {
        const walking = v.phase === "indo" && v.dest === v.errand;
        if (!walking && v.next !== v.errand) v.errand = null;
        else if (!walking || !["ride", "board"].includes(v.p.state)) {
          const rest = pick(v);
          if (rest) {
            v.errand = null;
            if (walking) send(v, rest);
            else v.next = rest;
          }
        }
      }
      if (v.phase === "la") {
        if (!want && (v.job || (v.stay -= dt) > 0)) return;
        const to = want || pick(v);
        if (!to) return void (v.stay = 5);
        const s = v.dest && seat(v);
        if (!s || (!s.sits && !s.lies)) return send(v, to);
        v.next = to;
        v.phase = "levanta";
        v.t = 0;
        if (v.person) {
          drop(v);
          if (s.lies) {
            v.person.dorme = false;
            v.person.assento = null;
            v.person.salta((g) => g.position.set(v.p.x, v.p.y, v.p.z));
            v.person.tocar("parado1");
          } else {
            v.up = false;
            v.person.levantar(() => (v.up = true));
          }
        }
      } else if (v.phase === "levanta") {
        v.t += dt;
        if (want) v.next = want;
        const ready = v.robot ? v.sit <= 0 : v.person ? v.t > (seat(v).lies ? 0.4 : 6) || v.up : true;
        if (!ready) return;
        if (v.person && !seat(v).lies) {
          // The route starts where the chair left the person.
          const g = v.person.grupo.position;
          v.p.x = g.x;
          v.p.z = g.z;
          v.p.yaw = v.person.grupo.rotation.y;
          v.p.y = seat(v).floor;
          v.steps = around(v, seat(v), v.p.node);
        }
        v.phase = "contorna";
      } else if (v.phase === "contorna") {
        if (want) v.next = want;
        if (v.p.state !== "idle" || stepOn(v)) return;
        send(v, v.next);
      } else if (v.phase === "indo") {
        if (want || !v.sent) {
          const ok = want ? !["ride", "board"].includes(v.p.state) : (v.wait = (v.wait || 0) + dt) > 0.7;
          if (ok) (v.wait = 0), send(v, want || v.dest);
          return;
        }
        const s = seat(v),
          n = loco.nodes.get(v.dest);
        if (v.p.curve || v.p.state !== "idle") return;
        if (!v.near && Math.hypot(v.p.x - n.x, v.p.z - n.z) > 0.4) return void (v.sent = false);
        if (s.sits && v.person && !v.near) {
          // From behind the chair to in front of it, already turned.
          v.near = true;
          const to = v.person.pontoDeSentar(new T.Vector3(s.x, s.floor, s.z), s.yaw);
          v.steps = [...around(v, s, to), { x: to.x, z: to.z, yaw: s.yaw }];
        }
        if (stepOn(v)) return;
        v.near = false;
        v.phase = "la";
        v.stay = 25 + random() * 70;
        pose(v);
      }
    }

    function walkPerson(v) {
      const { p, person } = v,
        g = person.grupo;
      if (v.phase === "la" && v.dest) {
        const s = seat(v);
        if (!s.sits && !s.lies) {
          g.position.set(p.x, p.y + (s.act === "correr" ? 0.16 : 0), p.z);
          g.rotation.y = p.yaw;
        }
        return;
      }
      if (v.phase === "levanta") return;
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = p.yaw;
      person.assento = person.mesa = null;
      const speed = p.state === "shift" ? 0.8 : p.speed;
      if (speed > 2.1) person.tocar("correr", { vel: speed, fade: 0.25 });
      else if (speed > 0.12) person.tocar("andar", { vel: speed, fade: 0.25 });
      else person.tocar("parado1", { fade: 0.3 });
    }

    function walkRobot(v, dt, t) {
      const { p, robot } = v,
        s = v.dest && seat(v),
        there = v.phase === "la" && s;
      v.sit = Math.max(0, Math.min(1, v.sit + (there && s.sits ? dt : -dt) / 1.3));
      const k = v.sit && s ? ease(v.sit) : 0,
        root = robot.root;
      root.position.set(p.x, p.y, p.z);
      if (k && s.sits) root.position.lerp(new T.Vector3(s.x, s.floor, s.z), k);
      root.rotation.y = there ? s.yaw : p.yaw;
      robot.tread = null;
      const moved = p.curve || p.state === "shift" ? p.speed * dt : 0;
      const g = v.giant,
        sculpted = !!g && !v.plain?.();
      if (g) {
        for (const o of root.children) o.visible = !sculpted;
        g.root.visible = sculpted && root.visible;
      }
      if (sculpted) {
        // The sculpted body follows the place and the turn that the house gives.
        const work = there ? s.act : "",
          hands = ["digitar", "comandar", "montar", "ofertas", "bancada", "maquete"].includes(work),
          judge = ["avaliar", "analisar", "ensaiar", "armadura", "quadro"].includes(work);
        g.root.position.copy(root.position);
        g.root.rotation.y = root.rotation.y;
        v.debt = (v.debt || 0) + dt;
        v.gone = (v.gone || 0) + moved;
        if (!g.root.visible && v.debt < 0.4) return;
        g.update(Math.min(v.debt, 0.1), {
          acao: v.sit ? (hands && (t + v.p.phase) % 14 < 9 ? "digitar" : "trono") : moved > 0.0004 ? "andar" : judge ? "avaliar" : hands ? "digitar" : work === "recarregar" ? "levitar" : "vigilia",
          sentado: !!v.sit,
          passo: v.gone,
          senta: v.sit,
          assento: (s?.high || 0.455) + 0.03,
          braco: (s?.high || 0.455) + 0.24,
          mesa: v.boss && s?.act === "comandar" ? (s.high || 0.455) + 0.33 : 0.78,
          altura: 0.3,
          humor: judge ? "avaliando" : "calmo",
        });
        v.debt = v.gone = 0;
        return;
      }
      gait(robot, t, dt, moved / v.size, "idle");
      if (p.walking || p.curve) plant(robot, p, v.size);
      const act = there ? s.act : null;
      robot.busy += ((there && (!s.sits || v.sit > 0.98) ? 1 : 0) - robot.busy) * (1 - Math.exp(-dt * 5));
      if (k && s.sits) sitDown(robot, s.high / v.size, k);
      if (robot.busy < 0.02 || !act) return;
      const q = t + robot.i * 1.7,
        wave = (speed, off = 0) => Math.sin(q * speed + off),
        hands = ["digitar", "comandar", "montar", "analisar", "ofertas", "bancada", "ensaiar", "maquete"].includes(act);
      for (const limb of robot.limbs) {
        const c = limb.s;
        if (s.sits && hands) armTo(robot, limb, 0.38 + 0.02 * wave(2.3, c), (0.78 / v.size) * (1 + 0.03 * wave(9, c * 2)), robot.busy);
        else if (s.sits) armTo(robot, limb, 0.31, robot.body.position.y + 0.15, robot.busy, 0.04);
        else if (hands || act === "comandar") {
          // Standing, both hands move over the light of the panel.
          const up = Math.max(0, wave(0.6, c)) * robot.busy;
          armTo(robot, limb, 0.4 + 0.04 * wave(1.9, c), 1.02 + 0.22 * up, robot.busy, 0.12);
        }
      }
      robot.head.rotation.x += (0.1 - robot.head.rotation.x) * robot.busy * (hands ? 1 : 0);
    }

    // Feet stay where they landed, also on the stairs.
    function plant(robot, p, size) {
      const { body } = robot;
      robot.limbs.forEach(({ s, hip, knee, foot }, k) => {
        const f = Locomocao.legOf(p, s < 0 ? 0 : 1, size),
          forward = Math.max(-0.62, Math.min(0.62, f.forward)),
          drop = Math.max(0.2, body.position.y - 0.099 - Math.max(-0.3, f.height)),
          far = Math.min(0.8965, Math.hypot(forward, drop)),
          bend = 2 * Math.acos(far / 0.898);
        hip.rotation.x = -Math.atan2(forward, drop) - bend / 2;
        knee.rotation.x = bend;
        foot.rotation.x = -hip.rotation.x - bend + (f.down ? 0 : 0.18);
      });
    }

    function step(dt, t) {
      for (const v of all) if (!v.away) decide(v, dt);
      loco.step(dt);
      for (const v of all) {
        if (v.away) continue;
        if (v.robot) walkRobot(v, dt, t);
        else if (v.person) {
          walkPerson(v);
          // Whoever is out of sight moves too, but is only posed now and then.
          v.debt = (v.debt || 0) + dt;
          if (v.root.visible || v.debt > 0.4) {
            v.person.atualizar(Math.min(v.debt, 0.5));
            v.debt = 0;
          }
        }
      }
    }
    const eye = new T.Vector3();
    // What the camera needs to follow somebody or to see through their eyes.
    function seen(v) {
      if (!v || v.away) return null;
      const s = v.dest && seat(v),
        still = v.phase !== "indo" && s && (s.sits || s.lies),
        at = v.robot ? v.robot.root.position : still && v.person ? v.person.grupo.position : v.p;
      const yaw = v.robot ? v.robot.root.rotation.y : still && v.person ? v.person.grupo.rotation.y : v.p.yaw;
      let e;
      if (v.person) {
        v.person.olhos(eye);
        e = { x: eye.x, y: eye.y, z: eye.z };
      } else if (v.robot) {
        const g = v.giant && !v.plain?.() ? v.giant : null;
        (g ? g.ossos.head : v.robot.head).getWorldPosition(eye);
        if (g) eye.y += 0.05;
        e = { x: eye.x + 0.16 * Math.sin(yaw) * v.size, y: eye.y + 0.07 * v.size, z: eye.z + 0.16 * Math.cos(yaw) * v.size };
      }
      return { x: at.x, y: still ? s.floor : v.p.y, z: at.z, yaw, eye: e, seated: !!(still && s.sits && v.phase === "la") };
    }
    return { all, add, load, desk, worksAt, settle, enter, leave, step, seen, seat, pick, free, list, seats, door, map };
  }

  // Small things for the hands.
  function tools(T) {
    const mat = (color, roughness, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness }),
      china = mat(0xe9e4dc, 0.25),
      metal = mat(0x44474e, 0.35, 0.9),
      dark = mat(0x0c0c0f, 0.3, 0.2),
      screen = new T.MeshStandardMaterial({ color: 0x050506, emissive: 0xff2a2a, emissiveIntensity: 0.9, roughness: 0.3 }),
      mesh = (g, m, x = 0, y = 0, z = 0) => {
        const o = new T.Mesh(g, m);
        o.position.set(x, y, z);
        o.castShadow = true;
        return o;
      };
    const cup = new T.CylinderGeometry(0.036, 0.03, 0.09, 20),
      tab = new T.BoxGeometry(0.17, 0.245, 0.008),
      glow = new T.PlaneGeometry(0.155, 0.225),
      bar = new T.CylinderGeometry(0.014, 0.014, 0.2, 12),
      end = new T.CylinderGeometry(0.05, 0.05, 0.06, 20),
      spoon = new T.CylinderGeometry(0.006, 0.009, 0.3, 8);
    const bell = () => {
      const g = new T.Group();
      g.add(mesh(bar, metal), mesh(end, dark, 0, 0.1), mesh(end, dark, 0, -0.1));
      return g;
    };
    return {
      xicara: () => [mesh(cup, china)],
      tablet: () => {
        const g = new T.Group();
        g.add(mesh(tab, dark), mesh(glow, screen, 0, 0, 0.005));
        return [g];
      },
      halteres: () => [bell(), bell()],
      colher: () => [mesh(spoon, metal, 0, -0.1)],
    };
  }
  return { create, ROOMS };
})();
if (typeof module !== "undefined") module.exports = Vida;
