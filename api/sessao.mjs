import { autenticado, configurado, entrar, sair, senhaCorreta } from "./_lib/auth.mjs";
import { barrarSeManutencao } from "./_lib/manutencao.mjs";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "DELETE" && barrarSeManutencao(res)) return;
  if (req.method === "DELETE") { sair(res); return res.status(200).json({ ok: true }); }
  if (req.method === "POST") {
    if (!configurado()) return res.status(503).json({ erro: "A senha do editor ainda não foi definida no painel da Vercel (variável EDITOR_SENHA)." });
    if (!senhaCorreta(req.body?.senha)) {
      await new Promise((ok) => setTimeout(ok, 800)); // desacelera tentativas
      return res.status(401).json({ erro: "Senha incorreta." });
    }
    entrar(res);
    return res.status(200).json({ ok: true });
  }
  if (autenticado(req)) return res.status(200).json({ ok: true });
  return res.status(401).json({ erro: "Sem sessão.", configurado: configurado() });
}
