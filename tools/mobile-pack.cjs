// Offline build from the full asset bundle. Three.js still loads standard glTF.
const fs = require("node:fs"),
  { chromium } = require("playwright-core");
const { MeshoptSimplifier: opt } = require("meshoptimizer");
const src = fs.readFileSync("materials.js", "utf8");
const data = JSON.parse(src.slice(src.indexOf("=") + 1, src.lastIndexOf(";")));
function reduceMesh(scene) {
  const input = Buffer.from(scene.buffers[0].uri.split(",")[1], "base64");
  const chunks = [];
  let offset = 0;
  function read(i) {
    const a = scene.accessors[i],
      v = scene.bufferViews[a.bufferView];
    const ctor = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ];
    if (v.byteStride || a.byteOffset) throw Error("Unsupported layout");
    return new ctor(
      input.buffer,
      input.byteOffset + (v.byteOffset || 0),
      v.byteLength / ctor.BYTES_PER_ELEMENT,
    );
  }
  function store(i, bytes, count) {
    const a = scene.accessors[i],
      v = scene.bufferViews[a.bufferView];
    a.count = count;
    v.byteOffset = offset;
    v.byteLength = bytes.byteLength;
    chunks.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    const pad = (4 - (v.byteLength % 4)) % 4;
    chunks.push(Buffer.alloc(pad));
    offset += v.byteLength + pad;
  }
  for (const m of scene.meshes)
    for (const p of m.primitives) {
      const indices = new Uint32Array(read(p.indices)),
        pos = read(p.attributes.POSITION);
      const count = Math.max(48, Math.floor(indices.length * 0.036) * 3);
      const [tri] = opt.simplify(indices, pos, 3, count, 0.046);
      const [remap, n] = opt.compactMesh(tri);
      for (const i of Object.values(p.attributes)) {
        const arr = read(i),
          stride = arr.length / scene.accessors[i].count;
        const a = new arr.constructor(n * stride);
        for (let j = 0; j < remap.length; j++)
          if (remap[j] < n)
            a.set(
              arr.subarray(j * stride, j * stride + stride),
              remap[j] * stride,
            );
        store(i, a, n);
      }
      const index = scene.accessors[p.indices];
      index.componentType = 5123;
      delete index.max;
      delete index.min;
      store(p.indices, new Uint16Array(tri), tri.length);
    }
  scene.buffers[0] = {
    byteLength: offset,
    uri:
      "data:application/octet-stream;base64," +
      Buffer.concat(chunks).toString("base64"),
  };
}
(async () => {
  await opt.ready;
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    const compress = (uri, size) =>
      p.evaluate(
        async ([uri, size]) => {
          const img = new Image();
          img.src = uri;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = Math.min(size, img.width);
          canvas.height = Math.round((img.height * canvas.width) / img.width);
          canvas
            .getContext("2d")
            .drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/webp", 0.78);
        },
        [uri, size],
      );
    for (const [key, value] of Object.entries(data)) {
      if (
        key === "sofa_03.gltf" ||
        key.endsWith("nor_gl.jpg") ||
        key === "lounge.hdr"
      ) {
        delete data[key];
        continue;
      }
      if (key.endsWith("gltf")) {
        reduceMesh(value);
        for (const img of value.images) {
          img.uri = await compress(img.uri, 256);
          img.mimeType = "image/webp";
        }
        console.log(key, value.buffers[0].byteLength);
      } else if (key !== "land")
        data[key] = await compress(value, key === "coast.png" ? 1440 : 384);
    }
    fs.writeFileSync(
      "mobile.js",
      "window.ultronAssets=" + JSON.stringify(data) + ";\n",
    );
    console.log(fs.statSync("mobile.js").size);
  } finally {
    await b.close();
  }
})();
