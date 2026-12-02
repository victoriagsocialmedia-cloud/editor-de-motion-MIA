// Lista de efeitos calculada com as MESMAS regras de tempo da animação (src/estilos).
// uso: node sfx/deixas.mts saida.json   (rodar a partir da pasta recriacoes)
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// o Node exige a extensão no import; copiamos os dados para uma pasta temporária
const tmp = mkdtempSync(join(tmpdir(), "deixas-"));
for (const nome of ["sincronia", "roteiro", "narracao"]) {
  writeFileSync(join(tmp, `${nome}.mts`), readFileSync(`src/estilos/${nome}.ts`, "utf-8"));
}
const { buildScenes } = await import(pathToFileURL(join(tmp, "sincronia.mts")).href);
const { ROTEIRO } = await import(pathToFileURL(join(tmp, "roteiro.mts")).href);
const { NARRACAO } = await import(pathToFileURL(join(tmp, "narracao.mts")).href);

const FPS = 30;
const fr = (s: number) => Math.round(s * FPS);
const cenas = buildScenes(ROTEIRO, NARRACAO.starts, NARRACAO.audioEnd, 2);
const deixa = (i: number, palavra: string) => {
  const w = [...cenas[i].kickerWords, ...cenas[i].titleWords].find((x: any) => x.text === palavra.replace(/^[*]/, ""));
  if (!w) throw new Error(`deixa não encontrada: ${palavra}`);
  return fr(w.at);
};
/** mesma regra de encaixe de Estilos.tsx */
const encaixar = (i: number, inicio: number, dur: number, cobre: number, naoAntes = inicio, minimo = 6) => {
  const limite = fr(cenas[i].end) - cobre - 6;
  const d = Math.max(minimo, Math.min(dur, limite - inicio));
  return [Math.max(naoAntes, Math.min(inicio, limite - d)), d];
};

type Ev = { quadro: number; som: string; dur: number; db: number; pan?: number; tom?: number; nome: string };
const ev: Ev[] = [];
const add = (quadro: number, som: string, durQ: number, db: number, nome: string, extra: Partial<Ev> = {}) =>
  ev.push({ quadro, som, dur: durQ / FPS, db, nome, ...extra });

// cena 1
add(deixa(0, "motivação."), "impacto", 14, -9, "impacto em motivação");
const [r0, rd] = encaixar(0, deixa(0, "motivação.") + fr(0.55), 8, 8, deixa(0, "motivação.") + 4);
add(r0, "risco", rd + 2, -14, "risco na palavra");
// cena 2
const regar = deixa(1, "regar");
add(regar + 9, "agua", fr(cenas[1].end) - regar - 18, -17, "água do regador", { pan: 0.25 });
const [c0, cd] = encaixar(1, deixa(1, "planta."), 18, 9, deixa(1, "planta.") - 4);
add(c0, "lapis", cd, -17, "círculo desenhado", { pan: -0.25 });
// cena 3: um tique para cada dia marcado (mesma conta da animação)
const ini = deixa(2, "calendário:");
const dur = Math.max(8, deixa(2, "repetido.") - ini);
let antes = 0;
for (let q = ini + 6; q <= ini + 6 + dur; q++) {
  const feitos = Math.round(Math.min(1, Math.max(0, (q - ini - 6) / dur)) * 14);
  if (feitos > antes) add(q, "tique", 3, -16, `dia ${feitos}`, { tom: feitos - 1, pan: -0.3 + (0.6 * ((feitos - 1) % 7)) / 6 });
  antes = feitos;
}
// cena 4
add(deixa(3, "tarefa."), "pop", 6, -14, "cartão aparece");
const clique = deixa(3, "*Marque") + 8;
add(clique, "clique", 4, -11, "clique do cursor");
add(clique + 3, "acerto", 14, -17, "caixa marcada");
const [v0] = encaixar(3, deixa(3, "amanhã."), 9, 9, deixa(3, "amanhã.") - 4);
add(v0 + 4, "acerto", 14, -16, "contador vai a 2", { tom: 5 });
// cena 5
["pouco.", "simples.", "todo"].forEach((p, k) => add(deixa(4, p) + 1, "batida", 10, -10, `batida ${p}`, { tom: k * 3 }));
// cena 6
add(deixa(5, "celular,"), "voo", 16, -18, "celular entra");
add(deixa(5, "foto"), "notificacao", 18, -13, "notificação");
const susto = deixa(5, "assusta.");
const [g0, gd] = encaixar(5, susto, 16, 8, susto - 4);
add(g0, "crescer", gd, -14, "planta cresce");
add(susto, "impacto", 12, -13, "susto");
// cena 7
add(deixa(6, "sorte."), "brilho", 18, -20, "partículas surgem");
add(deixa(6, "constância."), "enchimento", 26, -15, "anéis se formam");
// cena 8
add(deixa(7, "hoje?"), "broto", 30, -14, "broto nasce");

// transições (índice da cena que SAI)
const t = (i: number) => fr(cenas[i].end);
add(t(0) - 8, "pincelada", 16, -13, "M11 pincelada");
add(t(1) - 9, "queda", 17, -13, "M8 queda");
add(t(2) - 9, "whip", 18, -12, "M7 whip");
add(t(3) - 9, "lamina", 8, -13, "M5 lâmina 1", { pan: -0.4 });
add(t(3), "lamina", 8, -14, "M5 lâmina 2", { pan: 0.4, tom: 3 });
add(t(4) - 5, "faixa", 11, -13, "M6 faixa");
add(t(5) - 8, "zoom", 17, -12, "M10 zoom");
add(t(6) - 7, "succao", 7, -14, "M4 círculo");
add(t(6), "grave", 18, -12, "M4 impacto no preto");

ev.sort((a, b) => a.quadro - b.quadro);
writeFileSync(process.argv[2], JSON.stringify({ duracao: cenas.at(-1)!.end, fps: FPS, eventos: ev }, null, 1), "utf-8");
console.log(`${ev.length} efeitos para ${cenas.at(-1)!.end.toFixed(2)} s`);
