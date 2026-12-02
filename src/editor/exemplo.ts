import { Projeto } from "./Video";

export const EXEMPLO: Projeto = {
  nome: "exemplo",
  texto: [
    "Editar vídeo | não precisa ser *difícil.",
    "Escreva o roteiro, | uma ideia por *linha.",
    "Escolha o estilo | de cada *cena.",
    "pouco. simples. *rápido.",
    "Depois é só | *renderizar.",
  ].join("\n"),
  cenas: [
    { kicker: "Editar vídeo", title: "não precisa ser *difícil.", modelo: "gancho", imagem: null, transicao: "circulo" },
    { kicker: "Escreva o roteiro,", title: "uma ideia por *linha.", modelo: "editorial", imagem: "inss/pasta.png", transicao: "queda" },
    { kicker: "Escolha o estilo", title: "de cada *cena.", modelo: "escuro", imagem: "assets/robo.png", transicao: "whip" },
    { title: "pouco. simples. *rápido.", modelo: "agencia", imagem: null, transicao: "zoom" },
    { kicker: "Depois é só", title: "*renderizar.", modelo: "explicacao", imagem: null, transicao: "corte" },
  ],
  destaque: "#E8101B",
  marcador: "#F6DA3C",
  temaGancho: "claro",
  ritmo: 1,
  legenda: "subir",
  fonteTitulo: "inter",
  fonteApoio: "garamond",
  inspiracao: null,
  narracao: null,
  tempos: null,
};
