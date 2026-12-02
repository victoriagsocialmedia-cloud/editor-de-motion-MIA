// Salvar e abrir projetos (JSON no Blob).
import { exigir } from "../_lib/auth.mjs";
import { baixar, guardar, slug } from "../_lib/blob.mjs";

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  res.setHeader("Cache-Control", "no-store");
  const arquivo = `projetos/${slug(req.query.nome)}.json`;
  try {
    if (req.method === "POST") {
      await guardar(arquivo, JSON.stringify(req.body, null, 1), "application/json");
      return res.status(200).json({ ok: true });
    }
    const r = await baixar(arquivo);
    res.status(200).json(await r.json());
  } catch (e) {
    res.status(e.message.startsWith("Arquivo não") ? 404 : 500).json({ erro: e.message });
  }
}
