#!/usr/bin/env python3
"""Estuda vídeos de referência. Só precisa de Python e ffmpeg/ffprobe.

  python -I analisar_video.py VIDEOS SAIDA                    # arquivo .mp4 ou pasta
  python -I analisar_video.py VIDEO SAIDA --rajada 12.4 3.0   # quadros consecutivos

Saída: resumo.json (cortes, pausas, cores, diferença quadro a quadro),
folhas NOME_01.jpg com o tempo em cada quadro e rajada_NOME_SEG.jpg.
"""
import argparse, collections, colorsys, json, shutil, subprocess, sys
from pathlib import Path

FONTES = ["C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf",
          "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]


def rodar(args, cwd=None):
    return subprocess.run(args, capture_output=True, check=True, cwd=cwd).stdout


def info(video):
    dados = json.loads(rodar(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                              "stream=r_frame_rate,width,height", "-show_entries", "format=duration",
                              "-of", "json", str(video)]))
    num, den = dados["streams"][0]["r_frame_rate"].split("/")
    return {"fps": int(num) / int(den), "largura": dados["streams"][0]["width"],
            "altura": dados["streams"][0]["height"], "duracao": float(dados["format"]["duration"])}


def bruto(video, filtro, pix):
    return rodar(["ffmpeg", "-v", "error", "-i", str(video), "-map", "0:v:0", "-vf", filtro,
                  "-f", "rawvideo", "-pix_fmt", pix, "-"])


def movimento(video, fps):
    """Compara TODOS os quadros com o anterior, em miniatura cinza."""
    tam = 36 * 64
    g = bruto(video, "scale=36:64", "gray")
    n = len(g) // tam
    dif = [0.0]
    for i in range(1, n):
        a, b = g[(i - 1) * tam:i * tam], g[i * tam:(i + 1) * tam]
        dif.append(sum(abs(x - y) for x, y in zip(a, b)) / tam)
    cortes = []
    for i in range(1, n):
        viz = sorted(dif[max(1, i - 6):i] + dif[i + 1:i + 7])
        mediana = viz[len(viz) // 2] if viz else 0
        if dif[i] > 18 and dif[i] > 3 * mediana + 6 and (not cortes or i - cortes[-1] > 4):
            cortes.append(i)
    parado = sum(1 for v in dif[1:] if v < 0.35) / max(1, n - 1)
    return {"quadros": n, "cortes_s": [round(c / fps, 2) for c in cortes],
            "fracao_quase_parada": round(parado, 2), "diferenca_por_quadro": [round(v, 2) for v in dif]}


def media(contagem, quantos=12):
    comuns = contagem.most_common(quantos)
    total = sum(n for _, n in comuns)
    return "#%02X%02X%02X" % tuple(round(sum(c[i] * n for c, n in comuns) / total) for i in range(3))


def cores(video):
    """Cores dominantes e de destaque (saturadas), amostradas a 3 quadros por segundo."""
    c = bruto(video, "fps=3,scale=90:160:flags=neighbor", "rgb24")
    pixels = collections.Counter(c[i:i + 3] for i in range(0, len(c), 3))
    total = sum(pixels.values())
    dominantes, destaques = {}, {}
    for px, n in pixels.items():
        dominantes.setdefault(tuple(v >> 5 for v in px), collections.Counter())[tuple(px)] += n
        h, s, v = colorsys.rgb_to_hsv(*(x / 255 for x in px))
        if s > 0.55 and v > 0.45:
            destaques.setdefault(int(h * 18), collections.Counter())[tuple(px)] += n

    def topo(grupos, k):
        ordem = sorted(grupos.values(), key=lambda g: -sum(g.values()))[:k]
        return [{"cor": media(g), "porcento": round(100 * sum(g.values()) / total, 2)} for g in ordem]

    return {"dominantes": topo(dominantes, 8), "destaques": topo(destaques, 4)}


def preparar_fonte(saida):
    for f in FONTES:
        if Path(f).exists():
            shutil.copy(f, saida / "f.ttf")
            return True
    return False


def rotulo(tem_fonte, texto):
    if not tem_fonte:
        return ""
    return f",drawtext=fontfile=f.ttf:text='{texto}':x=3:y=3:fontsize=16:fontcolor=yellow:box=1:boxcolor=black"


def ajustar(largura, altura):
    """Miniatura sem distorcer, qualquer que seja a proporção."""
    w = 200 if altura >= largura else 356
    h = int(w * altura / largura) // 2 * 2
    return f"scale={w}:{h}"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("videos")
    ap.add_argument("saida")
    ap.add_argument("--fps-folha", type=float, default=3, help="quadros por segundo nas folhas")
    ap.add_argument("--rajada", type=float, nargs="+", metavar="SEG", help="24 quadros consecutivos a partir de cada tempo")
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    entrada, saida = Path(a.videos).resolve(), Path(a.saida).resolve()
    arquivos = [entrada] if entrada.is_file() else sorted(entrada.glob("*.mp4"))
    if not arquivos:
        sys.exit(f"Nenhum .mp4 em {entrada}")
    saida.mkdir(parents=True, exist_ok=True)
    tem_fonte = preparar_fonte(saida)

    if a.rajada:
        if len(arquivos) != 1:
            sys.exit("--rajada precisa de um único arquivo de vídeo")
        v = arquivos[0]
        i = info(v)
        for t in a.rajada:
            nome = f"rajada_{v.stem}_{t:g}.jpg"
            filtro = ajustar(i["largura"], i["altura"]) + rotulo(tem_fonte, "%{n}") + ",tile=8x3:padding=4:color=0xff00ff"
            rodar(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(v), "-map", "0:v:0",
                   "-vf", filtro, "-frames:v", "1", "-q:v", "3", nome], cwd=saida)
            print(nome, f"(quadro 0 = {t:g}s; cada quadro = {1000 / i['fps']:.0f} ms)")
        return

    caminho = saida / "resumo.json"
    resumo = json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else {}
    for v in arquivos:
        i = info(v)
        dados = {**i, **movimento(v, i["fps"]), **cores(v)}
        filtro = (f"fps={a.fps_folha}," + ajustar(i["largura"], i["altura"])
                  + rotulo(tem_fonte, r"%{pts\:hms}") + ",tile=8x4:padding=4:color=0xff00ff")
        rodar(["ffmpeg", "-v", "error", "-y", "-i", str(v), "-map", "0:v:0", "-vf", filtro,
               "-fps_mode", "vfr", "-q:v", "3", f"{v.stem}_%02d.jpg"], cwd=saida)
        dados["folhas"] = sorted(p.name for p in saida.glob(f"{v.stem}_[0-9][0-9].jpg"))
        resumo[v.stem] = dados
        print(f"{v.stem}: {i['duracao']:.1f}s, {i['fps']:.2f} fps, {dados['quadros']} quadros, "
              f"{len(dados['cortes_s'])} cortes, {len(dados['folhas'])} folhas")
        print("  cortes:", dados["cortes_s"])
        print("  dominantes:", " ".join(f"{c['cor']}:{c['porcento']}%" for c in dados["dominantes"][:5]))
        print("  destaques:", " ".join(f"{c['cor']}:{c['porcento']}%" for c in dados["destaques"]) or "nenhum")
    caminho.write_text(json.dumps(resumo, ensure_ascii=False), encoding="utf-8")
    print("Obs.: 'cortes' são só cortes duros; wipe, whip e morph aparecem nas folhas. Áudio não é analisado.")


if __name__ == "__main__":
    main()
