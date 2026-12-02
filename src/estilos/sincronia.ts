/** Monta cenas a partir do tempo de cada palavra da narração. Sem dependências. */

/** No texto, "*" antes de uma palavra marca o destaque. */
export type SceneDef = {
  kicker?: string;
  title: string;
  /** segundos a somar na entrada da cena (frase emendada na anterior, sem pausa) */
  delay?: number;
};

export type TimedWord = { text: string; at: number; mark: boolean };
export type TimedScene<T extends SceneDef> = T & { start: number; end: number; kickerWords: TimedWord[]; titleWords: TimedWord[] };

const split = (s = "") => s.split(/\s+/).filter(Boolean);

/**
 * @param defs     cenas na ordem do roteiro
 * @param starts   início (s) de cada palavra, na mesma ordem (kicker antes do título)
 * @param audioEnd duração do áudio (s)
 * @param hold     tempo extra na última cena (s)
 */
export const buildScenes = <T extends SceneDef>(defs: T[], starts: number[], audioEnd: number, hold = 2.5): TimedScene<T>[] => {
  let total = 0;
  const first = defs.map((d) => {
    const i = total;
    total += split(d.kicker).length + split(d.title).length;
    return i;
  });
  if (total !== starts.length) {
    throw new Error(`O texto tem ${total} palavras e a narração tem ${starts.length}.`);
  }
  const sceneStarts = defs.map((d, i) => (i === 0 ? 0 : Math.max(0, starts[first[i]] - 0.14) + (d.delay ?? 0)));
  return defs.map((d, i) => {
    const start = sceneStarts[i];
    const end = i === defs.length - 1 ? audioEnd + hold : sceneStarts[i + 1];
    let j = first[i];
    const take = (s?: string): TimedWord[] =>
      split(s).map((raw) => ({
        text: raw.replace(/^[*]/, ""),
        at: Math.max(start, starts[j++] - 0.08),
        mark: raw.startsWith("*"),
      }));
    const kickerWords = take(d.kicker);
    const titleWords = take(d.title);
    return { ...d, start, end, kickerWords, titleWords };
  });
};

/** Sem narração: tempos estimados pelo tamanho das palavras e pela pontuação. */
export const estimateTimes = (defs: SceneDef[], pauseBetweenScenes = 0.55) => {
  const starts: number[] = [];
  let t = 0.15;
  defs.forEach((d) => {
    for (const raw of [...split(d.kicker), ...split(d.title)]) {
      const w = raw.replace(/^[*]/, "");
      starts.push(t);
      t += 0.13 + w.replace(/[^\p{L}\p{N}]/gu, "").length * 0.05 + (/\d{4}/.test(w) ? 0.7 : 0) + (/[,;:]$/.test(w) ? 0.22 : 0) + (/[.!?…]$/.test(w) ? 0.4 : 0);
    }
    t += pauseBetweenScenes;
  });
  return { starts, audioEnd: t };
};

/** Deixa: segundo em que uma palavra da cena aparece. Prenda ações a ela, nunca a um segundo fixo. */
export const cue = (scene: { kickerWords: TimedWord[]; titleWords: TimedWord[] }, word: string) => {
  const target = word.replace(/^[*]/, "");
  const found = [...scene.kickerWords, ...scene.titleWords].find((w) => w.text === target);
  if (!found) throw new Error(`A palavra "${word}" não está no texto desta cena.`);
  return found.at;
};
