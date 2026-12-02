/** Fontes do Google Fonts disponíveis no editor (com acentos do português). */
import { loadFont as interTight } from "@remotion/google-fonts/InterTight";
import { loadFont as poppins } from "@remotion/google-fonts/Poppins";
import { loadFont as montserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as spaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as archivoBlack } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as anton } from "@remotion/google-fonts/Anton";
import { loadFont as bebas } from "@remotion/google-fonts/BebasNeue";
import { loadFont as playfair } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as fraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as dmSerif } from "@remotion/google-fonts/DMSerifDisplay";
import { loadFont as garamond } from "@remotion/google-fonts/EBGaramond";
import { loadFont as caveat } from "@remotion/google-fonts/Caveat";

const sub = { subsets: ["latin", "latin-ext"] as ("latin" | "latin-ext")[] };
const f = (r: { fontFamily: string }) => r.fontFamily;

export type Fonte = { nome: string; familia: string; peso: number; italico?: boolean; maiusculas?: boolean; tipo: string };

export const FONTES_TITULO = {
  inter: { nome: "Inter Tight", familia: f(interTight("normal", { weights: ["500", "800"], ...sub })), peso: 800, tipo: "grotesca fechada" },
  poppins: { nome: "Poppins", familia: f(poppins("normal", { weights: ["500", "700"], ...sub })), peso: 700, tipo: "geométrica" },
  montserrat: { nome: "Montserrat", familia: f(montserrat("normal", { weights: ["500", "800"], ...sub })), peso: 800, tipo: "geométrica larga" },
  space: { nome: "Space Grotesk", familia: f(spaceGrotesk("normal", { weights: ["500", "700"], ...sub })), peso: 700, tipo: "tech" },
  archivo: { nome: "Archivo Black", familia: f(archivoBlack("normal", { weights: ["400"], ...sub })), peso: 400, tipo: "pesada" },
  anton: { nome: "Anton", familia: f(anton("normal", { weights: ["400"], ...sub })), peso: 400, maiusculas: true, tipo: "condensada" },
  bebas: { nome: "Bebas Neue", familia: f(bebas("normal", { weights: ["400"], ...sub })), peso: 400, maiusculas: true, tipo: "condensada alta" },
  playfair: { nome: "Playfair Display", familia: f(playfair("normal", { weights: ["800"], ...sub })), peso: 800, tipo: "serifa elegante" },
  fraunces: { nome: "Fraunces", familia: f(fraunces("normal", { weights: ["800"], ...sub })), peso: 800, tipo: "serifa moderna" },
  dmserif: { nome: "DM Serif Display", familia: f(dmSerif("normal", { weights: ["400"], ...sub })), peso: 400, tipo: "serifa editorial" },
} satisfies Record<string, Fonte>;

export const FONTES_APOIO = {
  garamond: { nome: "EB Garamond itálico", familia: f(garamond("italic", { weights: ["500"], ...sub })), peso: 500, italico: true, tipo: "serifa clássica" },
  playfair: { nome: "Playfair itálico", familia: f(playfair("italic", { weights: ["500"], ...sub })), peso: 500, italico: true, tipo: "serifa elegante" },
  fraunces: { nome: "Fraunces itálico", familia: f(fraunces("italic", { weights: ["400"], ...sub })), peso: 400, italico: true, tipo: "serifa moderna" },
  inter: { nome: "Inter Tight", familia: FONTES_TITULO.inter.familia, peso: 500, tipo: "grotesca" },
  poppins: { nome: "Poppins", familia: FONTES_TITULO.poppins.familia, peso: 500, tipo: "geométrica" },
  montserrat: { nome: "Montserrat", familia: FONTES_TITULO.montserrat.familia, peso: 500, tipo: "geométrica" },
  space: { nome: "Space Grotesk", familia: FONTES_TITULO.space.familia, peso: 500, tipo: "tech" },
  caveat: { nome: "Caveat", familia: f(caveat("normal", { weights: ["600"], ...sub })), peso: 600, tipo: "manuscrita" },
} satisfies Record<string, Fonte>;

export type FonteTitulo = keyof typeof FONTES_TITULO;
export type FonteApoio = keyof typeof FONTES_APOIO;
