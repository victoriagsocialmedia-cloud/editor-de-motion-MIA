// Sincronização pela transcrição do ElevenLabs. (A sincronização "pelas pausas" roda no navegador.)
import path from "node:path";
import { exigir } from "./_lib/auth.mjs";
import { baixar, caminhoSeguro } from "./_lib/blob.mjs";
import { alinhar, transcrever } from "./_lib/elevenlabs.mjs";

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  try {
    const { audio, palavras } = req.body ?? {};
    const caminho = caminhoSeguro(audio);
    if (!caminho) return res.status(400).json({ erro: "Escolha um áudio enviado pelo editor." });
    const dados = Buffer.from(await (await baixar(caminho)).arrayBuffer());
    const ouvidas = await transcrever(dados, path.basename(caminho));
    const t = alinhar(palavras, ouvidas);
    res.status(200).json({ tempos: { starts: t.starts, audioEnd: t.audioEnd }, iguais: t.iguais, total: t.total, modo: "elevenlabs" });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
