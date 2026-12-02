/** Paralaxe 2.5D guiada por depth map (branco = perto). Use o arquivo *_warp.png. Render com --gl=angle. */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/** movimento de "câmera" em ciclo; `strength` é o deslocamento horizontal máximo (fração da imagem) */
export const useCameraDrift = (strength = 0.034, seconds = 4) => {
  const a = (useCurrentFrame() / (useVideoConfig().fps * seconds)) * Math.PI * 2;
  return { x: Math.sin(a) * strength, y: Math.cos(a) * strength * 0.35 };
};

const VERT = `attribute vec2 p; varying vec2 uv;
void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `precision highp float;
varying vec2 uv; uniform sampler2D img, depth; uniform vec2 shift; uniform float focus, zoom;
void main(){
  vec2 base = (uv - .5) * zoom + .5;
  vec2 s = base;
  for (int i = 0; i < 8; i++) s = mix(s, base - shift * (texture2D(depth, s).r - focus), .7);
  vec2 inside = step(vec2(0.), s) * step(s, vec2(1.));
  gl_FragColor = texture2D(img, s) * inside.x * inside.y;
}`;

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error(`Não carregou: ${src}`));
    i.src = src;
  });

type Props = {
  /** caminhos dentro de public/ */
  src: string;
  depth: string;
  /** tamanho em que a imagem deve aparecer */
  w: number;
  h?: number;
  shiftX: number;
  shiftY: number;
  /** profundidade que fica parada (0 a 1); o que está à frente e atrás se move em sentidos opostos */
  focus?: number;
  /**
   * "cutout" (PNG transparente): cria folga em volta, para o recorte não bater na margem.
   * "photo" (com fundo): aproxima um pouco, para a borda da foto não aparecer.
   */
  mode?: "cutout" | "photo";
  style?: React.CSSProperties;
};

/** Mantenha o mesmo elemento só para a mesma imagem: ao trocar de `src`, passe `key={src}`. */
export const DepthImage: React.FC<Props> = ({ src, depth, w, h = w, shiftX, shiftY, focus = 0.55, mode = "cutout", style }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const gl = useRef<{ ctx: WebGLRenderingContext; prog: WebGLProgram } | null>(null);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender(`depth ${src}`));
  const zoom = mode === "cutout" ? 1.12 : 0.92;
  const box = mode === "cutout" ? zoom : 1;
  // resolução interna proporcional ao tamanho exibido, com sobra para --scale=1.5
  const res = Math.min(2, 2048 / (Math.max(w, h) * box));

  useEffect(() => {
    Promise.all([load(staticFile(src)), load(staticFile(depth))])
      .then(([image, map]) => {
        const ctx = canvas.current!.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true });
        if (!ctx) throw new Error("WebGL indisponível: renderize com --gl=angle");
        const prog = ctx.createProgram()!;
        for (const [type, code] of [[ctx.VERTEX_SHADER, VERT], [ctx.FRAGMENT_SHADER, FRAG]] as const) {
          const sh = ctx.createShader(type)!;
          ctx.shaderSource(sh, code);
          ctx.compileShader(sh);
          if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS)) throw new Error(ctx.getShaderInfoLog(sh) ?? "shader");
          ctx.attachShader(prog, sh);
        }
        ctx.linkProgram(prog);
        ctx.useProgram(prog);
        ctx.bindBuffer(ctx.ARRAY_BUFFER, ctx.createBuffer());
        ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW);
        const loc = ctx.getAttribLocation(prog, "p");
        ctx.enableVertexAttribArray(loc);
        ctx.vertexAttribPointer(loc, 2, ctx.FLOAT, false, 0, 0);
        [image, map].forEach((source, unit) => {
          ctx.activeTexture(ctx.TEXTURE0 + unit);
          ctx.bindTexture(ctx.TEXTURE_2D, ctx.createTexture());
          ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 0);
          // sem mipmap e com clamp: aceita imagens de qualquer proporção no WebGL 1
          for (const wrap of [ctx.TEXTURE_WRAP_S, ctx.TEXTURE_WRAP_T]) ctx.texParameteri(ctx.TEXTURE_2D, wrap, ctx.CLAMP_TO_EDGE);
          ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
          ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, source);
        });
        ctx.uniform1i(ctx.getUniformLocation(prog, "img"), 0);
        ctx.uniform1i(ctx.getUniformLocation(prog, "depth"), 1);
        gl.current = { ctx, prog };
        setReady(true);
      })
      .catch((e) => cancelRender(e));
  }, [src, depth]);

  useLayoutEffect(() => {
    if (!ready || !gl.current) return;
    const { ctx, prog } = gl.current;
    ctx.viewport(0, 0, ctx.drawingBufferWidth, ctx.drawingBufferHeight);
    ctx.uniform2f(ctx.getUniformLocation(prog, "shift"), shiftX, shiftY);
    ctx.uniform1f(ctx.getUniformLocation(prog, "focus"), focus);
    ctx.uniform1f(ctx.getUniformLocation(prog, "zoom"), zoom);
    ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4);
    continueRender(handle);
  }, [ready, shiftX, shiftY, focus, zoom, handle]);

  return (
    <canvas
      ref={canvas}
      width={Math.round(w * box * res)}
      height={Math.round(h * box * res)}
      style={{ width: w * box, height: h * box, flexShrink: 0, maxWidth: "none", ...style }}
    />
  );
};
