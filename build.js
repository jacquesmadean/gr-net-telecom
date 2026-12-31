// Gera uma página independente e o script para colar no editor do Google.
const fs = require("node:fs");
const ler = nome => fs.readFileSync(__dirname + "/" + nome, "utf8");
const destino = __dirname + "/dist/";
fs.mkdirSync(destino, {recursive: true});
let html = ler("index.html");
for (const arquivo of ["cadastro.js", "app.js"]) {
  const tag = '<script src="' + arquivo + '"></script>';
  if (!html.includes(tag)) throw new Error("Referência ausente para " + arquivo);
  html = html.replace(tag, () => "<script>\n" + ler(arquivo) + "\n</script>");
}
fs.writeFileSync(destino + "index.html", html);
fs.writeFileSync(destino + "Code.gs", ler("cadastro.js") + "\n" + ler("apps-script/Code.gs"));
