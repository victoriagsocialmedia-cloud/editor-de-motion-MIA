import { exigir } from "../_lib/auth.mjs";
import { listar } from "../_lib/blob.mjs";

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  res.setHeader("Cache-Control", "no-store");
  try {
    const projetos = (await listar("projetos/")).map((b) => b.pathname.slice(9, -5)).filter(Boolean).sort();
    res.status(200).json({ projetos });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
