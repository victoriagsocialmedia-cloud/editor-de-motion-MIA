/** Roteiro fictício de estudo: uma cena (ou mais) para cada família do guia. "*" = palavra em destaque. */
export type Bloco = {
  familia: string;
  nome: string;
  referencia: string;
  movimentos: string;
  kicker?: string;
  title: string;
  /** o que a imagem faz e em qual palavra */
  deixa: { palavra: string; acao: string }[];
  /** transição de saída desta cena */
  saida: string;
};

export const PAUSA_ENTRE_CENAS = 0.85;

export const ROTEIRO: Bloco[] = [
  {
    familia: "A", nome: "Gancho cinético", referencia: "V01", movimentos: "M1",
    title: "Você não precisa de *motivação.",
    deixa: [{ palavra: "motivação.", acao: "palavra cresce em vermelho e recebe um risco" }],
    saida: "M11 pincelada",
  },
  {
    familia: "B", nome: "Colagem editorial", referencia: "V13 + V06", movimentos: "marca-texto, M11",
    kicker: "Precisa", title: "*regar *a *planta.",
    deixa: [{ palavra: "regar", acao: "regador inclina e solta água" }, { palavra: "planta.", acao: "círculo desenhado à mão em volta do vaso" }],
    saida: "M8 queda",
  },
  {
    familia: "C", nome: "Objeto premium", referencia: "V14", movimentos: "M8, paralaxe",
    kicker: "Repare no calendário:", title: "o que muda tudo é o gesto *repetido.",
    deixa: [{ palavra: "calendário:", acao: "dias começam a ser marcados" }, { palavra: "repetido.", acao: "todos os dias marcados" }],
    saida: "M7 whip vertical",
  },
  {
    familia: "D", nome: "App e interface", referencia: "V05 + V09", movimentos: "checklist, cursor",
    title: "Escolha uma tarefa. *Marque quando fizer. Volte amanhã.",
    deixa: [{ palavra: "tarefa.", acao: "cartão da tarefa aparece" }, { palavra: "*Marque", acao: "cursor clica e a caixa recebe ✓" }, { palavra: "amanhã.", acao: "contador passa de 1 para 2 dias" }],
    saida: "M5 lâmina",
  },
  {
    familia: "E", nome: "Tipografia de agência", referencia: "V04", movimentos: "M5, troca de cor",
    title: "pouco. simples. todo dia.",
    deixa: [{ palavra: "pouco.", acao: "tela vermelha" }, { palavra: "simples.", acao: "tela amarela" }, { palavra: "todo", acao: "tela preta com faixas em direções opostas" }],
    saida: "M6 faixa diagonal",
  },
  {
    familia: "F", nome: "Mídias misturadas", referencia: "V07", movimentos: "câmera inclinada, notificação",
    kicker: "Um dia você abre o celular,", title: "vê a foto antiga e *se *assusta.",
    deixa: [{ palavra: "celular,", acao: "celular entra inclinado" }, { palavra: "foto", acao: "notificação de lembrança" }, { palavra: "assusta.", acao: "planta pequena vira planta grande e a tela treme" }],
    saida: "M10 zoom através",
  },
  {
    familia: "G", nome: "Inserts de explicação", referencia: "V12", movimentos: "serifa + sans, partículas, M10",
    kicker: "Não foi sorte.", title: "Foi *constância.",
    deixa: [{ palavra: "sorte.", acao: "partículas espalhadas" }, { palavra: "constância.", acao: "partículas se organizam em anéis" }],
    saida: "M4 círculo",
  },
  {
    familia: "A", nome: "Fecho com pergunta", referencia: "V01", movimentos: "M4, brilho",
    kicker: "Qual planta você", title: "vai *regar *hoje?",
    deixa: [{ palavra: "hoje?", acao: "broto nasce embaixo da pergunta" }],
    saida: "fim",
  },
];
