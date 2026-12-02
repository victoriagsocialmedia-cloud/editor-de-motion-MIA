/** Vídeo de estudo: todas as animações são presas a palavras (deixas) ou ao início/fim das cenas. */
import React from "react";
import { AbsoluteFill, CalculateMetadataFunction, Easing, Html5Audio, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/InterTight";
import { loadFont as loadSerif } from "@remotion/google-fonts/EBGaramond";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";
import { At, Word, ease, easeIn, lerp, p } from "./kit";
import { DepthImage, useCameraDrift } from "./DepthImage";
import { TimedScene, buildScenes, estimateTimes } from "./sincronia";
import { Bloco, PAUSA_ENTRE_CENAS, ROTEIRO } from "./roteiro";

const { fontFamily: SANS } = loadInter("normal", { weights: ["500", "700", "800"], subsets: ["latin", "latin-ext"] });
const { fontFamily: SERIF } = loadSerif("italic", { weights: ["500", "700"], subsets: ["latin", "latin-ext"] });
const { fontFamily: ROUND } = loadPoppins("normal", { weights: ["700"], subsets: ["latin", "latin-ext"] });

const FPS = 30;
const fr = (s: number) => Math.round(s * FPS);
const whip = Easing.bezier(0.76, 0, 0.24, 1);
const blade = Easing.bezier(0.87, 0, 0.13, 1);
const linear = (t: number) => t;

export type Props = {
  /** multiplica os tempos estimados: <1 fala mais rápida, >1 mais lenta */
  ritmo: number;
  /** inícios reais de cada palavra (narração). Quando presente, substitui a estimativa. */
  tempos?: { starts: number[]; audioEnd: number } | null;
  /** arquivo em public/ com a narração desses tempos */
  audio?: string | null;
};

type Cena = TimedScene<Bloco>;

export const montar = ({ ritmo, tempos }: Pick<Props, "ritmo" | "tempos">): Cena[] => {
  const est = estimateTimes(ROTEIRO, PAUSA_ENTRE_CENAS);
  const t = tempos ?? { starts: est.starts.map((v) => v * ritmo), audioEnd: est.audioEnd * ritmo };
  return buildScenes(ROTEIRO, t.starts, t.audioEnd, 2);
};

export const calcular: CalculateMetadataFunction<Props> = ({ props }) => {
  const cenas = montar(props);
  return { durationInFrames: fr(cenas[cenas.length - 1].end) };
};

/** quadro em que a palavra aparece; erra alto se a deixa não existir no texto */
const deixa = (c: Cena, palavra: string) => {
  const alvo = palavra.replace(/^[*]/, "");
  const w = [...c.kickerWords, ...c.titleWords].find((x) => x.text === alvo);
  if (!w) throw new Error(`Deixa "${palavra}" não está no texto da cena ${c.nome}`);
  return fr(w.at);
};

/**
 * Encaixa uma ação na cena: ela precisa terminar 6 quadros antes de a transição cobrir a tela.
 * Se não couber, encurta (até `minimo`) e, se ainda faltar, começa mais cedo, nunca antes de `naoAntes`.
 */
export const encaixar = (c: Cena, inicio: number, dur: number, cobre: number, naoAntes = inicio, minimo = 6) => {
  const limite = fr(c.end) - cobre - 6;
  const d = Math.max(minimo, Math.min(dur, limite - inicio));
  return [Math.max(naoAntes, Math.min(inicio, limite - d)), d] as const;
};

const Linha: React.FC<{ words: Cena["titleWords"]; size: number; color: string; marker?: string; accent?: string; style?: React.CSSProperties }> = ({ words, size, color, marker, accent, style }) => (
  <div style={{ fontSize: size, lineHeight: 1.12, letterSpacing: -size * 0.03, ...style }}>
    {words.map((w, i) => (
      <Word key={i} t={w.text} at={w.at} size={size} color={w.mark && accent ? accent : color} marker={w.mark ? marker : undefined} />
    ))}
  </div>
);

/* ---------- peças desenhadas em código ---------- */

const Planta: React.FC<{ grow: number; w?: number }> = ({ grow, w = 300 }) => {
  const f = useCurrentFrame();
  const folhas = [[-1, 250, 0.15], [1, 215, 0.3], [-1, 175, 0.5], [1, 135, 0.65], [-1, 100, 0.8], [1, 75, 0.9]];
  const topo = lerp(280, 60, grow);
  return (
    <svg width={w} height={w * 1.35} viewBox="0 0 300 405" style={{ flexShrink: 0, overflow: "visible" }}>
      <path d={`M150 300 Q ${150 + Math.sin(f / 25) * 8} ${(300 + topo) / 2} 150 ${topo}`} fill="none" stroke="#2E7D46" strokeWidth="9" strokeLinecap="round" />
      {folhas.map(([lado, y, quando], i) => {
        const k = Math.max(0, Math.min(1, (grow - quando + 0.15) * 5));
        return (
          <g key={i} transform={`translate(150 ${Math.max(y, topo)}) scale(${lado * k} ${k}) rotate(${-24 + Math.sin(f / 19 + i) * 4})`}>
            <path d="M0 0C20-46 80-52 112-26 86 14 30 22 0 0Z" fill={i % 2 ? "#3F9E57" : "#4DB368"} />
            <path d="M4-2Q55-18 100-24" fill="none" stroke="#2E7D46" strokeWidth="3" />
          </g>
        );
      })}
      <path d="M72 300H228L205 400H95Z" fill="#C65D3B" />
      <rect x="62" y="290" width="176" height="28" rx="8" fill="#D9704C" />
    </svg>
  );
};

const Regador: React.FC<{ inclina: number }> = ({ inclina }) => {
  const f = useCurrentFrame();
  return (
    <svg width="300" height="260" viewBox="0 0 300 260" style={{ overflow: "visible" }}>
      <g transform={`rotate(${-34 * inclina} 190 130)`}>
        <rect x="130" y="80" width="130" height="120" rx="18" fill="#2F56A8" />
        <path d="M255 100c52 0 52 82 0 82" fill="none" stroke="#2F56A8" strokeWidth="16" />
        <path d="M135 165 45 95 62 78 140 118Z" fill="#2F56A8" />
        <ellipse cx="50" cy="84" rx="12" ry="24" transform="rotate(-50 50 84)" fill="#16254A" />
      </g>
      {inclina > 0.7
        ? Array.from({ length: 14 }).map((_, i) => {
            const t = ((f + i * 4) % 22) / 22;
            return <ellipse key={i} cx={40 - t * 36 - (i % 4) * 7} cy={140 + t * t * 190} rx="4" ry="9" fill="#4A9BE8" opacity={1 - t * 0.6} />;
          })
        : null}
    </svg>
  );
};

/* ---------- cenas, uma por família ---------- */

const CenaA: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const d = deixa(c, "motivação.");
  const risco = p(f, ...encaixar(c, d + fr(0.55), 8, 8, d + 4));
  const bate = p(f, d, 10);
  return (
    <AbsoluteFill style={{ background: "#F9F6EE", fontFamily: SANS }}>
      <AbsoluteFill style={{ scale: String(1 + (f - fr(c.start)) * 0.0018) }}>
        <At x={360} y={520}>
          <Linha words={c.titleWords.slice(0, -1)} size={66} color="#111" style={{ fontWeight: 500, whiteSpace: "nowrap" }} />
        </At>
        <At x={360} y={650}>
          <div style={{ position: "relative", scale: String(lerp(1.35, 1, bate)), whiteSpace: "nowrap" }}>
            <Linha words={c.titleWords.slice(-1)} size={106} color="#E8101B" style={{ fontWeight: 800 }} />
            <div style={{ position: "absolute", left: 0, top: "52%", height: 14, width: `${risco * 96}%`, background: "#111", borderRadius: 7, rotate: "-3deg" }} />
          </div>
        </At>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CenaB: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const a = p(f, deixa(c, "regar"), 14);
  const circ = p(f, ...encaixar(c, deixa(c, "planta."), 18, 9, deixa(c, "planta.") - 4));
  return (
    <AbsoluteFill style={{ background: "#F4F2EC", fontFamily: SERIF, fontStyle: "italic" }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(#0000000d 1px, transparent 1px), linear-gradient(90deg, #0000000d 1px, transparent 1px)", backgroundSize: "44px 44px" }} />
      <div style={{ position: "absolute", left: 70, top: 210 }}>
        <Linha words={c.kickerWords} size={64} color="#222" />
        <Linha words={c.titleWords} size={104} color="#111" marker="#F6DA3C" style={{ fontWeight: 700, width: 600 }} />
      </div>
      <At x={470} y={620}>
        <Regador inclina={a} />
      </At>
      <At x={290} y={900}>
        <div style={{ filter: "drop-shadow(0 18px 14px rgba(0,0,0,.2))", rotate: "-2deg" }}>
          <Planta grow={0.34 + 0.08 * circ} />
        </div>
      </At>
      <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
        <path d="M330 735C170 720 95 850 118 960s150 170 255 130 135-190 65-275c-38-48-118-72-165-58" fill="none" stroke="#D64435" strokeWidth="9" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - circ} opacity={circ > 0 ? 1 : 0} />
      </svg>
    </AbsoluteFill>
  );
};

const CenaC: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const cam = useCameraDrift();
  const ini = deixa(c, "calendário:");
  const fim = deixa(c, "repetido.");
  const feitos = Math.round(p(f, ini + 6, Math.max(8, fim - ini), linear) * 14);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(110% 75% at 50% 42%, #F6F3F0, #E4DEDA)", fontFamily: SANS }}>
      <div style={{ position: "absolute", left: 56, right: 40, top: 168 }}>
        <Linha words={c.kickerWords} size={54} color="#2F56A8" style={{ fontFamily: SERIF, fontStyle: "italic", marginBottom: 14 }} />
        <Linha words={c.titleWords} size={76} color="#101218" marker="#F6DA3C" style={{ fontWeight: 800 }} />
      </div>
      <div style={{ position: "absolute", left: 160, top: 1055, width: 400, height: 40, borderRadius: "50%", background: "rgba(30,25,20,.28)", filter: "blur(22px)" }} />
      <At x={360} y={850}>
        <DepthImage src="inss/calendario.png" depth="inss/depth/calendario_warp.png" w={540} shiftX={cam.x} shiftY={cam.y} />
      </At>
      <div style={{ position: "absolute", left: 175 + cam.x * 108, top: 790 + cam.y * 108, display: "grid", gridTemplateColumns: "repeat(7, 38px)", gap: 11, rotate: "1deg" }}>
        {Array.from({ length: 14 }).map((_, i) => (
          <div key={i} style={{ width: 38, height: 38, borderRadius: 10, border: "3px solid #16254A", background: i < feitos ? "#16254A" : "transparent", color: "#fff", fontSize: 24, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", scale: i === feitos - 1 ? "1.18" : "1" }}>
            {i < feitos ? "✓" : ""}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const CenaD: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const card = p(f, deixa(c, "tarefa."), 10);
  const clique = deixa(c, "*Marque") + 8;
  const ok = p(f, clique, 8);
  const volta = p(f, ...encaixar(c, deixa(c, "amanhã."), 9, 9, deixa(c, "amanhã.") - 4));
  const press = f >= clique - 3 && f < clique + 5 ? 0.97 : 1;
  const vai = p(f, clique - 18, 16);
  return (
    <AbsoluteFill style={{ background: "#ECF1F2", fontFamily: SANS }}>
      <AbsoluteFill style={{ background: "radial-gradient(60% 40% at 85% 12%, #CDEBDD, transparent)" }} />
      <div style={{ position: "absolute", left: 56, top: 170, fontSize: 21, letterSpacing: 5, color: "#19905A", fontWeight: 700 }}>HÁBITOS · PASSO A PASSO</div>
      <div style={{ position: "absolute", left: 56, right: 40, top: 220 }}>
        <Linha words={c.titleWords} size={68} color="#0F1416" accent="#13A862" style={{ fontWeight: 800 }} />
      </div>
      <div style={{ position: "absolute", left: 70, top: 640, width: 580, height: 150, borderRadius: 28, background: "#fff", boxShadow: "0 24px 50px rgba(20,60,50,.16)", opacity: card, translate: `0px ${(1 - card) * 60}px`, scale: String(press) }}>
        <div style={{ position: "absolute", left: 34, top: 43, width: 64, height: 64, borderRadius: 18, border: "4px solid #19C66B", background: ok > 0.2 ? "#19C66B" : "transparent", color: "#fff", fontSize: 42, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", scale: String(1 + Math.sin(ok * Math.PI) * 0.3) }}>{ok > 0.2 ? "✓" : ""}</div>
        <div style={{ position: "absolute", left: 132, top: 34, fontSize: 38, fontWeight: 800, color: "#0F1416" }}>Regar a planta</div>
        <div style={{ position: "absolute", left: 132, top: 90, fontSize: 25, color: "#6C7375", fontWeight: 500 }}>2 minutos · hoje</div>
      </div>
      <div style={{ position: "absolute", left: 200, top: 850, width: 320, padding: "24px 0", borderRadius: 28, background: "#0F1416", color: "#fff", textAlign: "center", opacity: ok }}>
        <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1, color: "#3AD376" }}>{volta > 0.4 ? 2 : 1}</div>
        <div style={{ fontSize: 28, fontWeight: 500 }}>{volta > 0.4 ? "dias seguidos" : "dia feito"}</div>
      </div>
      <svg width="78" height="78" viewBox="0 0 24 24" style={{ position: "absolute", left: lerp(640, 132, vai), top: lerp(980, 712, vai), opacity: card * (1 - volta), scale: String(press), filter: "drop-shadow(0 6px 6px #0005)" }}>
        <path d="M5 2 20 13 13 14 17 21 14 22.5 10 15.5 5 20Z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </AbsoluteFill>
  );
};

const CenaE: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const [a, b, d] = ["pouco.", "simples.", "todo"].map((w) => deixa(c, w));
  const fase = f >= d ? 2 : f >= b ? 1 : 0;
  const desde = f - [a, b, d][fase];
  const entra = p(desde, 0, 9);
  const texto = ["pouco.", "simples.", "todo\ndia."][fase];
  return (
    <AbsoluteFill style={{ background: ["#C20413", "#F4B405", "#050505"][fase], fontFamily: ROUND, overflow: "hidden" }}>
      {fase === 2
        ? ["#C20413", "#348ADA", "#3BDB7C", "#F4B405"].map((cor, i) => (
            <div key={cor} style={{ position: "absolute", top: [150, 270, 920, 1040][i], left: -900 + (i % 2 ? -1 : 1) * (desde * 9) + (i % 2 ? 500 : 0), whiteSpace: "nowrap", fontSize: 100, color: cor }}>
              {"todo dia  todo dia  todo dia  todo dia  todo dia"}
            </div>
          ))
        : null}
      <At x={360} y={640}>
        <div style={{ fontSize: fase === 2 ? 170 : fase === 1 ? 154 : 176, lineHeight: 1, letterSpacing: -6, whiteSpace: "pre", textAlign: "center", color: fase === 1 ? "#101010" : "#fff", translate: `${(1 - entra) * 420}px 0px`, filter: `blur(${(1 - entra) * 14}px)` }}>{texto}</div>
      </At>
    </AbsoluteFill>
  );
};

const CenaF: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const fone = p(f, deixa(c, "celular,"), 18);
  const aviso = p(f, deixa(c, "foto"), 10);
  const susto = deixa(c, "assusta.");
  const cresce = p(f, ...encaixar(c, susto, 16, 8, susto - 4));
  const treme = f >= susto && f < susto + 16 ? Math.sin(f * 2.6) * 12 * (1 - (f - susto) / 16) : 0;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(165deg,#1d2326,#080C0D 70%)", fontFamily: SANS, translate: `${treme}px 0px` }}>
      <AbsoluteFill style={{ background: "linear-gradient(115deg, transparent 38%, rgba(243,183,120,.16) 40% 47%, transparent 49% 55%, rgba(243,183,120,.1) 57% 62%, transparent 64%)" }} />
      <div style={{ position: "absolute", left: 56, right: 40, top: 160 }}>
        <Linha words={c.kickerWords} size={46} color="#F3B778" style={{ fontWeight: 500 }} />
        <Linha words={c.titleWords} size={72} color="#fff" accent="#F3B778" style={{ fontWeight: 800 }} />
      </div>
      <AbsoluteFill style={{ perspective: 1400 }}>
        <div style={{ position: "absolute", left: 180, top: 520, width: 360, height: 640, borderRadius: 50, background: "#000", border: "10px solid #3a3f44", boxShadow: "30px 50px 70px #000", transform: `translateY(${(1 - fone) * 700}px) rotateY(${lerp(-38, -12, fone) + cresce * 12}deg) rotateX(${lerp(24, 8, fone)}deg) rotateZ(-4deg) scale(${1 + cresce * 0.06})`, overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#EFE9DC,#D8CDB8)" }} />
          <div style={{ position: "absolute", left: 40, top: 195 }}>
            <Planta grow={lerp(0.22, 1, cresce)} w={260} />
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 24, textAlign: "center", fontSize: 25, fontWeight: 800, color: "#403628" }}>{cresce > 0.5 ? "HOJE" : "6 MESES ATRÁS"}</div>
          <div style={{ position: "absolute", left: 18, right: 18, top: 38, padding: "16px 20px", borderRadius: 22, background: "rgba(255,255,255,.96)", boxShadow: "0 12px 26px #0004", translate: `0px ${(1 - aviso) * -180}px`, opacity: aviso }}>
            <b style={{ fontSize: 23 }}>🌱 Lembrança</b>
            <div style={{ fontSize: 19, color: "#555" }}>Veja esta foto de 6 meses atrás</div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CenaG: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const some = p(f, deixa(c, "sorte."), 12);
  const ordem = p(f, deixa(c, "constância."), 24);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(75% 60% at 50% 48%, #F4F4F4 30%, #AFAFAF)", fontFamily: SERIF, fontStyle: "italic" }}>
      <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
        {[245, 295, 345].map((r) => (
          <circle key={r} cx="360" cy="640" r={r} fill="none" stroke="#2B2A2A" strokeWidth="2" opacity={ordem * 0.25} />
        ))}
        {Array.from({ length: 60 }).map((_, i) => {
          const rx = ((i * 197) % 680) + 20 + Math.sin(f / 18 + i) * 14;
          const ry = ((i * 331) % 1100) + 90 + Math.cos(f / 21 + i * 2) * 14;
          const anel = [245, 295, 345][i % 3];
          const ang = (i / 60) * Math.PI * 2 * 3 + ((f - fr(c.start)) / 90) * (i % 3 === 1 ? -1 : 1);
          return <circle key={i} cx={lerp(rx, 360 + Math.cos(ang) * anel, ordem)} cy={lerp(ry, 640 + Math.sin(ang) * anel, ordem)} r={3 + (i % 4) * 2} fill="#2B2A2A" opacity={some * 0.8} />;
        })}
      </svg>
      <At x={360} y={585}>
        <Linha words={c.kickerWords} size={62} color="#2B2A2A" style={{ whiteSpace: "nowrap" }} />
      </At>
      <At x={360} y={680}>
        <Linha words={c.titleWords.slice(0, 1)} size={58} color="#2B2A2A" style={{ whiteSpace: "nowrap" }} />
      </At>
      <At x={360} y={760}>
        <Linha words={c.titleWords.slice(1)} size={84} color="#2B2A2A" style={{ fontFamily: SANS, fontStyle: "normal", fontWeight: 800, whiteSpace: "nowrap" }} />
      </At>
    </AbsoluteFill>
  );
};

const CenaFim: React.FC<{ c: Cena }> = ({ c }) => {
  const f = useCurrentFrame();
  const broto = p(f, deixa(c, "hoje?"), 30);
  return (
    <AbsoluteFill style={{ background: "#050505", fontFamily: SANS }}>
      <AbsoluteFill style={{ scale: String(1.08 - 0.08 * p(f, fr(c.start), 14) + (f - fr(c.start)) * 0.0006) }}>
        <At x={360} y={430}>
          <Linha words={c.kickerWords} size={62} color="#fff" style={{ fontWeight: 500, whiteSpace: "nowrap", textShadow: "0 0 28px #fff7" }} />
        </At>
        <At x={360} y={540}>
          <Linha words={c.titleWords} size={86} color="#fff" accent="#F8151B" style={{ fontWeight: 800, whiteSpace: "nowrap", textShadow: "0 0 30px rgba(248,21,27,.5)" }} />
        </At>
        <At x={360} y={860}>
          <div style={{ opacity: p(f, deixa(c, "hoje?"), 8) }}>
            <Planta grow={broto * 0.62} w={250} />
          </div>
        </At>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CENAS = [CenaA, CenaB, CenaC, CenaD, CenaE, CenaF, CenaG, CenaFim];

/* ---------- transições, presas ao instante da troca ---------- */

/** efeitos na própria cena: queda (M8), whip (M7) e zoom (M10) */
const Palco: React.FC<{ i: number; c: Cena; children: React.ReactNode }> = ({ i, c, children }) => {
  const f = useCurrentFrame();
  const entrada = i > 0 ? ROTEIRO[i - 1].saida : "";
  const saida = ROTEIRO[i].saida;
  const ini = fr(c.start);
  const fim = fr(c.end);
  let translate = 0;
  let scale = 1;
  let blur = 0;
  if (saida.startsWith("M8")) { const k = p(f, fim - 9, 9, easeIn); translate += k * 1100; blur += k * 16; }
  if (entrada.startsWith("M8")) { const k = 1 - p(f, ini, 10, ease); translate -= k * 700; blur += k * 14; }
  if (saida.startsWith("M7")) { const k = p(f, fim - 9, 9, (t) => whip(t / 2) * 2); translate -= k * 640; blur += k * 18; }
  if (entrada.startsWith("M7")) { const k = p(f, ini, 9, (t) => (whip(0.5 + t / 2) - 0.5) * 2); translate += (1 - k) * 640; blur += (1 - k) * 18; }
  if (saida.startsWith("M10")) { const k = p(f, fim - 8, 8, easeIn); scale *= 1 + k * 4; blur += k * 22; }
  if (entrada.startsWith("M10")) { const k = p(f, ini, 9, ease); scale *= lerp(0.55, 1, k); blur += (1 - k) * 18; }
  return <AbsoluteFill style={{ translate: `0px ${translate}px`, scale: String(scale), filter: blur > 0.1 ? `blur(${blur}px)` : undefined }}>{children}</AbsoluteFill>;
};

/** coberturas desenhadas por cima: pincelada, lâmina, faixa e círculo. A troca acontece com a tela coberta. */
const Cobertura: React.FC<{ tipo: string; t: number }> = ({ tipo, t }) => {
  const d = useCurrentFrame() - t;
  if (tipo.startsWith("M11") && d >= -8 && d < 8) {
    // em passos de 2 quadros, com cara de stop motion
    const passo = Math.floor((d + 8) / 2) * 2 - 8;
    const entra = Math.min(1, (passo + 8) / 7);
    const sai = Math.max(0, passo / 7);
    return (
      <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 9 }).map((_, i) => {
          const dente = (i * 53) % 90;
          const x = i % 2 ? -820 + entra * 760 + sai * 900 : 820 - entra * 880 - sai * 900;
          return <path key={i} d={`M${x} ${i * 150 - 30}h${800 + dente}l-50 40 70 35-90 30 40 75H${x + 30}l60-60-90-45 50-35Z`} fill="#D64435" />;
        })}
      </svg>
    );
  }
  if (tipo.startsWith("M5") && d >= -9 && d < 9) {
    const a = p(d, -9, 9, blade);
    const b = p(d, 0, 9, blade);
    return (
      <svg width={720} height={1280} style={{ position: "absolute", inset: 0 }}>
        <polygon points={`0,1280 ${-200 + a * 200},${1280 - a * 2800} ${a * 2400},${1280 - a * 700} ${a * 2400},1280`} fill="#050505" opacity={1 - b} />
        <polygon points={`720,0 ${720 - b * 2400},0 ${720 - b * 2400},${b * 700} 720,${b * 2800}`} fill="#C20413" opacity={d >= 0 ? 1 - p(d, 4, 5, linear) : 0} />
      </svg>
    );
  }
  if (tipo.startsWith("M6") && d >= -5 && d < 6) {
    const x = lerp(-2100, 1000, (d + 5) / 10);
    return <div style={{ position: "absolute", left: x, top: -300, width: 1500, height: 1900, background: "#F3B778", transform: "skewX(-22deg)" }} />;
  }
  if (tipo.startsWith("M4") && d >= -7 && d < 0) {
    const dia = lerp(60, 1900, p(d, -7, 7, (v) => v * v));
    return (
      <At x={360} y={640}>
        <div style={{ width: dia, height: dia, flexShrink: 0, borderRadius: dia, background: "#050505" }} />
      </At>
    );
  }
  return null;
};

export const Estilos: React.FC<Props> = (props) => {
  const f = useCurrentFrame();
  const cenas = montar(props);
  let i = cenas.findIndex((c) => f < fr(c.end));
  if (i < 0) i = cenas.length - 1;
  const c = cenas[i];
  const Cena = CENAS[i];
  const claro = ["A", "B", "C", "D", "G"].includes(c.familia) && i !== cenas.length - 1;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {props.audio ? <Html5Audio src={staticFile(props.audio)} /> : null}
      <Palco key={i} i={i} c={c}>
        <Cena c={c} />
      </Palco>
      {cenas.slice(0, -1).map((x, k) => (
        <Cobertura key={k} tipo={x.saida} t={fr(x.end)} />
      ))}
      {/* etiqueta de estudo: mostra qual estilo está em tela */}
      <div style={{ position: "absolute", left: 30, bottom: 34, padding: "9px 18px", borderRadius: 24, background: claro ? "rgba(0,0,0,.78)" : "rgba(255,255,255,.9)", color: claro ? "#fff" : "#111", fontFamily: SANS, fontWeight: 700, fontSize: 20 }}>
        {c.familia} · {c.nome} · {c.referencia}
      </div>
    </AbsoluteFill>
  );
};
