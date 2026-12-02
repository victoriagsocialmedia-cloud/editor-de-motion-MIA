/** Lista de efeitos sonoros do projeto, com os mesmos tempos da animação. Formato do sfx_sintetizar.py. */
import { ANTECEDENCIA, FPS, Projeto, montar } from "./Video";

type Ev = { quadro: number; som: string; dur: number; db: number; nome: string; tom?: number };

const TRANS: Record<string, { som: string; quadros: number; db: number } | null> = {
  queda: { som: "queda", quadros: 17, db: -13 },
  whip: { som: "whip", quadros: 18, db: -12 },
  zoom: { som: "zoom", quadros: 17, db: -12 },
  circulo: { som: "succao", quadros: 7, db: -14 },
  corte: null,
};

export const eventosSfx = (proj: Projeto) => {
  const { cenas, narrado } = montar(proj);
  const fr = (s: number) => Math.round(s * FPS);
  const ev: Ev[] = [];
  const add = (quadro: number, som: string, quadros: number, db: number, nome: string, tom?: number) =>
    ev.push({ quadro: Math.max(0, quadro), som, dur: quadros / FPS, db, nome, ...(tom === undefined ? {} : { tom }) });
  // sem narração os efeitos ficam sozinhos: um pouco mais baixos para não cansar
  const ajuste = narrado ? 0 : -2;
  cenas.forEach((c, i) => {
    const ini = fr(c.start);
    const todas = [...c.kickerWords, ...c.titleWords];
    const alvo = todas.find((w) => w.mark);
    const destaque = fr((alvo ?? todas[todas.length - 1]).at);
    const nome = `cena ${i + 1}`;
    if (c.imagem && (c.modelo === "editorial" || c.modelo === "gancho")) add(ini + 3, "pop", 6, -15 + ajuste, `${nome}: imagem entra`);
    if (c.imagem && c.modelo === "escuro") add(ini, "brilho", 18, -20 + ajuste, `${nome}: brilho`);
    if (alvo) {
      if (c.modelo === "gancho") add(destaque, "impacto", 14, -10 + ajuste, `${nome}: destaque`);
      if (c.modelo === "agencia") add(destaque, "batida", 10, -10 + ajuste, `${nome}: destaque`, i % 4);
      if (c.modelo === "editorial") add(destaque + 4, "risco", 10, -17 + ajuste, `${nome}: marca-texto`);
      if (c.modelo === "escuro") add(destaque, "acerto", 14, -16 + ajuste, `${nome}: destaque`);
    }
    if (c.modelo === "explicacao") add(destaque, "enchimento", 26, -15 + ajuste, `${nome}: anéis se formam`);
    if (c.modelo === "papel") add(destaque, "pincelada", 8, -15 + ajuste, `${nome}: pincelada`);
    if (c.modelo === "saas") { add(ini + 4, "pop", 6, -15 + ajuste, `${nome}: cartão entra`); add(destaque + 4, "acerto", 14, -16 + ajuste, `${nome}: cartão marcado`); }
    if (c.modelo === "cinema") add(destaque, "impacto", 14, -11 + ajuste, `${nome}: destaque`);
    const t = i < cenas.length - 1 ? TRANS[c.transicao] : null;
    if (t) {
      const corte = fr(c.end);
      add(corte - ANTECEDENCIA[c.transicao], t.som, t.quadros, t.db + ajuste, `${nome}: transição ${c.transicao}`);
      if (c.transicao === "circulo") add(corte, "grave", 18, -12 + ajuste, `${nome}: impacto no preto`);
    }
  });
  ev.sort((a, b) => a.quadro - b.quadro);
  return { duracao: cenas.length ? cenas[cenas.length - 1].end : 1, fps: FPS, eventos: ev };
};
