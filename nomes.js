// Names float over the house: its storeys from outside, the rooms of the storey that is open.
// A click takes the camera there.
const Nomes = (() => {
  // Boxes that would touch are pushed up, nearest to the bottom first. Pure, so it can be tested.
  function spread(boxes, gap = 4) {
    const done = [];
    for (const b of [...boxes].sort((p, q) => q.y - p.y)) {
      for (let again = true, n = 0; again && n < 30; n++) {
        again = false;
        for (const d of done)
          if (Math.abs(b.x - d.x) < (b.w + d.w) / 2 + gap && Math.abs(b.y - d.y) < (b.h + d.h) / 2 + gap - 0.01) {
            b.y = d.y - (b.h + d.h) / 2 - gap;
            again = true;
          }
      }
      done.push(b);
    }
    return boxes;
  }
  // tags: { kind: "floor" | "room", id, floor, name, x, y, z, edge? }
  function mount({ T, cam, tags, go }) {
    const layer = $("names"),
      at = new T.Vector3();
    for (const t of tags) {
      t.b = el("button", t.name);
      t.b.onclick = () => go(t);
      t.b.tabIndex = -1;
      t.w = t.h = 0;
      t.shown = false;
      layer.append(t.b);
    }
    let on = true;
    try {
      on = localStorage.getItem("ultron-names") !== "off";
    } catch {}
    $("showNames").checked = on;
    $("showNames").onchange = () => {
      on = $("showNames").checked;
      try {
        localStorage.setItem("ultron-names", on ? "on" : "off");
      } catch {}
    };
    return function update({ mode, view, floor, place, touring, eye }) {
      const live = [],
        free = on && !touring && view === "orbit";
      for (const t of tags) {
        let ok =
          free &&
          (t.kind === "floor"
            ? mode === "casa"
            : mode === "andar" && t.floor === floor && (place.kind !== "room" || place.id === t.id));
        if (ok) {
          // The name of a storey stays at the edge of the slab, on the right of the picture.
          const a = Math.atan2(eye.x, eye.z) + 1.35,
            k = t.edge || 0;
          at.set(t.x + k * Math.sin(a), t.y, t.z + k * Math.cos(a)).project(cam);
          ok = at.z < 1 && Math.abs(at.x) < 0.98 && Math.abs(at.y) < 0.98;
        }
        if (ok !== t.shown) t.b.classList.toggle("on", (t.shown = ok));
        if (!ok) continue;
        if (!t.w) [t.w, t.h] = [t.b.offsetWidth, t.b.offsetHeight];
        live.push(Object.assign(t, { box: { x: ((at.x + 1) / 2) * innerWidth, y: ((1 - at.y) / 2) * innerHeight, w: t.w, h: t.h } }));
      }
      spread(live.map((t) => t.box));
      for (const t of live)
        t.b.style.transform = `translate(${(t.box.x - t.w / 2).toFixed(1)}px,${(t.box.y - t.h / 2).toFixed(1)}px)`;
    };
  }
  return { mount, spread };
})();
if (typeof module !== "undefined") module.exports = Nomes;
