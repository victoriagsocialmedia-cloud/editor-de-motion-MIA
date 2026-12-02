"""Mixa narração + efeitos (efeitos abaixam um pouco quando há voz), normaliza e confere.

uso: python mixar.py narracao.mp3 efeitos.wav deixas.json video_sem_mix.mp4 saida.mp4 pasta_temp
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

SR = 48000


def ff(*args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-y", *map(str, args)], capture_output=True, check=True)


def ler(caminho):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(caminho), "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def db(x):
    return 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-9)


def main():
    voz, efeitos, deixas, video, saida, tmp = map(Path, sys.argv[1:7])
    tmp.mkdir(parents=True, exist_ok=True)
    dados = json.loads(deixas.read_text(encoding="utf-8"))
    dur = dados["duracao"]
    voz48, duck, premix = tmp / "voz.wav", tmp / "efeitos_duck.wav", tmp / "premix.wav"
    ff("-i", voz, "-af", f"aresample={SR},aformat=channel_layouts=stereo,apad", "-t", dur, voz48)
    ff("-i", efeitos, "-i", voz48, "-filter_complex",
       "[0:a][1:a]sidechaincompress=threshold=0.04:ratio=3:attack=8:release=200[o]", "-map", "[o]", "-t", dur, duck)
    ff("-i", voz48, "-i", duck, "-filter_complex", "[0:a][1:a]amix=inputs=2:normalize=0:duration=first[o]", "-map", "[o]",
       "-c:a", "pcm_f32le", premix)
    # normalização em duas passagens, para o volume não "bombear"
    alvo = "I=-14:TP=-1.5:LRA=11"
    log = ff("-i", premix, "-af", f"loudnorm={alvo}:print_format=json", "-f", "null", "-").stderr.decode()
    m = json.loads(log[log.rindex("{"): log.rindex("}") + 1])
    segunda = (f"loudnorm={alvo}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
               f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    ff("-i", video, "-i", premix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", segunda,
       "-ar", SR, "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", dur, saida)

    # ---- conferência ----
    v, e, p, final = ler(voz48), ler(duck), ler(premix), ler(saida)
    n = min(len(v), len(e))
    janela = SR // 20
    falando = np.array([db(v[i:i + janela]) > -35 for i in range(0, n - janela, janela)])
    dv = db(np.concatenate([v[i * janela:(i + 1) * janela] for i in np.flatnonzero(falando)]))
    de = db(np.concatenate([e[i * janela:(i + 1) * janela] for i in np.flatnonzero(falando)]))
    print(f"durante a fala: voz {dv:.1f} dB, efeitos {de:.1f} dB -> voz {dv - de:.1f} dB acima")

    bruto = ler(efeitos)
    mudos, cobertos = [], []
    for ev in dados["eventos"]:
        i = int(ev["quadro"] / dados["fps"] * SR)
        j = min(len(bruto), i + int(max(ev["dur"], 0.05) * SR))
        if db(bruto[i:j]) < -50:
            mudos.append(ev["nome"])
        # pior caso de mascaramento: energia do efeito muito abaixo da voz no mesmo trecho
        rel = db(e[i:j]) - db(v[i:j])
        if rel < -24:
            cobertos.append(f"{ev['nome']} ({rel:.0f} dB)")
    print(f"efeitos sem sinal no instante previsto: {mudos or 'nenhum'}")
    print(f"efeitos que podem ficar encobertos pela voz: {cobertos or 'nenhum'}")

    # deslocamento entre o áudio do MP4 e a pré-mixagem
    m_ = min(len(p), len(final))
    a, b = p[:m_], final[:m_]
    tam = 1 << int(np.ceil(np.log2(2 * m_)))
    corr = np.fft.irfft(np.fft.rfft(b, tam) * np.conj(np.fft.rfft(a, tam)), tam)
    lag = int(np.argmax(corr))
    if lag > tam // 2:
        lag -= tam
    print(f"deslocamento do áudio no MP4: {1000 * lag / SR:.1f} ms")
    r = ff("-i", saida, "-af", "ebur128=peak=true", "-f", "null", "-").stderr.decode()
    print("volume final:", re.findall(r"^\s+I:\s+(\S+ LUFS)", r, re.M)[-1], "| pico:", re.findall(r"^\s+Peak:\s+(\S+ dBFS)", r, re.M)[-1])


if __name__ == "__main__":
    main()
