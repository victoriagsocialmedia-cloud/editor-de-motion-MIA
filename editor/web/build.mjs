// Monta a versão web (somente prévia) em web-dist/, pronta para hospedar como site estático (Vercel).
// Uso: node editor/web/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SAIDA = path.join(RAIZ, "web-dist");
const PUBLIC = path.join(RAIZ, "public");
// só imagens; áudios, fontes enviadas e mapas de profundidade ficam de fora
const PASTAS = ["assets", "inss", "referencias"];
const IMAGEM = /\.(png|jpe?g|webp)$/i;

fs.rmSync(SAIDA, { recursive: true, force: true });
fs.mkdirSync(SAIDA, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(RAIZ, "editor", "app", "main.tsx")],
  bundle: true,
  minify: true,
  jsx: "automatic",
  outfile: path.join(SAIDA, "app.js"),
  define: { "process.env.NODE_ENV": '"production"', __WEB__: "true" },
  logLevel: "error",
});
fs.copyFileSync(path.join(RAIZ, "editor", "app", "index.html"), path.join(SAIDA, "index.html"));
fs.copyFileSync(path.join(RAIZ, "editor", "app", "manifest.webmanifest"), path.join(SAIDA, "manifest.webmanifest"));
// identidade visual da marca (logos e fontes)
fs.cpSync(path.join(RAIZ, "editor", "app", "marca"), path.join(SAIDA, "marca"), { recursive: true });

const imagens = [];
for (const pasta of PASTAS) {
  const dir = path.join(PUBLIC, pasta);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!IMAGEM.test(f)) continue;
    fs.mkdirSync(path.join(SAIDA, pasta), { recursive: true });
    fs.copyFileSync(path.join(dir, f), path.join(SAIDA, pasta, f));
    if (pasta !== "referencias") imagens.push(`${pasta}/${f}`);
  }
}
fs.writeFileSync(path.join(SAIDA, "arquivos.json"), JSON.stringify({ imagens, audios: [], fontes: [] }));
fs.writeFileSync(path.join(SAIDA, "vercel.json"), JSON.stringify({ cleanUrls: true, headers: [{ source: "/(.*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] }, null, 1));

const total = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? total(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`web-dist pronto: ${imagens.length} imagens, ${(total(SAIDA) / 1e6).toFixed(1)} MB`);
