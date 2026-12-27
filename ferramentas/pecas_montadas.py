"""Peças que a Poly Haven não tem prontas, montadas com modelos, texturas e desenhos gerados aqui. Usado por preparar_conjuntos.py."""
import io, math, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import preparar_conjuntos as K
from preparar_conjuntos import assenta, bruta, caixa, ficha, grava_glb, jpg, muda
giro = lambda g: (lambda c, s: [[c, 0, s], [0, 1, 0], [-s, 0, c]])(math.cos(math.radians(g)), math.sin(math.radians(g)))
def rng(n): return np.random.default_rng(zlib.crc32(n.encode()))
def mat(img=None, cor=None, png=False, **e): return ({"pbrMetallicRoughness": {**({"baseColorFactor": [*cor, 1]} if cor else {})}, "doubleSided": png, **e}, img, png)
def foto(i, lado=512, tinta=None): return jpg(K.tinge(Image.open(io.BytesIO(K.baixa(K.arquivos(i)["Diffuse"]["1k"]["jpg"]["url"]))).convert("RGB").resize((lado, lado), Image.LANCZOS), tinta), 84)
def pedra(): return jpg(Image.open(K.C + "Realista/materiais/castelo.jpg"), 82)
def folha(P, U, I, m): P = np.array(P, float); I = np.array(I).reshape(-1, 3); return (P, K.normais(P, I), np.array(U, float), I, m)
def bloco(x0, y0, z0, x1, y1, z1, m, tam):
    r = []
    for n, a, b, c, d in [((0, 1, 0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)), ((0, 0, 1), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), ((0, 0, -1), (x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)), ((1, 0, 0), (x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), ((-1, 0, 0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)), ((0, -1, 0), (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))]:
        P = np.array([a, b, c, d], float); U = (P[:, [0, 2]] if n[1] else P[:, [2, 1]] if n[0] else P[:, [0, 1]]) / tam; r.append((P, np.tile(np.array(n, float), (4, 1)), U * [1, -1], np.array([[0, 1, 2], [0, 2, 3]]), m))
    return r
def disco(x, z, r0, y0, y1, m, n=28):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); c = np.stack([np.cos(a), np.sin(a)], 1) * r0; T = np.concatenate([[[x, y1, z]], np.stack([x + c[:, 0], np.full(n, y1), z + c[:, 1]], 1)]); I = [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)]; r = [folha(T, T[:, [0, 2]], I, m)]
    L = np.concatenate([np.stack([x + c[:, 0], np.full(n, y), z + c[:, 1]], 1) for y in (y0, y1)]); return r + [folha(L, L[:, [0, 1]], [t for i in range(n) for t in ([i, n + i, n + (i + 1) % n], [i, n + (i + 1) % n, (i + 1) % n])], m)]

# ---- tapetes: o desenho é feito nó por nó, como em um tear, e depois ganha fio, desgaste e franja
def tapete(w, h, cores, redondo=False, semente="t"):
    r = rng(semente); nx, ny = int(w * 110), int(h * 110); y, x = np.mgrid[0:ny, 0:nx]; X, Y = (x + .5) / 110 - w / 2, (y + .5) / 110 - h / 2; fundo, borda, claro, ouro, escuro = [np.array([int(c[k:k+2], 16) for k in (1, 3, 5)], float) for c in cores]
    d = min(w, h) / 2 - np.hypot(X, Y) if redondo else np.minimum(w / 2 - abs(X), h / 2 - abs(Y)); C = np.tile(fundo, (ny, nx, 1)); poe = lambda m, c: C.__setitem__(m, c)
    # campo: losangos com florão
    p = .34; u, v = (X + Y) / p, (X - Y) / p; fu, fv = abs(u - np.round(u)), abs(v - np.round(v)); poe((np.minimum(abs(fu - .5), abs(fv - .5)) < .035), ouro * .8); k = np.hypot(fu, fv); ang = np.arctan2(v - np.round(v), u - np.round(u)); poe(k < .2 + .07 * np.cos(4 * ang), claro * .85); poe(k < .12, borda); poe(k < .055, ouro)
    # medalhão
    q = np.hypot(X / (min(w, h) * .27), Y / (min(w, h) * .27)) if redondo else abs(X) / (w * .27) + abs(Y) / (h * .33); a = np.arctan2(Y, X); o = q * (1 + .07 * np.cos(16 * a)); poe(o < 1.06, ouro); poe(o < 1, borda); poe(abs(o - .82) < .025, claro); poe(o < .62, escuro); poe(abs(o - .56) < .02, ouro); poe(o < .36 + .1 * np.cos(8 * a), claro * .9); poe(o < .2, fundo); poe(o < .09, ouro)
    # moldura
    s = np.arctan2(Y, X) * (min(w, h) / 2 - .19) if redondo else np.where(w / 2 - abs(X) < h / 2 - abs(Y), Y, X); poe(d < .32, escuro); poe(d < .30, claro); poe(d < .285, borda); t = (s / .16) % 1 - .5; e = (d - .185) / .16; g = np.hypot(t, e); poe((d < .27) & (d > .1) & (g < .36 + .08 * np.cos(5 * np.arctan2(e, t))), ouro); poe((d < .27) & (d > .1) & (g < .22), fundo); poe((d < .27) & (d > .1) & (g < .09), claro)
    poe(d < .095, claro); poe(d < .08, escuro); poe((d < .07) & (d > .035) & ((s / .05) % 1 < .5), ouro); poe(d < .02, borda * .8)
    f = lambda e: np.asarray(Image.fromarray((r.random((max(2, int(ny / e)), max(2, int(nx / e)))) * 255).astype(np.uint8)).resize((nx, ny), Image.BICUBIC), float) / 255 - .5
    C *= (1 + .16 * f(60) + .12 * f(14) + .10 * (r.random((ny, nx)) - .5) + .07 * (r.random((ny, 1)) - .5))[..., None]; gasto = np.clip(f(45) * 1.7 - .25, 0, .4)[..., None]; C = C * (1 - gasto) + np.array([150, 136, 118.]) * gasto
    W = 1024; H = int(W * h / w); im = np.asarray(Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), float); yy, xx = np.mgrid[0:H, 0:W]; im = im * (.93 + .07 * np.sin(yy * np.pi * .5) * np.cos(xx * np.pi * .5) + .05 * (r.random((H, W)) - .5))[..., None]
    return mat(jpg(Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)), 86))
def franja(cor):
    r = rng("franja"); im = Image.new("RGBA", (512, 32), (*cor, 0)); g = ImageDraw.Draw(im)
    for i in range(128): x = i * 4 + 2; k = .75 + r.random() * .4; g.line([(x, 0), (x + r.normal() * 1.6, 16), (x + r.normal() * 2.5, 24 + r.random() * 8)], fill=tuple(int(min(255, c * k)) for c in cor) + (255,), width=2)
    b = io.BytesIO(); im.save(b, "PNG"); return mat(b.getvalue(), png=True, alphaMode="MASK", alphaCutoff=.4)
def ret(w, h, m, seg=1):
    y = .012; r = [folha([(-w/2, y, h/2), (w/2, y, h/2), (w/2, y, -h/2), (-w/2, y, -h/2)], [(0, 1), (1, 1), (1, 0), (0, 0)], [0, 1, 2, 0, 2, 3], m)]; fr = franja((214, 200, 170))
    for s in (-1, 1): a, b = s * w / 2, s * (w / 2 + .09); P = [(a, y - .001, -h/2), (a, y - .001, h/2), (b, .004, h/2), (b, .004, -h/2)]; r.append(folha(P, [(0, 0), (h / 1.05, 0), (h / 1.05, 1), (0, 1)], [0, 1, 2, 0, 2, 3] if s > 0 else [0, 2, 1, 0, 3, 2], fr))
    return r
def redondo(r0, m, n=64): a = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(a), np.sin(a); return [folha([(0, .012, 0), *zip(c * r0, [.012] * n, s * r0)], [(.5, .5), *zip(.5 + c / 2, .5 + s / 2)], [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)], m)] + disco(0, 0, r0, 0, .011, mat(None, (.09, .06, .05)), n)[1:]

# ---- livros e papéis
CORES = [(112, 74, 44), (128, 38, 32), (44, 66, 98), (52, 80, 50), (74, 48, 34)] # cor média da capa
def capa(cor):
    """Tinge só o couro, que é escuro; as páginas ficam como são."""
    def f(im):
        a = np.asarray(im, float)
        if a.mean() > 95: return im
        g = a.mean(2, keepdims=True); g = np.clip(g / g.mean(), 0, 2.4) ** .8; return Image.fromarray(np.clip(.8 * g * np.array(cor, float) + .2 * a * (np.mean(cor) / a.mean()), 0, 255).astype(np.uint8))
    return f
def capa_(cor):
    """Pinta uma foto de couro inteira com a cor média pedida."""
    def f(im): a = np.asarray(im, float).mean(2, keepdims=True); return Image.fromarray(np.clip(a / a.mean() * np.array(cor, float), 0, 255).astype(np.uint8))
    return f
def facetado(ps):
    """Normal de cada face, para a simplificação não arredondar as quinas."""
    r = []
    for P, N, U, I, m in ps: Q = P[I.reshape(-1)]; J = np.arange(len(Q)).reshape(-1, 3); r.append((Q, K.normais(Q, J), U[I.reshape(-1)], J, m))
    return r
def livro(n, c=None, alvo=700, lado=256): nome = f"book_encyclopedia_set_01_book{n:02d}"; return assenta(facetado(bruta("book_encyclopedia_set_01", lado, capa(c or CORES[0]), so={nome}, alvo=alvo)[0]))
def deitado(l, g=0): return assenta(muda(assenta(muda(l, [[0, 0, -1], [1, 0, 0], [0, -1, 0]])), giro(g)))
def papel(W, H, semente, colunas=1, cor=(222, 205, 168)):
    r = rng(semente); n = np.asarray(Image.fromarray((r.random((H // 24, W // 24)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float)[..., None] / 255 - .5; im = Image.fromarray(np.clip(np.array(cor, float) * (1 + .13 * n + .05 * (r.random((H, W, 1)) - .5)), 0, 255).astype(np.uint8)); g = ImageDraw.Draw(im); L = W / colunas
    for c in range(colunas):
        m = L * .14; y = H * .1; cap = True
        while y < H * .88:
            fim = L - m - (r.random() * L * .4 if r.random() < .22 else 0); x = m + (L * .14 if cap and y < H * .2 else 0)
            while x < fim: w = min(6 + r.random() * L * .11, fim - x); g.line([(c * L + x, y), (c * L + x + w, y + r.normal() * .6)], fill=tuple(int(v * (.8 + r.random() * .5)) for v in (74, 54, 38)), width=max(2, H // 170)); x += w + L * .022
            y += H * .042
        if cap: g.rectangle([c * L + m, H * .085, c * L + m + L * .11, H * .185], fill=(132, 44, 34)); g.rectangle([c * L + m + L * .03, H * .105, c * L + m + L * .08, H * .165], fill=(196, 158, 76))
    return mat(jpg(im.filter(ImageFilter.GaussianBlur(.5)), 86))
def curva(xs, ys, z0, z1, m, u0, u1):
    n = len(xs); d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(ys)))]); d = u0 + (u1 - u0) * d / d[-1]; P = [(x, y, z) for z in (z1, z0) for x, y in zip(xs, ys)]; return folha(P, [(a, b) for b in (1, 0) for a in d], [t for i in range(n - 1) for t in ([i, i + 1, n + i + 1], [i, n + i + 1, n + i])], m)
def livro_aberto():
    pg = papel(1024, 700, "aberto", 2); couro = mat(foto("fabric_leather_01", 256, (.6, .5, .45))); lado_ = mat(None, (.62, .53, .38)); x = np.linspace(0, .185, 12); y = .012 + .03 * np.sin(np.clip(x / .185, 0, 1) ** .55 * np.pi * .93) + .004; r = bloco(-.2, 0, -.145, .2, .008, .145, couro, .3)
    r += [curva(np.concatenate([-x[::-1], x[1:]]), np.concatenate([y[::-1], y[1:]]), -.13, .13, pg, 0, 1)]
    for s in (-1, 1):
        for z in (-.13, .13): n = len(x); P = [(s * a, b, z) for a, b in zip(x, y)] + [(s * a, .008, z) for a in x]; I = [t for i in range(n - 1) for t in ([i, i + 1, n + i + 1], [i, n + i + 1, n + i])]; r.append(folha(P, [(0, 0)] * 2 * n, [t[::-1] if s * z > 0 else t for t in I], lado_))
        r += bloco(min(s * .183, s * .187), .008, -.13, max(s * .183, s * .187), y[-1], .13, lado_, 1)
    return r
def pergaminho():
    pg = papel(700, 512, "rolo", 1, (212, 188, 142)); R = .017; a = np.linspace(-np.pi / 2, np.pi * 1.9, 18); f = np.linspace(1, .55, 18); ex, ey = .165 + R * f * np.cos(a), R + R * f * np.sin(a); xs, ys = np.concatenate([-ex[::-1], ex]), np.maximum(np.concatenate([ey[::-1], ey]), .008); t = curva(xs, ys, -.13, .13, ({**pg[0], "doubleSided": True}, pg[1], False), -.12, 1.12); apoio = mat(None, (.45, .36, .22)); return [t] + sum((bloco(x - .008, 0, -.125, x + .008, .009, .125, apoio, 1) for x in (-.18, .18)), []) # os rolos encostam no chão; a folha fica acima da sombra de contato

def fogao():
    p = mat(pedra(), (.95, .92, .88)); escura = mat(pedra(), (.16, .14, .13)); fe = mat(foto("rusty_metal_shutter", 64, (.22, .2, .2)) if False else None, (.045, .046, .05)); fe2 = mat(None, (.10, .10, .108)); a, b, z0, z1, Y = -.65, .65, -.4, .4, .84; r = []
    r += bloco(a, 0, z0, -.24, Y, z1, p, 4) + bloco(.24, 0, z0, b, Y, z1, p, 4) + bloco(-.24, .56, z0, .24, Y, z1, p, 4) + bloco(-.24, 0, z0, .24, .16, z1 + .06, p, 4) + bloco(-.24, .16, z0, .24, .56, -.1, escura, 4)
    n = rng("brasa"); g = np.asarray(Image.fromarray((n.random((14, 14)) * 255).astype(np.uint8)).resize((128, 128), Image.BICUBIC), float) / 255; g = np.clip((g - .3) * 2.2, 0, 1)[..., None]; brasa = mat(jpg(Image.fromarray((np.array([60, 14, 6]) * (1 - g) + np.array([255, 150, 40]) * g).astype(np.uint8)), 85), emissiveFactor=[1, .8, .6])
    X, Z = np.meshgrid(np.linspace(-.24, .24, 13), np.linspace(-.1, .3, 11)); H = .17 + .07 * n.random(X.shape) * np.cos(X / .24 * 1.4); P = np.stack([X, H, Z], -1).reshape(-1, 3); r.append(folha(P, (P[:, [0, 2]] + .24) / .5, [t for i in range(10) for j in range(12) for t in ([i*13+j, (i+1)*13+j, (i+1)*13+j+1], [i*13+j, (i+1)*13+j+1, i*13+j+1])], brasa))
    r += bloco(a - .03, Y, z0 - .02, b + .03, Y + .05, z1 + .03, fe, 1)
    for x in (-.32, .3): r += disco(x, 0, .2, Y + .05, Y + .056, fe2) + disco(x, 0, .15, Y + .056, Y + .06, fe) + disco(x, 0, .05, Y + .06, Y + .066, fe2)
    pan = assenta(bruta("brass_pot_01", 256, alvo=2500)[0]); fri = assenta(bruta("brass_pan_01", 256, alvo=2500)[0]); return r + muda(pan, em=(-.32, Y + .062, 0), e=1.1) + muda(fri, giro(35), (.33, Y + .062, .05))
def volume(l, h, p, couro, pag, ouro):
    """Livro em pé, com a lombada para +z: duas capas, lombada, páginas recuadas e filetes dourados."""
    e = .0025; r = bloco(0, 0, 0, e, h, p, couro, .3) + bloco(l - e, 0, 0, l, h, p, couro, .3) + bloco(e, 0, p - e, l - e, h, p + .003, couro, .3) + bloco(e, .003, .003, l - e, h - .005, p - e, pag, 1)
    for y in (.16, .8): r += bloco(.002, h * y, p, l - .002, h * y + .005, p + .0045, ouro, 1)
    return r
def estante():
    r = assenta(bruta("wooden_bookshelf_worn", 1024, alvo=5000)[0]); n = rng("estante"); couros = [mat(foto("fabric_leather_01", 128, capa_(c))) for c in CORES]; pag, ouro = mat(None, (.62, .53, .38)), mat(None, (.5, .33, .1))
    for y in (.11, .39, .67, .96, 1.28, 1.66):
        x = -.6
        while x < .56:
            c, h, p = couros[n.integers(5)], .17 + n.random() * .055, .13 + n.random() * .03 # coleções: mesma cor e tamanho parecido
            for _ in range(int(n.integers(3, 10))):
                l = .02 + n.random() * .024
                if x + l > .61: x = 1; break
                r += muda(volume(l, h * (.97 + n.random() * .05), p, c, pag, ouro), em=(x, y + .002, .02 + n.random() * .012)); x += l + .0008
            x += .01 + (n.random() * .14 if n.random() < .35 else 0)
    return r
def servido():
    pr = assenta(bruta("carved_wooden_plate", 256)[0]); bun = assenta(bruta("hamburger_buns", 256, so={"hamburger_buns_01"}, alvo=700)[0]); pera = assenta(bruta("food_pears_asian_01", 256, so={"food_pears_asian_01_c"}, alvo=500)[0]); ma = assenta(bruta("food_apple_01", 256, alvo=500)[0]); return muda(pr, e=1.12) + muda(bun, giro(20), (-.045, .014, .03)) + muda(pera, giro(70), (.06, .014, .04)) + muda(ma, em=(.025, .014, -.055), e=.72)
def frutas():
    c = assenta(bruta("wicker_basket_01", 512, alvo=23000)[0]); ma = assenta(bruta("food_apple_01", 256, alvo=450)[0]); pe = assenta(bruta("food_pears_asian_01", 256, so={"food_pears_asian_01_c"}, alvo=450)[0]); r = c; n = rng("frutas")
    for i, (x, z, y) in enumerate([(-.11, -.06, .02), (-.02, -.07, .02), (.08, -.06, .02), (-.1, .05, .02), (0, .05, .02), (.1, .05, .02), (-.05, 0, .07), (.05, -.01, .075)]): r = r + muda(pe if i % 3 == 1 else ma, giro(n.random() * 360), (x, y, z), .85 + n.random() * .2)
    return r
def almofada():
    ps = [p for p in bruta("throw_pillows_01", 256, so={"throw_pillows_01_pillow01"}, alvo=2200)[0]]; P = np.concatenate([p[0] for p in ps]); V = np.linalg.svd(P - P.mean(0), full_matrices=False)[2]; V = np.stack([V[0], V[2], V[1]]); V[2] *= np.sign(np.linalg.det(V)); t = mat(foto("velour_velvet", 256, (.62, .5, .45))); return [(p[0], p[1], p[2] * 2, p[3], t) for p in muda(ps, V)]
def estofado(cor):
    """Tinge o tecido, que é claro, e preserva a madeira, que é escura."""
    def f(im): a = np.asarray(im, float); g = a.mean(2, keepdims=True); m = np.clip((g - 105) / 40, 0, 1); return Image.fromarray(np.clip(a * (1 - m) + g / 175 * np.array(cor, float) * m, 0, 255).astype(np.uint8))
    return f
AZUL = (38, 78, 138)
def torno(perfil, m, sx=1, sz=1, n=40):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); P = np.concatenate([np.stack([np.cos(a) * r * sx, np.full(n, y), np.sin(a) * r * sz], 1) for r, y in perfil]); u = np.concatenate([np.stack([a * .6, np.full(n, k * .12)], 1) for k in range(len(perfil))])
    return [folha(P, u, [t for k in range(len(perfil) - 1) for i in range(n) for t in ([k*n+i, (k+1)*n+i, (k+1)*n+(i+1) % n], [k*n+i, (k+1)*n+(i+1) % n, k*n+(i+1) % n])], m)]
def banheira():
    cobre = mat(foto("wood_floor_worn", 512, (.62, .5, .42))); fe = mat(None, (.1, .09, .085)); agua = mat(None, (.10, .24, .27)); r = torno([(.80, 0), (.90, .1), (.985, .5), (1.02, .56), (1.02, .6), (.93, .6), (.9, .5), (.84, .12)], cobre, .46, .92)
    for y in (.16, .4): k = .9 + (y - .1) * .21 + .012; r += torno([(k, y), (k, y + .035)], fe, .46, .92) + torno([(k - .02, y + .034), (k, y + .035)][::-1], fe, .46, .92)
    n = rng("banho"); r += muda(disco(0, 0, 1, .44, .45, agua, 40)[:1], np.diag([.415, 1, .83])); branca = mat(None, (.75, .8, .82)); petala = mat(None, (.42, .07, .16))
    for _ in range(26): a, d = n.random() * 6.28, .62 + n.random() * .3; r += disco(.415 * d * math.cos(a), .83 * d * math.sin(a), .02 + n.random() * .035, .45, .456, branca, 9)[:1]
    for _ in range(22): a, d = n.random() * 6.28, n.random() ** .5 * .8; r += disco(.415 * d * math.cos(a), .83 * d * math.sin(a), .017, .45, .458, petala, 7)[:1]
    return r
def espelho():
    w = mat(foto("wood_floor_worn", 256, (.42, .3, .24))); g = np.linspace(0, 1, 128); v = np.clip(.62 + .3 * np.sin((g[:, None] + g[None] * .8) * 5) ** 8, 0, 1)[..., None]; vidro = mat(jpg(Image.fromarray((v * np.array([196, 214, 222])).astype(np.uint8)), 88)); W, H = .4, 1.75; r = []
    q = bloco(-W, .12, -.03, -W + .07, H, .03, w, .5) + bloco(W - .07, .12, -.03, W, H, .03, w, .5) + bloco(-W, H - .07, -.035, W, H + .03, .035, w, .5) + bloco(-W + .07, .12, -.03, W - .07, .2, .03, w, .5) + bloco(-W + .07, .2, -.02, W - .07, H - .07, -.004, w, .5); x, y0, y1 = W - .07, .2, H - .07; q.append(folha([(-x, y0, .008), (x, y0, .008), (x, y1, .008), (-x, y1, .008)], [(0, 1), (1, 1), (1, 0), (0, 0)], [0, 1, 2, 0, 2, 3], vidro))
    c, s = math.cos(-.14), math.sin(-.14); r += muda(q, [[1, 0, 0], [0, c, -s], [0, s, c]], (0, 0, 0))
    for x in (-W - .03, W - .01): r += bloco(x, 0, -.28, x + .04, .06, .2, w, .5) + bloco(x, .06, -.16, x + .04, .95, -.11, w, .5)
    return r
# ---- tapetes lisos, com desenho claro de corda ou faixa
def liso(w, h, desenho, redondo=False, semente="l", cor=(30, 76, 134)):
    """`desenho(faixa, corda)` traça linhas em metros, com o centro do tapete em (0, 0)."""
    r = rng(semente); E = 1100 / max(w, h) * 2; W, H = int(w * E), int(h * E); M = Image.new("L", (W, H), 0); g = ImageDraw.Draw(M); px = lambda P: [((x + w / 2) * E, (y + h / 2) * E) for x, y in P]
    def faixa(P, l=.022, v=255): Q = px(P); g.line(Q, fill=v, width=max(1, int(l * E)), joint="curve")
    def corda(P, l=.034):
        faixa(P, l); d = np.array(P, float); c = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(d, axis=0).T))])
        for t in np.arange(0, c[-1], .032): # as voltas da corda
            x, y = np.interp(t, c, d[:, 0]), np.interp(t, c, d[:, 1]); x2, y2 = np.interp(t + .02, c, d[:, 0]), np.interp(t + .02, c, d[:, 1]); q = math.hypot(x2 - x, y2 - y) or 1; nx, ny = -(y2 - y) / q * l * .42, (x2 - x) / q * l * .42; faixa([(x - nx, y - ny), (x2 + nx, y2 + ny)], .006, 70)
    desenho(faixa, corda); L = 1024; A = int(L * h / w); m = np.asarray(M.resize((L, A), Image.LANCZOS), float)[..., None] / 255; f = lambda e: np.asarray(Image.fromarray((r.random((max(2, int(A / e)), max(2, int(L / e)))) * 255).astype(np.uint8)).resize((L, A), Image.BICUBIC), float)[..., None] / 255 - .5
    y, x = np.mgrid[0:A, 0:L]; C = np.array(cor, float) * (1 - m) + np.array([188, 184, 166.]) * m; X, Y = (x + .5) / L * w - w / 2, (y + .5) / A * h - h / 2; d = min(w, h) / 2 - np.hypot(X, Y) if redondo else np.minimum(w / 2 - abs(X), h / 2 - abs(Y)); C = np.where((d < .022)[..., None], np.array([150, 150, 142.]), C)
    C = C * (1 + .20 * f(150) + .14 * f(36) + .12 * f(4) + .10 * (r.random((A, 1, 1)) - .5) + .10 * (r.random((A, L, 1)) - .5)) * (.93 + .07 * np.sin(y * np.pi * .5) * np.cos(x * np.pi * .5))[..., None]; return mat(jpg(Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)), 86))
def simples(w, h, m, alt=.012): return [q for q in bloco(-w / 2, 0, -h / 2, w / 2, alt - .001, h / 2, mat(None, (.03, .07, .13)), 1)] + [folha([(-w/2, alt, h/2), (w/2, alt, h/2), (w/2, alt, -h/2), (-w/2, alt, -h/2)], [(0, 1), (1, 1), (1, 0), (0, 0)], [0, 1, 2, 0, 2, 3], m)]
def suave(P, n=14):
    """Curva que passa por todos os pontos."""
    P = np.array([P[0], *P, P[-1]], float); r = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=i == len(P) - 3): r.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return r
def espelha(t, P, **k):
    for a in (1, -1):
        for b in (1, -1): t([(x * a, y * b) for x, y in P], **k)
def d_borda(f, c, w=1.4, h=1.0, e=.2): a, b = w - e, h - e; f([(-a, -b), (a, -b), (a, b), (-a, b), (-a, -b), (a, -b)], .034)
def d_cruzado(f, c):
    for k in (-1.5, -.95, -.72, -.1, .1, .72, .95, 1.5): f([(k - 1.1, -1.1), (k + 1.1, 1.1)], .03); f([(k + 1.1, -1.1), (k - 1.1, 1.1)], .03)
def d_losangos(f, c):
    a, b, n = 1.13, .66, 7; f([(-a, -b), (a, -b), (a, b), (-a, b), (-a, -b), (a, -b)], .028)
    for i in range(-4, n + 5):
        for s in (1, -1):
            x0 = -a + 2 * a * i / n; P = [(x0 + s * 2 * a / n * 2 * t, -b + 2 * b * t) for t in np.linspace(0, 1, 200)]; P = [q for q in P if abs(q[0]) <= a]
            if len(P) > 1: f(P, .018)
def d_ondas(f, c):
    t = np.linspace(-1, 1, 160)
    for s in (1, -1):
        c([(x * 1.38, s * .34 * math.sin(x * math.pi * 1.5 + math.pi / 2)) for x in t]); c([(x * 1.02, s * (1.0 - .36 * math.cos(x * math.pi / 2) ** 2)) for x in t]); c([(x * 1.3, s * (1.0 - .16 * math.cos(x * math.pi / 2) ** 2)) for x in t], .024)
        for k in (1, -1): f([(k * 1.36, s * .98), (k * .95, s * .5)], .012)
def d_arabesco(f, c):
    espelha(c, suave([(0, .1), (.34, .3), (.75, .52), (1.12, .46), (1.2, .18), (.98, .06), (.72, .16), (.6, .36), (.8, .62), (1.12, .84), (1.36, .94)])); espelha(c, suave([(.12, .94), (.22, .72), (.44, .66), (.56, .8), (.44, .9), (.32, .82)]), l=.026); espelha(f, suave([(0, 0), (.4, .1), (.62, 0)]), l=.014); espelha(f, [(.1, .2), (1.36, .96)], l=.012)
def d_volutas(f, c):
    espelha(c, suave([(1.34, .5), (1.3, .86), (.98, .9), (.8, .74), (.94, .6), (1.08, .7), (1.0, .8)]), l=.046); espelha(c, suave([(.72, .94), (.4, .86), (.2, .62), (.34, .4), (.62, .44), (.6, .62), (.46, .62)])); espelha(f, suave([(0, .5), (.12, .2), (.5, 0)]), l=.026); espelha(f, suave([(0, .3), (.08, .12), (.3, 0)]), l=.016); espelha(c, suave([(.66, 0), (.86, .14), (1.12, .12), (1.3, .3)]), l=.024)
def d_roda(f, c):
    a = np.linspace(0, 2 * np.pi, 160); f([(1.02 * math.cos(q), 1.02 * math.sin(q)) for q in a], .045); f([(.93 * math.cos(q), .93 * math.sin(q)) for q in a], .015)
    for k in range(4): q = k * math.pi / 4 + math.pi / 8; x, y = math.cos(q), math.sin(q); [f([(-x * .93 - y * e, -y * .93 + x * e), (x * .93 - y * e, y * .93 + x * e)], .03) for e in (-.2, .2)]
def d_faixas(f, c): [f([(-4.2, s * .5), (4.2, s * .5)], .035) for s in (1, -1)]

# ---- objetos de Emma: rede, chapéu, cajado, alaúde, vassoura, colar e degraus
def vara(p, q, r0, r1, m, n=8, pontas=True):
    p, q = np.array(p, float), np.array(q, float); d = (q - p) / np.linalg.norm(q - p); u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); a = np.linspace(0, 2 * np.pi, n, endpoint=False); c = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
    P = np.concatenate([p + c * r0, q + c * r1]); L = np.linalg.norm(q - p); I = [t for i in range(n) for t in ([i, (i + 1) % n, n + (i + 1) % n], [i, n + (i + 1) % n, n + i])]; r = [folha(P, [(k / n * .3, e) for e in (0, L) for k in range(n)], I, m)]
    if pontas: r += [folha([p, *(p + c * r0)], [(0, 0)] * (n + 1), [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)], m), folha([q, *(q + c * r1)], [(0, 0)] * (n + 1), [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], m)]
    return r
def bola(x, y, z, r, m, n=10, k=6, sy=1): return muda(torno([(max(1e-4, r * math.sin(t)), -r * sy * math.cos(t)) for t in np.linspace(0, math.pi, k + 1)], m, n=n), em=(x, y, z))
def rede():
    w = mat(foto("wood_floor_worn", 256, (.62, .48, .38))); corda_ = mat(None, (.5, .42, .28)); pano = mat(foto("velour_velvet", 256, capa_((34, 74, 136)))); pano = ({**pano[0], "doubleSided": True}, pano[1], False); r = []; n, k = 25, 9; P, U = [], []
    for i in range(n):
        x = -1 + 2 * i / (n - 1); L = .42 - .07 * math.cos(x * math.pi / 2)
        for j in range(k): z = -1 + 2 * j / (k - 1); P.append((x * .98, .84 - .38 * math.cos(x * math.pi / 2) - .13 * (1 - z * z) * (.35 + .65 * math.cos(x * math.pi / 2)) + .008 * math.sin(j * 2.4 + i * .5), z * L)); U.append((x * 1.6, z * .7))
    r.append(folha(P, U, [t for i in range(n - 1) for j in range(k - 1) for t in ([i*k+j, i*k+j+1, (i+1)*k+j+1], [i*k+j, (i+1)*k+j+1, (i+1)*k+j])], pano))
    for s in (-1, 1):
        r += vara((s * 1.0, .84, -.52), (s * 1.0, .84, .52), .026, .026, w); r += vara((s * .72, .1, 0), (s * 1.42, 1.18, 0), .045, .038, w); r += vara((s * .95, .045, -.55), (s * .95, .045, .55), .045, .045, w)
        for z in np.linspace(-.46, .46, 7): r += vara((s * 1.0, .845, z), (s * 1.37, 1.1, 0), .006, .006, corda_, 5, False)
    return r + vara((-1.15, .1, 0), (1.15, .1, 0), .045, .045, w)
def chapeu():
    pano = mat(foto("velour_velvet", 256, capa_((34, 33, 40)))); pano = ({**pano[0], "doubleSided": True}, pano[1], False); fita = mat(None, (.10, .05, .16)); ouro = mat(None, (.62, .42, .12)); n = 36; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    A = [(.235, .012, 0, 0), (.225, .02, 0, 0), (.17, .022, 0, 0), (.112, .026, 0, 0), (.1, .06, 0, 0), (.082, .13, .004, 0), (.06, .2, .014, .004), (.04, .262, .034, .01), (.024, .3, .066, .02), (.011, .312, .102, .032), (.001, .302, .128, .04)]; P, U = [], []
    for j, (q, y, dx, dz) in enumerate(A): aba = max(0, (q - .11) / .125) if j < 4 else 0; P += [(dx + q * math.cos(t), y + aba * (.014 + .014 * math.cos(3 * t + .6)) + (.004 * math.sin(5 * t + j) if 4 < j < 9 else 0), dz + q * math.sin(t)) for t in a]; U += [(t * .25, j * .12) for t in a]
    r = [folha(P, U, [t for k in range(len(A) - 1) for i in range(n) for t in ([k*n+i, (k+1)*n+i, (k+1)*n+(i+1) % n], [k*n+i, (k+1)*n+(i+1) % n, k*n+(i+1) % n])], pano)]; r += torno([(.112, .03), (.106, .058)], fita, n=36); return r + bloco(-.022, .028, .104, .022, .062, .116, ouro, 1) + bloco(-.012, .036, .112, .012, .054, .118, fita, 1)
def cajado():
    pau = mat(foto("wood_floor_worn", 256, (1.0, .96, .9))); prata = mat(None, (.62, .64, .68)); gema = mat(None, (.45, .72, .9), emissiveFactor=[.12, .22, .3]); r = []; P = [(-.8 + 1.4 * t, .03, .012 * math.sin(t * 9)) for t in np.linspace(0, 1, 12)]
    for i in range(11): r += vara(P[i], P[i + 1], .014 + .006 * i / 11, .014 + .006 * (i + 1) / 11, pau, 9, False)
    r += vara((-.86, .03, 0), (-.76, .03, 0), .004, .02, prata, 9)
    for x in (-.3, .1, .56): r += vara((x, .03, .012 * math.sin((x + .8) / 1.4 * 9)), (x + .035, .03, .012 * math.sin((x + .8) / 1.4 * 9)), .024, .024, prata, 10)
    for k in range(5): # garras que seguram o cristal
        t = k * 2 * math.pi / 5 + .3; Q = [(.6 + x, .036 + q * math.sin(t), q * math.cos(t)) for x, q in ((0, .012), (.05, .04), (.11, .052), (.17, .036), (.215, .02))]; Q = [(x, max(.007, y), z) for x, y, z in Q]
        for i in range(4): r += vara(Q[i], Q[i + 1], .0085 - .0012 * i, .0075 - .0014 * i, prata, 6, i == 3)
    return r + bola(.705, .04, 0, .034, gema, 8, 5)
def alaude():
    claro = mat(foto("wood_floor_worn", 512, (1.05, .86, .62))); escuro = mat(foto("wood_floor_worn", 256, (.42, .27, .18))); preto = mat(None, (.03, .022, .018)); corda_ = mat(None, (.75, .7, .55)); osso = mat(None, (.7, .64, .5)); n = 44; Y = .13
    t = np.linspace(0, 2 * np.pi, n, endpoint=False); X = .235 * np.cos(t); Z = .165 * np.sin(t) * (1 - .34 * np.cos(t)) * np.where(np.cos(t) > 0, 1 - .28 * np.cos(t) ** 3, 1); T = [(0, Y, 0), *zip(X, [Y] * n, Z)]; r = [folha(T, [(x * 2, z * 2) for x, _, z in T], [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)], claro)]
    A = [(1, Y), (.97, .085), (.84, .045), (.6, .015), (.3, .002), (.01, 0)]; P = [(x * k, y, z * k) for k, y in A for x, z in zip(X, Z)]; r.append(folha(P, [(i / n * 2, k * .2) for k in range(len(A)) for i in range(n)], [q for k in range(len(A) - 1) for i in range(n) for q in ([k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n], [k*n+i, (k+1)*n+(i+1) % n, (k+1)*n+i])], escuro))
    r += disco(.055, 0, .047, Y, Y + .0015, escuro, 24)[:1] + disco(.055, 0, .038, Y, Y + .003, preto, 24)[:1] + bloco(-.15, Y, -.055, -.135, Y + .012, .055, escuro, .3) + bloco(.1, Y - .02, -.026, .5, Y + .008, .026, escuro, .4)
    r += muda(bloco(0, -.02, -.028, .15, .006, .028, escuro, .3), [[.8, .6, 0], [-.6, .8, 0], [0, 0, 1]], (.5, Y, 0)) + bloco(.496, Y + .004, -.026, .503, Y + .012, .026, osso, 1)
    for i in range(6): z = -.021 + i * .0084; r += vara((-.143, Y + .013, z * 1.6), (.5, Y + .013, z), .0011, .0011, corda_, 4, False); s = 1 if i % 2 else -1; k = .03 + (i // 2) * .038; r += vara((.5 + k * .8, Y - k * .6 - .006, s * .02), (.5 + k * .8, Y - k * .6 - .006, s * .062), .005, .008, osso, 6)
    for i in range(7): x = .5 - .055 * (i + 1) * (1 - i * .03); r += bloco(x, Y + .008, -.026, x + .003, Y + .0105, .026, osso, 1)
    return r
def vassoura():
    cabo = mat(foto("wood_floor_worn", 256, (.75, .58, .44))); palha = [mat(None, c) for c in ((.33, .22, .10), (.42, .30, .15), (.25, .16, .075))]; fio = mat(None, (.16, .06, .05)); n = rng("vassoura"); r = vara((-.75, .06, 0), (.2, .075, 0), .013, .015, cabo, 9)
    for i in range(150): t, q = n.random() * 6.283, n.random() ** .5; a = (.12 + n.random() * .03, .075 + .03 * q * math.sin(t), .032 * q * math.cos(t)); L = .42 + n.random() * .14; b = (.12 + L, max(.004, .062 + .058 * q * math.sin(t) + n.normal() * .006), .125 * q * math.cos(t) + n.normal() * .012); r += vara(a, b, .004, .0016, palha[i % 3], 4, False)
    for x in (.16, .22): r += muda(torno([(.038 + (x - .16) * .2, -.009), (.042 + (x - .16) * .2, 0), (.038 + (x - .16) * .2, .009)], fio, n=14), [[0, 1, 0], [1, 0, 0], [0, 0, 1]], (x, .073, 0))
    return r
def colar():
    ouro = mat(None, (.68, .47, .14)); conta = mat(None, (.10, .22, .42)); gema = mat(None, (.55, .06, .12)); r = []; n = 34
    for i in range(n): t = i / n * 2 * math.pi; k = 1 + .1 * math.sin(2 * t + 1); r += bola(.1 * math.cos(t) * k, .008, .075 * math.sin(t) * (1 + .12 * math.cos(3 * t)), .0085 if i % 4 else .0105, conta if i % 4 == 0 else ouro, 7, 4)
    return r + disco(.125, 0, .024, 0, .01, ouro, 16) + bola(.125, .01, 0, .016, gema, 10, 5, .6)
def degraus():
    """Três degraus de madeira que contornam a porta por três lados; o fundo encosta na parede."""
    tons = [mat(foto("wood_floor_worn", 512, tuple(k * v for v in (.98, .84, .7)))) for k in (.72, .86, 1.0)]; lado_ = mat(foto("wood_floor_worn", 256, (.5, .38, .29))); escuro = mat(None, (.05, .025, .012)); r = []
    for i, (l, p) in enumerate(((2.4, 2.2), (1.95, 1.75), (1.5, 1.3))): y = .17 * i; r += bloco(-l + .03, y, -1.1, l - .03, y + .135, p - 1.13, lado_, 1.2) + bloco(-l, y + .135, -1.1, l, y + .17, p - 1.1, tons[i], 2.2) + (bloco(-l - .045, y, -1.1, l + .045, y + .002, p - 1.055, escuro, 1) if i else []) # a sombra no pé separa os degraus de quem olha de cima
    return r
def para(cor):
    """Leva a foto para a cor média pedida, mantendo as manchas e os veios."""
    def f(im): a = np.asarray(im, np.float32); c = a.mean(2, keepdims=True); return Image.fromarray(np.clip(c / c.mean() * np.array(cor, np.float32), 0, 255).astype(np.uint8))
    return f
def mesa_redonda():
    """Mesa para seis: tampo de tábuas, aro, coluna torneada e quatro pés."""
    m, e = mat(foto("wood_table_001", tinta=para((118, 80, 50)))), mat(foto("dark_wood", tinta=None)); r = disco(0, 0, 1.1, .73, .78, m, 48) + disco(0, 0, 1.04, .66, .73, e, 48) + disco(0, 0, .12, .1, .66, e, 20) + disco(0, 0, .19, .5, .56, e, 20) + disco(0, 0, .2, .1, .24, e, 20)
    for g in (45, 135, 225, 315): r += muda(bloco(.05, 0, -.06, .72, .1, .06, e, .8), giro(g))
    return r
def estalagmites(grande=False):
    """Pontas de rocha de altura variada, com anéis irregulares."""
    m = mat(foto("cliff_side", tinta=para((133, 124, 112)))); q = rng("estalag" + str(grande)); r = []
    for x, z, b, h in ([(0, 0, .42, 2.3), (.5, .22, .24, 1.05), (-.42, .3, .2, .8), (.1, -.46, .17, .55)] if grande else [(0, 0, .26, 1.1), (.34, .14, .17, .62), (-.3, .2, .14, .45), (.05, -.32, .11, .3)]):
        n, k = 13, 9; a = np.linspace(0, 2 * np.pi, n + 1); f = 1 + q.uniform(-.16, .16, (k, n)); f = np.concatenate([f, f[:, :1]], 1); P, U = [], []
        for j in range(k):
            t = j / (k - 1); raio = b * ((1 - t) ** 1.35 * .92 + .02) * (1.28 if not j else 1)
            for i in range(n + 1): R = raio * f[j, i]; P.append([x + np.cos(a[i]) * R + .06 * b * np.sin(t * 5), h * t, z + np.sin(a[i]) * R]); U.append([i / n * max(1, round(b * 6)) * .5, -h * t / 1.5])
        I = [t for j in range(k - 1) for i in range(n) for t in ([j*(n+1)+i, (j+1)*(n+1)+i, (j+1)*(n+1)+i+1], [j*(n+1)+i, (j+1)*(n+1)+i+1, j*(n+1)+i+1])]; r.append(folha(P, U, I, m))
    return r
def moldes():
    V = ("#6b2226", "#1f2c44", "#d2bf98", "#a9813f", "#2a1b1c"); A = ("#223a55", "#5a2226", "#cfc09c", "#a88a4c", "#15202f")
    return {
        "tapete_vermelho": ("Tapete vermelho", "movel", "tapete", {"apoio": .013, "semSombra": True}, lambda: ret(2.8, 2.0, tapete(2.8, 2.0, V, semente="v"))), "tapete_azul": ("Tapete azul", "movel", None, {"apoio": .013, "semSombra": True}, lambda: ret(2.8, 2.0, tapete(2.8, 2.0, A, semente="a"))),
        "passadeira": ("Passadeira", "movel", None, {"apoio": .013, "semSombra": True}, lambda: ret(3.8, 1.1, tapete(3.8, 1.1, V, semente="p"))), "tapete_redondo": ("Tapete redondo", "movel", "tapete_redondo", {"apoio": .013, "semSombra": True}, lambda: redondo(1.2, tapete(2.4, 2.4, A, True, "r"))),
        "fogao_lenha": ("Fogão a lenha", "movel", "forno", {"luz": 4, "corLuz": "#ff9d4a", "apoio": .9}, fogao), "estante_livros": ("Estante com livros", "movel", "estante", {}, estante), "cama_solteiro": ("Cama de solteiro", "movel", "cama", {"apoio": .6}, lambda: muda(bruta("GothicBed_01", 1024, alvo=9000)[0], np.diag([.7, .92, .97]))),
        "cama_azul": ("Cama azul", "movel", None, {"apoio": .6}, lambda: bruta("GothicBed_01", 1024, estofado(AZUL), alvo=9000)[0]), "cama_solteiro_azul": ("Cama de solteiro azul", "movel", None, {"apoio": .6}, lambda: muda(bruta("GothicBed_01", 1024, estofado(AZUL), alvo=9000)[0], np.diag([.7, .92, .97]))),
        "sofa_azul": ("Sofá azul", "movel", None, {"apoio": .45}, lambda: bruta("Sofa_01", 512, estofado(AZUL), alvo=9000)[0]), "poltrona_azul": ("Poltrona azul", "movel", None, {"apoio": .45}, lambda: bruta("ArmChair_01", 512, estofado(AZUL), alvo=9000)[0]),
        "banheira": ("Banheira", "movel", None, {}, banheira), "espelho": ("Espelho de pé", "movel", None, {}, espelho),
        "livro_vermelho": ("Livro", "pequeno", "livro", {}, lambda: deitado(livro(3, CORES[1], 1200, 512), 0)), "livro_azul": ("Livro azul", "pequeno", None, {}, lambda: deitado(livro(8, CORES[2], 1200, 512), 0)),
        "livros_pilha": ("Pilha de livros", "pequeno", "livros", {}, lambda: sum((muda(deitado(livro(n, CORES[c], 1300), g), em=(x, i * .033, x / 2)) for i, (n, c, g, x) in enumerate([(2, 4, 4, 0), (7, 1, -9, .008), (11, 3, 14, -.006), (5, 2, -4, .01), (14, 0, 22, 0)])), [])),
        "livro_aberto": ("Livro aberto", "pequeno", "livro_aberto", {}, livro_aberto), "pergaminho": ("Pergaminho", "pequeno", "pergaminho", {}, pergaminho), "prato_servido": ("Prato servido", "pequeno", "refeicao", {}, servido), "cesto_frutas": ("Cesto de frutas", "pequeno", "cesto", {}, frutas), "almofada": ("Almofada", "pequeno", "almofada", {}, almofada),
        **{"tapete_" + i: (n, "movel", None, {"apoio": .013, "semSombra": True}, lambda i=i, d=d: simples(2.8, 2.0, liso(2.8, 2.0, d, semente=i))) for i, n, d in (("borda", "Tapete azul liso", d_borda), ("cruzado", "Tapete azul cruzado", d_cruzado), ("losangos", "Tapete azul de losangos", d_losangos), ("ondas", "Tapete azul de ondas", d_ondas), ("arabesco", "Tapete azul arabesco", d_arabesco), ("volutas", "Tapete azul de volutas", d_volutas))},
        "tapete_roda": ("Tapete azul redondo", "movel", None, {"apoio": .013, "semSombra": True}, lambda: redondo(1.2, liso(2.4, 2.4, d_roda, True, "roda"))), "passadeira_mesa": ("Passadeira de mesa", "pequeno", None, {"semSombra": True}, lambda: simples(7.6, 1.2, liso(7.6, 1.2, d_faixas, semente="mesa"), .003)),
        "estalagmites": ("Rochas pontudas (estalagmites)", "jardim", "estalagmites", {"varia": True}, estalagmites), "estalagmite_grande": ("Rocha pontuda grande", "jardim", "estalagmite_grande", {"varia": True}, lambda: estalagmites(True)), "mesa_redonda_grande": ("Mesa redonda grande", "movel", "mesa_redonda_grande", {"pinta": "madeira"}, mesa_redonda), "rede": ("Rede de descanso", "movel", None, {}, rede), "degraus_madeira": ("Degraus de madeira", "movel", None, {}, degraus), "chapeu_bruxa": ("Chapéu de bruxa", "pequeno", None, {}, chapeu), "cajado": ("Cajado", "pequeno", None, {}, cajado), "alaude": ("Alaúde", "pequeno", None, {}, alaude), "vassoura": ("Vassoura", "pequeno", None, {}, vassoura), "colar": ("Colar", "pequeno", None, {}, colar),
    }
def todas(so=()):
    r = []
    for i, (nome, grupo, papel_, extra, f) in moldes().items():
        if so and i not in so: continue
        try: r.append((i, ficha(nome, grupo, papel_, extra), grava_glb(i, assenta(f()))))
        except Exception as e: import traceback; traceback.print_exc(); r.append((i, None, "FALHOU " + repr(e)[:200]))
    return r
if __name__ == "__main__": # refaz só as peças pedidas e acrescenta a ficha das que são novas: python pecas_montadas.py estante_livros
    import json, sys
    arq = K.C + "Realista/conjunto.json"; J = json.load(open(arq, encoding="utf-8")); novas = 0
    for i, f, t in todas(sys.argv[1:]):
        print(i, t)
        if f and i + ".glb" not in J and i not in J: J[i + ".glb" if any(k.endswith(".glb") for k in J) else i] = f; novas += 1
    if novas: K.grava(arq, J)
