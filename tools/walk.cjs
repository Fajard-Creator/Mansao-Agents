// ULTRON's walk between the workshop and the chair, alone and with the crew in the hall.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  T = require("../three.min.js");
const src = (name) =>
  fs.readFileSync(path.resolve(__dirname, "..", name + ".js"), "utf8");
const villa = src("villa"),
  android = src("android");
const wing = (x, z, yaw) => {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  return g;
};
const V = T.Vector3;
const curve = android.match(/new T\.CatmullRomCurve3\(\s*\[\s*design\.spot,[\s\S]*?getSpacedPoints\(\d+\)/)[0];
const follow = android.slice(
  android.indexOf("function follow("),
  android.indexOf("// ULTRON works seated at the command table."),
);
const build = new Function(
  "T", "crew", "architecture", "agentStatus", "projectBy", "gait", "lab", "studio", "top",
  "const V=T.Vector3,pi=Math.PI;" +
    follow +
    villa.slice(villa.indexOf("const commander ="), villa.indexOf("let demoStart")) +
    ";return { animate, dispatch, follow }",
);
function run(fps, plan) {
  const spot = new V(10.7, 0, 10.9);
  const stops = new Function("T", "V", "design", "return " + curve)(T, V, { spot });
  const commander = {
    i: 0, sit: 0, dest: "idle", path: [], elapsed: 0, idle: spot, stops,
    root: { position: spot.clone(), rotation: { y: 0 } },
  };
  const crew = [-3.56, -1.44, 1.32, 3.38].map((x, i) => {
    const idle = new V(x, 0, [11.6, 11.8, 11.8, 11.6][i]);
    return { i, a: i, idle, path: [], dest: "idle", root: { position: idle.clone(), rotation: { y: 0 } } };
  });
  let goals = [], called = false, min = Infinity, jump = 0, time = 0;
  const { animate, dispatch, follow } = build(
    T, crew, { commander }, (i) => ({ state: "demo", project: goals[i] }),
    (x) => x && { room: x === "kleos" ? "lab" : "studio" }, () => {},
    wing(-12, -2, 0.32), wing(12, 0, -0.24), wing(0, -10, 0),
  );
  const arrivals = [];
  function tick(seconds) {
    for (let n = 0; n < seconds * fps; n++) {
      time += 1 / fps;
      for (const a of crew) animate(a, time, 1 / fps);
      dispatch(called);
      const before = commander.root.position.clone(), walking = commander.path.length;
      if (walking) follow(commander, 1 / fps);
      if (walking && !commander.path.length) arrivals.push([commander.dest, +time.toFixed(1)]);
      jump = Math.max(jump, before.distanceTo(commander.root.position) * fps);
      for (const a of crew) min = Math.min(min, a.root.position.distanceTo(commander.root.position));
    }
  }
  for (const [seconds, on, targets] of plan) {
    called = on;
    if (targets) goals = targets;
    tick(seconds);
  }
  const end = called ? stops.at(-1) : spot;
  assert.equal(commander.path.length, 0);
  assert.ok(commander.root.position.distanceTo(end) < 0.001, "did not arrive");
  assert.ok(jump < 2, "jump " + jump);
  assert.ok(min > 0.95, "collision " + min);
  console.log({ fps, min: +min.toFixed(2), arrivals });
}
const all = (id) => Array(4).fill(id);
for (const fps of [17, 30, 60, 120]) {
  run(fps, [[15, true], [15, false], [15, true]]);
  // Called back halfway, in both directions.
  run(fps, [[4, true], [3, false], [2, true], [20, true], [3, false], [20, true]]);
  // Everybody leaves at once and crosses the hall.
  run(fps, [[45, true, ["clareza", "kleos", "clareza", "kleos"]], [50, false, []]]);
  run(fps, [[3, true], [45, true, all("executive")], [2, false, []], [50, false]]);
  run(fps, [[5, false, ["clareza", "clareza", "kleos", "kleos"]], [45, true], [5, true, []], [50, false]]);
}
