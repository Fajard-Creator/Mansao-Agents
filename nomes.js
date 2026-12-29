// The name of each room floats over it. A click takes the camera there.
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
  function mount({ T, cam, rooms, centers, go }) {
    const layer = $("names"),
      at = new T.Vector3(),
      tags = [];
    rooms.forEach((list, f) =>
      list.forEach((name, j) => {
        const b = el("button", name),
          [x, z, y, , hidden] = centers[f][j];
        b.onclick = () => go(f, j);
        b.tabIndex = -1;
        layer.append(b);
        tags.push({ b, f, j, x, z, y, covered: !!hidden, w: 0, h: 0, shown: false });
      }),
    );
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
    // `far`: the whole house is in view. Otherwise only the room being visited keeps its name.
    return function update({ far, floor, focus, upper, under }) {
      const live = [];
      for (const t of tags) {
        const level = t.y < -1 ? under : !under && (t.y > 1 ? upper : !t.covered || !upper);
        let ok = on && level && (far || (t.f === floor && t.j === focus));
        if (ok) {
          at.set(t.x, t.y + (t.f === 0 && t.j === 1 ? 6.4 : 3.5), t.z).project(cam);
          ok = at.z < 1 && Math.abs(at.x) < 0.98 && Math.abs(at.y) < 0.98;
        }
        if (ok !== t.shown) t.b.classList.toggle("on", (t.shown = ok));
        if (!ok) continue;
        if (!t.w) [t.w, t.h] = [t.b.offsetWidth, t.b.offsetHeight];
        t.sx = ((at.x + 1) / 2) * innerWidth;
        t.sy = ((1 - at.y) / 2) * innerHeight;
        live.push(Object.assign(t, { box: { x: t.sx, y: t.sy, w: t.w, h: t.h } }));
      }
      spread(live.map((t) => t.box));
      for (const t of live)
        t.b.style.transform = `translate(${(t.box.x - t.w / 2).toFixed(1)}px,${(t.box.y - t.h / 2).toFixed(1)}px)`;
    };
  }
  return { mount, spread };
})();
if (typeof module !== "undefined") module.exports = Nomes;
