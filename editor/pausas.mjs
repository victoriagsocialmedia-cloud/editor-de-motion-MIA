// Sincronização aproximada pelas pausas da fala. Parte pura (sem ffmpeg): serve ao servidor local e ao navegador.

/**
 * @param {[number, number][]} silencios trechos de silêncio [início, fim] em segundos
 * @param {number} dur duração do áudio
 * @param {string[]} roteiro palavras do roteiro
 * @param {boolean[]} fimDeCena true na palavra que fecha uma cena
 */
export function repartirPelasPausas(silencios, dur, roteiro, fimDeCena) {
  // trechos com fala
  const fala = [];
  let t = 0;
  for (const [s, e] of silencios) { if (s - t > 0.05) fala.push([t, s]); t = e; }
  if (dur - t > 0.05) fala.push([t, dur]);
  if (!fala.length) throw new Error("Não encontrei fala nesse áudio.");
  const n = roteiro.length;
  const pesos = roteiro.map((w) => w.replace(/[^\p{L}\p{N}]/gu, "").length + 2);

  /** reparte as palavras [i0, i1) pelo tempo de fala entre t0 e t1 */
  const repartir = (i0, i1, t0, t1, out) => {
    const trechos = fala.map(([s, e]) => [Math.max(s, t0), Math.min(e, t1)]).filter(([s, e]) => e > s);
    const total = trechos.reduce((a, [s, e]) => a + (e - s), 0) || t1 - t0;
    const lista = trechos.length ? trechos : [[t0, t1]];
    const soma = pesos.slice(i0, i1).reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    for (let i = i0; i < i1; i++) {
      let x = (acc / soma) * total;
      let t = lista.at(-1)[1];
      for (const [s, e] of lista) { if (x <= e - s) { t = s + x; break; } x -= e - s; }
      out[i] = t;
      acc += pesos[i];
    }
  };

  // 1) estimativa inicial, sem âncoras
  const est = new Array(n);
  repartir(0, n, fala[0][0], fala.at(-1)[1], est);

  // 2) a palavra que segue um fim de frase ou de cena vai para a pausa mais próxima (se houver uma perto)
  const starts = est.slice();
  const pausas = silencios.filter(([s, e]) => e - s >= 0.18).map(([, e]) => e);
  let ancoras = 0;
  for (let i = 1; i < n; i++) {
    if (!(fimDeCena[i - 1] || /[.!?…,;:]$/.test(roteiro[i - 1]))) continue;
    const perto = pausas.reduce((best, pz) => (Math.abs(pz - est[i]) < Math.abs(best - est[i]) ? pz : best), Infinity);
    if (Math.abs(perto - est[i]) < 0.9) { starts[i] = perto; if (fimDeCena[i - 1]) ancoras++; }
  }
  for (let i = 1; i < n; i++) starts[i] = Math.max(starts[i], starts[i - 1] + 0.05);
  return { starts, audioEnd: fala.at(-1)[1], trechos: fala.length, ancoras, cenas: fimDeCena.filter(Boolean).length };
}
