// Acesso por senha única. A senha fica só na variável de ambiente EDITOR_SENHA (painel da Vercel).
// Sem a variável, ninguém entra (falha fechada). O cookie é assinado e não guarda a senha.
import crypto from "node:crypto";
import { barrarSeManutencao, emManutencao } from "./manutencao.mjs";

const COOKIE = "mia_sessao";
const DURACAO_S = 60 * 60 * 24 * 14; // 14 dias

const chave = () => {
  const senha = process.env.EDITOR_SENHA;
  return senha ? crypto.createHash("sha256").update(`mia-editor:${senha}`).digest() : null;
};
const assinar = (exp) => crypto.createHmac("sha256", chave()).update(String(exp)).digest("hex");
const igual = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const lerCookie = (req) => {
  for (const parte of String(req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === COOKIE) return v.join("=");
  }
  return null;
};

export const configurado = () => !!chave();

export const autenticado = (req) => {
  if (emManutencao() || !chave()) return false;
  const [exp, assinatura] = String(lerCookie(req) ?? "").split(".");
  if (!exp || !assinatura || Number(exp) < Date.now() / 1000) return false;
  return igual(assinatura, assinar(exp));
};

/** responde 401 e devolve false quando não há sessão válida */
export const exigir = (req, res) => {
  if (barrarSeManutencao(res)) return false;
  if (autenticado(req)) return true;
  res.status(401).json({ erro: "Entre com a senha para usar o editor." });
  return false;
};

export const entrar = (res, senha) => {
  const exp = Math.floor(Date.now() / 1000) + DURACAO_S;
  res.setHeader("Set-Cookie", `${COOKIE}=${exp}.${assinar(exp)}; Path=/; Max-Age=${DURACAO_S}; HttpOnly; Secure; SameSite=Strict`);
};

export const sair = (res) => res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`);

export const senhaCorreta = (tentativa) => !!process.env.EDITOR_SENHA && igual(String(tentativa ?? ""), process.env.EDITOR_SENHA);
