// Roda no build da Vercel: prepara o ambiente de render (Remotion + navegador + pacote do projeto) e guarda como snapshot.
// Se falhar, o site continua funcionando; só o botão de renderizar avisa que o pacote não foi preparado.
import { execSync } from "node:child_process";
import { put } from "@vercel/blob";
import { addBundleToSandbox, createSandbox } from "@remotion/vercel";

const id = process.env.VERCEL_DEPLOYMENT_ID;
if (!process.env.VERCEL || !id) {
  console.log("[snapshot] fora da Vercel: ignorado.");
  process.exit(0);
}
try {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN ausente: ligue o Blob ao projeto.");
  console.log("[snapshot] empacotando o projeto Remotion...");
  execSync("node_modules/.bin/remotion bundle src/index.ts --out-dir=.remotion-bundle", { stdio: "inherit" });
  const sandbox = await createSandbox({ onProgress: ({ progress, message }) => console.log(`[snapshot] ${message} (${Math.round(progress * 100)}%)`) });
  await sandbox.mkDir("remotion-bundle"); // o pacote cria as subpastas, mas não esta pasta raiz
  await addBundleToSandbox({ sandbox, bundleDir: ".remotion-bundle" });
  const { snapshotId } = await sandbox.snapshot({ expiration: 0 });
  await put(`snapshot-cache/${id}.json`, JSON.stringify({ snapshotId }), { access: "public", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
  console.log(`[snapshot] pronto: ${snapshotId}`);
} catch (e) {
  console.warn(`[snapshot] NÃO preparado (o render na web não vai funcionar nesta versão): ${e.message}`);
}
process.exit(0);
