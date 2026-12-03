// Gera uma imagem (objeto recortado, fundo transparente) que combina com a frase da cena e com o estilo da referência.
// Precisa da chave OPENAI_API_KEY nas variáveis da Vercel. Cada imagem gerada gasta créditos da conta de quem criou a chave.
import { randomUUID } from "node:crypto";
import { exigir } from "./_lib/auth.mjs";
import { guardar, slug } from "./_lib/blob.mjs";

/** como cada modelo de cena "enxerga" o objeto: ajuda a imagem a casar com a referência */
const ESTILOS = {
  gancho: "photorealistic cutout object, soft studio light, high contrast, slightly glossy",
  minimal: "minimal elegant 3D object in white and warm gold tones, soft shadow",
  kinetic: "photorealistic kitchen-like or everyday object cutout, crisp, neutral background removed",
  lancamento: "glossy 3D app-style icon in dark green and lime accents, soft glow",
  interface: "clean 3D rounded app icon in blue and green, glossy plastic look",
  showcase: "bold mixed-media object, playful 3D render with strong colour, slight tilt",
  colagem: "high contrast black and white cutout photo, cut-paper collage feel",
  cursor: "monochrome grey 3D capsule-like object, matte, soft studio light",
  objetos: "premium 3D rendered object in teal and gold on a neutral light grey scene, soft contact shadow",
  amarelo: "high contrast black and white archival photo cutout, torn paper collage feel",
  arquivo: "vintage black and white archival photograph cutout, grainy",
  editorial: "premium soft 3D rendered desk object in off-white and periwinkle blue, soft shadow",
  escuro: "glowing 3D mascot-like object with warm orange rim light on dark background removed",
  papel: "black and white cutout photo with paper texture feel",
  saas: "friendly 3D app icon in mint green, soft shadow",
  cinema: "dramatic black and white photo cutout, high contrast",
  explicacao: "simple monochrome object, grey tones",
  agencia: "flat bold vector object, single colour",
};

export default async function handler(req, res) {
  if (!exigir(req, res)) return;
  const chave = process.env.OPENAI_API_KEY;
  if (!chave) return res.status(501).json({ erro: "A geração de imagem ainda não foi ligada: falta a chave OPENAI_API_KEY na Vercel." });
  try {
    const texto = String(req.body?.texto ?? "").replace(/[*|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
    if (!texto) return res.status(400).json({ erro: "A cena está sem texto." });
    const estilo = ESTILOS[String(req.body?.modelo ?? "")] ?? ESTILOS.editorial;
    const cor = /^#[0-9a-f]{6}$/i.test(req.body?.destaque ?? "") ? req.body.destaque : null;
    const prompt =
      `One single hero object that visually represents the idea of this Brazilian Portuguese sentence: "${texto}". ` +
      `Pick a literal visual metaphor (for example time → hourglass, money → briefcase of cash, filter → lock, document → folder). ` +
      `Centered, fully visible, transparent background, no text, no letters, no numbers, no logos, no people faces, no watermark. ` +
      `Style: ${estilo}.` + (cor ? ` Use ${cor} as the accent colour.` : "");

    const r = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
      body: JSON.stringify({ model: process.env.IMAGEM_MODELO || "gpt-image-1", prompt, size: "1024x1024", background: "transparent", output_format: "png", quality: "medium", n: 1 }),
      signal: AbortSignal.timeout(110000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ erro: j?.error?.message ?? `O serviço de imagem respondeu ${r.status}.` });
    const b64 = j?.data?.[0]?.b64_json;
    if (!b64) return res.status(502).json({ erro: "O serviço de imagem não devolveu a imagem." });
    const caminho = `editor/gerado/${randomUUID().slice(0, 8)}/${slug(texto).slice(0, 30)}.png`;
    await guardar(caminho, Buffer.from(b64, "base64"), "image/png");
    res.status(200).json({ caminho });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
}
