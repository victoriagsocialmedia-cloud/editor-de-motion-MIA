import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { At, Pic, lerp, p } from "./kit";

const { fontFamily: SANS } = loadPoppins("normal", { weights: ["500", "700"], subsets: ["latin", "latin-ext"] });
const { fontFamily: MONO } = loadMono("normal", { weights: ["400", "700"], subsets: ["latin", "latin-ext"] });

const GRAD = "linear-gradient(90deg,#E2361B,#FF8A1F)";
const s = (sec: number) => Math.round(sec * 30);

/** [texto, segundo de entrada, destaque?] */
type Word = [string, number, boolean?];
type Line = { y: number; size: number; words: Word[] };
type Scene = { from: number; to: number; lines: Line[] };

const L = (y: number, size: number, words: Word[]): Line => ({ y, size, words });

const SCENES: Scene[] = [
  { from: 0, to: 3.85, lines: [L(285, 50, [["Esse", 0], ["vídeo", 0.35], ["não", 0.75]]), L(338, 50, [["foi", 1.08], ["editado.", 1.3]]), L(432, 58, [["Ele", 2.2], ["foi", 2.5], ["ESCRITO.", 2.85, true]])] },
  { from: 3.85, to: 5.12, lines: [L(266, 46, [["Eu", 3.9], ["não", 4.12], ["abri", 4.35]]), L(319, 46, [["Premiere,", 4.65, true]])] },
  { from: 5.12, to: 7.17, lines: [L(266, 48, [["nem", 5.14], ["After", 5.36, true], ["Effects,", 5.66, true]]), L(319, 48, [["nem", 6.12], ["CapCut.", 6.45, true]])] },
  { from: 7.17, to: 9.05, lines: [L(263, 50, [["Quem", 7.2], ["fez", 7.45], ["tudo", 7.7]]), L(317, 50, [["foi", 7.95], ["o", 8.15], ["Claude.", 8.3, true]])] },
  { from: 9.05, to: 10.75, lines: [L(268, 42, [["Só", 9.1], ["que", 9.22], ["ele", 9.38], ["não", 9.55], ["anima", 9.75]]), L(316, 42, [["do", 9.98], ["jeito", 10.12, true], ["normal,", 10.42, true]])] },
  { from: 10.75, to: 12.78, lines: [L(263, 46, [["arrastando", 10.8], ["bolinha", 11.15]]), L(312, 39, [["numa", 11.5], ["linha", 11.78], ["do", 11.98], ["tempo...", 12.12]])] },
  { from: 12.78, to: 13.9, lines: [L(294, 60, [["Ele", 12.8], ["ESCREVE.", 13.1, true]])] },
  { from: 13.9, to: 16.85, lines: [L(263, 27, [["Cada", 14.0], ["animação", 14.3], ["que", 14.65], ["aparece", 14.95], ["aqui", 15.3]]), L(303, 42, [["é", 15.5], ["uma", 15.64], ["linha", 15.85, true], ["de", 16.14, true], ["texto.", 16.3, true]])] },
  { from: 16.85, to: 19.9, lines: [L(262, 31, [["Depois,", 16.95], ["esse", 17.35], ["texto", 17.65], ["vira", 17.98], ["vídeo,", 18.3, true]]), L(305, 45, [["quadro", 18.82, true], ["por", 19.14], ["quadro.", 19.34]])] },
  { from: 19.9, to: 22.5, lines: [L(265, 35, [["Não", 20.0], ["tem", 20.3], ["render", 20.46], ["travando", 20.7]]), L(303, 31, [["em", 21.02], ["noventa", 21.2, true], ["e", 21.48, true], ["nove", 21.65, true], ["por", 21.85], ["cento.", 22.0]])] },
  { from: 22.5, to: 24.77, lines: [L(255, 30, [["Até", 22.65], ["a", 22.84], ["voz", 23.0], ["que", 23.2], ["você", 23.4], ["tá", 23.64], ["ouvindo", 23.84]]), L(300, 46, [["é", 24.15], ["a", 24.3], ["minha,", 24.46, true]])] },
  { from: 24.77, to: 26.8, lines: [L(260, 46, [["clonada", 24.8], ["por", 25.15]]), L(309, 46, [["inteligência", 25.38], ["artificial.", 26.0]])] },
  { from: 26.8, to: 28.95, lines: [L(272, 48, [["E", 26.86], ["mudar", 27.0], ["é", 27.3]]), L(325, 48, [["a", 27.48], ["parte", 27.64], ["mais", 27.98, true], ["fácil...", 28.3, true]])] },
  { from: 28.95, to: 29.9, lines: [L(285, 52, [["Quer", 29.0], ["outra", 29.18], ["cor?", 29.48, true]])] },
  { from: 29.9, to: 32.08, lines: [L(265, 34, [["Você", 29.95], ["pede", 30.15], ["em", 30.32], ["português,", 30.5, true]]), L(310, 47, [["e", 30.98], ["ele", 31.12], ["refaz.", 31.4, true]])] },
  { from: 32.08, to: 34.28, lines: [L(261, 29, [["Quer", 32.15], ["que", 32.34], ["essa", 32.5], ["palavra", 32.68], ["trema?", 33.0, true]]), L(304, 46, [["Ela", 33.46], ["treme.", 33.68, true]])] },
  { from: 34.28, to: 36.2, lines: [L(268, 47, [["Você", 34.36], ["não", 34.65], ["precisa", 34.86]]), L(321, 47, [["saber", 35.3], ["animar.", 35.62, true]])] },
  { from: 36.2, to: 37.8, lines: [L(275, 47, [["Tudo", 36.3], ["isso", 36.62], ["saiu", 36.86]]), L(327, 47, [["de", 37.05], ["um", 37.16, true], ["prompt", 37.36, true], ["só,", 37.66, true]])] },
  { from: 37.8, to: 39.25, lines: [L(275, 47, [["que", 37.84], ["eu", 38.0], ["escrevi", 38.15]]), L(327, 47, [["pro", 38.52], ["Claude.", 38.8, true]])] },
  { from: 39.25, to: 40.68, lines: [L(265, 43, [["Comenta", 39.4], ["MOTION", 39.7, true]]), L(314, 43, [["que", 40.0], ["eu", 40.16], ["te", 40.3], ["mando", 40.46]])] },
  { from: 40.68, to: 44, lines: [L(265, 44, [["esse", 40.78], ["prompt", 40.95]]), L(314, 44, [["por", 41.16], ["mensagem.", 41.32]])] },
];

const grad: React.CSSProperties = {
  backgroundImage: GRAD,
  WebkitBackgroundClip: "text",
  color: "transparent",
};

const Title: React.FC<{ scene: Scene }> = ({ scene }) => {
  const f = useCurrentFrame();
  const out = p(f, s(scene.to) - 4, 4, (t) => t);
  const last = scene.to > 43;
  return (
    <AbsoluteFill style={{ opacity: last ? 1 : 1 - out, filter: `blur(${last ? 0 : out * 10}px)` }}>
      {scene.lines.map((line, i) => (
        <At key={i} x={360} y={line.y}>
          <div style={{ display: "flex", gap: line.size * 0.25, whiteSpace: "nowrap", fontFamily: SANS, fontWeight: 700, fontSize: line.size, letterSpacing: -line.size * 0.025 }}>
            {line.words.map(([t, at, hi], j) => {
              const k = p(f, s(at), 7);
              const strike = t === "editado." ? p(f, s(1.62), 7) : 0;
              return (
                <span key={j} style={{ position: "relative", display: "inline-block", opacity: k, filter: k < 1 ? `blur(${(1 - k) * 9}px)` : undefined, translate: `0px ${(1 - k) * 12}px` }}>
                  <span style={hi ? grad : { color: "#fff" }}>{t}</span>
                  {strike > 0 ? <span style={{ position: "absolute", left: 0, top: "54%", height: 6, width: `${strike * 100}%`, borderRadius: 3, background: GRAD }} /> : null}
                </span>
              );
            })}
          </div>
        </At>
      ))}
    </AbsoluteFill>
  );
};

/** palco: aparece com blur + escala e sai do mesmo jeito */
const Stage: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const f = useCurrentFrame();
  if (f < s(from) || f >= s(to)) return null;
  const a = p(f, s(from), 9);
  const b = to > 43 ? 0 : p(f, s(to) - 5, 5, (t) => t);
  return (
    <AbsoluteFill style={{ opacity: a * (1 - b), filter: `blur(${(1 - a) * 8 + b * 10}px)`, scale: String(0.94 + 0.06 * a) }}>
      {children}
    </AbsoluteFill>
  );
};

const Card: React.FC<{ x: number; y: number; w: number; h: number; label?: string; dim?: number; children?: React.ReactNode }> = ({ x, y, w, h, label, dim = 0, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 22, background: "linear-gradient(165deg,#222227,#19191d)", border: "1px solid rgba(255,255,255,.07)", boxShadow: "0 28px 60px rgba(0,0,0,.45)", opacity: 1 - dim * 0.55 }}>
    {label ? (
      <div style={{ position: "absolute", left: 28, top: 22, display: "flex", gap: 10, alignItems: "center", fontFamily: MONO, fontSize: 13, letterSpacing: 2, color: "#8b8b91" }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: "#FF7A22" }} />
        {label}
      </div>
    ) : null}
    {children}
  </div>
);

const Cross: React.FC<{ x: number; y: number; k: number; size?: number }> = ({ x, y, k, size = 76 }) => (
  <At x={x} y={y}>
    <svg width={size} height={size} viewBox="0 0 10 10" style={{ flexShrink: 0, scale: String(lerp(1.7, 1, k)), opacity: k }}>
      <path d="M1.5 1.5 8.5 8.5M8.5 1.5 1.5 8.5" stroke="#FF6A3D" strokeWidth="1.15" strokeLinecap="round" />
    </svg>
  </At>
);

const Spark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="-10 -10 20 20" style={{ flexShrink: 0 }}>
    <path d="M0-9 2.2-2.2 9 0 2.2 2.2 0 9-2.2 2.2-9 0-2.2-2.2Z" fill="#fff" />
  </svg>
);

const Robot: React.FC<{ y: number; w?: number; from: number }> = ({ y, w = 290, from }) => {
  const f = useCurrentFrame();
  const k = p(f, s(from), 9);
  return (
    <At x={360} y={y + Math.sin(f / 11) * 9}>
      <div style={{ position: "absolute", width: 360, height: 360, flexShrink: 0, background: "radial-gradient(closest-side, rgba(255,110,40,.32), transparent)" }} />
      <Pic name="robo" w={w} style={{ position: "relative", opacity: k, scale: String(lerp(0.6, 1, k)), rotate: `${Math.sin(f / 23) * 2}deg`, filter: "saturate(.9) drop-shadow(0 22px 24px rgba(0,0,0,.5))" }} />
    </At>
  );
};

const Apps: React.FC = () => {
  const f = useCurrentFrame();
  const rows: [string, number, number][] = [["Premiere", 4.65, 5.05], ["After Effects", 5.5, 6.0], ["CapCut", 6.3, 6.6]];
  return (
    <>
      {rows.map(([n, at, kill], i) => {
        const k = p(f, s(at), 8);
        const x = p(f, s(kill), 7);
        return (
          <div key={n} style={{ position: "absolute", left: 150, top: 508 + i * 89, width: 420, height: 78, borderRadius: 18, background: "#1c1c21", border: "1px solid rgba(255,255,255,.07)", opacity: k, translate: `0px ${(1 - k) * 24}px`, scale: String(x > 0 ? 1 : 1.03), fontFamily: SANS, fontWeight: 700, fontSize: 30, color: x > 0.5 ? "#77777d" : "#fff", display: "flex", alignItems: "center", paddingLeft: 24, boxSizing: "border-box" }}>
            {n}
            <div style={{ position: "absolute", left: 22, top: 38, height: 4, width: x * 326, background: GRAD }} />
            <div style={{ position: "absolute", right: 18, top: 19, width: 40, height: 40, borderRadius: 20, background: "#F0452F", scale: String(p(f, s(kill) + 4, 6)), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>✕</div>
          </div>
        );
      })}
    </>
  );
};

const AppIcon: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <At x={360} y={583 + Math.sin(f / 9) * 5}>
        <div style={{ width: 168, height: 168, flexShrink: 0, borderRadius: 40, background: "linear-gradient(145deg,#FF9A45,#E84A1E)", boxShadow: "0 0 70px rgba(255,110,40,.6)", rotate: `${lerp(-14, -3, p(f, s(7.4), 14))}deg`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Spark size={100} />
        </div>
      </At>
      <At x={360} y={719}>
        <div style={{ padding: "10px 42px", borderRadius: 40, background: "#2b2527", color: "#fff", fontFamily: SANS, fontWeight: 700, fontSize: 24, opacity: p(f, s(8.3), 8) }}>Claude</div>
      </At>
    </>
  );
};

const Timeline: React.FC = () => {
  const f = useCurrentFrame();
  const dead = p(f, s(12.85), 7);
  const rows = [[74, 200, 348], [116, 348, 410], [158, 316]];
  const drag = Math.sin(f / 7) * 18;
  return (
    <>
      <Card x={115} y={478} w={494} h={274} label="JEITO NORMAL · LINHA DO TEMPO" dim={dead}>
        {rows.map((r, i) => (
          <div key={i} style={{ position: "absolute", left: 28, right: 28, top: 74 + i * 47, height: 32, borderRadius: 8, background: "#2a2a30" }}>
            {r.map((x, j) => {
              const hot = i === 1 && j === 0;
              return <div key={j} style={{ position: "absolute", left: x + (hot ? drag : 0) - 36, top: 8, width: 16, height: 16, rotate: "45deg", background: hot ? "#FF7A22" : "#c9c9cd" }} />;
            })}
          </div>
        ))}
        <div style={{ position: "absolute", left: 382 + drag, top: 62, width: 2, height: 154, background: "#FF6A2A" }} />
        <svg width="24" height="24" viewBox="0 0 12 12" style={{ position: "absolute", left: 340 + drag, top: 142 }}>
          <path d="M1 1 11 6 6.5 7 5 11Z" fill="#fff" />
        </svg>
      </Card>
      <Cross x={362} y={615} k={dead} />
    </>
  );
};

const SCRIPT_LINES: [string, string][] = [["título", "entra palavra por palavra"], ["robô", "flutua e pisca"], ["palavra", "fica laranja"], ["barra", "enche até o fim"]];

const Editor: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Card x={114} y={464} w={494} h={276} label="VÍDEO · TEXTO">
      {SCRIPT_LINES.map(([a, b], i) => {
        const chars = Math.round(p(f, s(14.3) + i * 14, 18, (t) => t) * (a.length + b.length + 1));
        const full = `${a} ${b}`.slice(0, chars);
        return (
          <div key={a} style={{ position: "absolute", left: 30, top: 70 + i * 42, fontFamily: MONO, fontSize: 17, color: "#e8e8ea", whiteSpace: "pre" }}>
            <span style={{ color: "#5d5d64", marginRight: 14 }}>0{i + 1}</span>
            <span style={{ color: "#FF8A2A" }}>{full.slice(0, a.length)}</span>
            {full.slice(a.length)}
          </div>
        );
      })}
    </Card>
  );
};

const Strip: React.FC = () => {
  const f = useCurrentFrame();
  const active = Math.floor(f / 6) % 7;
  return (
    <>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const k = p(f, s(18.3) + i * 3, 8);
        return (
          <div key={i} style={{ position: "absolute", left: 125 + i * 75, top: 775, width: 62, height: 106, borderRadius: 9, background: "#111114", border: `2px solid ${i === active ? "#FF7A22" : "#2a2a30"}`, opacity: k, translate: `0px ${(1 - k) * 26}px` }}>
            <div style={{ position: "absolute", left: 11, top: 22, width: 22 + (i % 3) * 9, height: 7, borderRadius: 4, background: i % 2 ? "#fff" : "#FF8A1F" }} />
            <div style={{ position: "absolute", left: 14, bottom: 14, width: 34, height: 30, borderRadius: 17, background: "#2c2c31" }} />
          </div>
        );
      })}
      <At x={362} y={916}>
        <div style={{ padding: "9px 48px", borderRadius: 30, background: "#29252a", fontFamily: MONO, fontSize: 18, letterSpacing: 2, color: "#e8e8ea", whiteSpace: "nowrap", opacity: p(f, s(18.7), 8) }}>
          QUADRO {String(Math.max(1, Math.round((f - s(18.3)) * 1.9))).padStart(3, "0")}
        </div>
      </At>
    </>
  );
};

const Render: React.FC = () => {
  const f = useCurrentFrame();
  const n = Math.round(lerp(12, 99, p(f, s(20.1), 40)));
  const dead = p(f, s(22.0), 7);
  return (
    <>
      <Card x={153} y={506} w={444} h={232} label={n === 99 ? "TRAVOU EM 99%" : "RENDERIZANDO"} dim={dead}>
        <div style={{ position: "absolute", left: 30, top: 66, fontFamily: SANS, fontWeight: 700, fontSize: 80, color: "#fff", opacity: 1 - dead * 0.2 }}>{n}%</div>
        <div style={{ position: "absolute", left: 30, top: 176, width: 382, height: 14, borderRadius: 7, background: "#2e2e34" }}>
          <div style={{ width: `${n}%`, height: 14, borderRadius: 7, background: "#d7d7da" }} />
        </div>
      </Card>
      <Cross x={376} y={615} k={dead} />
    </>
  );
};

const Voice: React.FC = () => {
  const f = useCurrentFrame();
  const card = p(f, s(25.4), 9);
  return (
    <>
      <Robot y={640} from={22.6} />
      {Array.from({ length: 18 }).map((_, i) => {
        const h = 18 + 52 * Math.abs(Math.sin(f / 4 + i * 1.7) * Math.cos(f / 9 + i * 0.6));
        return <div key={i} style={{ position: "absolute", left: 234 + i * 14.5, top: 800 - h / 2, width: 8, height: h, borderRadius: 4, background: "linear-gradient(#FF9A3D,#E8461C)" }} />;
      })}
      <div style={{ position: "absolute", left: 155, top: 848, width: 412, height: 80, borderRadius: 18, background: "#1d1d22", border: "1px solid rgba(255,255,255,.07)", opacity: card, translate: `0px ${(1 - card) * 24}px`, display: "flex", alignItems: "center", gap: 16, paddingLeft: 20, boxSizing: "border-box", fontFamily: SANS, color: "#fff" }}>
        <div style={{ width: 46, height: 46, borderRadius: 14, background: GRAD, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><path d="M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3ZM6 11a6 6 0 0 0 12 0M12 17v4" /></svg>
        </div>
        <div>
          <b style={{ fontSize: 21 }}>Voz clonada</b>
          <div style={{ fontSize: 15, color: "#9a9aa0", fontWeight: 500 }}>inteligência artificial · minha voz</div>
        </div>
      </div>
    </>
  );
};

const Chat: React.FC = () => {
  const f = useCurrentFrame();
  const orange = p(f, s(31.4), 8);
  const check = p(f, s(31.5), 8) * (1 - p(f, s(32.0), 4)) + p(f, s(33.7), 8);
  const shake = f >= s(33.65) && f < s(34.35) ? Math.sin(f * 2.4) * 9 * (1 - p(f, s(33.65), 21, (t) => t)) : 0;
  const msgs: [number, number, string][] = [[29.0, 29.85, "muda a cor"], [30.5, 32.05, "deixa essa palavra laranja"], [32.9, 34.3, "faz essa palavra tremer"]];
  const caret = Math.floor(f / 15) % 2 === 0;
  return (
    <>
      <Card x={141} y={458} w={438} h={240} label="PRÉVIA">
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 30, fontFamily: SANS, fontWeight: 700, fontSize: 78, letterSpacing: -2, translate: `${shake}px 0px`, rotate: `${shake * 0.35}deg` }}>
          <span style={{ position: "relative", color: "#fff", opacity: 1 - orange }}>motion</span>
          <span style={{ position: "absolute", ...grad, opacity: orange }}>motion</span>
        </div>
      </Card>
      <At x={645} y={696}>
        <div style={{ width: 58, height: 58, flexShrink: 0, borderRadius: 29, background: "#2FCB6B", scale: String(Math.min(1, check)), display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 32, fontFamily: SANS, boxShadow: "0 0 26px rgba(47,203,107,.55)" }}>✓</div>
      </At>
      {msgs.map(([a, b, t]) => {
        if (f < s(a) || f >= s(b)) return null;
        const k = p(f, s(a), 8);
        return (
          <div key={t} style={{ position: "absolute", right: 56, top: 735, padding: "14px 22px", borderRadius: "20px 20px 6px 20px", background: GRAD, color: "#fff", fontFamily: SANS, fontWeight: 500, fontSize: 22, opacity: k, translate: `0px ${(1 - k) * 28}px` }}>{t}</div>
        );
      })}
      <div style={{ position: "absolute", left: 121, top: 815, width: 478, height: 78, borderRadius: 39, background: "#1f1f24", border: "1px solid rgba(255,255,255,.07)" }}>
        <div style={{ position: "absolute", left: 38, top: 22, width: 3, height: 34, background: "#FF7A22", opacity: caret ? 1 : 0 }} />
        <div style={{ position: "absolute", right: 10, top: 10, width: 58, height: 58, borderRadius: 29, background: "linear-gradient(145deg,#FF9A45,#E84A1E)", color: "#fff", fontSize: 32, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS }}>↑</div>
      </div>
    </>
  );
};

const Prompt: React.FC = () => {
  const f = useCurrentFrame();
  const pill = p(f, s(37.35), 9);
  return (
    <>
      <Card x={114} y={488} w={494} h={252}>
        <div style={{ position: "absolute", left: 30, top: 26, width: 48, height: 48, borderRadius: 13, background: "linear-gradient(145deg,#FF9A45,#E84A1E)", display: "flex", alignItems: "center", justifyContent: "center" }}><Spark size={30} /></div>
        <b style={{ position: "absolute", left: 92, top: 36, color: "#fff", fontFamily: SANS, fontSize: 20 }}>Claude</b>
        <div style={{ position: "absolute", left: 30, right: 30, top: 90, height: 1, background: "#2e2e34" }} />
        <div style={{ position: "absolute", left: 84, top: 112, width: 380, height: 96, borderRadius: "20px 20px 6px 20px", background: GRAD }}>
          {[310, 268, 202].map((w, i) => (
            <div key={i} style={{ position: "absolute", left: 22, top: 20 + i * 22, height: 11, borderRadius: 6, background: "rgba(255,255,255,.8)", width: w * p(f, s(36.6) + i * 8, 14) }} />
          ))}
        </div>
      </Card>
      <At x={360} y={806}>
        <div style={{ padding: "14px 44px", borderRadius: 40, background: GRAD, color: "#fff", fontFamily: SANS, fontWeight: 700, fontSize: 24, whiteSpace: "nowrap", scale: String(pill), boxShadow: "0 0 34px rgba(255,110,40,.5)" }}>1 prompt só</div>
      </At>
    </>
  );
};

const Cta: React.FC = () => {
  const f = useCurrentFrame();
  const typed = "MOTION".slice(0, Math.max(0, Math.floor((f - s(39.65)) / 3)));
  const big = p(f, s(39.75), 9);
  return (
    <>
      <Robot y={522} from={39.4} w={255} />
      <At x={362} y={714}>
        <div style={{ ...grad, fontFamily: SANS, fontWeight: 700, fontSize: 88, letterSpacing: -2, opacity: big, scale: String(lerp(0.6, 1, big)) }}>MOTION</div>
      </At>
      <div style={{ position: "absolute", left: 158, top: 772, width: 408, height: 70, borderRadius: 35, background: "#1f1f24", border: "1px solid rgba(255,255,255,.07)", fontFamily: SANS, fontWeight: 700, fontSize: 22, color: "#fff" }}>
        <div style={{ position: "absolute", left: 16, top: 13, width: 44, height: 44, borderRadius: 22, background: "linear-gradient(145deg,#FF9A45,#E84A1E)" }} />
        <div style={{ position: "absolute", left: 74, top: 18 }}>{typed}<span style={{ color: "#FF7A22", opacity: f < s(42) && Math.floor(f / 12) % 2 === 0 ? 1 : 0 }}>|</span></div>
        <div style={{ position: "absolute", right: 28, top: 19, color: "#FF8A2A", fontSize: 20 }}>Publicar</div>
      </div>
    </>
  );
};

export const V09: React.FC = () => {
  const f = useCurrentFrame();
  const scene = SCENES.find((c) => f >= s(c.from) && f < s(c.to)) ?? SCENES[SCENES.length - 1];
  const breathe = 0.85 + 0.15 * Math.sin(f / 21);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 80% at 50% 45%, #131217, #0c0b0e)" }}>
      <AbsoluteFill style={{ opacity: breathe, background: "radial-gradient(420px 460px at 50% 53%, rgba(122,52,26,.42), transparent 72%)" }} />
      <div style={{ position: "absolute", inset: 26, border: "1px solid rgba(255,255,255,.035)", borderRadius: 6 }} />
      <At x={360} y={143}>
        <div style={{ fontFamily: MONO, fontSize: 17, letterSpacing: 5, color: "#55545b", whiteSpace: "nowrap" }}>SEUPERFIL.STUDIO</div>
      </At>

      <Stage from={0.34} to={3.85}><Robot y={700} from={0.36} /></Stage>
      <Stage from={4.55} to={7.17}><Apps /></Stage>
      <Stage from={7.3} to={9.1}><AppIcon /></Stage>
      <Stage from={9.4} to={13.9}><Timeline /></Stage>
      <Stage from={14.1} to={19.9}>
        <Editor />
        {f >= s(18.3) ? <Strip /> : null}
      </Stage>
      <Stage from={20.0} to={22.5}><Render /></Stage>
      <Stage from={22.6} to={26.8}><Voice /></Stage>
      <Stage from={26.9} to={36.2}><Chat /></Stage>
      <Stage from={36.35} to={39.25}><Prompt /></Stage>
      <Stage from={39.35} to={44}><Cta /></Stage>

      <Title key={scene.from} scene={scene} />

      <div style={{ position: "absolute", left: 53, top: 1073, width: 614, height: 3, background: "#26252b" }} />
      <div style={{ position: "absolute", left: 53, top: 1072, height: 5, borderRadius: 3, width: (614 * f) / 1301, background: GRAD, boxShadow: "0 0 12px rgba(255,110,40,.7)" }} />
    </AbsoluteFill>
  );
};
