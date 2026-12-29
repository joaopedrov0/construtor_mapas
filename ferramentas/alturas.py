"""Mapas de altura das paredes e dos pisos com relevo de verdade: `<material>_altura.jpg` (branco = mais alto) e o campo `fundo`, em metros, de materiais.json.
Uso: python ferramentas/alturas.py. Usa os mesmos arquivos de origem de preparar_conjuntos.py."""
import io, json, os
import numpy as np
from PIL import Image
import preparar_conjuntos as p
# material: profundidade das juntas, em metros
FUNDOS = {"tabuas": .012, "tabuas_escuras": .016, "lajes": .02, "pedra_irregular": .035, "xadrez": .01, "terracota": .018, "terra": .03,
          "castelo": .05, "pedra_bruta": .07, "pedra_musgo": .07, "tijolo": .025, "madeira": .02, "reboco_gasto": .015, "rocha": .12}
D = p.C + "Realista/materiais/"
def origem(i, fonte):
    if not fonte: return Image.open(os.path.join(os.environ.get("PAREDE_CASTELO", "parede_tile"), "parede_A_altura.png"))
    return Image.open(io.BytesIO(p.baixa(p.arquivos(fonte)["Displacement"]["1k"]["png"]["url"])))
def altura(im):
    """Estica entre os extremos usados, para o fundo valer o que está na lista."""
    a = np.asarray(im).astype(np.float32); a = a.mean(2) if a.ndim == 3 else a
    b, c = np.percentile(a, (.5, 99.5)); a = np.clip((a - b) / (c - b), 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
def acordo(alt, i):
    """Quanto a inclinação da altura bate com o mapa de relevo: perto de 1 nos dois eixos quer dizer que estão alinhados."""
    n = np.asarray(Image.open(D + i + "_relevo.jpg").convert("RGB").resize((512, 512)), np.float32); a = np.asarray(alt, np.float32)
    dx, dy = np.roll(a, -1, 1) - np.roll(a, 1, 1), np.roll(a, -1, 0) - np.roll(a, 1, 0)
    return [round(float(np.corrcoef(x.ravel(), y.ravel())[0, 1]), 2) for x, y in ((-dx, n[..., 0]), (dy, n[..., 1]))]
def todas():
    fontes = {m[0]: m[4] for m in p.MATERIAIS}
    for i in FUNDOS:
        h = altura(origem(i, fontes[i])); h.save(D + i + "_altura.jpg", quality=86)
        print(f"{i:16} {os.path.getsize(D + i + '_altura.jpg') // 1024:4} KB  acordo {acordo(h, i)}  média {np.asarray(h).mean() / 255:.2f}")
    a = p.C + "Realista/materiais.json"; L = json.load(open(a, encoding="utf-8"))
    for m in L: m.pop("fundo", None); m.update({"fundo": FUNDOS[m["id"]]} if m["id"] in FUNDOS else {})
    open(a, "w", encoding="utf-8", newline="\n").write("[\n" + ",\n".join("  " + json.dumps(m, ensure_ascii=False) for m in L) + "\n]\n")
if __name__ == "__main__": todas()
