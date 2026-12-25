"""Árvores, arbustos, pedras e construções de jardim do conjunto Realista. As árvores da Poly Haven têm milhões de triângulos; aqui
as folhas de verdade delas viram cartões de ramos, com 2 a 5 mil triângulos por árvore. Uso: python ferramentas/pecas_jardim.py [ids]"""
import io, math, sys, json
import numpy as np
from PIL import Image, ImageFilter
import preparar_conjuntos as K
from preparar_conjuntos import assenta, bruta, caixa, ficha, grava_glb, muda
from pecas_montadas import rng, mat, foto, folha, bloco, disco, vara, torno, giro, pedra

def recorte(modelo, material_, caixas, alfa="Alpha"):
    """Folhas soltas de uma textura da Poly Haven. Caixas em frações da imagem: x0, y0, x1, y1."""
    f = K.arquivos(modelo); chave = lambda t: next(k for k in f if k.lower() == t.lower()); le = lambda k: Image.open(io.BytesIO(K.baixa(f[k]["1k"]["jpg" if "jpg" in f[k]["1k"] else "png"]["url"])))
    c = le(chave(material_ + "diff" if material_ else "Diffuse")).convert("RGB"); a = np.asarray(le(chave(material_ + alfa)), float); a = a if a.ndim == 2 else a[..., 0]; c.putalpha(Image.fromarray((a / a.max() * 255).astype(np.uint8))); w, h = c.size
    return [c.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h))) for x0, y0, x1, y1 in caixas]
def cola(tela, im, x, y, tam, ang, luz=1., tom=(1, 1, 1)):
    """Cola uma folha pela base (meio da borda de baixo), apontando para `ang` graus a partir de cima."""
    k = tam / max(im.size); im = im.resize((max(2, int(im.width * k)), max(2, int(im.height * k))), Image.LANCZOS); q = np.asarray(im, float).copy(); q[..., :3] = np.clip(q[..., :3] * luz * np.array(tom), 0, 255); im = Image.fromarray(q.astype(np.uint8)); L = im.height * 2 + im.width; t = Image.new("RGBA", (L, L)); t.paste(im, ((L - im.width) // 2, L // 2 - im.height)); t = t.rotate(-ang, Image.BICUBIC); tela.alpha_composite(t.crop((max(0, L // 2 - int(x)), max(0, L // 2 - int(y)), L, L)), (max(0, int(x) - L // 2), max(0, int(y) - L // 2)))
def fecha(t):
    """PNG com a cor das folhas também onde é transparente, para não aparecer borda clara."""
    a = np.asarray(t, float); m = a[..., 3] > 128; f = np.zeros_like(a[..., :3]); f[:] = a[m][:, :3].mean(0) * .8; k = (a[..., 3:] / 255) ** .5; r = np.concatenate([a[..., :3] * k + f * (1 - k), np.clip((a[..., 3:] - 40) * 1.6, 0, 255)], 2); b = io.BytesIO(); Image.fromarray(r.astype(np.uint8)).save(b, "PNG", optimize=True); return b.getvalue()
def ramalhete(folhas, n, semente, tam=(90, 150), tom=(1, 1, 1), extras=(), lado=512):
    """Ramo cheio, mais escuro por baixo e mais claro por cima."""
    r = rng(semente); t = Image.new("RGBA", (lado, lado))
    for i in range(n): a, d = r.random() * 6.283, (1 - i / n) ** .6 * lado * .36 * (.55 + .45 * r.random()); cola(t, folhas[r.integers(len(folhas))], lado / 2 + d * math.sin(a), lado / 2 - d * math.cos(a), r.uniform(*tam), math.degrees(a) + r.normal() * 35, .5 + .6 * i / n + r.normal() * .05, tom)
    for im, m, tm in extras:
        for _ in range(m): cola(t, im, r.uniform(.2, .8) * lado, r.uniform(.25, .85) * lado, tm, r.random() * 360)
    return cartao(fecha(t))
def cartao(png): return mat(png, None, True, alphaMode="MASK", alphaCutoff=.4)
def cartas(C, D, T, m, centro, r, cima=.5):
    """Cartões em `C`, virados para `D`, com lado `T`. A luz usa a direção que sai da copa, para ela parecer uma massa só."""
    P, N, U, I = [], [], [], []; m = ({**m[0], "doubleSided": False}, m[1], m[2])
    for c, d, t in zip(C, D, T):
        d = d / np.linalg.norm(d); u = np.cross(d, r.normal(size=3)); u /= np.linalg.norm(u); v = np.cross(d, u); o = c - centro; o = o / max(1e-6, np.linalg.norm(o)) + (0, cima, 0); o /= np.linalg.norm(o)
        for s in (1, -1): b = len(P); P += [c + (-u - v) * t / 2, c + (u - v) * t / 2, c + (u + v) * t / 2, c + (-u + v) * t / 2]; N += [o] * 4; U += [(0, 1), (1, 1), (1, 0), (0, 0)]; I += [[b, b + 1, b + 2], [b, b + 2, b + 3]] if s > 0 else [[b, b + 2, b + 1], [b, b + 3, b + 2]]
    return (np.array(P), np.array(N), np.array(U, float), np.array(I), m)
def galho(p, q, r0, r1, m, r, curva=.12, n=7, seg=4):
    p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q - p); pts = [p + (q - p) * t + (r.normal(size=3) * curva * L * math.sin(t * math.pi) if 0 < t < 1 else 0) for t in np.linspace(0, 1, seg + 1)]; return [x for i in range(seg) for x in vara(pts[i], pts[i + 1], r0 + (r1 - r0) * i / seg, r0 + (r1 - r0) * (i + 1) / seg, m, n, i == seg - 1)]
def frondosa(semente, alto, copa, folha_, casca, n=520, tam=1.15):
    r = rng(semente); m = mat(foto(casca, 512, (.8, .75, .7))); base = alto * .36; ps = galho((0, -.05, 0), (r.normal() * .15, base, r.normal() * .15), copa * .115, copa * .075, m, r, .03, 10); ps += torno([(copa * .19, 0), (copa * .135, .18), (copa * .112, .5)], m, n=10); lobos = []
    for i in range(8): a = i * 2.4 + r.random() * .5; d = copa * (.52 if i < 6 else .15); y = base + (alto - base) * (.38 + .07 * (i % 3) if i < 6 else .68); q = np.array([d * math.cos(a), y, d * math.sin(a)]); lobos.append((q, copa * (.5 if i < 6 else .56))); ps += galho((0, base * .93, 0), q, copa * .05, copa * .014, m, r, .1, 6)
    C, D, T = [], [], []; meio = np.array([0, base + (alto - base) * .35, 0])
    for i in range(n): q, R = lobos[i % 8]; d = r.normal(size=3); d /= np.linalg.norm(d); d[1] = d[1] * .8 + .12; C.append(q + d * R * (.62 + .38 * r.random()) * (1, .78, 1)); D.append(d + r.normal(size=3) * .45); T.append(tam * r.uniform(.75, 1.2))
    return ps + [cartas(C, D, T, folha_, meio, r)]
def ramo_pinho():
    tw = recorte("fir_sapling_medium", "twigs_", [(.31, .4, .64, .79), (.64, .44, .95, .84), (.65, .02, .94, .38)]); r = rng("pinho"); t = Image.new("RGBA", (512, 512))
    for i in range(46): y = 500 - i * 10; k = 1 - i / 60; [cola(t, tw[r.integers(3)], 256, y, 190 * k + 40, s * (52 - i * .4) + r.normal() * 8, .75 + .4 * r.random(), (.82, .98, .8)) for s in (1, -1)]
    return cartao(fecha(t))
def pinheiro(semente, alto, raio, niveis):
    r = rng(semente); m = mat(foto("pine_bark", 512, (.8, .72, .66))); f = ramo_pinho(); f = ({**f[0], "doubleSided": False}, f[1], True); ps = vara((0, -.05, 0), (0, alto * .97, 0), raio * .1, .02, m, 9); P, N, U, I = [], [], [], []
    for k in range(niveis):
        t = k / (niveis - 1); y = alto * (.14 + .82 * t); L = raio * (1 - t) ** .8 * r.uniform(.9, 1.08) + .22; q = max(5, int(11 - 4 * t))
        for j in range(q):
            a = (j + (k % 2) * .5 + r.normal() * .1) / q * 6.283; d = np.array([math.cos(a), 0, math.sin(a)]); l = np.array([-d[2], 0, d[0]]); w = L * .42 + .12; cai = -.32 + .5 * t
            for incl in (.35, -.35): # dois cartões em V, para o ramo ter corpo de lado
                for s in (1, -1):
                    b = len(P)
                    for u, z in ((0, 0), (0, 1), (1, 0), (1, 1)): lado_ = 0 if incl > 0 else -1; x = (lado_ + z) * w; P.append(np.array([0, y, 0]) + d * L * u + l * x + np.array([0, cai * L * u + .1 * L * math.sin(u * 3) - abs(x) * .38, 0])); o = d * .7 + (0, .85, 0) + l * x / w * .35; N.append(o / np.linalg.norm(o)); U.append((.5 + x / w / 2, 1 - u))
                    c = [[b, b + 1, b + 3], [b, b + 3, b + 2]]; I += c if s > 0 else [x[::-1] for x in c]
    return ps + [(np.array(P), np.array(N), np.array(U, float), np.array(I), f)]
def seca():
    r = rng("seca"); m = mat(foto("bark_brown_02", 512, (.95, .92, .9))); ps = galho((0, -.05, 0), (.15, 2, .1), .27, .19, m, r, .04, 9) + torno([(.42, 0), (.31, .2), (.26, .55)], m, n=9)
    def cresce(p, d, L, g, nivel):
        q = p + d * L; k = galho(p, q, g, g * .55, m, r, .09, 6 if nivel < 2 else 4, 3); 
        if nivel < 3:
            for _ in range(3): n = d + r.normal(size=3) * .55 + (0, .15, 0); k += cresce(p + d * L * r.uniform(.55, 1), n / np.linalg.norm(n), L * r.uniform(.5, .72), g * .5, nivel + 1)
        return k
    for i in range(5): a = i * 1.257 + .3; d = np.array([math.cos(a) * .8, .85, math.sin(a) * .8]); ps += cresce(np.array([.13, 1.55 + .1 * i, .08]), d / np.linalg.norm(d), 1.5, .12, 0)
    return ps
def moita(semente, w, h, m, n, tam): r = rng(semente); C, D = [], []; [(lambda d: (C.append(d * (w * (.5 + .45 * r.random()), h * (.75 + .2 * r.random()), w * (.5 + .45 * r.random()))), D.append(d + r.normal(size=3) * .5)))((lambda v: np.array([v[0], abs(v[1]), v[2]]) / np.linalg.norm(v))(r.normal(size=3))) for _ in range(n)]; return [cartas(C, D, tam * r.uniform(.75, 1.2, n), m, np.array([0, -.1, 0]), r)]
def sebe():
    r = rng("sebe"); m = ramalhete(FOLHAS(), 150, "sebe", (60, 95), (.42, .49, .34)); C, D = [], []; dentro_ = mat(None, (.012, .022, .008))
    for _ in range(230): f = r.choice(5, p=(.36, .24, .24, .08, .08)); x, y, z = r.uniform(-.72, .72), r.uniform(.08, 1.1), r.uniform(-.24, .24); d = [(0, 1, 0), (0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)][f]; C.append(np.array([(x, 1.12, z), (x, y, .27), (x, y, -.27), (.72, y, z), (-.72, y, z)][f])); D.append(np.array(d) + r.normal(size=3) * .35)
    return bloco(-.7, 0, -.22, .7, 1.05, .22, dentro_, 1) + [cartas(C, D, r.uniform(.3, .46, 230), m, np.array([0, .2, 0]), r)]
def samambaia():
    fr = recorte("fern_02", "", [(.09, .1, .24, .95)])[0].resize((128, 512), Image.LANCZOS); m = cartao(fecha(fr)); m = ({**m[0], "doubleSided": False}, m[1], True); r = rng("samambaia"); P, N, U, I = [], [], [], []
    for j in range(17):
        a = j * 2.4 + r.normal() * .1; L = r.uniform(.55, .85); d = np.array([math.cos(a), 0, math.sin(a)]); l = np.array([-d[2], 0, d[0]]); s_ = r.uniform(.6, 1.1)
        for s in (1, -1):
            b = len(P)
            for k in range(6): t = k / 5; c = d * L * t * .95 + np.array([0, L * s_ * math.sin(t * 2.3) * .62 + .02, 0]); [(P.append(c + l * e * .115), N.append(np.array([d[0] * .4, .9, d[2] * .4])), U.append((.5 + e / 2, 1 - t))) for e in (-1, 1)]
            for k in range(5): q = b + k * 2; c = [[q, q + 1, q + 3], [q, q + 3, q + 2]]; I += c if s > 0 else [x[::-1] for x in c]
    return [(np.array(P), np.array(N), np.array(U, float), np.array(I), m)]
_F = {}
def FOLHAS():
    if "v" not in _F: _F["v"] = recorte("shrub_01", "", [(.44, .01, .7, .41), (.2, .41, .48, .82), (.7, .39, .94, .78), (.73, .12, .89, .35)])
    return _F["v"]
def VINCA(): return recorte("periwinkle_plant", "", [(.32, .8, .62, .98), (.61, .8, .9, .98)], "opacity"), recorte("periwinkle_plant", "", [(.28, .24, .54, .5), (.78, .6, .97, .79)], "opacity")
def flores(tom, semente):
    fo, fl = VINCA(); fo = [f.rotate(-62, expand=True, resample=Image.BICUBIC) for f in fo]
    def pinta(im): a = np.asarray(im, float).copy(); g = a[..., :3].mean(2, keepdims=True) / 165; a[..., :3] = np.clip(g * np.array(tom), 0, 255); return Image.fromarray(a.astype(np.uint8))
    fl = [pinta(f) for f in fl]; return moita(semente, .52, .42, ramalhete(fo, 90, semente, (80, 120), (.8, .95, .7), [(fl[0], 7, 105), (fl[1], 6, 85)]), 60, .5)
def agua(): return mat(None, (.03, .085, .095))
def poco():
    p = mat(pedra()); w = mat(foto("wood_floor_worn", 512, (.55, .42, .33))); r = torno([(.52, .35), (.52, .82), (.5, .84), (.78, .84), (.8, .82), (.8, .74), (.74, .72), (.76, 0)], p, n=28) + disco(0, 0, .53, .3, .42, agua(), 28); telha = mat(foto("roof_slates_02", 512, (.9, .8, .72)))
    for s in (1, -1): r += bloco(s * .67 - .055, .8, -.055, s * .67 + .055, 2.05, .055, w, 1.2) + bloco(s * .67 - .045, 1.98, -.6, s * .67 + .045, 2.06, .6, w, 1.2)
    r += vara((-.85, 1.55, 0), (.85, 1.55, 0), .06, .06, w, 10) + vara((.85, 1.55, 0), (.85, 1.3, .12), .018, .018, w, 6) + vara((.85, 1.3, .12), (1.0, 1.3, .12), .02, .02, w, 6) + vara((.05, 1.5, .05), (.05, 1.12, .05), .012, .012, mat(None, (.42, .33, .2)), 6); r += torno([(.075, 1.5), (.075, 1.6)], w, n=8)
    for s in (1, -1): # duas águas de telha de madeira
        A, B = [(-.95, 2.55, 0), (.95, 2.55, 0), (.95, 2.0, s * .78), (-.95, 2.0, s * .78)], [(-.95, 2.49, 0), (.95, 2.49, 0), (.95, 1.94, s * .78), (-.95, 1.94, s * .78)]; I = [[0, 1, 2], [0, 2, 3]]; V = [x[::-1] for x in I]; r += [folha(A, [(0, 0), (1.27, 0), (1.27, .64), (0, .64)], V if s > 0 else I, telha), folha(B, [(0, 0), (1.27, 0), (1.27, .64), (0, .64)], I if s > 0 else V, w)]
        r += bloco(-.95, 1.93, s * .77 - .02, .95, 2.01, s * .77 + .02, w, 1.2)
        T = [(s * .67, 2.0, .62), (s * .67, 2.0, -.62), (s * .67, 2.48, 0)]; r += [folha(T, [(0, 0), (1, 0), (.5, .5)], [[0, 1, 2]] if s > 0 else [[0, 2, 1]], w), folha([(x - s * .02, y, z) for x, y, z in T], [(0, 0), (1, 0), (.5, .5)], [[0, 2, 1]] if s > 0 else [[0, 1, 2]], w)]
    b = assenta(bruta("wooden_bucket_01", 256, alvo=1500)[0]); a, c = caixa(b); return r + muda(b, e=.3 / (c - a)[1], em=(.05, .84, .05))
def fonte():
    p = mat(foto("plaster_grey_04", 512, (.74, .71, .66))); return torno([(1.15, .1), (1.15, .5), (1.12, .56), (1.38, .56), (1.42, .5), (1.32, .42), (1.32, .12), (1.45, .1), (1.45, 0)], p, n=40) + disco(0, 0, 1.17, .1, .4, agua(), 40) + torno([(0, 1.62), (.1, 1.58), (.06, 1.45), (.09, 1.28), (.5, 1.34), (.56, 1.32), (.5, 1.22), (.13, 1.1), (.1, .85), (.2, .6), (.26, .35)], p, n=28) + disco(0, 0, .48, 1.2, 1.3, agua(), 28)
def lenha():
    r = rng("lenha"); casca = mat(foto("bark_brown_02", 256, (.85, .78, .72))); miolo = [mat(foto("wood_floor_worn", 256, tuple(k * v for v in (.82, .76, .62)))) for k in (.85, 1.05)]; ps = []
    for y, n in enumerate((7, 6, 7, 6, 5)):
        for i in range(n): R = r.uniform(.075, .09); x, h, e = (i - (n - 1) / 2) * .185, .09 + y * .155, r.normal() * .02; ps += vara((x, h, -.24 + e), (x, h, .24 + e), R, R, casca, 9, False); [ps.append(folha([(x, h, z + e), *((x + R * math.cos(q), h + R * math.sin(q), z + e) for q in np.linspace(0, 6.283, 9, endpoint=False))], [(0, 0), *((.1 * math.cos(q), .1 * math.sin(q)) for q in np.linspace(0, 6.283, 9, endpoint=False))], [[0, 1 + k, 1 + (k + 1) % 9] if s else [0, 1 + (k + 1) % 9, 1 + k] for k in range(9)], miolo[i % 2])) for s, z in ((1, .24), (0, -.24))]
    return ps
def placa():
    w = mat(foto("wood_floor_worn", 512, (.62, .47, .36))); t = mat(foto("weathered_planks", 512, (1.1, .95, .8))); r = vara((0, 0, 0), (0, 2.05, 0), .06, .05, w, 8)
    for y, s, g in ((1.72, 1, 12), (1.42, -1, -14)): c = [(-.2, 0), (.5, 0), (.66, .115), (.5, .23), (-.2, .23)]; P = [(s * x, h, z) for z in (.055, .095) for x, h in c]; I = [[5, 6, 7], [5, 7, 8], [5, 8, 9], [0, 2, 1], [0, 3, 2], [0, 4, 3]]; L = [q for i in range(5) for q in ([i, (i + 1) % 5, 5 + (i + 1) % 5], [i, 5 + (i + 1) % 5, 5 + i])]; J = I + L if s > 0 else [x[::-1] for x in I + L]; r += muda([(lambda Pf, Uf, If: (Pf, K.normais(Pf, If), Uf, If, t))(np.array([P[k] for f in J for k in f], float), np.array([(P[k][0], P[k][1]) for f in J for k in f], float), np.arange(len(J) * 3).reshape(-1, 3))], giro(g), (0, y, 0))
    return r
def poste():
    w = mat(foto("wood_floor_worn", 512, (.55, .42, .33))); r = vara((0, 0, 0), (0, 2.35, 0), .07, .055, w, 8) + vara((0, 2.2, 0), (.5, 2.2, 0), .035, .03, w, 6) + vara((0, 1.85, 0), (.32, 2.18, 0), .025, .025, w, 6) + vara((.42, 2.19, 0), (.42, 2.08, 0), .006, .006, mat(None, (.03, .03, .03)), 5); l = assenta(bruta("wooden_lantern_01", 512, alvo=4000)[0]); a, b = caixa(l); e = .42 / (b - a)[1]; return r + muda(l, e=e, em=(.42, 1.68, 0))
def banco(): p = mat(foto("plaster_grey_04", 512, (.74, .71, .66))); return bloco(-.75, .38, -.22, .75, .48, .22, p, 1) + [q for s in (1, -1) for q in bloco(s * .52 - .08, 0, -.17, s * .52 + .08, .38, .17, p, 1)]
def natural(i, alto=None, largo=None, tri=3000, lado=512, tinta=None, maior=False):
    ps = bruta(i, lado, tinta, alvo=tri, maior=maior)[0]; a, b = caixa(ps); t = b - a; return muda(ps, e=alto / t[1] if alto else largo / max(t[0], t[2]))
def moldes():
    verde, outono = (.46, .52, .36), (1.15, .62, .3); V = {"varia": True}; A = {**V, "semSombra": True}; f = lambda tom, s: ramalhete(FOLHAS(), 170, s, (62, 105), tom)
    return {
        "carvalho": ("Carvalho", "arvore", A, lambda: frondosa("carvalho", 7.2, 3.3, f(verde, "c1"), "bark_brown_02")), "arvore_jovem": ("Árvore jovem", None, A, lambda: frondosa("jovem", 4.8, 1.75, f((.6, .63, .42), "c2"), "bark_brown_02", 330, .8)), "arvore_outono": ("Árvore de outono", None, A, lambda: frondosa("outono", 6.3, 2.7, f(outono, "c3"), "bark_brown_02", 460, 1.05)),
        "pinheiro": ("Pinheiro", "pinheiro", A, lambda: pinheiro("p1", 8.5, 2.3, 22)), "pinheiro_jovem": ("Pinheiro jovem", None, A, lambda: pinheiro("p2", 3.6, 1.2, 14)), "arvore_seca": ("Árvore seca", None, A, seca),
        "arbusto": ("Arbusto", "arbusto", V, lambda: moita("a1", .75, 1.0, f((.47, .54, .37), "a1"), 130, .62)), "sebe": ("Cerca viva", None, {}, sebe), "samambaia": ("Samambaia", None, V, samambaia), "flores_rosas": ("Flores rosas", None, V, lambda: flores((235, 120, 170), "f1")), "flores_brancas": ("Flores brancas", None, V, lambda: flores((238, 236, 225), "f2")), "flores_azuis": ("Flores azuis", None, V, lambda: flores((100, 120, 225), "f3")),
        "pedra_grande": ("Pedra grande", "pedra", V, lambda: natural("boulder_01", largo=2, tri=3500, tinta=(.85, .9, .95))), "pedra_com_musgo": ("Pedra com musgo", None, V, lambda: natural("rock_moss_set_01", largo=1.2, tri=1800, maior=True)), "pedras": ("Pedras soltas", None, V, lambda: natural("rock_moss_set_02", largo=2.2, tri=3500)),
        "toco": ("Toco de árvore", "toco", V, lambda: natural("tree_stump_01", largo=1.5, tri=3000)), "tronco_caido": ("Tronco caído", None, V, lambda: natural("dead_tree_trunk_02", largo=3.6, tri=3500)),
        "poco": ("Poço", "poco", {}, poco), "fonte": ("Fonte", None, {}, fonte), "banco_pedra": ("Banco de pedra", None, {}, banco), "poste": ("Poste com lampião", None, {"luz": 7}, poste), "placa": ("Placa de caminho", None, {}, placa), "lenha": ("Pilha de lenha", None, {}, lenha),
    }
def todas(so=()):
    r = []
    for i, (nome, papel, extra, f) in moldes().items():
        if so and i not in so: continue
        try: r.append((i, ficha(nome, "jardim", papel, extra), grava_glb(i, assenta(f()))))
        except Exception as e: import traceback; traceback.print_exc(); r.append((i, None, "FALHOU " + repr(e)[:200]))
    return r
if __name__ == "__main__":
    arq = K.C + "Realista/conjunto.json"; J = json.load(open(arq, encoding="utf-8"))
    for i, f, t in todas(sys.argv[1:]):
        print(i, t)
        if f: J[i + ".glb"] = f
    K.grava(arq, J)
