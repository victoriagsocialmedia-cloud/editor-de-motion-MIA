// Autoriza o navegador a enviar arquivos direto para o Blob (sem passar pelo limite de tamanho da função).
import { handleUpload } from "@vercel/blob/client";
import { autenticado } from "./_lib/auth.mjs";
import { caminhoSeguro } from "./_lib/blob.mjs";

const EXT = /\.(png|jpe?g|webp|mp3|wav|m4a|ttf|otf|woff2?|mp4|mov|webm)$/i;

export default async function handler(req, res) {
  try {
    const json = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!autenticado(req)) throw new Error("Entre com a senha para enviar arquivos.");
        if (!caminhoSeguro(pathname) || !EXT.test(pathname)) throw new Error("Tipo de arquivo não aceito.");
        return { addRandomSuffix: false, allowOverwrite: true, maximumSizeInBytes: 300 * 1024 * 1024, cacheControlMaxAge: 86400 };
      },
      onUploadCompleted: async () => {},
    });
    res.status(200).json(json);
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
}
