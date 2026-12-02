// Voz e sincronização: ElevenLabs (com a chave da própria pessoa) e alinhamento local por pausas.
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const API = "https://api.elevenlabs.io/v1";

/** vozes brasileiras sugeridas (da biblioteca pública do ElevenLabs) */
export const VOZES_SUGERIDAS = [
  { id: "MZxV5lN3cv7hi1376O0m", nome: "Ana Dias", descricao: "feminina, séria e clara (usada nos testes)" },
  { id: "33B4UnXyTNbgLmdEDh5P", nome: "Keren", descricao: "feminina jovem, animada" },
  { id: "oi8rgjIfLgJRsQ6rbZh3", nome: "Amanda Kelly", descricao: "feminina jovem, suave" },
  { id: "IKpiSijWzlhOL6uX83EH", nome: "Will (institucional)", descricao: "masculina jovem, profissional" },
  { id: "Qrdut83w0Cr152Yb4Xn3", nome: "Paulo Radames", descricao: "masculina grave, informativa" },
  { id: "bJrNspxJVFovUxNBQ0wh", nome: "Marcelo Costa", descricao: "masculina, meia-idade, comercial" },
];

export const MODELOS_VOZ = [
  { id: "eleven_multilingual_v2", nome: "Multilingual v2 (mais natural)", custoPorCaractere: 1 },
  { id: "eleven_turbo_v2_5", nome: "Turbo v2.5 (mais rápido e barato)", custoPorCaractere: 0.5 },
];

export function criarVoz({ raiz, publicDir }) {
  const arquivoChave = path.join(raiz, "editor", "config.local.json");

  const lerChave = () => {
    if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
    try { return JSON.parse(fs.readFileSync(arquivoChave, "utf-8")).elevenlabs?.trim() || null; } catch { return null; }
  };
  const salvarChave = async (chave) => {
    const limpa = String(chave ?? "").trim();
    if (!limpa) return fsp.rm(arquivoChave, { force: true });
    await fsp.writeFile(arquivoChave, JSON.stringify({ elevenlabs: limpa }), { mode: 0o600 });
  };

  const chamar = async (rota, init = {}) => {
    const chave = lerChave();
    if (!chave) throw new Error("Cadastre sua chave do ElevenLabs na aba Gerar voz.");
    const r = await fetch(`${API}${rota}`, { ...init, headers: { "xi-api-key": chave, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(180000) });
    if (!r.ok) {
      let detalhe = "";
      try { const j = await r.json(); detalhe = j.detail?.message ?? j.detail?.status ?? JSON.stringify(j.detail ?? j).slice(0, 200); } catch { /* sem corpo */ }
      if (r.status === 401) throw new Error("O ElevenLabs recusou a chave (401). Confira se ela está certa e ativa.");
      if (r.status === 402 || /quota|credit/i.test(detalhe)) throw new Error(`Créditos insuficientes no ElevenLabs. ${detalhe}`);
      throw new Error(`ElevenLabs respondeu ${r.status}. ${detalhe}`);
    }
    return r;
  };

  const vozesDaConta = async () => {
    const j = await (await chamar("/voices")).json();
    return (j.voices ?? []).map((v) => ({ id: v.voice_id, nome: v.name, descricao: [v.labels?.gender, v.labels?.accent, v.category].filter(Boolean).join(", ") }));
  };

  /** gera o MP3 e o tempo de cada palavra a partir do alinhamento por caractere */
  const gerar = async ({ texto, voz, modelo, nome }) => {
    if (!texto?.trim()) throw new Error("O roteiro está vazio.");
    if (texto.length > 5000) throw new Error("Texto longo demais para uma geração (máximo 5.000 caracteres).");
    const r = await chamar(`/text-to-speech/${encodeURIComponent(voz)}/with-timestamps?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: texto, model_id: modelo, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
    });
    const j = await r.json();
    const pasta = path.join(publicDir, "editor", "voz");
    fs.mkdirSync(pasta, { recursive: true });
    const arquivo = `${nome}_${Date.now()}.mp3`;
    await fsp.writeFile(path.join(pasta, arquivo), Buffer.from(j.audio_base64, "base64"));
    const a = j.alignment ?? j.normalized_alignment;
    return { narracao: `editor/voz/${arquivo}`, palavras: palavrasDoAlinhamento(a) };
  };

  /** transcreve um áudio com tempo por palavra (ElevenLabs Scribe) */
  const transcrever = async (arquivoAbs) => {
    const form = new FormData();
    form.append("model_id", "scribe_v1");
    form.append("file", new Blob([await fsp.readFile(arquivoAbs)]), path.basename(arquivoAbs));
    const j = await (await chamar("/speech-to-text", { method: "POST", body: form })).json();
    return (j.words ?? []).filter((w) => (w.type ?? "word") === "word").map((w) => ({ text: w.text, start: w.start, end: w.end }));
  };

  return { lerChave, salvarChave, vozesDaConta, gerar, transcrever };
}

/** junta caracteres em palavras: início = primeiro caractere não-espaço */
export function palavrasDoAlinhamento(a) {
  const out = [];
  let atual = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (atual) out.push(atual);
      atual = null;
    } else if (!atual) atual = { text: ch, start: a.character_start_times_seconds[i], end: a.character_end_times_seconds[i] };
    else { atual.text += ch; atual.end = a.character_end_times_seconds[i]; }
  });
  if (atual) out.push(atual);
  return out;
}

const normal = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Alinha as palavras do roteiro às palavras ouvidas (que podem ter pequenas diferenças).
 * Programação dinâmica: casa iguais, aceita trocas e pulos; palavras sem par recebem tempo interpolado.
 */
export function alinhar(roteiro, ouvidas) {
  const n = roteiro.length, m = ouvidas.length;
  const a = roteiro.map(normal), b = ouvidas.map((w) => normal(w.text));
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 0; i <= n; i++) D[i][0] = i;
  for (let j = 0; j <= m; j++) D[0][j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      D[i][j] = Math.min(D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
  const tempo = new Array(n).fill(null);
  let iguais = 0;
  for (let i = n, j = m; i > 0 && j > 0; ) {
    if (D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
      tempo[i - 1] = ouvidas[j - 1].start;
      if (a[i - 1] === b[j - 1]) iguais++;
      i--; j--;
    } else if (D[i][j] === D[i - 1][j] + 1) i--;
    else j--;
  }
  // preenche lacunas
  const fim = ouvidas.at(-1)?.end ?? 0;
  for (let i = 0; i < n; i++) {
    if (tempo[i] !== null) continue;
    let k = i;
    while (k < n && tempo[k] === null) k++;
    const antes = i > 0 ? tempo[i - 1] : 0;
    const depois = k < n ? tempo[k] : fim;
    for (let x = i; x < k; x++) tempo[x] = antes + ((depois - antes) * (x - i + 1)) / (k - i + 1);
    i = k;
  }
  for (let i = 1; i < n; i++) tempo[i] = Math.max(tempo[i], tempo[i - 1] + 0.02);
  return { starts: tempo, audioEnd: fim, iguais, total: n };
}

const rodar = (cmd, args) =>
  new Promise((ok, erro) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let log = "";
    p.stderr.on("data", (d) => (log += d));
    p.stdout.on("data", (d) => (log += d));
    p.on("error", erro);
    p.on("close", (c) => (c === 0 ? ok(log) : erro(new Error(`${cmd} falhou`))));
  });

/**
 * Sincronização aproximada, sem internet: acha os trechos com fala (pausas pelo silêncio)
 * e reparte as palavras pelo tempo de fala, proporcional ao tamanho de cada palavra.
 * Fins de cena e pontuação são puxados para a pausa mais próxima.
 */
export async function sincronizarPorPausas(arquivoAbs, roteiro, fimDeCena) {
  const log = await rodar("ffmpeg", ["-hide_banner", "-i", arquivoAbs, "-af", "silencedetect=n=-35dB:d=0.18", "-f", "null", "-"]);
  const dur = Number(/Duration: (\d+):(\d+):([\d.]+)/.exec(log)?.slice(1).reduce((t, v, i) => t + Number(v) * [3600, 60, 1][i], 0) ?? 0);
  const inicios = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const fins = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const silencios = inicios.map((s, i) => [s, fins[i] ?? dur]);
  // trechos com fala
  const fala = [];
  let t = 0;
  for (const [s, e] of silencios) { if (s - t > 0.05) fala.push([t, s]); t = e; }
  if (dur - t > 0.05) fala.push([t, dur]);
  if (!fala.length) throw new Error("Não encontrei fala nesse áudio.");
  const n = roteiro.length;
  const pesos = roteiro.map((w) => w.replace(/[^\p{L}\p{N}]/gu, "").length + 2);

  /** reparte as palavras [i0, i1) pelo tempo de fala entre t0 e t1 */
  const repartir = (i0, i1, t0, t1, out) => {
    const trechos = fala.map(([s, e]) => [Math.max(s, t0), Math.min(e, t1)]).filter(([s, e]) => e > s);
    const total = trechos.reduce((a, [s, e]) => a + (e - s), 0) || t1 - t0;
    const lista = trechos.length ? trechos : [[t0, t1]];
    const soma = pesos.slice(i0, i1).reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    for (let i = i0; i < i1; i++) {
      let x = (acc / soma) * total;
      let t = lista.at(-1)[1];
      for (const [s, e] of lista) { if (x <= e - s) { t = s + x; break; } x -= e - s; }
      out[i] = t;
      acc += pesos[i];
    }
  };

  // 1) estimativa inicial, sem âncoras
  const est = new Array(n);
  repartir(0, n, fala[0][0], fala.at(-1)[1], est);

  // 2) a palavra que segue um fim de frase ou de cena vai para a pausa mais próxima (se houver uma perto)
  const starts = est.slice();
  const pausas = silencios.filter(([s, e]) => e - s >= 0.18).map(([, e]) => e);
  let ancoras = 0;
  for (let i = 1; i < n; i++) {
    if (!(fimDeCena[i - 1] || /[.!?…,;:]$/.test(roteiro[i - 1]))) continue;
    const perto = pausas.reduce((best, pz) => (Math.abs(pz - est[i]) < Math.abs(best - est[i]) ? pz : best), Infinity);
    if (Math.abs(perto - est[i]) < 0.9) { starts[i] = perto; if (fimDeCena[i - 1]) ancoras++; }
  }
  for (let i = 1; i < n; i++) starts[i] = Math.max(starts[i], starts[i - 1] + 0.05);
  return { starts, audioEnd: fala.at(-1)[1], trechos: fala.length, ancoras, cenas: fimDeCena.filter(Boolean).length };
}
