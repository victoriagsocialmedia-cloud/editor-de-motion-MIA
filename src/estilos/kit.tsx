/** Componentes base. Cores, fontes e tamanhos vêm de quem usa. */
import React from "react";
import { Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const ease = Easing.bezier(0.16, 1, 0.3, 1); // chega rápido, assenta devagar
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0); // acelera para fora

/** 0→1 entre dois quadros, travado nas pontas */
export const p = (f: number, from: number, dur: number, e = ease) =>
  interpolate(f, [from, from + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** posiciona pelo centro */
export const At: React.FC<{ x: number; y: number; children: React.ReactNode }> = ({ x, y, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
    {children}
  </div>
);

/** Palavra que entra no segundo `at`: sobe, foca e, se `marker`, recebe marca-texto (M1/M2). */
export const Word: React.FC<{ t: string; at: number; size: number; color?: string; marker?: string }> = ({ t, at, size, color, marker }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = Math.round(at * fps);
  const k = p(f, start, Math.round(fps * 0.23));
  const m = p(f, start + Math.round(fps * 0.13), Math.round(fps * 0.33));
  return (
    <span style={{ position: "relative", display: "inline-block", marginRight: size * 0.23, color, opacity: k, translate: `0px ${(1 - k) * 18}px`, filter: k < 1 ? `blur(${(1 - k) * 7}px)` : undefined }}>
      {marker ? <span style={{ position: "absolute", left: -6, right: -6, top: "12%", bottom: "6%", background: marker, transformOrigin: "left", scale: `${m} 1` }} /> : null}
      <span style={{ position: "relative" }}>{t}</span>
    </span>
  );
};

/** PNG recortado (em public/) com sombra de contato e flutuação (famílias C e A). */
export const FloatingObject: React.FC<{ src: string; w: number; x: number; y: number; tilt?: number; shadow?: boolean }> = ({ src, w, x, y, tilt = 0, shadow = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = f / fps;
  return (
    <>
      {shadow ? <div style={{ position: "absolute", left: x - w * 0.36, top: y + w * 0.4, width: w * 0.72, height: w * 0.08, borderRadius: "50%", background: "rgba(30,25,20,.3)", filter: "blur(22px)" }} /> : null}
      <At x={x} y={y + Math.sin(s * 1.8) * 7}>
        <Img src={staticFile(src)} style={{ width: w, maxWidth: "none", flexShrink: 0, rotate: `${tilt + Math.sin(s) * 1.2}deg` }} />
      </At>
    </>
  );
};

/** Troca de cena em queda (M8): entra caindo do topo, sai acelerando para baixo. */
export const DropScene: React.FC<{ start: number; end: number; isLast?: boolean; children: React.ReactNode }> = ({ start, end, isLast, children }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = p(f, Math.round(start * fps), Math.round(fps * 0.46));
  const outDur = Math.round(fps * 0.2);
  const out = isLast ? 0 : p(f, Math.round(end * fps) - outDur, outDur, easeIn);
  return (
    <div style={{ position: "absolute", inset: 0, translate: `0px ${(1 - a) * -230 + out * 620}px`, scale: `1 ${1 + out * 0.35}`, opacity: a * (1 - out), filter: `blur(${(1 - a) * 12 + out * 14}px)` }}>
      {children}
    </div>
  );
};
