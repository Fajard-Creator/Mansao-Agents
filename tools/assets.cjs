// Run with Node.js and curl in a separate directory.
const fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
fs.mkdirSync("materials", { recursive: true });
if (!fs.existsSync("materials/coast.png")) {
  const packed = fs.readFileSync(
    require("node:path").join(__dirname, "../materials.js"),
    "utf8",
  );
  const coast = JSON.parse(
    packed.slice(packed.indexOf("=") + 1, packed.lastIndexOf(";")),
  )["coast.png"];
  fs.writeFileSync(
    "materials/coast.png",
    Buffer.from(coast.split(",")[1], "base64"),
  );
}
fetchFile(
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson",
  "land.json",
);
function fetchFile(url, file) {
  if (fs.existsSync(file)) return;
  execFileSync("curl.exe", [
    "--retry",
    "2",
    "-A",
    "UltronVisual/1.0",
    "-fsSL",
    url,
    "-o",
    file,
  ]);
}
function source(id) {
  fetchFile("https://api.polyhaven.com/files/" + id, id + ".json");
  return JSON.parse(fs.readFileSync(id + ".json"));
}
for (let [name, id] of Object.entries({
  walnut: "black_walnut_veneer_02",
  stone: "marble_01",
  cliff: "rock_face",
  tile: "granite_tile_02",
  leather: "brown_leather",
})) {
  const d = source(id);
  for (let k of ["Diffuse", "nor_gl", "Rough"]) {
    if (!d[k]) continue;
    const file = d[k]["1k"].jpg;
    if (file) fetchFile(file.url, "materials/" + name + k + ".jpg");
  }
}
fetchFile(source("wooden_lounge").hdri["1k"].hdr.url, "materials/lounge.hdr");
for (let id of [
  "sofa_03",
  "potted_plant_02",
  "potted_plant_04",
  "modern_arm_chair_01",
  "mid_century_lounge_chair",
  "fern_02",
  "sofa_02",
  "dining_chair_02",
]) {
  try {
    let asset = source(id).gltf["1k"].gltf;
    console.log(
      id,
      Object.values(asset.include).reduce((a, b) => a + b.size, 0),
    );
    if (Object.values(asset.include).reduce((a, b) => a + b.size, 0) > 8000000)
      continue;
    fetchFile(asset.url, id + ".gltf");
    const scene = JSON.parse(fs.readFileSync(id + ".gltf"));
    for (let item of [...scene.buffers, ...scene.images]) {
      let path = id + "_" + item.uri.split("/").pop();
      fetchFile(asset.include[item.uri].url, path);
      item.uri =
        "data:" +
        (/jpg$/.test(path)
          ? "image/jpeg"
          : /png$/.test(path)
            ? "image/png"
            : "application/octet-stream") +
        ";base64," +
        fs.readFileSync(path).toString("base64");
    }
    fs.writeFileSync("materials/" + id + ".gltf", JSON.stringify(scene));
  } catch (e) {
    console.error(e.message);
  }
}
