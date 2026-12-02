import { exigir } from "./_lib/auth.mjs";
import { listar } from "./_lib/blob.mjs";

const IMG = /\.(png|jpe?g|webp)$/i, AUD = /\.(mp3|wav|m4a)$/i, FNT = /\.(ttf|otf|woff2?)$/i;

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  try {
    const nomes = (await listar("editor/")).map((b) => b.pathname);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ imagens: nomes.filter((n) => IMG.test(n)), audios: nomes.filter((n) => AUD.test(n)), fontes: nomes.filter((n) => FNT.test(n)) });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
