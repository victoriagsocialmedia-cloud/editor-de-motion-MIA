import { MODELOS_VOZ, VOZES_SUGERIDAS } from "../../editor/voz.mjs";
import { exigir } from "../_lib/auth.mjs";
import { gerarImagem } from "../_lib/imagem.mjs";
import { alinhar, gerar, temChave, vozesDaConta } from "../_lib/elevenlabs.mjs";

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  res.setHeader("Cache-Control", "no-store");
  try {
    const acao = req.query.acao;
    if (acao === "config") return res.status(200).json({ temChave: temChave(), vozes: VOZES_SUGERIDAS, modelos: MODELOS_VOZ, servidor: true });
    if (acao === "vozes") return res.status(200).json({ vozes: await vozesDaConta() });
    if (acao === "gerar" && req.method === "POST") {
      const { texto, palavras, vozId, modelo, nome } = req.body ?? {};
      const g = await gerar({ texto, voz: vozId, modelo, nome });
      const t = alinhar(palavras, g.palavras);
      return res.status(200).json({ narracao: g.narracao, tempos: { starts: t.starts, audioEnd: t.audioEnd }, iguais: t.iguais, total: t.total });
    }
    if (acao === "imagem" && req.method === "POST") return gerarImagem(req, res);
    res.status(404).json({ erro: "Rota desconhecida." });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
