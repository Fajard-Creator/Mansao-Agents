// Marca em index.html a versão de cada arquivo da página (?v=) e a versão geral.
// Uso: node tools/versao.cjs          grava
//      node tools/versao.cjs --check  só confere, sai com erro se estiver velha
const fs = require("fs"),
  path = require("path"),
  crypto = require("crypto");
const root = path.join(__dirname, ".."),
  page = path.join(root, "index.html");
const hash = (data) =>
  crypto.createHash("sha256").update(data).digest("hex").slice(0, 10);
const before = fs.readFileSync(page, "utf8");
let after = before.replace(
  /"((?:[\w-]+\/)*[\w.-]+\.(?:js|css))(?:\?v=\w+)?"/g,
  // Normalised line endings give the same version on Windows and Linux.
  (_, name) =>
    `"${name}?v=${hash(fs.readFileSync(path.join(root, name), "latin1").replace(/\r\n/g, "\n"))}"`,
);
const mark = /(<meta name="build" content=")\w*/;
if (!mark.test(after)) throw Error("index.html sem a marca build");
after = after.replace(
  mark,
  "$1" + hash(after.replace(mark, "$1").replace(/\r\n/g, "\n")),
);
if (after === before) console.log("OK: versão em dia");
else if (process.argv.includes("--check")) {
  console.error("Versão desatualizada. Execute node tools/versao.cjs");
  process.exit(1);
} else {
  fs.writeFileSync(page, after);
  console.log("Versão gravada");
}
