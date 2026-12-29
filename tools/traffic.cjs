const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  T = require("../three.min.js");
const src = (name) =>
  fs.readFileSync(
    require("node:path").resolve(__dirname, "..", name + ".js"),
    "utf8",
  );
const villa = src("villa"),
  android = src("android");
const wing = (x, z, yaw) => {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  return g;
};
const setup = new Function(
  "T",
  "crew",
  "agentStatus",
  "projectBy",
  "gait",
  "lab",
  "studio",
  "top",
  "const V=T.Vector3,pi=Math.PI,commander={path:[]};" +
    android.slice(
      android.indexOf("function follow("),
      android.indexOf("// ULTRON works seated at the command table."),
    ) +
    villa.slice(
      villa.indexOf("function route("),
      villa.indexOf("let demoStart"),
    ) +
    ";return animate",
);
function run(fps, stagger) {
  const crew = [-3.56, -1.44, 1.32, 3.38].map((x, i) => {
    let idle = new T.Vector3(x, 0, [11.6, 11.8, 11.8, 11.6][i]);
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
    (x) => x && { room: x === "kleos" ? "lab" : "studio" },
    () => {},
    wing(-12, -2, 0.32),
    wing(12, 0, -0.24),
    wing(0, -10, 0),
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
