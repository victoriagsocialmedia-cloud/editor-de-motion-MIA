"""Sintetiza os efeitos sonoros do zero (sem amostras de terceiros) a partir da lista de deixas.

uso: python sfx_sintetizar.py eventos.json efeitos.wav
     python sfx_sintetizar.py --listar

eventos.json: {"duracao": segundos, "fps": 30, "eventos": [
  {"quadro": 33, "som": "impacto", "dur": 0.47, "db": -9, "pan": 0, "tom": 0, "nome": "momento"}]}
dur em segundos; db = pico do efeito; pan de -1 a 1; tom = variação de altura. pan, tom e nome são opcionais.
"""
import json, sys, wave
import numpy as np

SR = 48000
rng = np.random.default_rng(7)  # mesmo resultado a cada execução


def tempo(d):
    return np.arange(max(1, int(d * SR))) / SR


def ruido(n):
    return rng.uniform(-1, 1, n)


def filtro(x, freq, q=1.0, tipo="banda"):
    """Filtro de estado variável com frequência que pode mudar no tempo."""
    f = np.broadcast_to(np.asarray(freq, float), x.shape)
    g = np.tan(np.pi * np.clip(f, 20, SR * 0.45) / SR)
    k = 1 / q
    ic1 = ic2 = 0.0
    y = np.empty_like(x)
    for i in range(len(x)):
        a1 = 1 / (1 + g[i] * (g[i] + k))
        v3 = x[i] - ic2
        v1 = a1 * ic1 + g[i] * a1 * v3
        v2 = ic2 + g[i] * v1
        ic1, ic2 = 2 * v1 - ic1, 2 * v2 - ic2
        y[i] = v1 * k if tipo == "banda" else v2 if tipo == "grave" else x[i] - k * v1 - v2
    return y


def seno(freq):
    return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(freq, freq.shape)) / SR)


def sino(t, pico, forma=2.0):
    """Envelope que sobe até `pico` (fração da duração) e desce."""
    p = t / t[-1] if t[-1] else t
    return np.where(p < pico, (p / pico) ** forma, np.clip((1 - p) / (1 - pico), 0, 1) ** forma)


def decai(t, tau, ataque=0.002):
    return np.minimum(1, t / ataque) * np.exp(-t / tau)


def sopro(d, f0, f1, pico, q=1.2):
    t = tempo(d)
    return filtro(ruido(len(t)), f0 * (f1 / f0) ** (t / d), q) * sino(t, pico)


def nota(t, f, tau):
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3.01 * f * t)) * decai(t, tau)


def semitons(f, n):
    return f * 2 ** (n / 12)


def impacto(d, tom=0):
    t = tempo(d)
    corpo = seno(48 + 120 * np.exp(-t / 0.035)) * decai(t, d / 4)
    return corpo + 0.35 * filtro(ruido(len(t)), 1800, 0.7, "grave") * decai(t, 0.018)


def batida(d, tom=0):
    t = tempo(d)
    return seno(semitons(70, tom) + 150 * np.exp(-t / 0.02)) * decai(t, 0.09) + 0.5 * filtro(ruido(len(t)), 2600, 1.5) * decai(t, 0.025)


def grave(d, tom=0):
    t = tempo(d)
    return seno(38 + 60 * np.exp(-t / 0.08)) * decai(t, d / 3, 0.006)


def risco(d, tom=0):
    t = tempo(d)
    return filtro(ruido(len(t)), 1500 + 3500 * t / d, 2.5) * sino(t, 0.55, 1.0)


def lapis(d, tom=0):
    t = tempo(d)
    grao = 0.55 + 0.45 * np.sin(2 * np.pi * 23 * t) ** 2
    return filtro(ruido(len(t)), 3400 + 500 * np.sin(2 * np.pi * 3 * t), 2.0) * grao * np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.05)


def agua(d, tom=0):
    t = tempo(max(d, 0.2))
    y = 0.12 * filtro(ruido(len(t)), 5200, 0.8)
    for ini in np.sort(rng.uniform(0, max(0.05, d - 0.07), int(max(d, 0.2) * 26))):
        g = tempo(rng.uniform(0.025, 0.06))
        f = rng.uniform(700, 1500)
        gota = seno(f * (1 + 0.9 * g / g[-1])) * decai(g, g[-1] / 3) * rng.uniform(0.35, 1)
        i = int(ini * SR)
        y[i:i + len(g)] += gota[: len(y) - i]
    return y * np.minimum(1, (t[-1] - t) / 0.08)


def tique(d, tom=0):
    t = tempo(d)
    f = semitons(1050, [0, 2, 4, 7, 9][tom % 5] + 12 * (tom // 5) * 0.5)
    return np.sin(2 * np.pi * f * t) * decai(t, 0.018) + 0.2 * ruido(len(t)) * decai(t, 0.003, 0.0005)


def pop(d, tom=0):
    t = tempo(d)
    return seno(280 + 520 * np.minimum(1, t / 0.06)) * decai(t, 0.05)


def clique(d, tom=0):
    t = tempo(max(d, 0.12))
    y = np.zeros_like(t)
    for ini, ganho in ((0.0, 1.0), (0.065, 0.55)):  # aperta e solta
        g = tempo(0.02)
        i = int(ini * SR)
        y[i:i + len(g)] += ganho * (filtro(ruido(len(g)), 3000, 2.0) + 0.5 * np.sin(2 * np.pi * 1700 * g)) * decai(g, 0.004, 0.0004)
    return y


def acerto(d, tom=0):
    t = tempo(max(d, 0.4))
    y = nota(t, semitons(880, tom), 0.12)
    i = int(0.075 * SR)
    y[i:] += nota(t[: len(t) - i], semitons(1318.5, tom), 0.16)
    return y


def notificacao(d, tom=0):
    t = tempo(max(d, 0.6))
    y = nota(t, 1174.7, 0.13)
    i = int(0.13 * SR)
    y[i:] += nota(t[: len(t) - i], 1568, 0.22)
    return y


def crescer(d, tom=0):
    t = tempo(max(d, 0.25))
    sobe = seno(220 * (4.2 ** (t / t[-1]))) * sino(t, 0.75, 1.3)
    return sobe + 0.5 * sopro(t[-1] + 1 / SR, 500, 5000, 0.8)[: len(t)]


def brilho(d, tom=0, densidade=18):
    t = tempo(d + 0.3)
    y = np.zeros_like(t)
    for ini in rng.uniform(0, d, int(d * densidade) + 3):
        g = tempo(0.22)
        i = int(ini * SR)
        y[i:i + len(g)] += (np.sin(2 * np.pi * semitons(1760, int(rng.choice([0, 2, 4, 7, 9, 12]))) * g) * decai(g, 0.05))[: len(y) - i] * rng.uniform(0.3, 0.8)
    return y


def enchimento(d, tom=0):
    t = tempo(d + 0.3)
    acorde = sum(np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.004 * t) for f in (261.6, 329.6, 392.0, 523.3))
    y = 0.22 * acorde * sino(t, 0.6, 1.4)
    b = brilho(d, densidade=10)
    return y + 0.45 * b[: len(y)]


def broto(d, tom=0):
    t = tempo(max(d, 0.7))
    y = np.zeros_like(t)
    for k, n in enumerate((0, 4, 7, 12)):
        i = int(k * 0.11 * SR)
        y[i:] += nota(t[: len(t) - i], semitons(523.3, n), 0.17) * (0.6 + 0.12 * k)
    return y


def pincelada(d, tom=0):
    t = tempo(d)
    passos = np.floor(t * 15) % 2  # em passos, como a máscara de tinta
    return filtro(ruido(len(t)), 700 + 900 * sino(t, 0.5, 1.0), 0.9) * sino(t, 0.5, 1.2) * (0.65 + 0.35 * passos)


def queda(d, tom=0):
    t = tempo(d)
    y = sopro(d, 3200, 260, 0.55)
    i = int(len(t) * 0.55)
    fim = tempo((len(t) - i) / SR)
    y[i:i + len(fim)] += 0.6 * seno(55 + 70 * np.exp(-fim / 0.04))[: len(y) - i] * decai(fim, 0.07)[: len(y) - i]
    return y


def whip(d, tom=0):
    return sopro(d, 280, 4200, 0.52, 1.6)


def lamina(d, tom=0):
    t = tempo(d)
    return sopro(d, semitons(1800, tom), semitons(7000, tom), 0.4, 2.2) + 0.15 * np.sin(2 * np.pi * semitons(5200, tom) * t) * decai(t, 0.05)


def faixa(d, tom=0):
    return sopro(d, 600, 3000, 0.45, 1.1)


def zoom(d, tom=0):
    t = tempo(d)
    return sopro(d, 200, 6000, 0.5, 1.3) + 0.45 * seno(90 * (7 ** (t / d))) * sino(t, 0.5, 2.0)


def succao(d, tom=0):
    return sopro(d, 300, 2400, 0.95, 1.1)


def voo(d, tom=0):
    return sopro(d, 250, 1400, 0.6, 0.9)


SONS = {f.__name__: f for f in (impacto, batida, grave, risco, lapis, agua, tique, pop, clique, acerto, notificacao, crescer,
                                brilho, enchimento, broto, pincelada, queda, whip, lamina, faixa, zoom, succao, voo)}
# transições atravessam o estéreo
VARRE = {"pincelada": (-0.6, 0.6), "whip": (-0.2, 0.2), "faixa": (-0.7, 0.7), "zoom": (0.0, 0.0), "voo": (-0.5, 0.0)}


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    if sys.argv[1:] == ["--listar"]:
        print(" ".join(sorted(SONS)))
        return
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    dados = json.load(open(sys.argv[1], encoding="utf-8"))
    desconhecidos = sorted({e["som"] for e in dados["eventos"]} - set(SONS))
    if desconhecidos:
        sys.exit(f"Som desconhecido: {desconhecidos}. Disponíveis: {sorted(SONS)}")
    if not dados["eventos"]:
        sys.exit("A lista de eventos está vazia.")
    total = int(dados["duracao"] * SR)
    mix = np.zeros((total, 2))
    for ev in dados["eventos"]:
        y = SONS[ev["som"]](max(ev["dur"], 0.03), ev.get("tom", 0))
        pico = np.max(np.abs(y)) or 1.0
        y = y / pico * 10 ** (ev["db"] / 20)  # o dB da lista é o pico de cada efeito
        rampa = min(len(y), int(0.004 * SR))
        y[-rampa:] *= np.linspace(1, 0, rampa)  # evita estalo no corte
        a, b = VARRE.get(ev["som"], (ev.get("pan", 0.0),) * 2)
        ang = (np.linspace(a, b, len(y)) + 1) * np.pi / 4
        est = np.stack([y * np.cos(ang), y * np.sin(ang)], axis=1) * np.sqrt(2)
        i = int(ev["quadro"] / dados["fps"] * SR)
        fim = min(total, i + len(est))
        if i < total:
            mix[max(i, 0):fim] += est[max(-i, 0): fim - i]
    pico = np.max(np.abs(mix))
    if pico > 0.98:
        mix *= 0.98 / pico
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    print(f"{len(dados['eventos'])} efeitos, {total / SR:.2f} s, pico {20 * np.log10(np.max(np.abs(mix))):.1f} dBFS")


if __name__ == "__main__":
    main()
