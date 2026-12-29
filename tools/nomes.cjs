// Room names never cover each other.
const assert = require("node:assert/strict");
const { spread } = require("../nomes.js");
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let n = 0; n < 500; n++) {
  const boxes = Array.from({ length: 16 }, () => ({ x: rnd() * 700, y: 200 + rnd() * 500, w: 50 + rnd() * 60, h: 24 }));
  spread(boxes);
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) =>
      assert(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 3.9 || Math.abs(a.y - b.y) >= 27.9, JSON.stringify([a, b])),
    ),
  );
}
console.log("OK: nomes sem sobreposição");
