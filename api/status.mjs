import { getRenderProgress } from "@remotion/vercel";
import { Sandbox } from "@vercel/sandbox";
import { exigir } from "./_lib/auth.mjs";

const FASES = {
  starting: "Começando...",
  "opening-browser": "Abrindo o navegador de render...",
  "selecting-composition": "Preparando o vídeo...",
  "render-progress": "Renderizando os quadros...",
  uploading: "Guardando o vídeo...",
};

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  res.setHeader("Cache-Control", "no-store");
  const { sandboxId, cmdId } = req.query;
  if (!sandboxId || !cmdId) return res.status(200).json({ ativo: false, fase: "", progresso: 0 });
  try {
    const p = await getRenderProgress({ sandboxId, cmdId });
    if (p.stage === "done" || p.stage === "error" || p.stage === "expired") {
      await Sandbox.get({ sandboxId }).then((s) => s.stop()).catch(() => undefined);
    }
    if (p.stage === "done") return res.status(200).json({ ativo: false, fase: "Pronto!", progresso: 1, saida: p.url });
    if (p.stage === "error") return res.status(200).json({ ativo: false, fase: "", progresso: 0, erro: p.message });
    if (p.stage === "expired") return res.status(200).json({ ativo: false, fase: "", progresso: 0, erro: "O render expirou. Tente de novo." });
    const progresso = p.stage === "render-progress" ? 0.1 + 0.8 * (p.progress?.progress ?? 0) : p.stage === "uploading" ? 0.95 : 0.05;
    res.status(200).json({ ativo: true, fase: FASES[p.stage] ?? "Renderizando...", progresso });
  } catch (e) {
    res.status(200).json({ ativo: true, fase: "Renderizando...", progresso: 0.1, aviso: `Atualizando o progresso: ${e.message}` });
  }
}
