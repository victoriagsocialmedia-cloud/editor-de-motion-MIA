/** Vídeo montado a partir de um projeto do editor. Tudo é preso aos tempos das palavras. */
import React, { useEffect, useState } from "react";
import { AbsoluteFill, CalculateMetadataFunction, Html5Audio, Img, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { At, ease, easeIn, lerp, p } from "../estilos/kit";
import { TimedScene, TimedWord, buildScenes, estimateTimes } from "../estilos/sincronia";
import { FONTES_APOIO, FONTES_TITULO, Fonte, FonteApoio, FonteTitulo } from "./fontes";

export const FPS = 30;

export const MODELOS = {
  gancho: { nome: "Gancho", ref: "V01", descricao: "Frase forte no centro, destaque colorido" },
  editorial: { nome: "Editorial com objeto", ref: "V14 + V13", descricao: "Título à esquerda, marca-texto e objeto 3D" },
  escuro: { nome: "Escuro com brilho", ref: "V09", descricao: "Fundo escuro, brilho colorido e barra de progresso" },
  agencia: { nome: "Tipografia de agência", ref: "V04", descricao: "Cor chapada, letra enorme e faixas de texto" },
  explicacao: { nome: "Explicação", ref: "V12", descricao: "Partículas que viram anéis na palavra-chave" },
  papel: { nome: "Colagem em papel", ref: "V06 + V11 + V16", descricao: "Papel com grade, serifa, pincelada e recorte em P&B" },
  saas: { nome: "Interface clara", ref: "V05 + V03 + V18", descricao: "Fundo menta, título à esquerda e cartão de app" },
  cinema: { nome: "Documentário P&B", ref: "V08 + V15", descricao: "Cinza com vinheta, caixa colorida e foto em P&B" },
} as const;

export const TRANSICOES = {
  queda: "Queda (M8)",
  whip: "Whip vertical (M7)",
  zoom: "Zoom através (M10)",
  circulo: "Círculo preto (M4)",
  corte: "Corte seco",
} as const;

export const LEGENDAS = {
  subir: { nome: "Sobe e foca", descricao: "Palavra sobe saindo do desfoque (V09)" },
  pop: { nome: "Pop", descricao: "Palavra cresce com um leve quique" },
  deslizar: { nome: "Desliza", descricao: "Entra pela direita com rastro" },
  maquina: { nome: "Máquina de escrever", descricao: "Letra por letra" },
  karaoke: { nome: "Karaokê", descricao: "Frase inteira visível; a palavra falada acende" },
  caixa: { nome: "Caixa", descricao: "Cada palavra em um bloco de cor" },
} as const;

export type Modelo = keyof typeof MODELOS;
export type Transicao = keyof typeof TRANSICOES;
export type Legenda = keyof typeof LEGENDAS;
export type CenaProj = { kicker?: string; title: string; modelo: Modelo; imagem?: string | null; transicao: Transicao };
export type LegendaCustom = {
  ativa: boolean;
  /** arquivo de fonte em public/ (.ttf, .otf, .woff, .woff2) */
  fonte?: string | null;
  animacao: Legenda;
  maiusculas: boolean;
  contorno: number;
  corContorno: string;
  sombra: boolean;
  /** cor do bloco atrás de cada palavra; null = sem bloco */
  fundo?: string | null;
  /** cor do texto; null = a do modelo */
  corTexto?: string | null;
};
export type Inspiracao ={ link?: string; titulo?: string; folha?: string; cores?: string[]; escuro?: boolean; cortesPorSegundo?: number; duracao?: number; modelo?: Modelo };
export type Projeto = {
  nome: string;
  texto?: string;
  cenas: CenaProj[];
  destaque: string;
  marcador: string;
  temaGancho: "claro" | "escuro";
  ritmo: number;
  legenda?: Legenda;
  fonteTitulo?: FonteTitulo;
  fonteApoio?: FonteApoio;
  narracao?: string | null;
  tempos?: { starts: number[]; audioEnd: number } | null;
  inspiracao?: Inspiracao | null;
  legendaCustom?: LegendaCustom | null;
  referencia?: string | null;
  /** fontes enviadas pela pessoa (arquivo em public/); quando presentes, substituem a escolha da lista */
  fonteTituloArquivo?: string | null;
  fonteApoioArquivo?: string | null;
};
export type Cena = TimedScene<CenaProj & { indice: number }>;

const contar = (s?: string) => (s ?? "").split(/\s+/).filter(Boolean).length;
const validas = (proj: Projeto) =>
  proj.cenas.map((c, indice) => ({ ...c, indice })).filter((c) => contar(c.kicker) + contar(c.title) > 0);
/** palavras do roteiro na ordem da fala (sem os *), o fim de cada cena e o texto para a voz */
export const palavrasDoRoteiro = (proj: Projeto) => {
  const palavras: string[] = [];
  const fimDeCena: boolean[] = [];
  const linhas: string[] = [];
  for (const c of validas(proj)) {
    const ws = [...(c.kicker ?? "").split(/\s+/), ...c.title.split(/\s+/)].filter(Boolean).map((w) => w.replace(/^[*]/, ""));
    ws.forEach((w, i) => { palavras.push(w); fimDeCena.push(i === ws.length - 1); });
    linhas.push(ws.join(" "));
  }
  return { palavras, fimDeCena, texto: linhas.join("\n") };
};

export const contarPalavras = (proj: Projeto) => validas(proj).reduce((n, c) => n + contar(c.kicker) + contar(c.title), 0);

/** Usa os tempos da narração quando o número de palavras bate; senão, estima. */
export const montar = (proj: Projeto) => {
  const defs = validas(proj);
  if (!defs.length) return { cenas: [] as Cena[], narrado: false };
  const narrado = !!proj.tempos && proj.tempos.starts.length === contarPalavras(proj);
  const est = estimateTimes(defs, 0.6);
  const t = narrado ? proj.tempos! : { starts: est.starts.map((v) => v * proj.ritmo), audioEnd: est.audioEnd * proj.ritmo };
  return { cenas: buildScenes(defs, t.starts, t.audioEnd, 2) as Cena[], narrado };
};

export const duracaoEmQuadros = (proj: Projeto) => {
  const { cenas } = montar(proj);
  return Math.max(FPS, Math.round((cenas.at(-1)?.end ?? 1) * FPS));
};

export const calcularEditor: CalculateMetadataFunction<Projeto> = ({ props }) => ({ durationInFrames: duracaoEmQuadros(props) });

const fr = (s: number) => Math.round(s * FPS);

/* ---------- tipografia e legendas ---------- */

type Estilo = { titulo: Fonte; apoio: Fonte; legenda: Legenda; destaque: string; custom?: LegendaCustom };

export const familiaArquivo = (arquivo: string) => `fonte_${arquivo.replace(/[^a-z0-9]/gi, "_")}`;

/** nome amigável de um arquivo de fonte: "editor/fontes/minha_fonte.ttf" → "minha fonte" */
export const nomeFonteArquivo = (arquivo: string) => (arquivo.split("/").pop() ?? arquivo).replace(/\.[^.]+$/, "").replace(/_/g, " ");

const fonteDeArquivo = (arquivo: string, reserva: Fonte): Fonte => ({
  nome: nomeFonteArquivo(arquivo),
  familia: `${familiaArquivo(arquivo)}, ${reserva.familia}`,
  peso: 400,
  tipo: "importada",
});

/** arquivos de fonte que o vídeo precisa carregar */
export const fontesDoProjeto = (proj: Projeto) =>
  [...new Set([proj.fonteTituloArquivo, proj.fonteApoioArquivo, proj.legendaCustom?.ativa ? proj.legendaCustom.fonte : null].filter((f): f is string => !!f))];

const estilo = (proj: Projeto): Estilo => {
  const lista = FONTES_TITULO[proj.fonteTitulo ?? "inter"] ?? FONTES_TITULO.inter;
  const base = proj.fonteTituloArquivo ? fonteDeArquivo(proj.fonteTituloArquivo, lista) : lista;
  const lc = proj.legendaCustom?.ativa ? proj.legendaCustom : undefined;
  const titulo: Fonte = lc
    ? { ...base, familia: lc.fonte ? `${familiaArquivo(lc.fonte)}, ${base.familia}` : base.familia, peso: lc.fonte ? 400 : base.peso, maiusculas: lc.maiusculas || (!lc.fonte && "maiusculas" in base && !!base.maiusculas) }
    : base;
  return {
    titulo,
    apoio: proj.fonteApoioArquivo
      ? fonteDeArquivo(proj.fonteApoioArquivo, FONTES_APOIO[proj.fonteApoio ?? "garamond"] ?? FONTES_APOIO.garamond)
      : FONTES_APOIO[proj.fonteApoio ?? "garamond"] ?? FONTES_APOIO.garamond,
    legenda: lc?.animacao ?? proj.legenda ?? "subir",
    destaque: proj.destaque,
    custom: lc,
  };
};

/** carrega uma fonte enviada pela pessoa e segura o render até ela estar pronta */
const promessas = new Map<string, Promise<void>>();
const CarregarFonte: React.FC<{ arquivo: string }> = ({ arquivo }) => {
  const [handle] = useState(() => delayRender(`fonte ${arquivo}`));
  useEffect(() => {
    let p = promessas.get(arquivo);
    if (!p) {
      const face = new FontFace(familiaArquivo(arquivo), `url("${staticFile(arquivo)}")`);
      p = face.load().then((f) => void document.fonts.add(f));
      promessas.set(arquivo, p);
    }
    p.then(() => continueRender(handle)).catch((e) => cancelRender(e));
  }, [arquivo, handle]);
  return null;
};

/** maior tamanho de letra que cabe em `maxLinhas` (estimativa; fontes condensadas ocupam menos) */
const caber = (texto: string, base: number, largura: number, maxLinhas: number, fonte: Fonte) => {
  const k = fonte.maiusculas ? 0.44 : 0.53;
  for (let s = base; s > 34; s -= 2) if (Math.ceil(texto.length / (largura / (s * k))) <= maxLinhas) return s;
  return 34;
};

/** instante da primeira palavra em destaque (ou da última palavra) */
const momentoDestaque = (c: Cena) => {
  const todas = [...c.kickerWords, ...c.titleWords];
  return fr((todas.find((w) => w.mark) ?? todas[todas.length - 1]).at);
};

/** quando cada palavra deixa de ser "a falada" (início da próxima) */
const proximas = (c: Cena) => {
  const todas = [...c.kickerWords, ...c.titleWords];
  return new Map<TimedWord, number>(todas.map((w, i) => [w, i < todas.length - 1 ? todas[i + 1].at : c.end - 0.3]));
};

const Palavra: React.FC<{ w: TimedWord; fim: number; inicioCena: number; size: number; color: string; accent?: string; marker?: string; est: Estilo; escuro?: boolean; bloco?: string; pincel?: boolean }> = ({ w, fim, inicioCena, size, color, accent, marker, est, escuro, bloco, pincel }) => {
  const f = useCurrentFrame();
  const ini = fr(w.at);
  const cor = w.mark && accent ? accent : color;
  const borda = pincel ? { clipPath: "polygon(2% 18%, 30% 6%, 62% 14%, 98% 4%, 100% 70%, 84% 96%, 48% 88%, 16% 100%, 0% 82%)", rotate: "-1.5deg" } : {};
  const marca = (k: number) =>
    w.mark && marker ? <span style={{ position: "absolute", left: pincel ? -14 : -6, right: pincel ? -14 : -6, top: pincel ? "4%" : "12%", bottom: pincel ? "-2%" : "6%", background: marker, transformOrigin: "left", scale: `${pincel ? Math.floor(k * 4) / 4 : k} 1`, ...borda }} /> : null;
  const base: React.CSSProperties = {
    position: "relative", display: "inline-block", marginRight: size * 0.23, color: cor,
    ...(bloco ? { background: bloco, padding: `${size * 0.03}px ${size * 0.14}px`, borderRadius: size * 0.08, marginRight: size * 0.12, marginBottom: size * 0.08 } : {}),
  };
  const m = p(f, ini + 4, 10);

  switch (est.legenda) {
    case "pop": {
      const k = p(f, ini, 9, (t) => t);
      const s = k < 1 ? lerp(0.3, 1.12, Math.min(1, k * 1.4)) - Math.max(0, k - 0.7) * 0.4 : 1;
      return <span style={{ ...base, opacity: Math.min(1, k * 3), scale: String(s), transformOrigin: "50% 80%" }}>{marca(m)}<span style={{ position: "relative" }}>{w.text}</span></span>;
    }
    case "deslizar": {
      const k = p(f, ini, 8);
      return <span style={{ ...base, opacity: k, translate: `${(1 - k) * 70}px 0px`, filter: k < 1 ? `blur(${(1 - k) * 10}px)` : undefined }}>{marca(m)}<span style={{ position: "relative" }}>{w.text}</span></span>;
    }
    case "maquina": {
      const letras = Math.round(p(f, ini, Math.max(3, Math.min(10, w.text.length * 1.3)), (t) => t) * w.text.length);
      const visivel = f >= ini;
      return (
        <span style={{ ...base, opacity: visivel ? 1 : 0 }}>
          {marca(p(f, ini + w.text.length, 8))}
          <span style={{ position: "relative" }}>{w.text.slice(0, letras)}</span>
          <span style={{ position: "relative", visibility: "hidden" }}>{w.text.slice(letras)}</span>
        </span>
      );
    }
    case "karaoke": {
      const aparece = p(f, fr(inicioCena), 8);
      const falando = f >= ini && f < fr(fim);
      const dita = f >= ini;
      return (
        <span style={{ ...base, color: falando ? est.destaque : cor, opacity: aparece * (dita ? 1 : 0.28), scale: falando ? "1.06" : "1", transformOrigin: "50% 70%" }}>
          {marca(dita ? m : 0)}
          <span style={{ position: "relative" }}>{w.text}</span>
        </span>
      );
    }
    case "caixa": {
      const k = p(f, ini, 7);
      const fundo = w.mark ? est.destaque : escuro ? "#ffffff" : "#111111";
      const letra = w.mark ? "#ffffff" : escuro ? "#111111" : "#ffffff";
      return (
        <span style={{ ...base, color: letra, opacity: k, scale: String(lerp(0.7, 1, k)), marginRight: size * 0.12, marginBottom: size * 0.1, padding: `${size * 0.04}px ${size * 0.16}px`, background: fundo, borderRadius: size * 0.1, rotate: `${((w.text.length % 3) - 1) * 1.5}deg` }}>
          {w.text}
        </span>
      );
    }
    default: {
      const k = p(f, ini, 7);
      return <span style={{ ...base, opacity: k, translate: `0px ${(1 - k) * 18}px`, filter: k < 1 ? `blur(${(1 - k) * 7}px)` : undefined }}>{marca(m)}<span style={{ position: "relative" }}>{w.text}</span></span>;
    }
  }
};

const Linha: React.FC<{ c: Cena; words: TimedWord[]; size: number; color: string; fonte: Fonte; est: Estilo; accent?: string; marker?: string; escuro?: boolean; pincel?: boolean; style?: React.CSSProperties }> = ({ c, words, size, color, fonte, est, accent, marker, escuro, pincel, style }) => {
  const prox = proximas(c);
  // a legenda personalizada vale para o título
  const lc = fonte === est.titulo ? est.custom : undefined;
  const extra: React.CSSProperties = lc
    ? {
        ...(lc.contorno > 0 ? { WebkitTextStroke: `${lc.contorno}px ${lc.corContorno}`, paintOrder: "stroke fill" } : {}),
        ...(lc.sombra ? { textShadow: "0 5px 16px rgba(0,0,0,.55)" } : {}),
      }
    : {};
  return (
    <div style={{ fontFamily: fonte.familia, fontWeight: fonte.peso, fontStyle: fonte.italico ? "italic" : "normal", textTransform: fonte.maiusculas ? "uppercase" : undefined, fontSize: size, lineHeight: fonte.maiusculas ? 1.02 : 1.1, letterSpacing: fonte.maiusculas ? 0 : -size * 0.03, ...style, ...extra }}>
      {words.map((w, i) => (
        <Palavra key={i} w={w} fim={prox.get(w) ?? c.end} inicioCena={c.start} size={size} color={lc?.corTexto ?? color} accent={accent} marker={marker} est={est} escuro={escuro} bloco={lc?.fundo ?? undefined} pincel={pincel} />
      ))}
    </div>
  );
};

const Flutuante: React.FC<{ src: string; w: number; y: number; inicio: number; brilho?: string }> = ({ src, w, y, inicio, brilho }) => {
  const f = useCurrentFrame();
  const k = p(f, inicio, 14);
  return (
    <>
      {brilho ? (
        <At x={360} y={y}>
          <div style={{ width: w * 1.5, height: w * 1.5, flexShrink: 0, background: `radial-gradient(closest-side, ${brilho}55, transparent)` }} />
        </At>
      ) : (
        <div style={{ position: "absolute", left: 360 - w * 0.36, top: y + w * 0.42, width: w * 0.72, height: w * 0.08, borderRadius: "50%", background: "rgba(30,25,20,.28)", filter: "blur(20px)", opacity: k }} />
      )}
      <At x={360} y={y + Math.sin(f / 17) * 7}>
        <Img src={staticFile(src)} style={{ width: w, height: w, objectFit: "contain", maxWidth: "none", flexShrink: 0, opacity: k, scale: String(lerp(0.8, 1, k)), rotate: `${Math.sin(f / 29) * 1.2}deg` }} />
      </At>
    </>
  );
};

/* ---------- modelos de cena ---------- */

type CenaProps = { c: Cena; proj: Projeto; total: number; est: Estilo };

const Gancho: React.FC<CenaProps> = ({ c, proj, est }) => {
  const f = useCurrentFrame();
  const escuro = proj.temaGancho === "escuro";
  const cor = escuro ? "#fff" : "#111";
  const brilho = escuro && est.legenda !== "caixa" ? { textShadow: "0 0 26px rgba(255,255,255,.35)" } : {};
  return (
    <AbsoluteFill style={{ background: escuro ? "#050505" : "#F9F6EE" }}>
      <AbsoluteFill style={{ scale: String(1 + (f - fr(c.start)) * 0.0015) }}>
        <div style={{ position: "absolute", left: 50, right: 50, top: 200, height: c.imagem ? 480 : 880, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
          <Linha c={c} words={c.kickerWords} size={54} color={cor} fonte={est.apoio} est={est} escuro={escuro} style={{ marginBottom: 10, ...brilho }} />
          <Linha c={c} words={c.titleWords} size={caber(c.title, 96, 620, 4, est.titulo)} color={cor} fonte={est.titulo} est={est} accent={proj.destaque} escuro={escuro} style={brilho} />
        </div>
        {c.imagem ? <Flutuante src={c.imagem} w={440} y={900} inicio={fr(c.start)} /> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Editorial: React.FC<CenaProps> = ({ c, proj, est }) => (
  <AbsoluteFill style={{ background: "radial-gradient(110% 75% at 50% 42%, #F6F3F0, #E4DEDA)" }}>
    <div style={{ position: "absolute", left: 56, right: 40, top: 168 }}>
      <Linha c={c} words={c.kickerWords} size={52} color={proj.destaque} fonte={est.apoio} est={est} style={{ marginBottom: 14 }} />
      <Linha c={c} words={c.titleWords} size={caber(c.title, 78, 610, 5, est.titulo)} color="#101218" fonte={est.titulo} est={est} marker={proj.marcador} />
    </div>
    {c.imagem ? <Flutuante src={c.imagem} w={520} y={860} inicio={fr(c.start)} /> : null}
  </AbsoluteFill>
);

const Escuro: React.FC<CenaProps> = ({ c, proj, total, est }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 80% at 50% 45%, #131217, #0b0a0d)" }}>
      <AbsoluteFill style={{ opacity: 0.85 + 0.15 * Math.sin(f / 21), background: `radial-gradient(420px 460px at 50% 55%, ${proj.destaque}38, transparent 72%)` }} />
      <div style={{ position: "absolute", left: 50, right: 50, top: c.imagem ? 220 : 0, bottom: c.imagem ? undefined : 0, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <Linha c={c} words={c.kickerWords} size={40} color="#cfcfd4" fonte={est.apoio} est={est} escuro style={{ marginBottom: 8 }} />
        <Linha c={c} words={c.titleWords} size={caber(c.title, 66, 620, 4, est.titulo)} color="#fff" fonte={est.titulo} est={est} accent={proj.destaque} escuro />
      </div>
      {c.imagem ? <Flutuante src={c.imagem} w={340} y={720} inicio={fr(c.start)} brilho={proj.destaque} /> : null}
      <div style={{ position: "absolute", left: 53, top: 1100, width: 614, height: 3, background: "#26252b" }} />
      <div style={{ position: "absolute", left: 53, top: 1099, height: 5, borderRadius: 3, width: (614 * f) / total, background: proj.destaque }} />
    </AbsoluteFill>
  );
};

const Agencia: React.FC<CenaProps> = ({ c, proj, est }) => {
  const f = useCurrentFrame();
  const eco = (c.titleWords.find((w) => w.mark) ?? c.titleWords[0])?.text ?? "";
  const d = f - fr(c.start);
  return (
    <AbsoluteFill style={{ background: proj.destaque, overflow: "hidden" }}>
      {[150, 1040].map((top, i) => (
        <div key={top} style={{ position: "absolute", top, left: -600 + (i ? -1 : 1) * d * 7, whiteSpace: "nowrap", fontSize: 96, fontFamily: est.titulo.familia, fontWeight: est.titulo.peso, textTransform: est.titulo.maiusculas ? "uppercase" : undefined, color: "rgba(0,0,0,.16)" }}>
          {`${eco}  `.repeat(8)}
        </div>
      ))}
      <div style={{ position: "absolute", left: 40, right: 40, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <Linha c={c} words={c.kickerWords} size={56} color="rgba(255,255,255,.85)" fonte={est.apoio} est={{ ...est, destaque: "#111" }} escuro />
        <Linha c={c} words={c.titleWords} size={caber(c.title, 150, 640, 4, est.titulo)} color="#fff" fonte={est.titulo} est={{ ...est, destaque: "#111" }} escuro style={{ letterSpacing: est.titulo.maiusculas ? 0 : -5 }} />
      </div>
    </AbsoluteFill>
  );
};

const Explicacao: React.FC<CenaProps> = ({ c, proj, est }) => {
  const f = useCurrentFrame();
  const ordem = p(f, momentoDestaque(c), 24);
  const some = p(f, fr(c.start), 12);
  const aneis = [245, 295, 345];
  return (
    <AbsoluteFill style={{ background: "radial-gradient(75% 60% at 50% 48%, #F4F4F4 30%, #AFAFAF)" }}>
      <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
        {aneis.map((r) => (
          <circle key={r} cx="360" cy="640" r={r} fill="none" stroke="#2B2A2A" strokeWidth="2" opacity={ordem * 0.25} />
        ))}
        {Array.from({ length: 54 }).map((_, i) => {
          const rx = ((i * 197) % 680) + 20 + Math.sin(f / 18 + i) * 14;
          const ry = ((i * 331) % 1100) + 90 + Math.cos(f / 21 + i * 2) * 14;
          const ang = (i / 54) * Math.PI * 6 + ((f - fr(c.start)) / 90) * (i % 3 === 1 ? -1 : 1);
          const r = aneis[i % 3];
          return <circle key={i} cx={lerp(rx, 360 + Math.cos(ang) * r, ordem)} cy={lerp(ry, 640 + Math.sin(ang) * r, ordem)} r={3 + (i % 4) * 2} fill="#2B2A2A" opacity={some * 0.75} />;
        })}
      </svg>
      <div style={{ position: "absolute", left: 140, right: 140, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center" }}>
        <Linha c={c} words={c.kickerWords} size={50} color="#2B2A2A" fonte={est.apoio} est={est} style={{ marginBottom: 8 }} />
        <Linha c={c} words={c.titleWords} size={caber(c.title, 70, 440, 4, est.titulo)} color="#2B2A2A" fonte={est.titulo} est={est} accent={proj.destaque} />
      </div>
    </AbsoluteFill>
  );
};

/** V06 + V11 + V16: papel com grade de pontos, pincelada atrás do destaque, recorte em P&B num círculo pontilhado */
const Papel: React.FC<CenaProps> = ({ c, proj, est }) => {
  const f = useCurrentFrame();
  const ini = fr(c.start);
  const circulo = p(f, ini + 4, 18);
  return (
    <AbsoluteFill style={{ background: "#F4F3EF" }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(#00000022 1.6px, transparent 1.6px)", backgroundSize: "34px 34px" }} />
      <AbsoluteFill style={{ background: "radial-gradient(70% 55% at 50% 45%, transparent, rgba(80,70,60,.14))" }} />
      <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
        <path d={c.imagem ? "M70 255 l40 -30 M70 255 l45 6" : "M70 475 l40 -30 M70 475 l45 6"} stroke="#111" strokeWidth="6" strokeLinecap="round" opacity={p(f, ini, 8)} />
      </svg>
      <div style={{ position: "absolute", left: 60, right: 60, top: c.imagem ? 300 : 520, textAlign: "left" }}>
        <Linha c={c} words={c.kickerWords} size={50} color="#222" fonte={est.apoio} est={est} style={{ marginBottom: 10 }} />
        {/* a "pincelada" é o marca-texto na cor de destaque, com borda irregular; a palavra fica branca por cima */}
        <Linha c={c} words={c.titleWords} size={caber(c.title, 90, 600, 3, est.titulo)} color="#111" fonte={est.titulo} est={est} accent="#fff" marker={proj.destaque} pincel />
      </div>
      {c.imagem ? (
        <>
          <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
            <circle cx="360" cy="900" r="210" fill="none" stroke="#111" strokeWidth="3" strokeDasharray="4 12" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: `${circulo} 1` }} transform="rotate(-90 360 900)" />
          </svg>
          <At x={360} y={900 + Math.sin(f / 19) * 5}>
            <Img src={staticFile(c.imagem)} style={{ width: 360, height: 360, objectFit: "contain", maxWidth: "none", flexShrink: 0, filter: "grayscale(1) contrast(1.15)", opacity: p(f, ini, 10), scale: String(lerp(0.85, 1, p(f, ini, 12))) }} />
          </At>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

/** V05 + V03 + V18: fundo menta, rótulo mono, título à esquerda e um cartão de app que se marca na palavra-chave */
const Saas: React.FC<CenaProps> = ({ c, proj, est }) => {
  const f = useCurrentFrame();
  const ini = fr(c.start);
  const card = p(f, ini + 4, 12);
  const ok = p(f, momentoDestaque(c) + 4, 8);
  const rotulo = c.kickerWords.map((w) => w.text).join(" ");
  return (
    <AbsoluteFill style={{ background: "#ECF1F2" }}>
      <AbsoluteFill style={{ background: `radial-gradient(60% 40% at 85% 10%, ${proj.marcador}, transparent)` }} />
      {rotulo ? <div style={{ position: "absolute", left: 56, top: 172, fontFamily: "monospace", fontSize: 22, letterSpacing: 5, color: proj.destaque, fontWeight: 700, textTransform: "uppercase", opacity: p(f, ini, 8) }}>— {rotulo}</div> : null}
      <div style={{ position: "absolute", left: 56, right: 50, top: 220 }}>
        <Linha c={c} words={c.titleWords} size={caber(c.title, 74, 610, 4, est.titulo)} color="#0F1416" fonte={est.titulo} est={est} accent={proj.destaque} />
      </div>
      <div style={{ position: "absolute", left: 70, top: 700, width: 580, borderRadius: 30, background: "#fff", boxShadow: "0 30px 60px rgba(20,60,50,.16)", padding: 28, opacity: card, translate: `0px ${(1 - card) * 70}px` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ width: 120, height: 120, borderRadius: 26, background: "#F2F5F5", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {c.imagem ? <Img src={staticFile(c.imagem)} style={{ width: 104, height: 104, objectFit: "contain" }} /> : <div style={{ width: 50, height: 50, borderRadius: 14, background: proj.destaque }} />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ height: 18, width: "80%", borderRadius: 9, background: "#1A2224" }} />
            <div style={{ height: 14, width: "55%", borderRadius: 7, background: "#C9D2D4", marginTop: 14 }} />
            <div style={{ height: 14, width: "68%", borderRadius: 7, background: "#C9D2D4", marginTop: 10 }} />
          </div>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: ok > 0.2 ? proj.destaque : "transparent", border: `5px solid ${proj.destaque}`, color: "#fff", fontSize: 40, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", scale: String(1 + Math.sin(ok * Math.PI) * 0.25), flexShrink: 0 }}>
            {ok > 0.2 ? "✓" : ""}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** V08 + V15: cinza com vinheta forte, borda de cor (aberração), caixa de destaque e foto em P&B */
const Cinema: React.FC<CenaProps> = ({ c, proj, est }) => {
  const f = useCurrentFrame();
  const ini = fr(c.start);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(70% 55% at 50% 50%, #6a6a6a, #0c0c0c 85%)" }}>
      <AbsoluteFill style={{ scale: String(1.04 + (f - ini) * 0.0012) }}>
        {c.imagem ? (
          <At x={360} y={760 + Math.sin(f / 23) * 4}>
            <Img src={staticFile(c.imagem)} style={{ width: 470, height: 470, objectFit: "contain", maxWidth: "none", flexShrink: 0, filter: "grayscale(1) contrast(1.25) drop-shadow(0 0 30px rgba(255,255,255,.18))", opacity: p(f, ini, 12) }} />
          </At>
        ) : null}
        <div style={{ position: "absolute", left: 50, right: 50, top: c.imagem ? 190 : 0, bottom: c.imagem ? undefined : 0, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center", textShadow: `-2px 0 ${proj.destaque}88, 2px 0 #00c8ff66, 0 0 24px rgba(255,255,255,.25)` }}>
          <Linha c={c} words={c.kickerWords} size={60} color="#e6e6e6" fonte={est.apoio} est={est} escuro style={{ marginBottom: 6 }} />
          <Linha c={c} words={c.titleWords} size={caber(c.title, 86, 620, 3, est.titulo)} color="#f2f2f2" fonte={est.titulo} est={est} marker={proj.destaque} escuro />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px rgba(0,0,0,.85)", pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

const CENAS: Record<Modelo, React.FC<CenaProps>> = { gancho: Gancho, editorial: Editorial, escuro: Escuro, agencia: Agencia, explicacao: Explicacao, papel: Papel, saas: Saas, cinema: Cinema };

/* ---------- transições (mesmos tempos dos efeitos sonoros) ---------- */

export const ANTECEDENCIA: Record<Transicao, number> = { queda: 9, whip: 9, zoom: 8, circulo: 7, corte: 0 };

const Palco: React.FC<{ entrada?: Transicao; saida?: Transicao; c: Cena; children: React.ReactNode }> = ({ entrada, saida, c, children }) => {
  const f = useCurrentFrame();
  const ini = fr(c.start);
  const fim = fr(c.end);
  let y = 0;
  let scale = 1;
  let blur = 0;
  if (saida === "queda") { const k = p(f, fim - 9, 9, easeIn); y += k * 1100; blur += k * 16; }
  if (entrada === "queda") { const k = 1 - p(f, ini, 10, ease); y -= k * 700; blur += k * 14; }
  if (saida === "whip") { const k = p(f, fim - 9, 9, easeIn); y -= k * 640; blur += k * 18; }
  if (entrada === "whip") { const k = 1 - p(f, ini, 9, ease); y += k * 640; blur += k * 18; }
  if (saida === "zoom") { const k = p(f, fim - 8, 8, easeIn); scale *= 1 + k * 4; blur += k * 22; }
  if (entrada === "zoom") { const k = p(f, ini, 9, ease); scale *= lerp(0.55, 1, k); blur += (1 - k) * 18; }
  return <AbsoluteFill style={{ translate: `0px ${y}px`, scale: String(scale), filter: blur > 0.1 ? `blur(${blur}px)` : undefined }}>{children}</AbsoluteFill>;
};

const Circulo: React.FC<{ corte: number }> = ({ corte }) => {
  const d = useCurrentFrame() - corte;
  if (d < -7 || d >= 3) return null;
  const dia = d < 0 ? lerp(60, 1900, p(d, -7, 7, (v) => v * v)) : 1900;
  return (
    <AbsoluteFill style={{ opacity: d < 0 ? 1 : 1 - d / 3 }}>
      <At x={360} y={640}>
        <div style={{ width: dia, height: dia, flexShrink: 0, borderRadius: dia, background: "#050505" }} />
      </At>
    </AbsoluteFill>
  );
};

export const EditorVideo: React.FC<Projeto> = (proj) => {
  const f = useCurrentFrame();
  const { cenas } = montar(proj);
  const est = estilo(proj);
  if (!cenas.length) {
    return <AbsoluteFill style={{ background: "#111", color: "#aaa", fontFamily: est.titulo.familia, fontSize: 40, alignItems: "center", justifyContent: "center" }}>Escreva o roteiro</AbsoluteFill>;
  }
  const total = fr(cenas[cenas.length - 1].end);
  let i = cenas.findIndex((c) => f < fr(c.end));
  if (i < 0) i = cenas.length - 1;
  const c = cenas[i];
  const Modelo = CENAS[c.modelo] ?? Editorial;
  const ultima = i === cenas.length - 1;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {fontesDoProjeto(proj).map((arq) => <CarregarFonte key={arq} arquivo={arq} />)}
      {proj.narracao ? <Html5Audio src={staticFile(proj.narracao)} /> : null}
      <Palco key={i} c={c} entrada={i > 0 ? cenas[i - 1].transicao : undefined} saida={ultima ? undefined : c.transicao}>
        <Modelo c={c} proj={proj} total={total} est={est} />
      </Palco>
      {cenas.slice(0, -1).map((x, k) => (x.transicao === "circulo" ? <Circulo key={k} corte={fr(x.end)} /> : null))}
    </AbsoluteFill>
  );
};
