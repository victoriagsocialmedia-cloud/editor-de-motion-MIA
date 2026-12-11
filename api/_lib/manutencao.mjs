// Janela de manutenção: o site fica fora do ar nesse período e volta sozinho no fim, sem novo deploy.
// Horário de Brasília (-03:00). Datas: começa 18/12/2026 às 00:00 e volta 06/01/2027 às 00:00.
// Para antecipar ou cancelar sem mexer no código: variável MANUTENCAO na Vercel = "on" (ligada) ou "off" (desligada).
const INICIO = Date.parse("2026-12-18T00:00:00-03:00");
const FIM = Date.parse("2027-01-06T00:00:00-03:00");
export const VOLTA_EM = "06/01";

export const emManutencao = (agora = Date.now()) => {
  const forca = String(process.env.MANUTENCAO ?? "").toLowerCase();
  if (forca === "on") return true;
  if (forca === "off") return false;
  return agora >= INICIO && agora < FIM;
};

/** responde 503 com aviso e devolve true quando o site está em manutenção */
export const barrarSeManutencao = (res) => {
  if (!emManutencao()) return false;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Retry-After", "86400");
  res.status(503).json({ manutencao: true, volta: VOLTA_EM, erro: `O editor está em manutenção e volta no dia ${VOLTA_EM}.` });
  return true;
};
