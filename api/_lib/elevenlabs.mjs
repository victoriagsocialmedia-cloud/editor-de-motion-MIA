// ElevenLabs no servidor: a chave fica na variável ELEVENLABS_API_KEY e nunca vai para o navegador.
import { alinhar, palavrasDoAlinhamento } from "../../editor/voz.mjs";
import { guardar, slug } from "./blob.mjs";

const API = "https://api.elevenlabs.io/v1";
export { alinhar };

export const temChave = () => !!process.env.ELEVENLABS_API_KEY?.trim();

export async function chamar(rota, init = {}) {
  const chave = process.env.ELEVENLABS_API_KEY?.trim();
  if (!chave) throw new Error("A chave do ElevenLabs ainda não foi cadastrada no servidor (variável ELEVENLABS_API_KEY na Vercel).");
  const r = await fetch(`${API}${rota}`, { ...init, headers: { "xi-api-key": chave, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(110000) });
  if (!r.ok) {
    let detalhe = "";
    try { const j = await r.json(); detalhe = j.detail?.message ?? j.detail?.status ?? JSON.stringify(j.detail ?? j).slice(0, 200); } catch { /* sem corpo */ }
    if (r.status === 401) throw new Error("O ElevenLabs recusou a chave (401). Confira a chave cadastrada na Vercel.");
    if (r.status === 402 || /quota|credit/i.test(detalhe)) throw new Error(`Créditos insuficientes no ElevenLabs. ${detalhe}`);
    throw new Error(`ElevenLabs respondeu ${r.status}. ${detalhe}`);
  }
  return r;
}

export async function vozesDaConta() {
  const j = await (await chamar("/voices")).json();
  return (j.voices ?? []).map((v) => ({ id: v.voice_id, nome: v.name, descricao: [v.labels?.gender, v.labels?.accent, v.category].filter(Boolean).join(", ") }));
}

/** gera o MP3 (salvo no Blob) e o tempo de cada palavra */
export async function gerar({ texto, voz, modelo, nome }) {
  if (!texto?.trim()) throw new Error("O roteiro está vazio.");
  if (texto.length > 5000) throw new Error("Texto longo demais para uma geração (máximo 5.000 caracteres).");
  const r = await chamar(`/text-to-speech/${encodeURIComponent(voz)}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: texto, model_id: modelo, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
  });
  const j = await r.json();
  const caminho = `editor/voz/${slug(nome)}_${Date.now()}.mp3`;
  await guardar(caminho, Buffer.from(j.audio_base64, "base64"), "audio/mpeg");
  return { narracao: caminho, palavras: palavrasDoAlinhamento(j.alignment ?? j.normalized_alignment) };
}

export async function transcrever(audio, nome) {
  const form = new FormData();
  form.append("model_id", "scribe_v1");
  form.append("file", new Blob([audio]), nome);
  const j = await (await chamar("/speech-to-text", { method: "POST", body: form })).json();
  return (j.words ?? []).filter((w) => (w.type ?? "word") === "word").map((w) => ({ text: w.text, start: w.start, end: w.end }));
}
