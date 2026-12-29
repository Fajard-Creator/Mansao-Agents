// Usage: node tools/pack.cjs <materials> <directory containing three@0.160.0 and esbuild>
const fs = require("node:fs"),
  path = require("node:path");
const dir = path.resolve(process.argv[2]),
  base = path.resolve(process.argv[3]);
const esbuild = require(path.join(base, "esbuild"));
const T = require(path.join(base, "three/build/three.cjs"));
const files = {};
for (const key of [
  "coast.png",
  "lounge.hdr",
  "sofa_03.gltf",
  "potted_plant_04.gltf",
  "potted_plant_02.gltf",
  "modern_arm_chair_01.gltf",
  "mid_century_lounge_chair.gltf",
  "fern_02.gltf",
  "sofa_02.gltf",
  "dining_chair_02.gltf",
  ...["tile", "walnut", "stone", "cliff", "leather"].flatMap((key) => [
    key + "Diffuse.jpg",
    key + "nor_gl.jpg",
  ]),
]) {
  const bytes = fs.readFileSync(path.join(dir, key));
  files[key] = key.endsWith(".gltf")
    ? JSON.parse(bytes)
    : "data:" +
      (key.endsWith(".hdr")
        ? "application/octet-stream"
        : key.endsWith(".png")
          ? "image/png"
          : "image/jpeg") +
      ";base64," +
      bytes.toString("base64");
}
files.land = require(path.join(dir, "../land.json")).features.map((f) =>
  f.geometry.coordinates[0].map((a) => a.map((k) => +k.toFixed(3))),
);
fs.writeFileSync(
  "materials.js",
  "window.ultronAssets=" + JSON.stringify(files) + ";\n",
);
esbuild.build({
  stdin: {
    contents: [
      "loaders/GLTFLoader",
      "loaders/RGBELoader",
      "objects/Reflector",
      "geometries/RoundedBoxGeometry",
      "utils/BufferGeometryUtils",
    ]
      .map((p) => "export * from 'three/examples/jsm/" + p + ".js';")
      .join("\n"),
    resolveDir: process.cwd(),
  },
  nodePaths: [base],
  globalName: "VillaKit",
  outfile: "addons.js",
  minify: true,
  bundle: true,
  plugins: [
    {
      name: "three",
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({
          path: "three",
          namespace: "global",
        }));
        b.onLoad({ filter: /.*/, namespace: "global" }, () => ({
          contents:
            "export const {" + Object.keys(T).join(",") + "}=window.THREE;",
        }));
      },
    },
  ],
});
