import React from "react";
import { Composition } from "remotion";
import { Inss, InssDepth, INSS_DURATION } from "./Inss";
import { Estilos, calcular } from "./estilos/Estilos";
import { NARRACAO } from "./estilos/narracao";
import { EditorVideo, calcularEditor } from "./editor/Video";
import { EXEMPLO } from "./editor/exemplo";
import { V01 } from "./V01";
import { V09 } from "./V09";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Editor" component={EditorVideo} durationInFrames={300} fps={30} width={720} height={1280} defaultProps={EXEMPLO} calculateMetadata={calcularEditor} />
      <Composition id="Inss" component={Inss} durationInFrames={INSS_DURATION} fps={30} width={720} height={1280} />
      <Composition id="InssDepth" component={InssDepth} durationInFrames={INSS_DURATION} fps={30} width={720} height={1280} />
      <Composition id="Estilos" component={Estilos} durationInFrames={900} fps={30} width={720} height={1280} defaultProps={{ ritmo: 1, tempos: null }} calculateMetadata={calcular} />
      <Composition id="EstilosNarrado" component={Estilos} durationInFrames={900} fps={30} width={720} height={1280} defaultProps={{ ritmo: 1, tempos: { starts: NARRACAO.starts, audioEnd: NARRACAO.audioEnd }, audio: NARRACAO.audio }} calculateMetadata={calcular} />
      <Composition id="V01" component={V01} durationInFrames={445} fps={25} width={720} height={1280} />
      <Composition id="V09" component={V09} durationInFrames={1302} fps={30} width={720} height={1280} />
    </>
  );
};
