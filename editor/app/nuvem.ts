// Versão hospedada (Vercel): envio de arquivos, pausas do áudio e análise de vídeo feitos no navegador.
import { upload } from "@vercel/blob/client";
// @ts-ignore: módulo .mjs compartilhado com o servidor local
import { repartirPelasPausas } from "../pausas.mjs";

export const nomeSeguro = (nome: string) => nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").replace(/^[._]+/, "").slice(-60) || "arquivo";

/** envia direto para o armazenamento; devolve o caminho usado no projeto (ex.: editor/ab12/foto.png) */
export async function enviarParaNuvem(arquivo: File, pasta: "editor" | "editor/fontes" | "inspiracao", nome = arquivo.name): Promise<string> {
  const caminho = `${pasta}/${crypto.randomUUID().slice(0, 8)}/${nomeSeguro(nome)}`;
  await upload(caminho, arquivo, { access: "public", handleUploadUrl: "/api/blob-upload", multipart: arquivo.size > 20e6 });
  return caminho;
}

/** trechos de silêncio de um áudio (equivale ao silencedetect do ffmpeg: -35 dB, 0,18 s) */
export async function silenciosDoAudio(dados: ArrayBuffer): Promise<{ silencios: [number, number][]; duracao: number }> {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(dados.slice(0));
    const x = buf.getChannelData(0);
    const janela = Math.max(1, Math.round(buf.sampleRate * 0.01));
    const limite = 10 ** (-35 / 20);
    const silencios: [number, number][] = [];
    let inicio: number | null = null;
    const n = Math.floor(x.length / janela);
    for (let w = 0; w < n; w++) {
      let soma = 0;
      for (let i = w * janela; i < (w + 1) * janela; i++) soma += x[i] * x[i];
      const mudo = Math.sqrt(soma / janela) < limite;
      const t = (w * janela) / buf.sampleRate;
      if (mudo && inicio === null) inicio = t;
      if (!mudo && inicio !== null) { if (t - inicio >= 0.18) silencios.push([inicio, t]); inicio = null; }
    }
    if (inicio !== null && buf.duration - inicio >= 0.18) silencios.push([inicio, buf.duration]);
    return { silencios, duracao: buf.duration };
  } finally {
    ctx.close().catch(() => undefined);
  }
}

export async function sincronizarPelasPausas(urlAudio: string, palavras: string[], fimDeCena: boolean[]) {
  const r = await fetch(urlAudio);
  if (!r.ok) throw new Error("Não consegui abrir o áudio.");
  const { silencios, duracao } = await silenciosDoAudio(await r.arrayBuffer());
  const t = repartirPelasPausas(silencios, duracao, palavras, fimDeCena);
  return { tempos: { starts: t.starts, audioEnd: t.audioEnd }, trechos: t.trechos, total: palavras.length, modo: "pausas" };
}

/* ---------- análise de vídeo de inspiração (cores, cortes e quadros) ---------- */

type Modelo = "editorial" | "escuro" | "papel" | "saas" | "cinema" | "gancho" | "agencia";
const esperar = (alvo: HTMLVideoElement, evento: string) => new Promise<void>((ok, erro) => {
  const f = () => { alvo.removeEventListener(evento, f); alvo.removeEventListener("error", e); ok(); };
  const e = () => { alvo.removeEventListener(evento, f); alvo.removeEventListener("error", e); erro(new Error("Não consegui ler esse vídeo. Use MP4 (H.264) ou WEBM.")); };
  alvo.addEventListener(evento, f, { once: true });
  alvo.addEventListener("error", e, { once: true });
});
const hex = (n: number) => "#" + [n >> 16, (n >> 8) & 255, n & 255].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
const hsv = (r: number, g: number, b: number) => {
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, d = mx - mn;
  let h = 0;
  if (d) {
    const rr = r / 255, gg = g / 255, bb = b / 255;
    h = mx === rr ? ((gg - bb) / d) % 6 : mx === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4;
    h = (h / 6 + 1) % 1;
  }
  return [h, mx ? d / mx : 0, mx];
};

export async function analisarVideo(
  fonte: File | string,
  extra: { titulo?: string; link?: string },
  enviarFolha: (blob: Blob, nome: string) => Promise<string>,
  progresso: (msg: string) => void,
) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  let objeto: string | null = null;
  if (typeof fonte === "string") { video.crossOrigin = "anonymous"; video.src = fonte; } else { objeto = URL.createObjectURL(fonte); video.src = objeto; }
  try {
    await esperar(video, "loadedmetadata");
    const dur = video.duration;
    if (!isFinite(dur) || dur <= 0) throw new Error("Não consegui medir a duração do vídeo.");
    if (dur > 180) throw new Error("Vídeo longo demais para analisar (máximo 3 minutos).");
    const vertical = video.videoHeight >= video.videoWidth;
    const tw = vertical ? 200 : 356;
    const th = Math.round((tw * video.videoHeight) / video.videoWidth / 2) * 2;

    const mov = document.createElement("canvas"); mov.width = 36; mov.height = 64;
    const cor = document.createElement("canvas"); cor.width = 90; cor.height = 160;
    const mc = mov.getContext("2d", { willReadFrequently: true })!;
    const cc = cor.getContext("2d", { willReadFrequently: true })!;
    const passo = 0.1;
    const amostras = Math.min(Math.floor(dur / passo), 1200);
    const dt = dur / Math.max(1, amostras);

    const dif: number[] = [0];
    let anterior: Uint8ClampedArray | null = null;
    const pixels = new Map<number, number>();
    const miniaturas: { img: HTMLCanvasElement; t: number }[] = [];
    let proximaMiniatura = 0;
    const cadaCor = Math.max(1, Math.round(0.333 / dt));

    for (let k = 0; k < amostras; k++) {
      const t = Math.min(dur - 0.05, k * dt);
      video.currentTime = t;
      await esperar(video, "seeked");
      if (k % 5 === 0) progresso(`Analisando o vídeo... ${Math.round((k / amostras) * 100)}%`);
      mc.drawImage(video, 0, 0, 36, 64);
      let dados: ImageData;
      try { dados = mc.getImageData(0, 0, 36, 64); } catch { throw new Error("O navegador bloqueou a leitura desse vídeo (origem externa). Baixe o vídeo e envie o arquivo."); }
      const g = new Uint8ClampedArray(36 * 64);
      for (let i = 0; i < g.length; i++) g[i] = 0.299 * dados.data[i * 4] + 0.587 * dados.data[i * 4 + 1] + 0.114 * dados.data[i * 4 + 2];
      if (anterior) { let s = 0; for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - anterior[i]); dif.push(s / g.length); }
      anterior = g;

      if (k % cadaCor === 0) {
        cc.drawImage(video, 0, 0, 90, 160);
        const d = cc.getImageData(0, 0, 90, 160).data;
        for (let i = 0; i < d.length; i += 4) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; pixels.set(c, (pixels.get(c) ?? 0) + 1); }
      }
      if (t >= proximaMiniatura && miniaturas.length < 240) {
        const c = document.createElement("canvas"); c.width = tw; c.height = th;
        const x = c.getContext("2d")!;
        x.drawImage(video, 0, 0, tw, th);
        const m = Math.floor(t / 60), s = (t % 60).toFixed(1).padStart(4, "0");
        x.fillStyle = "rgba(0,0,0,.75)"; x.fillRect(0, 0, 58, 18);
        x.fillStyle = "#ffe14d"; x.font = "12px sans-serif"; x.fillText(`${m}:${s}`, 4, 13);
        miniaturas.push({ img: c, t });
        proximaMiniatura = t + 0.5;
      }
    }

    // cortes duros: salto de diferença bem acima dos vizinhos
    const cortes: number[] = [];
    for (let i = 1; i < dif.length; i++) {
      const viz = [...dif.slice(Math.max(1, i - 6), i), ...dif.slice(i + 1, i + 7)].sort((a, b) => a - b);
      const mediana = viz.length ? viz[Math.floor(viz.length / 2)] : 0;
      if (dif[i] > 18 && dif[i] > 3 * mediana + 6 && (!cortes.length || (i - cortes[cortes.length - 1]) * dt > 0.4)) cortes.push(i);
    }
    const cortesS = cortes.map((i) => i * dt);

    // cores dominantes e de destaque
    const total = [...pixels.values()].reduce((a, b) => a + b, 0) || 1;
    const dominantes = new Map<number, Map<number, number>>(), destaquesMap = new Map<number, Map<number, number>>();
    for (const [c, n] of pixels) {
      const r = c >> 16, g = (c >> 8) & 255, b = c & 255;
      const kd = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      (dominantes.get(kd) ?? dominantes.set(kd, new Map()).get(kd)!).set(c, n);
      const [h, s, v] = hsv(r, g, b);
      if (s > 0.55 && v > 0.45) { const kh = Math.floor(h * 18); (destaquesMap.get(kh) ?? destaquesMap.set(kh, new Map()).get(kh)!).set(c, n); }
    }
    const media = (grupo: Map<number, number>) => {
      const top = [...grupo].sort((a, b) => b[1] - a[1]).slice(0, 12);
      const tot = top.reduce((a, [, n]) => a + n, 0);
      const ch = [16, 8, 0].map((sh) => Math.round(top.reduce((a, [c, n]) => a + ((c >> sh) & 255) * n, 0) / tot));
      return hex((ch[0] << 16) | (ch[1] << 8) | ch[2]);
    };
    const topo = (m: Map<number, Map<number, number>>, k: number) =>
      [...m.values()].sort((a, b) => [...b.values()].reduce((x, y) => x + y, 0) - [...a.values()].reduce((x, y) => x + y, 0)).slice(0, k)
        .map((g) => ({ cor: media(g), porcento: (100 * [...g.values()].reduce((x, y) => x + y, 0)) / total }));
    const dom = topo(dominantes, 8), dest = topo(destaquesMap, 4).filter((c) => c.porcento >= 0.05);

    // folhas de quadros (8 x 4 por folha)
    progresso("Montando a folha de quadros...");
    const folhas: string[] = [];
    const id = Date.now().toString(36);
    for (let i = 0; i < miniaturas.length; i += 32) {
      const lote = miniaturas.slice(i, i + 32);
      const folha = document.createElement("canvas");
      folha.width = 8 * (tw + 4) + 4; folha.height = Math.ceil(lote.length / 8) * (th + 4) + 4;
      const fx = folha.getContext("2d")!;
      fx.fillStyle = "#ff00ff"; fx.fillRect(0, 0, folha.width, folha.height);
      lote.forEach((m, j) => fx.drawImage(m.img, 4 + (j % 8) * (tw + 4), 4 + Math.floor(j / 8) * (th + 4)));
      const blob: Blob = await new Promise((ok, erro) => folha.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao montar a folha."))), "image/jpeg", 0.8));
      folhas.push(await enviarFolha(blob, `${id}_folha_${String(i / 32 + 1).padStart(2, "0")}.jpg`));
    }

    const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    const escuro = lum(dom[0]?.cor ?? "#ffffff") < 0.35;
    const cortesPorSegundo = cortesS.length / dur;
    const modelo: Modelo = escuro ? "escuro" : (dest[0]?.porcento ?? 0) > 8 ? "agencia" : cortesPorSegundo > 0.45 ? "gancho" : "editorial";
    return {
      ...extra,
      folha: folhas[0],
      folhas,
      cores: [...dest.map((c) => c.cor), ...dom.slice(0, 3).map((c) => c.cor)].slice(0, 5),
      destaque: dest[0]?.cor ?? null,
      escuro,
      cortesPorSegundo: Math.round(cortesPorSegundo * 100) / 100,
      duracao: Math.round(dur * 10) / 10,
      modelo,
    };
  } finally {
    if (objeto) URL.revokeObjectURL(objeto);
  }
}
