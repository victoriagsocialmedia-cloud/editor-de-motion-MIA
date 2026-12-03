/** As 18 referências enviadas no início, como estilos prontos (aproximações, não cópias). */
import type { Legenda, Modelo, Transicao } from "./Video";
import type { FonteApoio, FonteTitulo } from "./fontes";

export type Referencia = {
  id: string;
  nome: string;
  link: string;
  descricao: string;
  modelo: Modelo;
  transicao: Transicao;
  legenda: Legenda;
  fonteTitulo: FonteTitulo;
  fonteApoio: FonteApoio;
  destaque: string;
  marcador: string;
  temaGancho: "claro" | "escuro";
};

const r = (id: string, codigo: string, nome: string, descricao: string, modelo: Modelo, transicao: Transicao, legenda: Legenda, fonteTitulo: FonteTitulo, fonteApoio: FonteApoio, destaque: string, marcador: string, temaGancho: "claro" | "escuro" = "claro"): Referencia => ({
  id, nome, link: `https://pin.it/${codigo}`, descricao, modelo, transicao, legenda, fonteTitulo, fonteApoio, destaque, marcador, temaGancho,
});

export const REFERENCIAS: Referencia[] = [
  r("V01", "2vvIWi6H7", "Gancho claro/preto", "Texto forte, destaque vermelho, círculo preto", "gancho", "circulo", "subir", "inter", "inter", "#E8101B", "#F6DA3C"),
  r("V02", "1lEWTAYqJ", "Minimal branco e dourado", "Respiro, serifa dourada, whip vertical", "minimal", "whip", "deslizar", "playfair", "inter", "#C9961A", "#F6E3A6"),
  r("V03", "4m78WsH9I", "Lançamento SaaS verde", "Cartões de app e verde-lima", "lancamento", "zoom", "pop", "poppins", "space", "#4E9A2E", "#D7EFB4"),
  r("V04", "fNRGDWJnd", "Agência bold", "Cor chapada e letra enorme", "agencia", "zoom", "pop", "poppins", "poppins", "#C20413", "#F4B405"),
  r("V05", "7qIkr49FE", "Explainer SaaS limpo", "Menta, rótulo mono e cartão", "saas", "whip", "subir", "inter", "space", "#13A862", "#CDEBDD"),
  r("V06", "7FynlX4cG", "Grunge editorial", "Papel, pincelada vermelha e serifa", "papel", "queda", "maquina", "playfair", "playfair", "#DB4334", "#F2B8B0"),
  r("V07", "5CGb3u8cf", "Showcase mixed media", "Escuro com amarelo e câmera forte", "showcase", "zoom", "deslizar", "inter", "inter", "#F2C50B", "#4A3B12"),
  r("V08", "3nqoolhJQ", "Documentário P&B vermelho", "Vinheta, caixa vermelha e script", "cinema", "zoom", "subir", "montserrat", "caveat", "#B20408", "#B20408"),
  r("V09", "5OlFP18wn", "Escuro com mascote", "Brilho laranja e barra de progresso", "escuro", "corte", "subir", "poppins", "poppins", "#F07A2C", "#FFD7B8"),
  r("V10", "4WoybBZv0", "3D claro de finanças", "Objetos flutuando, petróleo e dourado", "objetos", "whip", "subir", "montserrat", "inter", "#2D737C", "#E3C9A0"),
  r("V11", "5jddjhix4", "Colagem minimal P&B", "Didone, círculo pontilhado e recorte", "colagem", "queda", "deslizar", "dmserif", "garamond", "#111111", "#D9D9D9"),
  r("V12", "c1PXw11oU", "Inserts de explicação", "Serifa itálica + sans e partículas", "explicacao", "zoom", "subir", "inter", "garamond", "#111111", "#D9D9D9"),
  r("V13", "6RfRhjLxN", "Explainer amarelo", "Marca-texto amarelo e digitação", "amarelo", "queda", "maquina", "inter", "caveat", "#111111", "#ECDB15"),
  r("V14", "3O6j0Cosh", "Case B2B premium", "Objeto 3D por ideia, azul-pervinca", "editorial", "queda", "subir", "inter", "garamond", "#4A6CC0", "#DCE4F7"),
  r("V15", "54VrEojIt", "Biografia de arquivo", "Foto antiga, cinzas e digitação", "arquivo", "corte", "maquina", "montserrat", "inter", "#7A7A7A", "#5A5A5A"),
  r("V16", "7pMff1wst", "Monocromático com cursor", "Papel cinza, caixas e maiúsculas", "cursor", "whip", "caixa", "montserrat", "montserrat", "#191717", "#CFCFCF"),
  r("V17", "zkosULQYY", "Kinetic type teal", "Preto, teal e palavras que pulam", "kinetic", "zoom", "pop", "inter", "caveat", "#24836B", "#9FE3CF", "escuro"),
  r("V18", "3BjIb2GDq", "Microanimações de interface", "Branco, azul e verde de app", "interface", "zoom", "pop", "inter", "inter", "#0D6CF0", "#BFE9A6"),
];
