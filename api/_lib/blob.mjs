// Armazenamento (Vercel Blob): arquivos enviados, projetos, vozes geradas, vídeos prontos.
import { list, put } from "@vercel/blob";

const token = () => process.env.BLOB_READ_WRITE_TOKEN;

/** endereço público da loja, deduzido do token (vercel_blob_rw_<idDaLoja>_...) */
export const baseUrl = () => {
  const id = /^vercel_blob_rw_([^_]+)_/.exec(token() ?? "")?.[1];
  if (!id) throw new Error("O armazenamento (Blob) não está ligado a este projeto.");
  return `https://${id.toLowerCase()}.public.blob.vercel-storage.com`;
};

export const urlDe = (caminho) => `${baseUrl()}/${caminho.split("/").map(encodeURIComponent).join("/")}`;

export const guardar = (caminho, conteudo, contentType) =>
  put(caminho, conteudo, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType, token: token(), cacheControlMaxAge: 60 });

export async function listar(prefixo) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: prefixo, limit: 1000, cursor, token: token() });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

export const baixar = async (caminho) => {
  const r = await fetch(`${urlDe(caminho)}?t=${Date.now()}`);
  if (!r.ok) throw new Error(`Arquivo não encontrado (${caminho}).`);
  return r;
};

export const slug = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").replace(/^[._]+/, "").slice(0, 60) || "projeto";

/** só aceita caminhos de envio da pessoa, sem tentar sair da pasta */
export const caminhoSeguro = (p) => (/^(editor|inspiracao)\/[\w./-]+$/.test(p ?? "") && !p.includes("..") ? p : null);
