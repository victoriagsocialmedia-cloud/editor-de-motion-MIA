import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/InterTight";
import { loadFont as loadScript } from "@remotion/google-fonts/Lobster";
import { At, Pic, easeIn, lerp, p } from "./kit";

const { fontFamily: SANS } = loadInter("normal", { weights: ["500", "700"], subsets: ["latin"] });
const { fontFamily: SCRIPT } = loadScript("normal", { weights: ["400"], subsets: ["latin"] });

const RED = "#E8101B";
const CREAM = "#F9F6EE";
const BLACK = "#050505";

/** palavra que entra no quadro `at` (25 fps) */
const W: React.FC<{
  at: number;
  t: string;
  size: number;
  red?: boolean;
  color?: string;
  glow?: boolean;
}> = ({ at, t, size, red, color = "#111", glow }) => {
  const f = useCurrentFrame();
  const k = p(f, at, 5);
  const c = red ? RED : color;
  return (
    <span
      style={{
        display: "inline-block",
        fontFamily: SANS,
        fontWeight: red ? 700 : 500,
        fontSize: size,
        letterSpacing: -size * 0.045,
        lineHeight: 1,
        color: c,
        opacity: k,
        translate: `0px ${(1 - k) * 12}px`,
        filter: `blur(${(1 - k) * 4}px)`,
        textShadow: glow ? `0 0 28px ${red ? "rgba(232,16,27,.75)" : "rgba(255,255,255,.45)"}` : undefined,
      }}
    >
      {t}
    </span>
  );
};

const Row: React.FC<{ children: React.ReactNode; gap?: number }> = ({ children, gap = 12 }) => (
  <div style={{ display: "flex", gap, alignItems: "baseline", whiteSpace: "nowrap" }}>{children}</div>
);

const Grid: React.FC<{ x: number; y: number; w: number; h: number; dark?: boolean }> = ({ x, y, w, h, dark }) => (
  <svg
    style={{
      position: "absolute",
      left: x,
      top: y,
      maskImage: "radial-gradient(closest-side, #000 55%, transparent)",
    }}
    width={w}
    height={h}
  >
    <defs>
      <pattern id={dark ? "gd" : "gl"} width="50" height="50" patternUnits="userSpaceOnUse">
        <path d="M50 0H0V50" fill="none" stroke={dark ? "#555" : "#cfccc4"} strokeWidth="1.2" />
        <circle cx="1.5" cy="1.5" r="3" fill={dark ? "#888" : "#a8a59d"} />
      </pattern>
    </defs>
    <rect width={w} height={h} fill={`url(#${dark ? "gd" : "gl"})`} />
  </svg>
);

const Band: React.FC<{ k: number; shift?: number }> = ({ k, shift = 0 }) => (
  <svg style={{ position: "absolute", inset: 0, translate: `${shift}px 0px` }} width={720} height={1280}>
    <path
      d="M120 -60 C 360 180, 300 520, 380 800 C 450 1060, 590 1200, 800 1300"
      fill="none"
      stroke="#BCBAB4"
      strokeWidth={130}
      pathLength={1}
      strokeDasharray={1}
      strokeDashoffset={1 - k}
    />
  </svg>
);

const Badge: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <At x={x} y={y}>
    <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#222", fontFamily: SANS }}>
      <div style={{ width: 24, height: 24, borderRadius: 12, background: "conic-gradient(#222 25%, #ddd 0 50%, #222 0 75%, #ddd 0)" }} />
      <b style={{ fontSize: 15, background: "#222", color: "#fff", padding: "1px 6px", borderRadius: 3 }}>HD</b>
      <div style={{ fontSize: 7, lineHeight: "9px", width: 96, border: "1px solid #999", padding: 2 }}>
        FOR INTERNATIONAL USE ONLY · NOT FOR RESALE
      </div>
      <b style={{ fontSize: 12, border: "2px solid #222", borderRadius: 12, padding: "2px 3px" }}>4K</b>
    </div>
  </At>
);

const Barcode: React.FC = () => (
  <div style={{ position: "absolute", left: 436, top: 178, display: "flex", gap: 3, height: 70 }}>
    {[3, 1, 2, 5, 1, 2, 1, 4, 2, 1, 3, 1, 5, 2, 1, 3, 2, 4, 1, 2, 3, 1].map((w, i) => (
      <div key={i} style={{ width: w * 1.6, background: "#111" }} />
    ))}
  </div>
);

const S1: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = lerp(0.86, 1, p(f, 0, 14)) + f * 0.0016 + p(f, 35, 6, easeIn) * 0.35;
  const fly = p(f, 2, 32);
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <AbsoluteFill style={{ scale: String(zoom) }}>
        <Grid x={180} y={380} w={460} h={500} />
        <Barcode />
        <Badge x={430} y={1122} />
        <At x={lerp(210, 35, p(f, 0, 16))} y={700}>
          <Pic
            name="lampada"
            w={870}
            style={{
              rotate: `${lerp(8, 30, p(f, 0, 30))}deg`,
              filter: "drop-shadow(18px 28px 30px rgba(0,0,0,.28))",
            }}
          />
        </At>
        <At x={352} y={502}>
          <Row>
            <W at={3} t="You’ve" size={56} />
            <W at={6} t="got" size={56} />
            <W at={12} t="the" size={56} />
          </Row>
        </At>
        <At x={375} y={578}>
          <Row>
            <W at={18} t="ideas" size={80} red />
            <W at={21} t="and" size={60} />
          </Row>
        </At>
        <At x={428} y={668}>
          <W at={29} t="content" size={90} red />
        </At>
        <At x={lerp(330, 585, fly)} y={lerp(690, 625, fly) + Math.sin(f / 2.2) * 12}>
          <Pic name="borboleta" w={92} style={{ scale: `${0.72 + 0.28 * Math.abs(Math.sin(f / 1.7))} 1`, opacity: p(f, 2, 3) }} />
        </At>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const S2: React.FC = () => {
  const f = useCurrentFrame() - 41;
  const s = lerp(0.62, 1, p(f, 0, 14)) + Math.max(0, f - 14) * 0.003;
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <AbsoluteFill style={{ scale: String(s), transformOrigin: "360px 560px" }}>
        <div style={{ position: "absolute", left: 30, top: 150, width: 660, height: 900, background: "radial-gradient(closest-side, rgba(255,255,255,.2), transparent)" }} />
        <At x={360} y={880}>
          <Pic
            name="terno"
            w={600}
            style={{ maskImage: "linear-gradient(#000 70%, transparent 96%)", filter: "grayscale(1) contrast(1.25) drop-shadow(0 0 18px rgba(255,255,255,.35))" }}
          />
        </At>
        <At x={360} y={346}>
          <div style={{ width: 420, height: 420, borderRadius: 210, background: "#fff", flexShrink: 0, boxShadow: "0 0 60px rgba(255,255,255,.55)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <Row>
              <W at={42} t="But" size={76} color="#333" />
              <W at={47} t="your" size={76} color="#333" />
            </Row>
            <Row gap={0}>
              <W at={53} t="growth" size={96} red />
              <W at={53} t="?" size={96} color="#333" />
            </Row>
          </div>
        </At>
      </AbsoluteFill>
      <At x={360} y={1040}>
        <Row gap={20}>
          <W at={63} t="still" size={128} color="#fff" glow />
          <W at={69} t="stuck" size={128} color="#fff" glow />
        </Row>
      </At>
    </AbsoluteFill>
  );
};

/** telas pretas com frase central */
const Dark: React.FC<{ from: number; children: React.ReactNode; y?: number }> = ({ from, children, y = 640 }) => {
  const f = useCurrentFrame() - from;
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <At x={360} y={y}>
        <div style={{ scale: String(1.08 - 0.08 * p(f, 0, 10) + f * 0.002), display: "flex", flexDirection: "column", alignItems: "center" }}>{children}</div>
      </At>
    </AbsoluteFill>
  );
};

/** cena clara com emoji central, faixa curva e cópias nos cantos */
const Emoji: React.FC<{ from: number; end: number; asset: string; children: React.ReactNode; y: number }> = ({ from, end, asset, children, y }) => {
  const f = useCurrentFrame() - from;
  const out = p(useCurrentFrame(), end - 6, 6, easeIn);
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <AbsoluteFill style={{ rotate: `${out * 18}deg`, scale: String(1 + f * 0.002) }}>
        <Band k={p(f, 1, 9)} />
        <Grid x={150} y={470} w={420} h={420} />
        <At x={730 - f * 1.2} y={40 - f}>
          <Pic name={asset} w={330} style={{ filter: "blur(6px)", opacity: 0.75 }} />
        </At>
        <At x={20 - f * 1.4} y={1200 + f * 2}>
          <Pic name={asset} w={400} style={{ filter: "blur(7px)", opacity: 0.75 }} />
        </At>
        <At x={360} y={y}>{children}</At>
        <At x={360} y={700 + Math.sin(f / 6) * 6}>
          <Pic name={asset} w={asset === "oculos" ? 252 : 318} style={{ scale: String(lerp(0.45, 1, p(f, 0, 9))), filter: "drop-shadow(10px 20px 22px rgba(0,0,0,.22))" }} />
        </At>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Case: React.FC = () => {
  const f = useCurrentFrame() - 149;
  const k = p(f, 0, 16);
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <AbsoluteFill style={{ scale: String(lerp(0.5, 1, k) + f * 0.002), rotate: `${(1 - k) * -40}deg` }}>
        <Grid x={110} y={380} w={500} h={520} dark />
        <At x={360} y={620}>
          <Pic name="maleta" w={540} style={{ filter: "brightness(.92) drop-shadow(0 0 24px rgba(255,255,255,.18))" }} />
        </At>
        <At x={360} y={360}>
          <div style={{ rotate: "-8deg" }}>
            <Row>
              <W at={150} t="And" size={52} color="#fff" glow />
              <W at={156} t="the" size={52} color="#fff" glow />
              <W at={159} t="audience" size={78} red glow />
            </Row>
          </div>
        </At>
        <At x={495} y={905}>
          <Row>
            <W at={168} t="is" size={52} color="#fff" glow />
            <W at={171} t="the" size={52} color="#fff" glow />
            <W at={173} t="real" size={52} color="#fff" glow />
          </Row>
        </At>
        <At x={220} y={985}>
          <W at={178} t="money" size={92} red glow />
        </At>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const ICONS = [
  <path key="a" d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 21 21 3" />,
  <path key="b" d="M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12 21 3" />,
  <path key="c" d="M3 8h18v8H3zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM4 21 20 3" />,
];

const Note: React.FC = () => {
  const f = useCurrentFrame() - 188;
  const items: [number, string][] = [[190, "No eyeballs"], [207, "No impact"], [222, "No earnings"]];
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <Band k={p(f, 0, 10)} shift={-60} />
      <At x={360} y={645}>
        <div style={{ width: 370, height: 525, flexShrink: 0, background: "#8E8E8C", boxShadow: "14px 22px 40px rgba(0,0,0,.3)", scale: String(lerp(0.72, 1, p(f, 0, 30))), position: "relative", color: "#fff", fontFamily: SANS }}>
          <div style={{ position: "absolute", left: 162, top: -4, width: 46, height: 46, borderRadius: 23, background: "radial-gradient(circle at 35% 30%, #ff6a6a, #b3000c 60%, #5c0006)", boxShadow: "-8px 16px 14px rgba(0,0,0,.35)" }} />
          <div style={{ textAlign: "center", fontSize: 100, fontWeight: 700, letterSpacing: -3, marginTop: 52, lineHeight: 1.1 }}>Value</div>
          <div style={{ height: 8, background: "#3a3a3a", margin: "10px 40px 26px" }} />
          {items.map(([at, t], i) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 26px", fontSize: 47, fontWeight: 500, letterSpacing: -2, opacity: p(useCurrentFrameSafe(f), at - 188, 6), translate: `0px ${(1 - p(f, at - 188, 6)) * 18}px` }}>
              <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#111" strokeWidth="2.4" strokeLinecap="round">{ICONS[i]}</svg>
              {t}
            </div>
          ))}
        </div>
      </At>
    </AbsoluteFill>
  );
};
const useCurrentFrameSafe = (n: number) => n;

/** pulso circular */
const Pulse: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame() - from;
  if (f < 0 || f > 14) return null;
  const d = p(f, 0, 14, (t) => t * t) * 1700;
  return (
    <At x={360} y={640}>
      <div style={{ width: d, height: d, flexShrink: 0, borderRadius: d, background: "rgba(232,16,40,.28)", border: "10px solid rgba(232,16,40,.7)", opacity: 1 - p(f, 7, 7, (t) => t) }} />
    </At>
  );
};

const Algo: React.FC = () => {
  const f = useCurrentFrame() - 239;
  return (
    <AbsoluteFill style={{ background: CREAM, opacity: 1 - p(useCurrentFrame(), 281, 6) }}>
      <At x={360} y={575}>
        <div style={{ fontFamily: SCRIPT, fontSize: 138, whiteSpace: "nowrap", paddingBlock: 20, background: "linear-gradient(90deg,#4B3BA8,#A32F91 40%,#E4573A 75%,#F6C333)", WebkitBackgroundClip: "text", color: "transparent", scale: String(lerp(0.15, 1, p(f, 0, 6)) - 0.08 * p(f, 6, 12)) }}>
          Algorithm
        </div>
      </At>
      <Pulse from={250} />
      <At x={360} y={695}>
        <Row>
          <W at={257} t="doesn’t" size={50} />
          <W at={263} t="reward" size={78} red />
          <W at={267} t="effort" size={50} />
        </Row>
      </At>
    </AbsoluteFill>
  );
};

const Strategy: React.FC = () => {
  const f = useCurrentFrame() - 288;
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <AbsoluteFill style={{ scale: String(1 + f * 0.0025) }}>
        <At x={360} y={590}>
          <Row>
            <W at={288} t="It" size={66} />
            <W at={291} t="rewards" size={66} />
          </Row>
        </At>
        <At x={360} y={668}>
          <W at={297} t="strategy" size={112} red />
        </At>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const ProfileCard: React.FC = () => {
  const st = (n: string, l: string) => (
    <div style={{ width: 120 }}>
      <b style={{ fontSize: 28 }}>{n}</b>
      <div style={{ fontSize: 23 }}>{l}</div>
    </div>
  );
  return (
    <div style={{ width: 672, height: 456, flexShrink: 0, borderRadius: 24, background: "linear-gradient(160deg,#2b2d33,#222328)", color: "#fff", fontFamily: SANS, fontWeight: 500, padding: "22px 24px", boxSizing: "border-box", position: "relative", boxShadow: "0 0 80px rgba(255,255,255,.08)" }}>
      <b style={{ fontSize: 38 }}>seu_perfil ⌄</b>
      <span style={{ position: "absolute", right: 28, top: 20, fontSize: 40, letterSpacing: 18 }}>⊕≡</span>
      <div style={{ position: "absolute", left: 28, top: 136, width: 150, height: 150, borderRadius: 75, background: "#c92b22", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SCRIPT, fontSize: 52 }}>você</div>
      <div style={{ position: "absolute", left: 222, top: 142, fontSize: 28, fontWeight: 700 }}>Seu Nome | Editor de Vídeo 🎬</div>
      <div style={{ position: "absolute", left: 222, top: 196, display: "flex", gap: 24 }}>
        {st("19", "posts")}
        {st("504", "followers")}
        {st("68", "following")}
      </div>
      <div style={{ position: "absolute", left: 24, top: 308, fontSize: 26, lineHeight: "31px" }}>
        <div style={{ color: "#9a9ca3" }}>Editor</div>
        Helping Creators &amp; Brands Grow with High-Quality
        <br />Video Editing
        <br />Specializing in Short Form 💥
        <br />🚀 DM “Grow” to get started
      </div>
    </div>
  );
};

const Profile: React.FC = () => {
  const f = useCurrentFrame() - 318;
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <At x={360} y={lerp(650, 682, p(f, 0, 36))}>
        <div style={{ scale: String(lerp(0.7, 1, p(f, 0, 30))), filter: `blur(${(1 - p(f, 0, 6)) * 6}px)` }}>
          <ProfileCard />
        </div>
      </At>
    </AbsoluteFill>
  );
};

const Keys: React.FC = () => {
  const f = useCurrentFrame() - 354;
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <Badge x={360} y={195} />
      <At x={lerp(520, 490, p(f, 0, 20))} y={lerp(1180, 1120, p(f, 0, 20))}>
        <Pic name="teclado" w={820} style={{ rotate: `${lerp(34, 24, p(f, 0, 34))}deg`, filter: "drop-shadow(-10px 24px 26px rgba(0,0,0,.3))" }} />
      </At>
      <At x={360} y={495}>
        <Row>
          <W at={357} t="Your" size={64} />
          <W at={363} t="content’s" size={64} />
        </Row>
      </At>
      <At x={360} y={575}>
        <Row gap={18}>
          <W at={369} t="working" size={104} red />
          <W at={373} t="hard" size={104} red />
        </Row>
      </At>
    </AbsoluteFill>
  );
};

/** círculo preto que engole a tela */
const Swallow: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame() - from;
  if (f < 0 || f > 5) return null;
  const d = [130, 330, 640, 960, 1350, 1750][f];
  return (
    <At x={360} y={640}>
      <div style={{ width: d, height: d, flexShrink: 0, borderRadius: d, background: BLACK, boxShadow: "inset 0 0 80px #333" }} />
    </At>
  );
};

export const V01: React.FC = () => {
  const f = useCurrentFrame();
  let scene: React.ReactNode;
  if (f < 41) scene = <S1 />;
  else if (f < 80) scene = <S2 />;
  else if (f < 103)
    scene = (
      <Dark from={80}>
        <Row>
          <W at={81} t="Because" size={50} color="#fff" glow />
          <W at={84} t="content" size={68} red glow />
        </Row>
      </Dark>
    );
  else if (f < 122)
    scene = (
      <Dark from={103}>
        <Row>
          <W at={104} t="without" size={66} color="#fff" glow />
          <W at={106} t="an" size={66} color="#fff" glow />
        </Row>
        <W at={108} t="audience" size={94} red glow />
      </Dark>
    );
  else if (f < 149)
    scene = (
      <Emoji from={122} end={149} asset="palhaco" y={485}>
        <Row>
          <W at={125} t="is" size={68} />
          <W at={129} t="just" size={68} />
          <W at={134} t="noise" size={96} red />
        </Row>
      </Emoji>
    );
  else if (f < 188) scene = <Case />;
  else if (f < 239) scene = <Note />;
  else if (f < 287) scene = <Algo />;
  else if (f < 318) scene = <Strategy />;
  else if (f < 354) scene = <Profile />;
  else if (f < 389) scene = <Keys />;
  else if (f < 410)
    scene = (
      <Emoji from={389} end={414} asset="oculos" y={600}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", translate: "0px -10px" }}>
          <Row gap={18}>
            <W at={390} t="But" size={92} />
            <W at={395} t="not" size={92} />
          </Row>
          <W at={398} t="smart" size={160} red />
        </div>
      </Emoji>
    );
  else if (f < 429)
    scene = (
      <Dark from={410}>
        <Row gap={10}>
          <W at={411} t="Hit" size={52} color="#fff" glow />
          <W at={412} t="the" size={52} color="#fff" glow />
          <W at={414} t="DM" size={70} red glow />
          <W at={417} t="button" size={52} color="#fff" glow />
        </Row>
      </Dark>
    );
  else
    scene = (
      <Dark from={429}>
        <Row gap={10}>
          <W at={429} t="to" size={52} color="#fff" glow />
          <W at={432} t="fix" size={70} red glow />
          <W at={435} t="that" size={52} color="#fff" glow />
        </Row>
      </Dark>
    );
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      {scene}
      <Swallow from={314} />
      <Swallow from={406} />
      {f >= 36 && f < 38 ? <AbsoluteFill style={{ background: "rgba(0,0,0,.45)" }} /> : null}
    </AbsoluteFill>
  );
};
