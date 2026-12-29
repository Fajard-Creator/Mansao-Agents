const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  T = require("../three.min.js");
const src = (name) =>
  fs.readFileSync(
    require("node:path").resolve(__dirname, "..", name + ".js"),
    "utf8",
  );
const interior = src("interiors"),
  villa = src("villa");
const stair = interior.slice(
  interior.indexOf("function stairPoint"),
  interior.indexOf("}", interior.indexOf("function stairPoint")) + 1,
);
const setup = new Function(
  "T",
  "crew",
  "agentStatus",
  "projectBy",
  "gait",
  "const V=T.Vector3,pi=Math.PI;" +
    stair +
    villa.slice(
      villa.indexOf("function route("),
      villa.indexOf("let demoStart"),
    ) +
    ";return animate",
);
function run(fps, stagger) {
  const crew = [-3.56, -1.44, 1.32, 3.38].map((x, i) => {
    let idle = new T.Vector3(x, 0, [1.28, 1.69, 1.52, 1.29][i]);
    return {
      i,
      a: i,
      root: { position: idle.clone(), rotation: { y: 0 } },
      idle,
      path: [],
      dest: "idle",
    };
  });
  let goals = [],
    min = Infinity;
  const animate = setup(
    T,
    crew,
    (i) => ({ state: "demo", project: goals[i] }),
    (x) => x,
    () => {},
  );
  function tick(seconds) {
    for (let n = 0; n < seconds * fps; n++) {
      for (let a of crew) animate(a, n / fps, 1 / fps);
      for (let a of crew)
        for (let b of crew)
          if (a.i < b.i)
            min = Math.min(min, a.root.position.distanceTo(b.root.position));
    }
  }
  if (stagger) {
    goals = ["kleos"];
    tick(4);
    goals[1] = "clareza";
    tick(9);
    goals[0] = null;
    tick(40);
  }
  let cases = stagger
    ? [
        ["kleos", null, "clareza", null],
        [null, "kleos", null, "clareza"],
        ["kleos", null, "clareza", null],
        ["clareza", null, "kleos", null],
      ]
    : [
        ["kleos", "clareza", "kleos", "clareza"],
        Array(4).fill("executive"),
        [],
      ];
  for (let test of cases) {
    goals = test;
    tick(stagger ? 65 : test.length ? 39 : 36);
    for (let v of crew) {
      assert.equal(v.path.length, 0);
      assert.equal(v.dest, goals[v.i] || "idle");
    }
  }
  assert.ok(min >= 0.79, "collision " + min);
  console.log({ fps, stagger, min });
}
for (let fps of [30, 60, 90, 120]) {
  run(fps, false);
  run(fps, true);
}
