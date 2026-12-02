import { renderMediaOnVercel } from "@remotion/vercel";
import { exigir } from "./_lib/auth.mjs";
import { slug } from "./_lib/blob.mjs";
import { abrirSandbox, arquivosDoProjeto, levarArquivos } from "./_lib/render.mjs";

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ erro: "Use POST." });
  let sandbox;
  try {
    const { projeto } = req.body ?? {};
    if (!projeto?.cenas?.length) return res.status(400).json({ erro: "Não há cenas para renderizar." });
    sandbox = await abrirSandbox();
    await levarArquivos(sandbox, arquivosDoProjeto(projeto));
    const { sandboxId, cmdId } = await renderMediaOnVercel({
      sandbox,
      compositionId: "Editor",
      inputProps: projeto,
      codec: "h264",
      scale: 1.5,
      muted: !projeto.narracao,
      detached: true,
      timeoutInMilliseconds: 120000,
      vercelBlob: { blobToken: process.env.BLOB_READ_WRITE_TOKEN, access: "public", blobPath: `renders/EDITOR_${slug(projeto.nome)}_${Date.now()}.mp4` },
    });
    res.status(200).json({ ativo: true, fase: "Começando...", progresso: 0, sandboxId, cmdId });
  } catch (e) {
    await sandbox?.stop().catch(() => undefined);
    res.status(500).json({ erro: `Não consegui iniciar o render: ${e.message}` });
  }
}
