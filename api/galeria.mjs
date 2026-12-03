// Galeria: lista os vídeos já renderizados (pasta renders/ do Blob), do mais novo ao mais antigo.
import { exigir } from "./_lib/auth.mjs";
import { listar } from "./_lib/blob.mjs";

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  res.setHeader("Cache-Control", "no-store");
  try {
    const blobs = await listar("renders/");
    const videos = blobs
      .filter((b) => /\.mp4$/i.test(b.pathname))
      .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
      .slice(0, 100)
      .map((b) => ({
        nome: b.pathname.replace(/^renders\//, "").replace(/^EDITOR_/, "").replace(/_\d{10,}\.mp4$/i, "").replace(/\.mp4$/i, "").replace(/_/g, " "),
        url: b.url,
        data: b.uploadedAt,
        tamanho: b.size,
      }));
    res.status(200).json({ videos });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
