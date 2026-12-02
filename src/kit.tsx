import React from "react";
import { Easing, Img, interpolate, staticFile } from "remotion";

export const ease = Easing.bezier(0.16, 1, 0.3, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);

/** 0→1 entre dois quadros, com clamp */
export const p = (f: number, from: number, dur: number, e = ease) =>
  interpolate(f, [from, from + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: e,
  });

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** posiciona pelo centro */
export const At: React.FC<{
  x: number;
  y: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ x, y, children, style }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: 0,
      height: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Pic: React.FC<{
  name: string;
  w: number;
  style?: React.CSSProperties;
}> = ({ name, w, style }) => (
  <Img
    src={staticFile(`assets/${name}.png`)}
    style={{ width: w, flexShrink: 0, maxWidth: "none", ...style }}
  />
);
