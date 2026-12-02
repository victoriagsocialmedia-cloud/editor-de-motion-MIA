// Editor de motion: servidor local (só neste computador). Uso: node editor/server.mjs
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { MODELOS_VOZ, VOZES_SUGERIDAS, alinhar, criarVoz, sincronizarPorPausas } from "./voz.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(RAIZ, "public");
const OUT = path.join(RAIZ, "out");
const PROJETOS = path.join(RAIZ, "projetos");
const APP = path.join(RAIZ, "editor", "app");
const DIST = path.join(RAIZ, "editor", "dist");
const FERRAMENTAS = path.join(RAIZ, "editor", "ferramentas");
const PYTHON = [path.join(RAIZ, "..", "ferramentas", "venv", "Scripts", "python.exe"), path.join(RAIZ, "..", "ferramentas", "venv", "bin", "python")].find((p) => fs.existsSync(p));
const PORTA = Number(process.env.PORTA || 3210);
const IMAGENS = [".png", ".jpg", ".jpeg", ".webp"];
const AUDIOS = [".mp3", ".wav", ".m4a"];
const FONTES = [".ttf", ".otf", ".woff", ".woff2"];
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff", ".woff2": "font/woff2" };

for (const d of [OUT, PROJETOS, DIST, path.join(RAIZ, "..", "referencias", "inspiracao")]) fs.mkdirSync(d, { recursive: true });
const voz = criarVoz({ raiz: RAIZ, publicDir: PUBLIC });

/** caminho dentro de `base`, ou null se tentar sair dela */
const dentro = (base, rel) => {
  const alvo = path.resolve(base, "." + path.sep + rel);
  return alvo === base || alvo.startsWith(base + path.sep) ? alvo : null;
};
const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").replace(/^[._]+/, "").slice(0, 60) || "projeto";

const responder = (res, codigo, dados) => {
  res.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(dados));
};
const corpo = (req, limite) =>
  new Promise((ok, erro) => {
    const partes = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > limite) { erro(new Error("Arquivo grande demais.")); req.destroy(); }
      else partes.push(c);
    });
    req.on("end", () => ok(Buffer.concat(partes)));
    req.on("error", erro);
  });

const servirArquivo = (res, arquivo, req) => {
  if (!arquivo || !fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) return responder(res, 404, { erro: "Não encontrado." });
  const tam = fs.statSync(arquivo).size;
  const tipo = TIPOS[path.extname(arquivo).toLowerCase()] ?? "application/octet-stream";
  const faixa = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
  if (faixa) {
    const ini = faixa[1] ? Number(faixa[1]) : 0;
    const fim = faixa[2] ? Math.min(Number(faixa[2]), tam - 1) : tam - 1;
    res.writeHead(206, { "Content-Type": tipo, "Content-Range": `bytes ${ini}-${fim}/${tam}`, "Accept-Ranges": "bytes", "Content-Length": fim - ini + 1 });
    return fs.createReadStream(arquivo, { start: ini, end: fim }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": tipo, "Content-Length": tam, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
  fs.createReadStream(arquivo).pipe(res);
};

const listar = (dir, base = dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listar(p, base) : [path.relative(base, p).split(path.sep).join("/")];
  });

const rodar = (cmd, args) =>
  new Promise((ok, erro) => {
    const p = spawn(cmd, args, { cwd: RAIZ, windowsHide: true });
    let log = "";
    p.stdout.on("data", (d) => (log += d));
    p.stderr.on("data", (d) => (log += d));
    p.on("error", erro);
    p.on("close", (c) => (c === 0 ? ok(log) : erro(new Error(`${path.basename(cmd)} falhou: ${log.slice(-400)}`))));
  });

/* ---------- interface ---------- */

const compilarApp = () =>
  esbuild.build({
    entryPoints: [path.join(APP, "main.tsx")],
    bundle: true,
    outfile: path.join(DIST, "app.js"),
    jsx: "automatic",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "error",
  });

/* ---------- render ---------- */

let status = { ativo: false, fase: "", progresso: 0 };

async function renderizar(projeto, eventos) {
  const nome = slug(projeto.nome);
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "editor-"));
  const bruto = path.join(tmp, "bruto.mp4");
  const saida = `EDITOR_${nome}.mp4`;
  const final = path.join(OUT, saida);
  const narracao = projeto.narracao ? dentro(PUBLIC, projeto.narracao) : null;
  if (projeto.narracao && (!narracao || !fs.existsSync(narracao))) throw new Error("Arquivo de narração não encontrado.");
  const comEfeitos = !!eventos?.eventos?.length && !!PYTHON;
  if (eventos?.eventos?.length && !PYTHON) status.aviso = "Python do projeto não encontrado: o vídeo saiu sem efeitos sonoros.";

  status.fase = "Preparando o projeto...";
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, "src", "index.ts"), publicDir: PUBLIC, onProgress: (p) => (status.progresso = (p / 100) * 0.15) });

  status.fase = "Renderizando os quadros...";
  const composition = await selectComposition({ serveUrl, id: "Editor", inputProps: projeto });
  await renderMedia({
    composition, serveUrl, codec: "h264", outputLocation: bruto, inputProps: projeto, scale: 1.5,
    muted: comEfeitos || !narracao, chromiumOptions: { gl: "angle" },
    onProgress: ({ progress }) => (status.progresso = 0.15 + progress * 0.7),
  });

  if (comEfeitos) {
    status.fase = "Criando os efeitos sonoros...";
    status.progresso = 0.88;
    const json = path.join(tmp, "eventos.json");
    const wav = path.join(tmp, "efeitos.wav");
    await fsp.writeFile(json, JSON.stringify(eventos));
    await rodar(PYTHON, ["-I", path.join(FERRAMENTAS, "sfx_sintetizar.py"), json, wav]);
    status.fase = "Mixando o áudio...";
    status.progresso = 0.94;
    const log = await rodar(PYTHON, ["-I", path.join(FERRAMENTAS, "sfx_mixar.py"), narracao ?? "-", wav, json, bruto, final, path.join(tmp, "mix")]);
    if (/encobertos pela voz: \[/.test(log)) status.aviso = "Alguns efeitos podem ficar escondidos pela voz.";
    await fsp.copyFile(wav, path.join(OUT, `EDITOR_${nome}_efeitos.wav`));
  } else if (narracao) {
    status.fase = "Ajustando o volume...";
    status.progresso = 0.92;
    await rodar("ffmpeg", ["-v", "error", "-y", "-i", bruto, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", final]);
  } else {
    await fsp.copyFile(bruto, final);
  }
  await fsp.rm(tmp, { recursive: true, force: true });
  return saida;
}

/* ---------- inspiração ---------- */

const INSPIRACAO = path.join(RAIZ, "..", "referencias", "inspiracao");
const NAVEGADOR = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36" };

/** encontra o endereço do vídeo em uma página pública (Pinterest, ou qualquer página com og:video) */
async function acharVideo(link) {
  const url = new URL(link);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Use um link que comece com http ou https.");
  if (/\.(mp4|mov|webm)$/i.test(url.pathname)) return { video: url.href, titulo: path.basename(url.pathname) };
  const r = await fetch(url, { headers: NAVEGADOR, redirect: "follow", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`A página respondeu ${r.status}.`);
  if (/\/login/.test(r.url)) throw new Error("O site pediu login. Baixe o vídeo e use “Enviar vídeo”.");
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
  throw new Error("Não achei um vídeo público nesse link. Baixe o vídeo e use “Enviar vídeo”.");
}

async function analisarInspiracao(arquivo, pasta, extra) {
  const py = PYTHON ?? "python";
  await rodar(py, ["-I", path.join(FERRAMENTAS, "analisar_video.py"), arquivo, pasta, "--fps-folha", "2"]);
  const resumo = JSON.parse(await fsp.readFile(path.join(pasta, "resumo.json"), "utf-8"));
  const d = Object.values(resumo)[0];
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const escuro = lum(d.dominantes[0].cor) < 0.35;
  const destaques = d.destaques.filter((c) => c.porcento >= 0.05);
  const cortesPorSegundo = d.cortes_s.length / d.duracao;
  const modelo = escuro ? "escuro" : destaques[0]?.porcento > 8 ? "agencia" : cortesPorSegundo > 0.45 ? "gancho" : "editorial";
  const id = path.basename(pasta);
  return {
    ...extra,
    folha: `/inspiracao/${id}/${d.folhas[0]}`,
    folhas: d.folhas.map((f) => `/inspiracao/${id}/${f}`),
    cores: [...destaques.map((c) => c.cor), ...d.dominantes.slice(0, 3).map((c) => c.cor)].slice(0, 5),
    destaque: destaques[0]?.cor ?? null,
    escuro,
    cortesPorSegundo: Math.round(cortesPorSegundo * 100) / 100,
    duracao: Math.round(d.duracao * 10) / 10,
    modelo,
  };
}

/* ---------- rotas ---------- */

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const rota = decodeURIComponent(url.pathname);
  try {
    if (req.method === "GET" && rota === "/") return servirArquivo(res, path.join(APP, "index.html"), req);
    if (req.method === "GET" && rota === "/app.js") {
      if (process.env.EDITOR_DEV) await compilarApp();
      return servirArquivo(res, path.join(DIST, "app.js"), req);
    }
    if (req.method === "GET" && rota.startsWith("/out/")) return servirArquivo(res, dentro(OUT, rota.slice(5)), req);

    if (rota === "/api/arquivos") {
      const todos = listar(PUBLIC);
      return responder(res, 200, {
        imagens: todos.filter((f) => IMAGENS.includes(path.extname(f).toLowerCase()) && !/(_depth|_warp)\.png$/.test(f) && !f.startsWith("referencias/")),
        fontes: todos.filter((f) => FONTES.includes(path.extname(f).toLowerCase())),
        audios: todos.filter((f) => AUDIOS.includes(path.extname(f).toLowerCase())),
      });
    }
    if (rota === "/api/projetos" && req.method === "GET") {
      return responder(res, 200, { projetos: fs.readdirSync(PROJETOS).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort() });
    }
    if (rota.startsWith("/api/projetos/")) {
      const arquivo = path.join(PROJETOS, `${slug(rota.slice(14))}.json`);
      if (req.method === "GET") return servirArquivo(res, arquivo, req);
      if (req.method === "POST") {
        const dados = JSON.parse((await corpo(req, 5e6)).toString("utf-8"));
        await fsp.writeFile(arquivo, JSON.stringify(dados, null, 1));
        return responder(res, 200, { ok: true });
      }
    }
    if (rota === "/api/enviar" && req.method === "POST") {
      const original = url.searchParams.get("nome") ?? "";
      const ext = path.extname(original).toLowerCase();
      if (![...IMAGENS, ...AUDIOS, ...FONTES].includes(ext)) return responder(res, 400, { erro: "Tipo de arquivo não aceito." });
      const dados = await corpo(req, 60e6);
      const sub = FONTES.includes(ext) ? "editor/fontes" : "editor";
      const pasta = path.join(PUBLIC, ...sub.split("/"));
      fs.mkdirSync(pasta, { recursive: true });
      const nome = `${slug(path.basename(original, ext))}${ext}`;
      await fsp.writeFile(path.join(pasta, nome), dados);
      return responder(res, 200, { caminho: `${sub}/${nome}` });
    }
    if (rota === "/api/render" && req.method === "POST") {
      if (status.ativo) return responder(res, 409, { erro: "Já existe um render em andamento." });
      const { projeto, eventos } = JSON.parse((await corpo(req, 5e6)).toString("utf-8"));
      status = { ativo: true, fase: "Começando...", progresso: 0 };
      renderizar(projeto, eventos)
        .then((saida) => (status = { ...status, ativo: false, fase: "Pronto!", progresso: 1, saida }))
        .catch((e) => (status = { ...status, ativo: false, fase: "", erro: e.message }));
      return responder(res, 200, status);
    }
    if (rota === "/api/status") return responder(res, 200, status);

    /* voz e sincronização */
    if (rota === "/api/voz/config") return responder(res, 200, { temChave: !!voz.lerChave(), vozes: VOZES_SUGERIDAS, modelos: MODELOS_VOZ });
    if (rota === "/api/voz/chave" && req.method === "POST") {
      const { chave } = JSON.parse((await corpo(req, 1e4)).toString("utf-8"));
      await voz.salvarChave(chave);
      return responder(res, 200, { temChave: !!voz.lerChave() }); // a chave nunca volta para a tela
    }
    if (rota === "/api/voz/vozes") return responder(res, 200, { vozes: await voz.vozesDaConta() });
    if (rota === "/api/voz/gerar" && req.method === "POST") {
      const { texto, palavras, vozId, modelo, nome } = JSON.parse((await corpo(req, 1e6)).toString("utf-8"));
      const g = await voz.gerar({ texto, voz: vozId, modelo, nome: slug(nome) });
      const t = alinhar(palavras, g.palavras);
      return responder(res, 200, { narracao: g.narracao, tempos: { starts: t.starts, audioEnd: t.audioEnd }, iguais: t.iguais, total: t.total });
    }
    if (rota === "/api/sincronizar" && req.method === "POST") {
      const { audio, palavras, fimDeCena, modo } = JSON.parse((await corpo(req, 1e6)).toString("utf-8"));
      const arquivo = dentro(PUBLIC, audio ?? "");
      if (!arquivo || !fs.existsSync(arquivo)) return responder(res, 400, { erro: "Escolha um áudio primeiro." });
      if (modo === "elevenlabs") {
        const ouvidas = await voz.transcrever(arquivo);
        const t = alinhar(palavras, ouvidas);
        return responder(res, 200, { tempos: { starts: t.starts, audioEnd: t.audioEnd }, iguais: t.iguais, total: t.total, modo });
      }
      const t = await sincronizarPorPausas(arquivo, palavras, fimDeCena);
      return responder(res, 200, { tempos: { starts: t.starts, audioEnd: t.audioEnd }, trechos: t.trechos, total: palavras.length, modo: "pausas" });
    }
    if (req.method === "GET" && rota.startsWith("/inspiracao/")) return servirArquivo(res, dentro(INSPIRACAO, rota.slice(12)), req);
    if (rota === "/api/inspiracao" && req.method === "POST") {
      const { link } = JSON.parse((await corpo(req, 1e5)).toString("utf-8"));
      const { video, titulo } = await acharVideo(String(link ?? "").trim());
      const r = await fetch(video, { headers: NAVEGADOR, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`Não consegui baixar o vídeo (${r.status}).`);
      const dados = Buffer.from(await r.arrayBuffer());
      if (dados.length > 150e6) throw new Error("Vídeo grande demais (acima de 150 MB).");
      const pasta = path.join(INSPIRACAO, `${Date.now()}_${slug(titulo).slice(0, 30)}`);
      fs.mkdirSync(pasta, { recursive: true });
      const arquivo = path.join(pasta, "video.mp4");
      await fsp.writeFile(arquivo, dados);
      return responder(res, 200, await analisarInspiracao(arquivo, pasta, { link, titulo, video: `/inspiracao/${path.basename(pasta)}/video.mp4` }));
    }
    if (rota === "/api/inspiracao-arquivo" && req.method === "POST") {
      const original = url.searchParams.get("nome") ?? "video.mp4";
      if (![".mp4", ".mov", ".webm"].includes(path.extname(original).toLowerCase())) return responder(res, 400, { erro: "Envie um vídeo MP4, MOV ou WEBM." });
      const pasta = path.join(INSPIRACAO, `${Date.now()}_${slug(path.basename(original, path.extname(original))).slice(0, 30)}`);
      fs.mkdirSync(pasta, { recursive: true });
      const arquivo = path.join(pasta, `video${path.extname(original).toLowerCase()}`);
      await fsp.writeFile(arquivo, await corpo(req, 300e6));
      return responder(res, 200, await analisarInspiracao(arquivo, pasta, { titulo: original, video: `/inspiracao/${path.basename(pasta)}/${path.basename(arquivo)}` }));
    }
    if (rota === "/api/abrir-pasta" && req.method === "POST") {
      spawn(process.platform === "win32" ? "explorer" : "open", [OUT], { detached: true }).unref();
      return responder(res, 200, { ok: true });
    }
    if (req.method === "GET" && rota.startsWith("/marca/")) return servirArquivo(res, dentro(path.join(APP, "marca"), rota.slice(7)), req);
    if (req.method === "GET") return servirArquivo(res, dentro(PUBLIC, rota.slice(1)), req);
    responder(res, 404, { erro: "Rota desconhecida." });
  } catch (e) {
    responder(res, 500, { erro: e.message });
  }
});

await compilarApp();
servidor.listen(PORTA, "127.0.0.1", () => console.log(`Editor aberto em http://localhost:${PORTA}  (feche esta janela para encerrar)`));
