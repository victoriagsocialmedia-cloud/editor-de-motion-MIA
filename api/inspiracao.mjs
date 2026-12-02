// Inspiração por link: acha o vídeo público, guarda no Blob e devolve o caminho (a análise roda no navegador).
import path from "node:path";
import { exigir } from "./_lib/auth.mjs";
import { guardar, slug } from "./_lib/blob.mjs";

const NAVEGADOR = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36" };

/** bloqueia endereços internos (SSRF) */
const publico = (u) => {
  const h = u.hostname.toLowerCase();
  return /^https?:$/.test(u.protocol) && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(h) && !h.endsWith(".internal") && h.includes(".");
};

async function acharVideo(link) {
  const url = new URL(link);
  if (!publico(url)) throw new Error("Use um link público que comece com http ou https.");
  if (/\.(mp4|mov|webm)$/i.test(url.pathname)) return { video: url.href, titulo: path.basename(url.pathname) };
  const r = await fetch(url, { headers: NAVEGADOR, redirect: "follow", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`A página respondeu ${r.status}.`);
  if (/\/login/.test(r.url)) throw new Error("O site pediu login. Baixe o vídeo e use “enviar um vídeo do computador”.");
  const html = await r.text();
  const titulo = (/<meta[^>]+property="og:title"[^>]+content="([^"]*)"/i.exec(html) ?? /<title[^>]*>([^<]*)</i.exec(html))?.[1]?.trim() ?? url.hostname;
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      if (j["@type"] === "VideoObject" && j.contentUrl && /\.mp4/.test(j.contentUrl)) return { video: j.contentUrl, titulo: j.name ?? titulo };
    } catch { /* bloco inválido: ignora */ }
  }
  const og = /<meta[^>]+property="og:video(?::secure_url)?"[^>]+content="([^"]+\.mp4[^"]*)"/i.exec(html)?.[1];
  if (og) return { video: og, titulo };
  throw new Error("Não achei um vídeo público nesse link. Baixe o vídeo e use “enviar um vídeo do computador”.");
}

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  try {
    const link = String(req.body?.link ?? "").trim();
    const { video, titulo } = await acharVideo(link);
    if (!publico(new URL(video))) throw new Error("Endereço de vídeo não permitido.");
    const r = await fetch(video, { headers: NAVEGADOR, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`Não consegui baixar o vídeo (${r.status}).`);
    const dados = Buffer.from(await r.arrayBuffer());
    if (dados.length > 150e6) throw new Error("Vídeo grande demais (acima de 150 MB).");
    const caminho = `inspiracao/${Date.now().toString(36)}/${slug(titulo).slice(0, 30)}.mp4`;
    await guardar(caminho, dados, "video/mp4");
    res.status(200).json({ link, titulo, video: `/${caminho}` });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
