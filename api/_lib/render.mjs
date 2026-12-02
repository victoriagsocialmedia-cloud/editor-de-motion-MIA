// Render na Vercel Sandbox: o pacote do Remotion é preparado no build (snapshot) e reaberto a cada render.
import { Sandbox } from "@vercel/sandbox";
import { baixar, urlDe } from "./blob.mjs";

export const PASTA_PUBLICA = "/vercel/sandbox/remotion-bundle/public";
export const chaveSnapshot = (id) => `snapshot-cache/${id}.json`;

export async function abrirSandbox() {
  const id = process.env.VERCEL_DEPLOYMENT_ID;
  let snapshotId;
  try {
    snapshotId = (await (await baixar(chaveSnapshot(id))).json()).snapshotId;
  } catch {
    throw new Error("O pacote de render desta versão ainda não foi preparado. Faça um novo deploy e tente de novo.");
  }
  return Sandbox.create({ source: { type: "snapshot", snapshotId }, timeout: 10 * 60 * 1000, resources: { vcpus: 4 } });
}

/** arquivos enviados que o projeto usa (editor/...), para levar ao ambiente de render */
export function arquivosDoProjeto(projeto) {
  const achados = new Set();
  const andar = (v) => {
    if (typeof v === "string") { if (/^editor\/[\w./-]+\.\w+$/.test(v) && !v.includes("..")) achados.add(v); }
    else if (Array.isArray(v)) v.forEach(andar);
    else if (v && typeof v === "object") Object.values(v).forEach(andar);
  };
  andar(projeto);
  return [...achados];
}

export async function levarArquivos(sandbox, caminhos) {
  const arquivos = [];
  let total = 0;
  for (const p of caminhos) {
    const r = await fetch(urlDe(p));
    if (!r.ok) throw new Error(`Não achei o arquivo "${p}" no armazenamento.`);
    const conteudo = Buffer.from(await r.arrayBuffer());
    total += conteudo.length;
    if (total > 120e6) throw new Error("Arquivos demais para um render (mais de 120 MB).");
    arquivos.push({ path: `${PASTA_PUBLICA}/${p}`, content: conteudo });
  }
  if (arquivos.length) {
    const pastas = [...new Set(arquivos.map((a) => a.path.slice(0, a.path.lastIndexOf("/"))))];
    await sandbox.runCommand({ cmd: "mkdir", args: ["-p", ...pastas] });
    await sandbox.writeFiles(arquivos);
  }
}
