// Entrega os arquivos enviados (/editor/... e /inspiracao/...) a partir do Blob, na mesma origem do site
// (evita bloqueio de CORS em fontes e em leitura de quadros de vídeo) e com suporte a Range (vídeo/áudio).
import { Readable } from "node:stream";
import { caminhoSeguro, urlDe } from "./_lib/blob.mjs";
import { barrarSeManutencao } from "./_lib/manutencao.mjs";

export default async function handler(req, res) {
  if (barrarSeManutencao(res)) return;
  const p = caminhoSeguro(String(req.query.p ?? ""));
  if (!p) return res.status(404).json({ erro: "Não encontrado." });
  try {
    const r = await fetch(urlDe(p), { headers: req.headers.range ? { Range: req.headers.range } : {} });
    if (!r.ok && r.status !== 206) return res.status(404).json({ erro: "Não encontrado." });
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag"]) {
      const v = r.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(r.status);
    Readable.fromWeb(r.body).pipe(res);
  } catch (e) {
    res.status(502).json({ erro: e.message });
  }
}
