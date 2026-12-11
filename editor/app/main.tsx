import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Player, Thumbnail } from "@remotion/player";
import { CenaProj, EditorVideo, FPS, Inspiracao, LEGENDAS, Legenda, LegendaCustom, MODELOS, Modelo, Projeto, TRANSICOES, Transicao, contarPalavras, duracaoEmQuadros, familiaArquivo, montar, nomeFonteArquivo, palavrasDoRoteiro } from "../../src/editor/Video";
import { REFERENCIAS, Referencia } from "../../src/editor/referencias";
import { FONTES_APOIO, FONTES_TITULO, FonteApoio, FonteTitulo } from "../../src/editor/fontes";
import { eventosSfx } from "../../src/editor/sfx";
import { EXEMPLO } from "../../src/editor/exemplo";
import { analisarVideo, enviarParaNuvem, sincronizarPelasPausas } from "./nuvem";

type Arquivos = { imagens: string[]; audios: string[]; fontes: string[] };

const LEGENDA_PADRAO: LegendaCustom = { ativa: false, fonte: null, animacao: "pop", maiusculas: true, contorno: 4, corContorno: "#000000", sombra: true, fundo: null, corTexto: "#ffffff" };

/** .srt ou .vtt → uma cena por bloco, com o tempo de cada palavra repartido dentro do bloco */
const lerLegenda = (txt: string) => {
  const tempo = (s: string) => {
    const m = /(?:(\d+):)?(\d+):(\d+)[,.](\d+)/.exec(s);
    if (!m) throw new Error(`Tempo inválido: ${s.trim()}`);
    return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(`0.${m[4]}`);
  };
  const blocos: { ini: number; fim: number; texto: string }[] = [];
  for (const b of txt.replace(/\r/g, "").split(/\n\s*\n/)) {
    const linhas = b.split("\n");
    const i = linhas.findIndex((l) => l.includes("-->"));
    if (i < 0) continue;
    const [a, z] = linhas[i].split("-->");
    const texto = linhas.slice(i + 1).join(" ").replace(/<[^>]+>|\{[^}]+\}/g, "").replace(/[|*]/g, "").replace(/\s+/g, " ").trim();
    if (texto) blocos.push({ ini: tempo(a), fim: tempo(z), texto });
  }
  if (!blocos.length) throw new Error("Não encontrei blocos de legenda no arquivo.");
  const starts: number[] = [];
  for (const c of blocos) {
    const palavras = c.texto.split(" ");
    const pesos = palavras.map((w) => w.length + 2);
    const total = pesos.reduce((a, b) => a + b, 0);
    let acc = 0;
    palavras.forEach((_, k) => {
      starts.push(c.ini + ((c.fim - c.ini) * acc) / total);
      acc += pesos[k];
    });
  }
  return { texto: blocos.map((c) => c.texto).join("\n"), tempos: { starts, audioEnd: blocos[blocos.length - 1].fim }, blocos: blocos.length };
};

const srt = (proj: Projeto) => {
  const ts = (s: number) => {
    const ms = Math.round(s * 1000);
    const p2 = (n: number, k = 2) => String(n).padStart(k, "0");
    return `${p2(Math.floor(ms / 3600000))}:${p2(Math.floor(ms / 60000) % 60)}:${p2(Math.floor(ms / 1000) % 60)},${p2(ms % 1000, 3)}`;
  };
  return montar(proj).cenas.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(Math.max(c.start + 0.3, c.end - 0.05))}\n${[...c.kickerWords, ...c.titleWords].map((w) => w.text).join(" ")}\n`).join("\n");
};
type Status = { ativo: boolean; fase: string; progresso: number; saida?: string; erro?: string; aviso?: string; sandboxId?: string; cmdId?: string };
type Analise = Inspiracao & { folhas?: string[]; destaque?: string | null; video?: string };
type Aba = "roteiro" | "audio" | "voz" | "referencias" | "cenas" | "legendas" | "fontes" | "cores" | "inspiracao" | "galeria";
type VozCfg = { temChave: boolean; vozes: { id: string; nome: string; descricao: string }[]; modelos: { id: string; nome: string; custoPorCaractere: number }[] };

const TODAS_ABAS: [Aba, string][] = [["roteiro", "Roteiro"], ["audio", "Áudio"], ["voz", "Gerar voz"], ["referencias", "Referências"], ["cenas", "Cenas"], ["legendas", "Legendas"], ["fontes", "Fontes"], ["cores", "Cores e som"], ["inspiracao", "Inspiração"], ["galeria", "Galeria"]];

const PALETAS: [string, string, string][] = [
  ["Vermelho criador · V01", "#E8101B", "#F6DA3C"],
  ["Laranja tech · V09", "#F07A2C", "#FFD7B8"],
  ["Azul premium · V14", "#2F56A8", "#F6DA3C"],
  ["Amarelo editorial · V13", "#B8860B", "#ECDB15"],
  ["Verde SaaS · V05", "#13A862", "#CDEBDD"],
  ["Agência · V04", "#C20413", "#F4B405"],
];

/** versão hospedada (Vercel): entra com senha; arquivos no Blob, voz e render nas funções do servidor */
declare const __WEB__: boolean | undefined;
const WEB = typeof __WEB__ !== "undefined" && !!__WEB__;

const ABAS = WEB ? TODAS_ABAS : TODAS_ABAS.filter(([k]) => k !== "galeria");

type VideoPronto = { nome: string; url: string; data: string; tamanho: number };
/** Galeria: todos os vídeos já renderizados na plataforma, visível para quem tem a senha */
const Galeria: React.FC = () => {
  const [videos, setVideos] = useState<VideoPronto[] | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    fetch("/api/galeria").then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.erro ?? "Erro"); setVideos(j.videos); }).catch((e) => setErro(e.message));
  }, []);
  return (
    <>
      <div className="titulo">Galeria · vídeos já editados</div>
      <div className="ajuda" style={{ marginBottom: 12 }}>Todos os vídeos renderizados nesta plataforma aparecem aqui e ficam visíveis para quem usa o editor.</div>
      {erro ? <div className="aviso">{erro}</div> : videos === null ? <div className="ajuda">Carregando...</div> : videos.length === 0 ? <div className="ajuda">Nenhum vídeo renderizado ainda.</div> : (
        <div className="cartoes g3">
          {videos.map((v) => (
            <div key={v.url} className="cartao" style={{ cursor: "default" }}>
              <video src={v.url} controls preload="metadata" playsInline style={{ width: "100%", aspectRatio: "9 / 16", background: "#242916", borderRadius: 8, display: "block" }} />
              <div className="nome" style={{ fontSize: 12, overflowWrap: "anywhere" }}>{v.nome}</div>
              <div className="desc">{new Date(v.data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {(v.tamanho / 1e6).toFixed(1)} MB</div>
              <a href={v.url} download target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>Baixar</a>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

const api = async (url: string, init?: RequestInit) => {
  if (WEB && url === "/api/arquivos") {
    const [fixos, enviados] = await Promise.all([fetch("/arquivos.json").then((r) => r.json()), apiBase(url)]);
    return { imagens: [...fixos.imagens, ...enviados.imagens], audios: enviados.audios, fontes: enviados.fontes };
  }
  return apiBase(url, init);
};
const apiBase = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (r.status === 503 && j.manutencao && WEB) { window.dispatchEvent(new CustomEvent("manutencao", { detail: j.volta })); throw new Error(j.erro ?? "Em manutenção."); }
  if (r.status === 401 && WEB) { window.dispatchEvent(new Event("sessao-expirada")); throw new Error(j.erro ?? "Entre com a senha."); }
  if (!r.ok) throw new Error(j.erro ?? r.statusText);
  return j;
};
const json = (dados: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados) });

/** "Texto de apoio | título com *destaque" → cena. Ajustes de cada linha são mantidos pela posição. */
const lerTexto = (texto: string, antigas: CenaProj[]): CenaProj[] =>
  texto.split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => {
    const corte = l.indexOf("|");
    const kicker = corte >= 0 ? l.slice(0, corte).trim() : "";
    const title = corte >= 0 ? l.slice(corte + 1).trim() : l;
    const a = antigas[i];
    const anterior = antigas[Math.min(i, antigas.length) - 1];
    return { kicker: kicker || undefined, title, modelo: a?.modelo ?? anterior?.modelo ?? "editorial", imagem: a?.imagem ?? null, transicao: a?.transicao ?? "queda" };
  });

const tc = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}`;

const timestampsMd = (proj: Projeto) => {
  const { cenas, narrado } = montar(proj);
  let md = `# ${proj.nome}\n\nTempos ${narrado ? "da narração" : "estimados (sem narração)"}. Legenda: ${LEGENDAS[proj.legenda ?? "subir"].nome}.\n\n| Cena | Início → fim | Modelo | Transição | Texto |\n|---|---|---|---|---|\n`;
  cenas.forEach((c, i) => {
    const txt = [...c.kickerWords, ...c.titleWords].map((w) => w.text).join(" ");
    md += `| ${i + 1} | ${tc(c.start)} → ${tc(c.end)} | ${MODELOS[c.modelo].nome} | ${i < cenas.length - 1 ? TRANSICOES[c.transicao] : "fim"} | ${txt} |\n`;
  });
  md += `\n## Palavras\n\n`;
  cenas.forEach((c, i) => {
    md += `**Cena ${i + 1}:** ${[...c.kickerWords, ...c.titleWords].map((w) => `${w.text} \`${tc(w.at)}\``).join(" · ")}\n\n`;
  });
  return md;
};

const baixar = (nome: string, conteudo: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([conteudo], { type: "text/plain;charset=utf-8" }));
  a.download = nome;
  a.click();
};

/** aceita o words.json do ElevenLabs (lista ou { words: [...] }) */
const lerTempos = (dados: unknown) => {
  const lista = Array.isArray(dados) ? dados : (dados as { words?: unknown[] })?.words;
  if (!Array.isArray(lista)) throw new Error("Arquivo sem lista de palavras.");
  const palavras = lista.filter((w: any) => (w.type ?? "word") === "word" && typeof w.start === "number");
  if (!palavras.length) throw new Error("Nenhuma palavra com tempo encontrada.");
  return { starts: palavras.map((w: any) => w.start), audioEnd: Math.max(...palavras.map((w: any) => w.end ?? w.start)) };
};

/** projeto de uma cena só, para as galerias */
const amostra = (proj: Projeto, cena: Partial<CenaProj>, extra: Partial<Projeto> = {}): Projeto => ({
  ...proj,
  narracao: null,
  tempos: null,
  ritmo: 1,
  cenas: [{ kicker: "Um exemplo de", title: "legenda *animada.", modelo: "gancho", imagem: null, transicao: "corte", ...cena }],
  temaGancho: "escuro",
  ...extra,
});

const Mini: React.FC<{ proj: Projeto; largura: number; animar?: boolean }> = ({ proj, largura, animar }) => {
  const dur = duracaoEmQuadros(proj);
  const comum = { component: EditorVideo, inputProps: proj, durationInFrames: dur, fps: FPS, compositionWidth: 720, compositionHeight: 1280, style: { width: largura, height: (largura * 16) / 9, display: "block" } };
  return (
    <div className="mini" style={{ width: largura, margin: "0 auto" }}>
      {animar ? <Player {...comum} autoPlay loop initiallyMuted acknowledgeRemotionLicense /> : <Thumbnail {...comum} frameToDisplay={Math.max(0, dur - 20)} />}
    </div>
  );
};

const App: React.FC = () => {
  // reabre o trabalho em andamento (guardado só neste navegador)
  const [proj, setProj] = useState<Projeto>(() => {
    try {
      const salvo = localStorage.getItem("editor-projeto");
      return salvo ? { ...EXEMPLO, ...JSON.parse(salvo) } : EXEMPLO;
    } catch {
      return EXEMPLO;
    }
  });
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem("editor-projeto", JSON.stringify(proj)); } catch { /* sem espaço: ignora */ }
    }, 600);
    return () => clearTimeout(t);
  }, [proj]);
  const [aba, setAba] = useState<Aba>("roteiro");
  const [arquivos, setArquivos] = useState<Arquivos>({ imagens: [], audios: [], fontes: [] });
  const [projetos, setProjetos] = useState<string[]>([]);
  const [efeitos, setEfeitos] = useState(true);
  const [msg, setMsg] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [link, setLink] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [analise, setAnalise] = useState<Analise | null>(null);

  const atualizarListas = () => {
    api("/api/arquivos").then(setArquivos).catch((e) => setMsg(e.message));
    api("/api/projetos").then((j) => setProjetos(j.projetos)).catch(() => undefined);
  };
  useEffect(atualizarListas, []);

  // carrega as fontes enviadas na própria página, para os cartões mostrarem cada uma
  const [fontesProntas, setFontesProntas] = useState<Record<string, "ok" | "erro">>({});
  useEffect(() => {
    for (const arq of arquivos.fontes) {
      if (fontesProntas[arq]) continue;
      new FontFace(familiaArquivo(arq), `url("/${arq}")`)
        .load()
        .then((f) => { document.fonts.add(f); setFontesProntas((s) => ({ ...s, [arq]: "ok" })); })
        .catch(() => setFontesProntas((s) => ({ ...s, [arq]: "erro" })));
    }
  }, [arquivos.fontes]);
  useEffect(() => setAnalise((proj.inspiracao as Analise) ?? null), [proj.nome]);

  useEffect(() => {
    if (!status?.ativo) return;
    const ids = status.sandboxId ? `?sandboxId=${encodeURIComponent(status.sandboxId)}&cmdId=${encodeURIComponent(status.cmdId ?? "")}` : "";
    const t = setInterval(() => api(`/api/status${ids}`).then((s) => setStatus((antes) => ({ ...s, sandboxId: antes?.sandboxId, cmdId: antes?.cmdId }))).catch(() => undefined), WEB ? 3000 : 1000);
    return () => clearInterval(t);
  }, [status?.ativo, status?.sandboxId]);

  const duracao = useMemo(() => duracaoEmQuadros(proj), [proj]);
  const { cenas: cenasTempo, narrado } = useMemo(() => montar(proj), [proj]);
  const palavras = contarPalavras(proj);
  const mudar = (parcial: Partial<Projeto>) => setProj((p) => ({ ...p, ...parcial }));
  const mudarCena = (i: number, parcial: Partial<CenaProj>) => setProj((p) => ({ ...p, cenas: p.cenas.map((c, k) => (k === i ? { ...c, ...parcial } : c)) }));

  /** gera uma imagem nova para a cena (frase + estilo da referência) e já a coloca nela */
  const [gerandoImg, setGerandoImg] = useState<number | "todas" | null>(null);
  const gerarImagem = async (i: number, cena: CenaProj): Promise<boolean> => {
    const texto = [cena.kicker, cena.title].filter(Boolean).join(" ");
    try {
      const { caminho } = await api("/api/voz/imagem", json({ texto, modelo: cena.modelo, destaque: proj.destaque }));
      setArquivos((a) => ({ ...a, imagens: [...a.imagens, caminho] }));
      mudarCena(i, { imagem: caminho });
      return true;
    } catch (e) {
      setMsg(`Cena ${i + 1}: ${(e as Error).message}`);
      return false;
    }
  };
  const gerarUma = async (i: number) => {
    setGerandoImg(i);
    setMsg(`Gerando a imagem da cena ${i + 1}... (leva uns 20 segundos)`);
    if (await gerarImagem(i, proj.cenas[i])) setMsg(`Imagem da cena ${i + 1} pronta.`);
    setGerandoImg(null);
  };
  const gerarTodas = async () => {
    setGerandoImg("todas");
    let feitas = 0;
    for (let i = 0; i < proj.cenas.length; i++) {
      const c = proj.cenas[i];
      if (c.modelo === "agencia" || c.modelo === "explicacao" || !contarPalavras({ ...proj, cenas: [c] })) continue;
      setMsg(`Gerando imagens... cena ${i + 1} de ${proj.cenas.length}`);
      if (!(await gerarImagem(i, c))) break;
      feitas++;
    }
    setGerandoImg(null);
    if (feitas) setMsg(`${feitas} imagens geradas e aplicadas nas cenas.`);
  };

  const enviar = async (arquivo: File) => {
    setMsg(`Enviando ${arquivo.name}...`);
    const eFonte = /\.(ttf|otf|woff2?)$/i.test(arquivo.name);
    const caminho: string = WEB
      ? await enviarParaNuvem(arquivo, eFonte ? "editor/fontes" : "editor")
      : (await api(`/api/enviar?nome=${encodeURIComponent(arquivo.name)}`, { method: "POST", body: arquivo })).caminho;
    atualizarListas();
    setMsg(`Arquivo salvo: ${caminho}`);
    return caminho;
  };

  const salvar = async () => {
    await api(`/api/projetos/${encodeURIComponent(proj.nome)}`, json(proj));
    atualizarListas();
    setMsg(`Projeto "${proj.nome}" salvo.`);
  };
  const abrir = async (nome: string) => {
    if (!nome) return;
    setProj({ ...EXEMPLO, ...(await api(`/api/projetos/${encodeURIComponent(nome)}`)) });
    setMsg(`Projeto "${nome}" aberto.`);
  };

  const renderizar = async () => {
    try {
      setStatus(await api("/api/render", json({ projeto: proj, eventos: efeitos ? eventosSfx(proj) : null })));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const analisar = async (pedido: () => Promise<Analise>) => {
    setAnalisando(true);
    setMsg("");
    try {
      const a = await pedido();
      setAnalise(a);
      mudar({ inspiracao: a });
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setAnalisando(false);
    }
  };

  /* ---------- áudio e voz ---------- */
  const [vozCfg, setVozCfg] = useState<VozCfg>({ temChave: false, vozes: [], modelos: [] });
  const [chave, setChave] = useState("");
  const [vozId, setVozId] = useState("MZxV5lN3cv7hi1376O0m");
  const [modeloVoz, setModeloVoz] = useState("eleven_multilingual_v2");
  const [ocupado, setOcupado] = useState("");
  const [resultadoAudio, setResultadoAudio] = useState("");
  useEffect(() => { api("/api/voz/config").then(setVozCfg).catch(() => undefined); }, []);
  const roteiroFalado = useMemo(() => palavrasDoRoteiro(proj), [proj]);
  const custoPorCaractere = vozCfg.modelos.find((m) => m.id === modeloVoz)?.custoPorCaractere ?? 1;
  const creditos = Math.ceil(roteiroFalado.texto.length * custoPorCaractere);

  const salvarChave = async (valor: string) => {
    const j = await api("/api/voz/chave", json({ chave: valor }));
    setVozCfg((c) => ({ ...c, temChave: j.temChave }));
    setChave("");
    setMsg(j.temChave ? "Chave salva neste computador." : "Chave removida.");
  };
  const carregarVozes = async () => {
    try {
      const j = await api("/api/voz/vozes");
      setVozCfg((c) => ({ ...c, vozes: [...c.vozes, ...j.vozes.filter((v: { id: string }) => !c.vozes.some((x) => x.id === v.id))] }));
      setMsg(`${j.vozes.length} vozes da sua conta carregadas.`);
    } catch (e) { setMsg((e as Error).message); }
  };
  const tarefa = async (rotulo: string, fn: () => Promise<void>) => {
    setOcupado(rotulo);
    setMsg("");
    try { await fn(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(""); }
  };
  const gerarVoz = () => tarefa("Gerando a voz no ElevenLabs...", async () => {
    if (!window.confirm(`Gerar a narração no ElevenLabs?\n\nUsa cerca de ${creditos} créditos da SUA conta (${roteiroFalado.texto.length} caracteres). Cada clique gera e cobra de novo.`)) return;
    const j = await api("/api/voz/gerar", json({ texto: roteiroFalado.texto, palavras: roteiroFalado.palavras, vozId, modelo: modeloVoz, nome: proj.nome }));
    mudar({ narracao: j.narracao, tempos: j.tempos });
    atualizarListas();
    setResultadoAudio(`Voz gerada e sincronizada: ${j.iguais} de ${j.total} palavras casaram exatamente; as outras foram ajustadas pelo vizinho.`);
  });
  const sincronizar = (modo: "pausas" | "elevenlabs") => tarefa(modo === "pausas" ? "Medindo as pausas do áudio..." : "Transcrevendo no ElevenLabs...", async () => {
    if (!proj.narracao) throw new Error("Escolha ou envie o áudio primeiro.");
    if (!roteiroFalado.palavras.length) throw new Error("Escreva o roteiro na aba Roteiro (o mesmo texto falado no áudio).");
    if (modo === "elevenlabs" && !window.confirm("Transcrever no ElevenLabs usa créditos da SUA conta. Continuar?")) return;
    const j = WEB && modo === "pausas"
      ? await sincronizarPelasPausas(`/${proj.narracao}`, roteiroFalado.palavras, roteiroFalado.fimDeCena)
      : await api("/api/sincronizar", json({ audio: proj.narracao, palavras: roteiroFalado.palavras, fimDeCena: roteiroFalado.fimDeCena, modo }));
    mudar({ tempos: j.tempos });
    setResultadoAudio(modo === "pausas"
      ? `Sincronizado pelas pausas: ${j.trechos} trechos de fala para ${j.total} palavras. É aproximado; confira a prévia.`
      : `Sincronizado pela transcrição: ${j.iguais} de ${j.total} palavras casaram exatamente.`);
  });

  const lc: LegendaCustom = { ...LEGENDA_PADRAO, ...(proj.legendaCustom ?? {}) };
  const mudarLc = (parcial: Partial<LegendaCustom>) => mudar({ legendaCustom: { ...lc, ...parcial } });

  const aplicarRef = (ref: Referencia) => {
    setProj((p) => ({
      ...p,
      referencia: ref.id,
      destaque: ref.destaque,
      marcador: ref.marcador,
      legenda: ref.legenda,
      fonteTitulo: ref.fonteTitulo,
      fonteApoio: ref.fonteApoio,
      temaGancho: ref.temaGancho,
      legendaCustom: p.legendaCustom ? { ...p.legendaCustom, ativa: false } : p.legendaCustom,
      cenas: p.cenas.map((c) => ({ ...c, modelo: ref.modelo, transicao: ref.transicao })),
    }));
    setMsg(`Estilo ${ref.id} aplicado em todas as cenas. Ajuste cena a cena na aba Cenas, se quiser.`);
  };

  const importarLegenda = async (arquivo: File) => {
    try {
      const l = lerLegenda(await arquivo.text());
      setProj((p) => ({ ...p, texto: l.texto, cenas: lerTexto(l.texto, p.cenas), tempos: l.tempos }));
      setMsg(`Legenda importada: ${l.blocos} blocos viraram ${l.blocos} cenas, com os tempos do arquivo. Marque destaques com * (sem mudar as palavras, para não perder os tempos).`);
    } catch (e) {
      setMsg(`Não consegui ler a legenda: ${(e as Error).message}`);
    }
  };

  const temposAviso = proj.tempos
    ? narrado
      ? `Usando os tempos da narração (${palavras} palavras).`
      : `Os tempos importados têm ${proj.tempos.starts.length} palavras e o roteiro tem ${palavras}. Usando tempo estimado até baterem.`
    : "Sem tempos importados: usando tempo estimado.";

  /* ---------- abas ---------- */

  const roteiro = (
    <>
      <div className="titulo">Roteiro</div>
      <textarea className="campo" value={proj.texto ?? ""} onChange={(e) => setProj((p) => ({ ...p, texto: e.target.value, cenas: lerTexto(e.target.value, p.cenas) }))} />
      <div className="ajuda" style={{ marginTop: 8 }}>
        Uma cena por linha · <b>texto pequeno | texto grande</b> · <b>*palavra</b> fica em destaque
      </div>
      <div className="linha" style={{ marginTop: 12 }}>
        <span className="chip">{proj.cenas.length} cenas</span>
        <span className="chip">{palavras} palavras</span>
        <span className="chip">{(duracao / FPS).toFixed(1)} s</span>
      </div>
    </>
  );

  const cenas = (
    <>
      <div className="titulo">Modelos de cena</div>
      <div className="cartoes g4">
        {(Object.keys(MODELOS) as Modelo[]).map((m) => (
          <div key={m} className="cartao" title={MODELOS[m].descricao}>
            <Mini proj={amostra(proj, { modelo: m, kicker: MODELOS[m].ref, title: `${MODELOS[m].nome.split(" ")[0]} *estilo`, imagem: ({ editorial: "inss/pasta.png", escuro: "assets/robo.png", papel: "assets/terno.png", saas: "inss/calculadora.png", cinema: "assets/lampada.png" } as Record<string, string>)[m] ?? null }, { temaGancho: proj.temaGancho })} largura={104} />
            <div className="nome" style={{ fontSize: 12 }}>{MODELOS[m].nome}</div>
            <div className="desc">{MODELOS[m].ref}</div>
          </div>
        ))}
      </div>
      <div className="titulo">Suas cenas</div>
      {WEB ? (
        <div className="linha" style={{ marginBottom: 12 }}>
          <button className="principal" disabled={gerandoImg !== null || !proj.cenas.length} onClick={gerarTodas}>{gerandoImg === "todas" ? "Gerando..." : "✦ Gerar imagens para todas as cenas"}</button>
          <span className="ajuda">Cria uma imagem nova para cada frase, no estilo da referência escolhida. Cada imagem gasta créditos do serviço de imagem.</span>
        </div>
      ) : null}
      {proj.cenas.map((c, i) => {
        const t = cenasTempo.find((x) => x.indice === i);
        return (
          <div key={i} className="cena">
            {t ? <Thumbnail component={EditorVideo} inputProps={proj} durationInFrames={duracao} fps={FPS} compositionWidth={720} compositionHeight={1280} frameToDisplay={Math.max(0, Math.round(t.end * FPS) - 12)} style={{ width: 92, height: 164, borderRadius: 8 }} /> : <div />}
            <div>
              <div className="num">CENA {i + 1}{t ? ` · ${tc(t.start)}` : ""}</div>
              <div style={{ fontSize: 15 }}>
                {c.kicker ? <span style={{ color: "var(--sub)" }}>{c.kicker} </span> : null}
                <b>{c.title.replace(/\*/g, "")}</b>
              </div>
              <div className="seletores">
                <select className="campo" value={c.modelo} onChange={(e) => mudarCena(i, { modelo: e.target.value as Modelo })} aria-label={`Estilo da cena ${i + 1}`}>
                  {Object.entries(MODELOS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                </select>
                <select className="campo" value={c.imagem ?? ""} onChange={(e) => mudarCena(i, { imagem: e.target.value || null })} disabled={c.modelo === "agencia" || c.modelo === "explicacao"} aria-label={`Imagem da cena ${i + 1}`}>
                  <option value="">Sem imagem</option>
                  {arquivos.imagens.map((a) => <option key={a}>{a}</option>)}
                </select>
                {WEB ? <button className="botao" style={{ gridColumn: "1 / -1" }} disabled={gerandoImg !== null || c.modelo === "agencia" || c.modelo === "explicacao"} onClick={() => gerarUma(i)}>{gerandoImg === i ? "Gerando..." : "✦ Gerar imagem para esta cena"}</button> : null}
                <select className="campo" value={c.transicao} onChange={(e) => mudarCena(i, { transicao: e.target.value as Transicao })} disabled={i === proj.cenas.length - 1} aria-label={`Transição da cena ${i + 1}`}>
                  {Object.entries(TRANSICOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
        );
      })}
      <label className="botao" style={{ display: "inline-block" }}>
        + Enviar imagem (PNG transparente fica melhor)
        <input type="file" accept=".png,.jpg,.jpeg,.webp" hidden onChange={(e) => e.target.files?.[0] && enviar(e.target.files[0]).catch((x) => setMsg(x.message))} />
      </label>
    </>
  );

  const audio = (
    <>
      <div className="titulo">1. Áudio</div>
      <div className="linha">
        <select className="campo" style={{ flex: 1 }} value={proj.narracao ?? ""} onChange={(e) => mudar({ narracao: e.target.value || null })} aria-label="Áudio da narração">
          <option value="">Escolha um áudio...</option>
          {arquivos.audios.map((a) => <option key={a}>{a}</option>)}
        </select>
        <label className="principal">
          Subir áudio
          <input type="file" accept=".mp3,.wav,.m4a" hidden onChange={(e) => e.target.files?.[0] && enviar(e.target.files[0]).then((c) => mudar({ narracao: c, tempos: null })).catch((x) => setMsg(x.message))} />
        </label>
      </div>
      {proj.narracao ? <audio controls src={`/${proj.narracao}`} style={{ width: "100%", marginTop: 10 }} /> : null}

      <div className="titulo">2. Roteiro</div>
      <div className="ajuda">
        O texto da aba <b>Roteiro</b> precisa ser o que é falado no áudio, na mesma ordem. Agora: <b>{roteiroFalado.palavras.length} palavras</b> em {proj.cenas.length} cenas.
        {roteiroFalado.palavras.length ? <> Começa com “{roteiroFalado.palavras.slice(0, 8).join(" ")}...”</> : null}
      </div>

      <div className="titulo">3. Sincronizar</div>
      <div className="cartoes g2">
        <button className="cartao" disabled={!!ocupado} onClick={() => sincronizar("pausas")}>
          <div className="nome">No computador · grátis</div>
          <div className="desc">Usa as pausas da fala. Nos testes, errou em média 0,15 a 0,45 s, e até 1,5 s quando a voz emenda frases. Confira a prévia.</div>
        </button>
        <button className="cartao" disabled={!!ocupado || !vozCfg.temChave} onClick={() => sincronizar("elevenlabs")}>
          <div className="nome">ElevenLabs · preciso</div>
          <div className="desc">{vozCfg.temChave ? "Transcreve o áudio e acha o tempo de cada palavra. Usa créditos da sua conta." : "Cadastre sua chave na aba Gerar voz para usar."}</div>
        </button>
      </div>
      {ocupado ? <div className="ajuda" style={{ marginTop: 10 }}>{ocupado}</div> : null}
      {resultadoAudio ? <div className="aviso ok">{resultadoAudio}</div> : null}
      <div className="ajuda" style={{ marginTop: 12 }}>{temposAviso} Também dá para importar uma legenda .srt na aba Legendas ou um words.json em Cores e som.</div>
    </>
  );

  const vozAba = (
    <>
      <div className="titulo">Sua chave do ElevenLabs</div>
      {WEB ? (
        <div className="linha">
          <span className="chip" style={vozCfg.temChave ? { color: "var(--ok)", borderColor: "var(--ok)" } : undefined}>{vozCfg.temChave ? "✓ chave cadastrada no servidor" : "chave ainda não cadastrada no servidor"}</span>
          <span className="ajuda">{vozCfg.temChave ? "A chave fica guardada na Vercel e nunca aparece nesta tela." : "Cadastre a variável ELEVENLABS_API_KEY no painel da Vercel e faça um novo deploy."}</span>
        </div>
      ) : vozCfg.temChave ? (
        <div className="linha">
          <span className="chip" style={{ color: "var(--ok)", borderColor: "var(--ok)" }}>✓ chave cadastrada neste computador</span>
          <button className="botao" onClick={() => salvarChave("")}>Remover chave</button>
        </div>
      ) : (
        <>
          <div className="ajuda" style={{ marginBottom: 8 }}>
            Crie uma chave em <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noreferrer">elevenlabs.io › API Keys</a> e cole aqui. Ela fica salva só neste computador (arquivo <code>editor/config.local.json</code>) e não volta para a tela. Não compartilhe esse arquivo.
          </div>
          <div className="linha">
            <input className="campo" style={{ flex: 1 }} type="password" autoComplete="off" placeholder="sk_..." value={chave} onChange={(e) => setChave(e.target.value)} aria-label="Chave da API do ElevenLabs" />
            <button className="principal" disabled={!chave.trim()} onClick={() => salvarChave(chave).catch((e) => setMsg(e.message))}>Salvar chave</button>
          </div>
        </>
      )}

      <div className="titulo">Voz</div>
      <div className="cartoes g3">
        {vozCfg.vozes.map((v) => (
          <button key={v.id} className={`cartao ${vozId === v.id ? "sel" : ""}`} onClick={() => setVozId(v.id)}>
            <div className="nome" style={{ marginTop: 0 }}>{v.nome}</div>
            <div className="desc">{v.descricao}</div>
          </button>
        ))}
      </div>
      <div className="linha" style={{ marginTop: 10 }}>
        <button className="botao" onClick={carregarVozes} disabled={!vozCfg.temChave}>Carregar vozes da minha conta</button>
        <input className="campo" style={{ flex: 1 }} value={vozId} onChange={(e) => setVozId(e.target.value.trim())} aria-label="ID da voz" title="ID da voz" />
      </div>
      <div className="ajuda" style={{ marginTop: 6 }}>Se uma voz da biblioteca não funcionar, adicione-a em “My Voices” no site do ElevenLabs ou cole o ID de outra voz.</div>

      <div className="titulo">Modelo</div>
      <select className="campo" value={modeloVoz} onChange={(e) => setModeloVoz(e.target.value)} aria-label="Modelo de voz">
        {vozCfg.modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
      </select>

      <div className="titulo">Texto que será falado</div>
      <textarea className="campo" readOnly value={roteiroFalado.texto} style={{ minHeight: 120 }} />
      <div className="linha" style={{ marginTop: 10 }}>
        <span className="chip">{roteiroFalado.texto.length} caracteres</span>
        <span className="chip">≈ {creditos} créditos (estimativa)</span>
        <div className="espaco" />
        <button className="principal" disabled={!vozCfg.temChave || !roteiroFalado.texto || !!ocupado} onClick={gerarVoz}>{ocupado.startsWith("Gerando") ? "Gerando..." : "Gerar voz e sincronizar"}</button>
      </div>
      <div className="ajuda" style={{ marginTop: 8 }}>
        A voz entra como narração do projeto e os tempos de cada palavra já ficam ligados à animação. Para mudar o texto, edite a aba Roteiro e gere de novo.
        No plano gratuito do ElevenLabs, o uso comercial costuma não ser permitido: confira o seu plano antes de publicar.
      </div>
      {ocupado ? <div className="ajuda" style={{ marginTop: 10 }}>{ocupado}</div> : null}
      {resultadoAudio ? <div className="aviso ok">{resultadoAudio}</div> : null}
      {proj.narracao ? <audio controls src={`/${proj.narracao}`} style={{ width: "100%", marginTop: 10 }} /> : null}
    </>
  );

  const referencias = (
    <>
      <div className="titulo">As 18 referências que você enviou</div>
      <div className="ajuda" style={{ marginBottom: 12 }}>
        Aplicar troca o estilo de todas as cenas, as cores, a legenda e as fontes. É uma aproximação feita com os modelos do editor, não uma cópia do vídeo.
      </div>
      <div className="cartoes g3">
        {REFERENCIAS.map((ref) => (
          <div key={ref.id} className={`cartao ${proj.referencia === ref.id ? "sel" : ""}`} style={{ cursor: "default" }}>
            <div style={{ position: "relative" }}>
              <img src={`/referencias/${ref.id}.jpg`} alt={`Quadro da referência ${ref.id}`} style={{ width: "100%", aspectRatio: "9 / 16", objectFit: "cover", borderRadius: 8, display: "block", background: "#242916" }} />
              <span className="chip" style={{ position: "absolute", left: 6, top: 6, background: "rgba(36,41,22,.82)", color: "#f7f1eb", borderColor: "transparent" }}>{ref.id}</span>
              <div className="paleta" style={{ position: "absolute", right: 6, top: 6 }}>
                <span className="swatch" style={{ width: 18, height: 18, background: ref.destaque }} />
                <span className="swatch" style={{ width: 18, height: 18, background: ref.marcador }} />
              </div>
            </div>
            <div className="nome">{ref.nome}</div>
            <div className="desc">{ref.descricao}</div>
            <div className="desc" style={{ marginTop: 4 }}>{MODELOS[ref.modelo].nome} · {LEGENDAS[ref.legenda].nome}</div>
            <div className="linha" style={{ marginTop: 8 }}>
              <button className="principal" style={{ padding: "7px 12px" }} onClick={() => aplicarRef(ref)}>Aplicar</button>
              <a className="botao" style={{ padding: "7px 10px", textDecoration: "none" }} href={ref.link} target="_blank" rel="noreferrer">Link</a>
            </div>
          </div>
        ))}
      </div>
    </>
  );

  const legendas = (
    <>
      <div className="titulo">Importar legenda</div>
      <div className="ajuda" style={{ marginBottom: 10 }}>
        Traga um arquivo <b>.srt</b> ou <b>.vtt</b> (CapCut, Premiere, YouTube, ElevenLabs). Cada bloco vira uma cena e os tempos do arquivo comandam a animação. Junte o áudio na aba Cores e som.
      </div>
      <div className="linha">
        <label className="principal">
          Importar .srt / .vtt
          <input type="file" accept=".srt,.vtt" hidden onChange={(e) => e.target.files?.[0] && importarLegenda(e.target.files[0])} />
        </label>
        <button className="botao" onClick={() => baixar(`${proj.nome}.srt`, srt(proj))} disabled={!cenasTempo.length}>Baixar legenda .srt</button>
      </div>

      <div className="titulo">Minha legenda</div>
      <div className="cena" style={{ gridTemplateColumns: "150px 1fr" }}>
        <Mini proj={amostra(proj, { modelo: "gancho" }, { legendaCustom: { ...lc, ativa: true } })} largura={150} animar />
        <div>
          <label className="linha" style={{ fontWeight: 700 }}>
            <input type="checkbox" checked={lc.ativa} onChange={(e) => mudarLc({ ativa: e.target.checked })} /> Usar minha legenda no vídeo
          </label>
          <div className="cartoes g2" style={{ marginTop: 10 }}>
            <select className="campo" value={lc.fonte ?? ""} onChange={(e) => mudarLc({ fonte: e.target.value || null })} aria-label="Fonte da legenda">
              <option value="">Fonte do título escolhida</option>
              {arquivos.fontes.map((f) => <option key={f} value={f}>{f.split("/").pop()}</option>)}
            </select>
            <label className="botao" style={{ textAlign: "center" }}>
              Enviar minha fonte
              <input type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => e.target.files?.[0] && enviar(e.target.files[0]).then((c) => mudarLc({ fonte: c, ativa: true })).catch((x) => setMsg(x.message))} />
            </label>
            <select className="campo" value={lc.animacao} onChange={(e) => mudarLc({ animacao: e.target.value as Legenda })} aria-label="Animação da legenda">
              {(Object.keys(LEGENDAS) as Legenda[]).map((l) => <option key={l} value={l}>Animação: {LEGENDAS[l].nome}</option>)}
            </select>
            <label className="linha"><input type="checkbox" checked={lc.maiusculas} onChange={(e) => mudarLc({ maiusculas: e.target.checked })} /> MAIÚSCULAS</label>
            <label className="cor">
              <input type="color" value={lc.corContorno} onChange={(e) => mudarLc({ corContorno: e.target.value })} />
              Contorno <input type="range" min={0} max={10} value={lc.contorno} onChange={(e) => mudarLc({ contorno: Number(e.target.value) })} /> {lc.contorno}px
            </label>
            <label className="linha"><input type="checkbox" checked={lc.sombra} onChange={(e) => mudarLc({ sombra: e.target.checked })} /> Sombra</label>
            <label className="cor">
              <input type="checkbox" checked={!!lc.corTexto} onChange={(e) => mudarLc({ corTexto: e.target.checked ? "#ffffff" : null })} />
              Cor do texto {lc.corTexto ? <input type="color" value={lc.corTexto} onChange={(e) => mudarLc({ corTexto: e.target.value })} /> : null}
            </label>
            <label className="cor">
              <input type="checkbox" checked={!!lc.fundo} onChange={(e) => mudarLc({ fundo: e.target.checked ? "#111111" : null })} />
              Bloco atrás {lc.fundo ? <input type="color" value={lc.fundo} onChange={(e) => mudarLc({ fundo: e.target.value })} /> : null}
            </label>
          </div>
          <div className="ajuda" style={{ marginTop: 8 }}>Vale para o texto grande de cada cena. Use só fontes que você tem direito de usar.</div>
        </div>
      </div>

      <div className="titulo">Modelos de legenda</div>
      <div className="ajuda" style={{ marginBottom: 12 }}>Como as palavras entram na tela. Vale para o vídeo inteiro e segue o tempo da fala.</div>
      <div className="cartoes g3">
        {(Object.keys(LEGENDAS) as Legenda[]).map((l) => (
          <button key={l} className={`cartao ${proj.legenda === l && !lc.ativa ? "sel" : ""}`} onClick={() => mudar({ legenda: l, legendaCustom: proj.legendaCustom ? { ...lc, ativa: false } : proj.legendaCustom })}>
            <Mini proj={amostra(proj, { modelo: "gancho" }, { legenda: l })} largura={140} animar />
            <div className="nome">{LEGENDAS[l].nome}</div>
            <div className="desc">{LEGENDAS[l].descricao}</div>
          </button>
        ))}
      </div>
    </>
  );

  const usarFonte = (arq: string, onde: "titulo" | "apoio" | "ambas") =>
    mudar({
      ...(onde !== "apoio" ? { fonteTituloArquivo: arq } : {}),
      ...(onde !== "titulo" ? { fonteApoioArquivo: arq } : {}),
    });

  const fontes = (
    <>
      <div className="titulo">Suas fontes</div>
      <div className="ajuda" style={{ marginBottom: 10 }}>
        Envie um arquivo <b>.ttf</b>, <b>.otf</b>, <b>.woff</b> ou <b>.woff2</b> e escolha onde usar. A fonte fica guardada no projeto e entra no vídeo renderizado. Use só fontes que você tem direito de usar.
      </div>
      <div className="linha" style={{ marginBottom: 12 }}>
        <label className="principal">
          + Importar fonte
          <input
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) enviar(f).then((c) => { usarFonte(c, "titulo"); setMsg(`Fonte "${nomeFonteArquivo(c)}" importada e aplicada no título.`); }).catch((x) => setMsg(x.message));
              e.target.value = "";
            }}
          />
        </label>
        {proj.fonteTituloArquivo || proj.fonteApoioArquivo ? (
          <button className="botao" onClick={() => mudar({ fonteTituloArquivo: null, fonteApoioArquivo: null })}>Voltar às fontes da lista</button>
        ) : null}
      </div>
      {arquivos.fontes.length ? (
        <div className="cartoes g2">
          {arquivos.fontes.map((arq) => {
            const noTitulo = proj.fonteTituloArquivo === arq;
            const noApoio = proj.fonteApoioArquivo === arq;
            return (
              <div key={arq} className={`cartao ${noTitulo || noApoio ? "sel" : ""}`} style={{ cursor: "default" }}>
                <div style={{ fontFamily: `${familiaArquivo(arq)}, sans-serif`, fontSize: 32, lineHeight: 1.1, minHeight: 36, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                  {fontesProntas[arq] === "erro" ? "Não consegui ler este arquivo" : "Grande ideia 123"}
                </div>
                <div className="nome">{nomeFonteArquivo(arq)}</div>
                <div className="desc">{[noTitulo && "no título", noApoio && "no apoio"].filter(Boolean).join(" · ") || "não usada"}</div>
                <div className="linha" style={{ marginTop: 8 }}>
                  <button className="botao" style={{ padding: "6px 10px" }} disabled={fontesProntas[arq] === "erro"} onClick={() => mudar({ fonteTituloArquivo: noTitulo ? null : arq })}>{noTitulo ? "Tirar do título" : "Usar no título"}</button>
                  <button className="botao" style={{ padding: "6px 10px" }} disabled={fontesProntas[arq] === "erro"} onClick={() => mudar({ fonteApoioArquivo: noApoio ? null : arq })}>{noApoio ? "Tirar do apoio" : "Usar no apoio"}</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="ajuda">Nenhuma fonte importada ainda.</div>
      )}

      <div className="titulo">Fonte do título</div>
      <div className="cartoes g3">
        {(Object.keys(FONTES_TITULO) as FonteTitulo[]).map((k) => {
          const f = FONTES_TITULO[k] as (typeof FONTES_TITULO)[FonteTitulo] & { maiusculas?: boolean };
          return (
            <button key={k} className={`cartao ${proj.fonteTitulo === k && !proj.fonteTituloArquivo ? "sel" : ""}`} onClick={() => mudar({ fonteTitulo: k, fonteTituloArquivo: null })}>
              <div style={{ fontFamily: f.familia, fontWeight: f.peso, fontSize: 30, lineHeight: 1.05, textTransform: f.maiusculas ? "uppercase" : undefined }}>Grande ideia</div>
              <div className="nome">{f.nome}</div>
              <div className="desc">{f.tipo}</div>
            </button>
          );
        })}
      </div>
      <div className="titulo">Fonte do texto de apoio</div>
      <div className="cartoes g3">
        {(Object.keys(FONTES_APOIO) as FonteApoio[]).map((k) => {
          const f = FONTES_APOIO[k] as (typeof FONTES_APOIO)[FonteApoio] & { italico?: boolean };
          return (
            <button key={k} className={`cartao ${proj.fonteApoio === k && !proj.fonteApoioArquivo ? "sel" : ""}`} onClick={() => mudar({ fonteApoio: k, fonteApoioArquivo: null })}>
              <div style={{ fontFamily: f.familia, fontWeight: f.peso, fontStyle: f.italico ? "italic" : "normal", fontSize: 24 }}>Antes de tudo,</div>
              <div className="nome">{f.nome}</div>
              <div className="desc">{f.tipo}</div>
            </button>
          );
        })}
      </div>
    </>
  );

  const cores = (
    <>
      <div className="titulo">Paletas das referências</div>
      <div className="cartoes g3">
        {PALETAS.map(([nome, d, m]) => (
          <button key={nome} className={`cartao ${proj.destaque.toLowerCase() === d.toLowerCase() ? "sel" : ""}`} onClick={() => mudar({ destaque: d, marcador: m })}>
            <div className="paleta"><span className="swatch" style={{ background: d }} /><span className="swatch" style={{ background: m }} /></div>
            <div className="nome">{nome}</div>
          </button>
        ))}
      </div>
      <div className="titulo">Ajuste fino</div>
      <div className="linha" style={{ gap: 20 }}>
        <label className="cor"><input type="color" value={proj.destaque} onChange={(e) => mudar({ destaque: e.target.value })} /> Cor de destaque</label>
        <label className="cor"><input type="color" value={proj.marcador} onChange={(e) => mudar({ marcador: e.target.value })} /> Marca-texto</label>
        <label className="cor">
          Fundo do gancho
          <select className="campo" style={{ width: 110 }} value={proj.temaGancho} onChange={(e) => mudar({ temaGancho: e.target.value as "claro" | "escuro" })}>
            <option value="claro">claro</option>
            <option value="escuro">escuro</option>
          </select>
        </label>
      </div>

      <div className="titulo">Narração e tempo</div>
      <div className="cartoes g2">
        <select className="campo" value={proj.narracao ?? ""} onChange={(e) => mudar({ narracao: e.target.value || null })} aria-label="Narração">
          <option value="">Sem narração</option>
          {arquivos.audios.map((a) => <option key={a}>{a}</option>)}
        </select>
        <label className="botao" style={{ textAlign: "center" }}>
          Enviar áudio
          <input type="file" accept=".mp3,.wav,.m4a" hidden onChange={(e) => e.target.files?.[0] && enviar(e.target.files[0]).then((c) => mudar({ narracao: c })).catch((x) => setMsg(x.message))} />
        </label>
        <label className="botao" style={{ textAlign: "center" }}>
          Importar tempos (words.json)
          <input type="file" accept=".json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try { mudar({ tempos: lerTempos(JSON.parse(await f.text())) }); setMsg("Tempos importados."); }
            catch (x) { setMsg(`Não consegui ler: ${(x as Error).message}`); }
          }} />
        </label>
        <button className="botao" onClick={() => mudar({ tempos: null })} disabled={!proj.tempos}>Apagar tempos</button>
      </div>
      <div className="ajuda" style={{ marginTop: 8, color: narrado || !proj.tempos ? undefined : "var(--erro)" }}>{temposAviso}</div>
      {!narrado ? (
        <label className="linha" style={{ marginTop: 12 }}>
          Velocidade estimada da fala
          <input type="range" min={0.7} max={1.4} step={0.05} value={proj.ritmo} onChange={(e) => mudar({ ritmo: Number(e.target.value) })} />
          <span className="chip">{proj.ritmo.toFixed(2)}× · maior = mais lento</span>
        </label>
      ) : null}
      <div className="titulo">Efeitos sonoros</div>
      {WEB ? (
        <div className="ajuda">Na versão web o vídeo sai com a narração, mas sem os efeitos sonoros automáticos. Para ter os efeitos, renderize no editor do computador.</div>
      ) : (
        <label className="linha"><input type="checkbox" checked={efeitos} onChange={(e) => setEfeitos(e.target.checked)} /> Criar efeitos automáticos no render (impactos, cliques e transições)</label>
      )}
    </>
  );

  const inspiracao = (
    <>
      <div className="titulo">Link de inspiração</div>
      <div className="ajuda" style={{ marginBottom: 10 }}>Cole um link público de vídeo (Pinterest ou um .mp4). O editor baixa o vídeo, mede cores e ritmo de cortes e sugere um estilo. Instagram e TikTok costumam pedir login: nesse caso, envie o arquivo.</div>
      <div className="linha">
        <input className="campo" style={{ flex: 1 }} placeholder="https://pin.it/..." value={link} onChange={(e) => setLink(e.target.value)} />
        <button className="principal" disabled={!link.trim() || analisando} onClick={() => analisar(WEB
          ? async () => {
              setMsg("Baixando o vídeo do link...");
              const b = await api("/api/inspiracao", json({ link }));
              return analisarVideo(b.video, { titulo: b.titulo, link: b.link }, async (blob, nome) => { const c = await enviarParaNuvem(new File([blob], nome, { type: "image/jpeg" }), "inspiracao"); return `/${c}`; }, setMsg).then((a) => ({ ...a, video: b.video }));
            }
          : () => api("/api/inspiracao", json({ link })))}>{analisando ? "Analisando..." : "Analisar"}</button>
      </div>
      <label className="botao" style={{ display: "inline-block", marginTop: 10 }}>
        ou enviar um vídeo do computador
        <input type="file" accept=".mp4,.mov,.webm" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) analisar(WEB
            ? () => analisarVideo(f, { titulo: f.name }, async (blob, nome) => { const c = await enviarParaNuvem(new File([blob], nome, { type: "image/jpeg" }), "inspiracao"); return `/${c}`; }, setMsg)
            : () => api(`/api/inspiracao-arquivo?nome=${encodeURIComponent(f.name)}`, { method: "POST", body: f }));
        }} />
      </label>
      {analisando ? <div className="ajuda" style={{ marginTop: 12 }}>Baixando e analisando quadro a quadro. Pode levar até um minuto.</div> : null}

      {analise ? (
        <>
          <div className="titulo">{analise.titulo ?? "Análise"}</div>
          <div className="estat">
            <div><b>{analise.duracao ?? "?"} s</b><span className="ajuda">duração</span></div>
            <div><b>{analise.cortesPorSegundo ?? "?"}</b><span className="ajuda">cortes por segundo</span></div>
            <div><b>{analise.escuro ? "escuro" : "claro"}</b><span className="ajuda">fundo predominante</span></div>
          </div>
          <div className="titulo">Cores encontradas</div>
          <div className="paleta">
            {(analise.cores ?? []).map((c) => (
              <button key={c} className="swatch" style={{ background: c, cursor: "pointer" }} title={`Usar ${c} como destaque`} onClick={() => mudar({ destaque: c })} />
            ))}
            <span className="ajuda" style={{ marginLeft: 6 }}>clique numa cor para usá-la como destaque</span>
          </div>
          <div className="titulo">Sugestão</div>
          <div className="ajuda" style={{ marginBottom: 10 }}>Estilo mais próximo: <b style={{ color: "var(--texto)" }}>{analise.modelo ? MODELOS[analise.modelo].nome : "—"}</b>. É uma aproximação por cor e ritmo; olhe os quadros abaixo para decidir.</div>
          <div className="linha">
            {analise.destaque ? <button className="botao" onClick={() => mudar({ destaque: analise.destaque!, temaGancho: analise.escuro ? "escuro" : "claro" })}>Usar cor e fundo</button> : null}
            {analise.modelo ? <button className="botao" onClick={() => setProj((p) => ({ ...p, cenas: p.cenas.map((c) => ({ ...c, modelo: analise.modelo! })) }))}>Aplicar estilo em todas as cenas</button> : null}
            {analise.video ? <a className="botao" href={analise.video} target="_blank" rel="noreferrer">Ver vídeo</a> : null}
            {analise.link ? <a className="botao" href={analise.link} target="_blank" rel="noreferrer">Abrir link</a> : null}
          </div>
          {(analise.folhas ?? (analise.folha ? [analise.folha] : [])).map((f) => <img key={f} className="folha" style={{ marginTop: 12 }} src={f} alt="quadros do vídeo de inspiração" />)}
          <div className="ajuda" style={{ marginTop: 8 }}>Use a inspiração para aprender ritmo e linguagem. Não reaproveite logos, textos ou imagens do autor.</div>
        </>
      ) : null}
    </>
  );

  const conteudo = { roteiro, audio, voz: vozAba, referencias, cenas, legendas, fontes, cores, inspiracao, galeria: <Galeria /> }[aba];

  return (
    <>
      <div className="topo">
        <div className="marca"><img src="/marca/mia-horizontal-coral-on-dark.png" alt="MIA Advogados" /><span>Editor de motion</span></div>
        <input className="campo" style={{ width: 190 }} value={proj.nome} onChange={(e) => mudar({ nome: e.target.value })} aria-label="Nome do projeto" />
        {(
          <>
            <select className="campo" style={{ width: 170 }} value="" onChange={(e) => abrir(e.target.value)} aria-label="Abrir projeto">
              <option value="">Abrir projeto...</option>
              {projetos.map((p) => <option key={p}>{p}</option>)}
            </select>
            <button className="botao" onClick={salvar}>Salvar</button>
          </>
        )}
        <button className="botao" onClick={() => setProj({ ...EXEMPLO, nome: "novo", texto: "", cenas: [], inspiracao: null })}>Novo</button>
        <div className="espaco" />
        <span className="chip">{(duracao / FPS).toFixed(1)} s · 1080×1920</span>
        <button className="principal" onClick={renderizar} disabled={!!status?.ativo || !cenasTempo.length}>{status?.ativo ? "Renderizando..." : "Renderizar vídeo"}</button>
        {WEB ? <button className="botao" onClick={() => fetch("/api/sessao", { method: "DELETE" }).then(() => location.reload())}>Sair</button> : null}
      </div>

      <div className="grade">
        <div className="painel">
          <div className="abas">
            {ABAS.map(([k, nome]) => <button key={k} className={aba === k ? "ativa" : ""} onClick={() => setAba(k)}>{nome}</button>)}
          </div>
          <div className="conteudo">
            {conteudo}
            {msg ? <div className="aviso">{msg}</div> : null}
          </div>
        </div>

        <div className="lado">
          <div className="tela">
            <Player component={EditorVideo} inputProps={proj} durationInFrames={duracao} fps={FPS} compositionWidth={720} compositionHeight={1280} controls loop initialFrame={Math.min(duracao - 1, 45)} style={{ width: "100%", maxWidth: 400 }} acknowledgeRemotionLicense />
          </div>
          <div className="painel" style={{ padding: 14, marginTop: 14 }}>
            <div className="linha" style={{ justifyContent: "space-between" }}>
              <span className="ajuda">{LEGENDAS[proj.legenda ?? "subir"].nome} · {proj.fonteTituloArquivo ? nomeFonteArquivo(proj.fonteTituloArquivo) : FONTES_TITULO[proj.fonteTitulo ?? "inter"].nome}</span>
              <button className="botao" onClick={() => baixar(`${proj.nome}_timestamps.md`, timestampsMd(proj))}>Baixar timestamps</button>
            </div>
            {status ? (
              <div style={{ marginTop: 12 }}>
                <div className="barra"><div style={{ width: `${Math.round(status.progresso * 100)}%`, background: status.erro ? "var(--erro)" : undefined }} /></div>
                <div style={{ marginTop: 6 }}>{status.erro ? `Erro: ${status.erro}` : status.fase}</div>
                {status.aviso ? <div className="ajuda" style={{ color: "var(--alerta)" }}>{status.aviso}</div> : null}
                {status.saida ? (
                  <div style={{ marginTop: 6 }}>
                    <a href={status.saida.startsWith("http") ? status.saida : `/out/${encodeURIComponent(status.saida)}`} target="_blank" rel="noreferrer" download={WEB ? "video.mp4" : undefined}>{WEB ? "Abrir o vídeo pronto" : `Abrir ${status.saida}`}</a>
                    {WEB ? null : <>{" · "}<a href="#" onClick={(e) => { e.preventDefault(); api("/api/abrir-pasta", { method: "POST" }); }}>mostrar na pasta</a></>}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
};

/** versão hospedada: pede a senha antes de abrir o editor */
const Entrada: React.FC = () => {
  const [estado, setEstado] = useState<"verificando" | "entrar" | "ok" | "manutencao">(WEB ? "verificando" : "ok");
  const [volta, setVolta] = useState("06/01");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    if (!WEB) return;
    const manutencao = (v?: string) => { if (v) setVolta(v); setEstado("manutencao"); };
    fetch("/api/sessao")
      .then(async (r) => {
        if (r.status === 503) { const j = await r.json().catch(() => ({})); if (j.manutencao) return manutencao(j.volta); }
        setEstado(r.ok ? "ok" : "entrar");
      })
      .catch(() => setEstado("entrar"));
    const f = () => setEstado("entrar");
    const m = (e: Event) => manutencao((e as CustomEvent<string>).detail);
    window.addEventListener("sessao-expirada", f);
    window.addEventListener("manutencao", m);
    return () => { window.removeEventListener("sessao-expirada", f); window.removeEventListener("manutencao", m); };
  }, []);
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      const r = await fetch("/api/sessao", json({ senha }));
      if (r.ok) { setEstado("ok"); setSenha(""); } else setErro(((await r.json().catch(() => ({}))) as { erro?: string }).erro ?? "Não consegui entrar.");
    } catch { setErro("Sem conexão. Tente de novo."); }
    setEnviando(false);
  };
  if (estado === "ok") return <App />;
  if (estado === "verificando") return null;
  if (estado === "manutencao") {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--preto)", color: "#f7f1eb", textAlign: "center" }}>
        <div style={{ maxWidth: 420 }}>
          <img src="/marca/mia-horizontal-coral-on-dark.png" alt="MIA Advogados" style={{ height: 38, display: "block", margin: "0 auto 36px" }} />
          <div style={{ fontSize: 12, fontWeight: 500, letterSpacing: ".18em", textTransform: "uppercase", color: "#d7c8bd", marginBottom: 14 }}>Editor de motion</div>
          <h1 style={{ fontFamily: "FlowersOfNineties, Georgia, serif", fontStyle: "italic", fontWeight: 400, fontSize: 54, lineHeight: 1.05, margin: "0 0 18px", color: "var(--acento)" }}>Em manutenção</h1>
          <p style={{ fontSize: 17, lineHeight: 1.55, margin: 0, color: "#f7f1eb" }}>O editor está em pausa para ajustes e volta no dia <b>{volta}</b>.</p>
          <p style={{ fontSize: 14, margin: "14px 0 0", color: "#d7c8bd" }}>Seus projetos salvos continuam guardados.</p>
        </div>
      </div>
    );
  }
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <form onSubmit={entrar} className="painel" style={{ width: "min(380px, 100%)", padding: 28 }}>
        <img src="/marca/mia-horizontal-coral-on-light.png" alt="MIA Advogados" style={{ height: 34, display: "block", marginBottom: 22 }} />
        <div className="titulo">Editor de motion</div>
        <div className="ajuda" style={{ marginBottom: 14 }}>Digite a senha para abrir o editor.</div>
        <input className="campo" type="password" autoFocus autoComplete="current-password" placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} aria-label="Senha" />
        {erro ? <div className="aviso">{erro}</div> : null}
        <button className="principal" style={{ width: "100%", marginTop: 14 }} disabled={!senha || enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
      </form>
    </div>
  );
};

createRoot(document.getElementById("app")!).render(<Entrada />);
