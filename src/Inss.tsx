import React from "react";
import { AbsoluteFill, Html5Audio, Img, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/InterTight";
import { loadFont as loadSerif } from "@remotion/google-fonts/EBGaramond";
import { At, easeIn, lerp, p } from "./kit";
import { DepthImage } from "./DepthImage";

/** ligado só na composição InssDepth; a original continua sem o efeito */
const UseDepth = React.createContext(false);

/** movimento de "câmera" que alimenta a paralaxe (ciclo de ~4 s) */
const camera = (f: number) => ({ x: Math.sin((f / 120) * Math.PI * 2) * 0.034, y: Math.cos((f / 120) * Math.PI * 2) * 0.012 });

const { fontFamily: SANS } = loadInter("normal", { weights: ["500", "700", "800"], subsets: ["latin", "latin-ext"] });
const { fontFamily: SERIF } = loadSerif("italic", { weights: ["500"], subsets: ["latin", "latin-ext"] });

const FPS = 30;
const INK = "#101218";
const BLUE = "#2F56A8";
const NAVY = "#16254A";
const YELLOW = "#F6DA3C";

/** Texto da pessoa cliente, sem alterações. "*" = palavra com marca-texto. */
type SceneDef = {
  kicker?: string;
  title: string;
  size: number;
  art: "calendario" | "balanca" | "pasta" | "calculadora" | "queda" | "lupa" | "alta" | "cta";
};

const DEFS: SceneDef[] = [
  { kicker: "Se você se aposentou", title: "por invalidez depois da reforma da previdência de *2019,", size: 66, art: "calendario" },
  { title: "você provavelmente foi *prejudicado.", size: 84, art: "balanca" },
  { kicker: "Antes de aprovar a sua aposentadoria,", title: "o INSS deveria ter corrigido o cálculo do seu *auxílio-doença,", size: 64, art: "pasta" },
  { kicker: "mas, na maioria dos casos,", title: "*não *fez essa correção", size: 82, art: "calculadora" },
  { title: "e prejudicou o *valor *final da sua aposentadoria.", size: 72, art: "queda" },
  { title: "Ainda há tempo para *corrigir *esse *erro", size: 78, art: "lupa" },
  { title: "e *aumentar *o *valor da sua aposentadoria.", size: 76, art: "alta" },
  { kicker: "Clique em “Saiba Mais”", title: "e fale com nossos advogados para a revisão do cálculo da sua *aposentadoria.", size: 56, art: "cta" },
];

type Word = { t: string; at: number; mark: boolean };
type Scene = SceneDef & { start: number; end: number; k: Word[]; w: Word[] };

/** início de cada uma das 81 palavras na narração (s), medido por transcrição */
const T = [
  0, 0.16, 0.4, 0.56, 1.12, 1.28, 2, 2.56, 2.72, 3.2, 3.28, 3.92, 4.04,
  5.4, 5.76, 6.8, 6.96,
  8.24, 8.56, 8.64, 9.16, 9.28, 9.44, 10.64, 10.76, 11.68, 12.08, 12.32, 13.01, 13.12, 13.56, 13.68, 13.84,
  15.2, 15.84, 15.96, 16.4, 16.56, 17.36, 17.68, 18, 18.16,
  18.96, 19.2, 19.92, 20, 20.4, 20.88, 21.04, 21.2,
  22.48, 22.76, 22.96, 23.4, 23.6, 24, 24.32,
  24.72, 24.88, 25.48, 25.68, 25.92, 26.08, 26.24,
  27.52, 27.76, 27.92, 28.32, 28.88, 29.04, 29.36, 29.48, 29.84, 30.56, 30.75, 30.8, 31.4, 31.6, 32.08, 32.24, 32.48,
];
const AUDIO_END = 33.52;
const END_HOLD = 2.5;

const split = (s: string) => s.split(" ").filter(Boolean);

const build = (): Scene[] => {
  let n = 0;
  const first = DEFS.map((d) => {
    const i = n;
    n += split(d.kicker ?? "").length + split(d.title).length;
    return i;
  });
  if (n !== T.length) throw new Error(`Texto com ${n} palavras e narração com ${T.length}`);
  // a cena troca um pouco antes da primeira palavra; na emenda "erro / e aumentar" não há pausa, então troca depois
  const starts = DEFS.map((d, i) => (i === 0 ? 0 : d.art === "alta" ? T[first[i]] + 0.18 : T[first[i]] - 0.14));
  return DEFS.map((d, i) => {
    const start = starts[i];
    const end = i === DEFS.length - 1 ? AUDIO_END + END_HOLD : starts[i + 1];
    let j = first[i];
    const take = (s: string): Word[] =>
      split(s).map((raw) => ({ t: raw.replace(/^[*]/, ""), at: Math.max(start, T[j++] - 0.08), mark: raw.startsWith("*") }));
    const k = take(d.kicker ?? "");
    const w = take(d.title);
    return { ...d, start, end, k, w };
  });
};

export const SCENES = build();
export const INSS_DURATION = Math.round(SCENES[SCENES.length - 1].end * FPS);
const fr = (s: number) => Math.round(s * FPS);

const Reveal: React.FC<{ word: Word; size: number }> = ({ word, size }) => {
  const f = useCurrentFrame();
  const k = p(f, fr(word.at), 7);
  const m = p(f, fr(word.at) + 4, 10);
  return (
    <span style={{ position: "relative", display: "inline-block", marginRight: size * 0.23, opacity: k, translate: `0px ${(1 - k) * 18}px`, filter: k < 1 ? `blur(${(1 - k) * 7}px)` : undefined }}>
      {word.mark ? <span style={{ position: "absolute", left: -6, right: -6, top: "12%", bottom: "6%", background: YELLOW, transformOrigin: "left", scale: `${m} 1` }} /> : null}
      <span style={{ position: "relative" }}>{word.t}</span>
    </span>
  );
};

const Copy: React.FC<{ scene: Scene }> = ({ scene }) => (
  <div style={{ position: "absolute", left: 56, right: 40, top: 168 }}>
    {scene.k.length ? (
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 500, fontSize: 54, lineHeight: 1.12, color: BLUE, marginBottom: 18 }}>
        {scene.k.map((w, i) => <Reveal key={i} word={w} size={54} />)}
      </div>
    ) : null}
    <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: scene.size, lineHeight: 1.08, letterSpacing: -scene.size * 0.035, color: INK }}>
      {scene.w.map((w, i) => <Reveal key={i} word={w} size={scene.size} />)}
    </div>
  </div>
);

/** objeto 3D com sombra de contato e flutuação */
const Obj: React.FC<{ name: string; w: number; x?: number; y?: number; tilt?: number; shadow?: boolean; style?: React.CSSProperties }> = ({ name, w, x = 360, y = 830, tilt = 0, shadow = true, style }) => {
  const f = useCurrentFrame();
  const depth = React.useContext(UseDepth);
  const cam = camera(f);
  const look: React.CSSProperties = { maxWidth: "none", flexShrink: 0, rotate: `${tilt + Math.sin(f / 29) * 1.2}deg`, ...style };
  return (
    <>
      {shadow ? <div style={{ position: "absolute", left: x - w * 0.36, top: y + w * 0.4, width: w * 0.72, height: 44, borderRadius: "50%", background: "rgba(30,25,20,.3)", filter: "blur(22px)" }} /> : null}
      <At x={x} y={y + Math.sin(f / 17) * 7}>
        {depth ? (
          <DepthImage key={name} src={`inss/${name}.png`} depth={`inss/depth/${name}_warp.png`} w={w} shiftX={cam.x} shiftY={cam.y} style={look} />
        ) : (
          <Img src={staticFile(`inss/${name}.png`)} style={{ width: w, ...look }} />
        )}
      </At>
    </>
  );
};

const Arrow: React.FC<{ up: boolean; at: number; x: number; y: number }> = ({ up, at, x, y }) => {
  const f = useCurrentFrame();
  const k = p(f, at, 20);
  const color = up ? "#1F8A55" : "#C23A2E";
  const d = up ? "M20 210 L110 130 L170 165 L290 40" : "M20 40 L110 120 L170 85 L290 210";
  const tip = up ? "M225 38 L292 38 L292 106" : "M225 212 L292 212 L292 144";
  return (
    <svg width="320" height="250" viewBox="0 0 320 250" style={{ position: "absolute", left: x, top: y, filter: "drop-shadow(0 8px 10px rgba(0,0,0,.22))" }} fill="none" stroke={color} strokeWidth="22" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} />
      <path d={tip} opacity={p(f, at + 17, 5)} />
    </svg>
  );
};

const Art: React.FC<{ scene: Scene }> = ({ scene }) => {
  const f = useCurrentFrame();
  const s0 = fr(scene.start);
  const depth = React.useContext(UseDepth);
  const drift = depth ? { x: camera(f).x * (0.751 - 0.55) * 540, y: camera(f).y * (0.751 - 0.55) * 540 } : { x: 0, y: 0 };
  const wordAt = (t: string) => fr([...scene.k, ...scene.w].find((w) => w.t.startsWith(t))?.at ?? scene.start);
  switch (scene.art) {
    case "calendario": {
      const k = p(f, wordAt("2019"), 12);
      return (
        <>
          <Obj name="calendario" w={540} y={850} />
          <At x={334 + drift.x} y={855 + Math.sin(f / 17) * 7 + drift.y}>
            <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 132, letterSpacing: -5, color: NAVY, opacity: k, scale: String(lerp(1.5, 1, k)) }}>2019</div>
          </At>
        </>
      );
    }
    case "balanca":
      return <Obj name="balanca" w={600} y={800} tilt={lerp(0, -7, p(f, wordAt("prejudicado"), 18))} />;
    case "pasta":
      return <Obj name="pasta" w={560} y={850} tilt={-3} />;
    case "calculadora": {
      const k = p(f, wordAt("fez"), 10);
      return (
        <>
          <Obj name="calculadora" w={520} y={825} tilt={4} />
          <At x={520} y={660}>
            <div style={{ width: 150, height: 150, flexShrink: 0, borderRadius: 75, background: "#C23A2E", boxShadow: "0 16px 30px rgba(0,0,0,.28)", scale: String(lerp(1.8, 1, k)), opacity: k, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="78" height="78" viewBox="0 0 10 10"><path d="M2 2 8 8M8 2 2 8" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </div>
          </At>
        </>
      );
    }
    case "queda":
      return (
        <>
          <Obj name="moedas" w={540} y={880} style={{ transform: "scaleX(-1)" }} />
          <Arrow up={false} at={wordAt("valor")} x={270} y={575} />
        </>
      );
    case "lupa": {
      const k = p(f, s0, fr(scene.end) - s0, (t) => t);
      return (
        <>
          <Obj name="pasta" w={440} y={880} tilt={-4} style={{ filter: "blur(2px)", opacity: 0.85 }} />
          <Obj name="lupa" w={430} x={lerp(250, 450, k)} y={830 + Math.sin(k * Math.PI * 2) * 34} shadow={false} style={{ filter: "drop-shadow(0 24px 22px rgba(0,0,0,.28))" }} />
        </>
      );
    }
    case "alta":
      return (
        <>
          <Obj name="moedas" w={540} y={880} />
          <Arrow up at={wordAt("aumentar")} x={110} y={585} />
        </>
      );
    case "cta": {
      const show = p(f, s0 + 10, 14);
      const loop = Math.max(0, f - s0 - 45) % 42;
      const press = loop < 12 ? Math.sin((loop / 12) * Math.PI) : 0;
      return (
        <>
          <Obj name="balanca" w={330} y={745} />
          <At x={360} y={990}>
            <div style={{ flexShrink: 0, width: 520, height: 112, borderRadius: 60, background: NAVY, color: "#fff", fontFamily: SANS, fontWeight: 800, fontSize: 50, display: "flex", alignItems: "center", justifyContent: "center", opacity: show, scale: String(lerp(0.7, 1, show) - press * 0.05), boxShadow: `0 18px 34px rgba(22,37,74,.38), 0 0 0 ${press * 16}px rgba(47,86,168,.2)` }}>
              Saiba Mais
            </div>
          </At>
          <svg width="96" height="96" viewBox="0 0 24 24" style={{ position: "absolute", left: lerp(660, 508, show) - press * 8, top: lerp(1150, 1004, show) - press * 8, opacity: show, filter: "drop-shadow(0 8px 8px rgba(0,0,0,.35))" }}>
            <path d="M5 2 20 13 13 14 17 21 14 22.5 10 15.5 5 20Z" fill="#fff" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </>
      );
    }
  }
};

const SceneView: React.FC<{ scene: Scene; last: boolean }> = ({ scene, last }) => {
  const f = useCurrentFrame();
  const a = p(f, fr(scene.start), 14);
  const out = last ? 0 : p(f, fr(scene.end) - 6, 6, easeIn);
  const push = 1 + (f - fr(scene.start)) * 0.00022;
  return (
    <AbsoluteFill>
      {/* saída: queda com esticada vertical (M8/M9 do guia) */}
      <AbsoluteFill style={{ translate: `0px ${(1 - a) * -230 + out * 620}px`, scale: `1 ${1 + out * 0.35}`, opacity: a * (1 - out), filter: `blur(${(1 - a) * 12 + out * 14}px)` }}>
        <AbsoluteFill style={{ scale: String(push), transformOrigin: "360px 830px" }}>
          <Art scene={scene} />
        </AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - out, translate: `0px ${out * -34}px` }}>
        <Copy scene={scene} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const InssDepth: React.FC = () => (
  <UseDepth.Provider value>
    <Inss />
  </UseDepth.Provider>
);

export const Inss: React.FC = () => {
  const f = useCurrentFrame();
  let i = SCENES.findIndex((s) => f < fr(s.end));
  if (i < 0) i = SCENES.length - 1;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(110% 75% at 50% 42%, #F6F3F0, #E4DEDA)" }}>
      <Html5Audio src={staticFile("inss/narracao.mp3")} />
      <SceneView key={i} scene={SCENES[i]} last={i === SCENES.length - 1} />
      <div style={{ position: "absolute", left: 56, top: 112, width: lerp(0, 120, p(f, 0, 20)), height: 8, borderRadius: 4, background: BLUE }} />
    </AbsoluteFill>
  );
};
