"""Cadeira estofada, plantas de vaso e objetos de bancada do conjunto Realista. Uso: python ferramentas/pecas_bancada.py [ids]; depois, compactar."""
import io, math, sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import preparar_conjuntos as K
from preparar_conjuntos import assenta, bruta, ficha, grava_glb, muda
from pecas_montadas import AZUL, bola, capa_, disco, foto, giro, mat, papel, rng, simples, torno, vara
from pecas_jardim import VINCA, cartao, fecha

# ---- plantas: a folha é desenhada uma vez e curvada em cada haste
def desenho(forma, cor, claro, nervuras, semente, w=256, h=512):
    """Folha em pé, com a base embaixo. `forma(t)`: meia largura (0 a 1) da base (0) à ponta (1)."""
    r = rng(semente); y, x = np.mgrid[0:h, 0:w]; t = 1 - (y + .5) / h; u = (x + .5) / w * 2 - 1; L = np.maximum(1e-3, forma(t)); d = abs(u) / L; f = lambda e: np.asarray(Image.fromarray((r.random((h // e, w // e)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255 - .5
    fase = (t - abs(u) * .42) * nervuras; v = np.clip(1 - abs(fase - np.round(fase)) * 7, 0, 1) * (d < .96) if nervuras else 0; meio = np.clip(1 - abs(u) * 26, 0, 1); C = np.array(cor, float) * (1 + .22 * f(32) + .12 * f(8) + .16 * (t - .5) + (.10 * np.cos(fase * 2 * np.pi) if nervuras else 0))[..., None]; k = np.clip(v * .35 + meio * .75, 0, 1)[..., None]; C = C * (1 - k) + np.array(claro, float) * k
    return Image.fromarray(np.dstack([np.clip(C, 0, 255), np.clip((1 - d) * L * w * .5 + .5, 0, 1) * 255]).astype(np.uint8), "RGBA")
def rasga(im):
    """Recortes da costela-de-adão, entre as nervuras."""
    g = Image.new("L", im.size, 0); q = ImageDraw.Draw(g); w, h = im.size
    for s in (1, -1):
        for i in range(6): y = h * (.82 - i * .125); a = w / 2 + s * w * (.11 + .02 * (i % 2)); b = w / 2 + s * w * .56; q.polygon([(a, y), (b, y - h * .185), (b, y - h * .085)], fill=255); q.ellipse([w / 2 + s * w * .1 - 5, y - h * .06 - 9, w / 2 + s * w * .1 + 5, y - h * .06 + 9], fill=255)
    a = np.asarray(im).copy(); a[..., 3] = np.minimum(a[..., 3], 255 - np.asarray(g.filter(ImageFilter.GaussianBlur(1)))); return Image.fromarray(a)
def folhas(lista, m):
    """`lista`: (ângulo, distância e altura da base, comprimento, largura, inclinação inicial, quanto cai)."""
    P, N, U, I = [], [], [], []; n = 7; m = ({**m[0], "doubleSided": False}, m[1], m[2])
    for a, d0, y0, L, l, inc, cai in lista:
        d = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-d[2], 0, d[0]]); c = d * d0 + (0, y0, 0); eixo = [(c, inc)]
        for k in range(n - 1): g = inc - cai * (k + .5) / (n - 1); c = c + (d * math.cos(g) + np.array([0, math.sin(g), 0])) * L / (n - 1); eixo.append((c, inc - cai * (k + 1) / (n - 1)))
        for lado in (1, -1):
            b = len(P)
            for k, (c, g) in enumerate(eixo):
                nn = np.array([0, math.cos(g), 0]) - d * math.sin(g)
                for e in (-1, 0, 1): P.append(c + s * e * l / 2 + nn * abs(e) * l * .1); o = nn * .8 + s * -e * .25 + np.array([0, .5, 0]); N.append(o / np.linalg.norm(o)); U.append((.5 + e / 2, 1 - k / (n - 1)))
            for k in range(n - 1):
                for e in (0, 1): q = b + k * 3 + e; T = [[q, q + 1, q + 4], [q, q + 4, q + 3]]; I += T if lado > 0 else [x[::-1] for x in T]
    return [(np.array(P), np.array(N), np.array(U, float), np.array(I), m)]
def vaso(r0, h, cor=(.86, .5, .36)): b = mat(foto("plaster_grey_04", 256, cor)); return torno([(r0 * .8, h * .82), (r0 * .86, h), (r0 * 1.04, h), (r0 * 1.04, h * .8), (r0 * .93, h * .78), (r0 * .68, 0)], b, n=22) + disco(0, 0, r0 * .84, h * .7, h * .86, mat(None, (.035, .022, .014)), 22)[:1]
def roseta():
    r = rng("roseta"); m = cartao(fecha(desenho(lambda t: np.sin(np.clip(t, 0, 1) ** .8 * np.pi) ** .75 * .92 + .06 * (1 - t), (62, 104, 44), (128, 158, 84), 0, "ro"))); F = [(j * 2.4 + r.normal() * .1, .02, .12, .30 - .11 * j / 34 + r.normal() * .012, .05, .25 + 1.05 * j / 34, .75 - .3 * j / 34) for j in range(34)]; return vaso(.085, .13) + folhas(F, m)
def folha_larga():
    r = rng("larga"); m = cartao(fecha(desenho(lambda t: np.sin(np.clip(t, 0, 1) ** .72 * np.pi) ** .62 * .96, (50, 96, 40), (138, 168, 92), 9, "la"))); h = mat(None, (.10, .17, .05)); ps = vaso(.21, .32, (.6, .57, .53)); F = []
    for j in range(15): a = j * 2.4 + r.normal() * .12; k = j / 14; d, y = .30 - .22 * k, .50 + .34 * k; F.append((a, d, y, .52 - .1 * k, .36 - .07 * k, .5 + .5 * k, 1.25)); ps += vara((.03 * math.cos(a), .26, .03 * math.sin(a)), (d * math.cos(a), y, d * math.sin(a)), .011, .008, h, 6, False)
    return ps + folhas(F, m)
def costela():
    r = rng("costela"); m = cartao(fecha(rasga(desenho(lambda t: np.sin(np.clip(t, 0, 1) ** .55 * np.pi) ** .5 * .98, (40, 84, 38), (112, 146, 80), 8, "co", 384, 448)))); h = mat(None, (.09, .15, .05)); ps = vaso(.19, .30, (.82, .52, .4)); F = []
    for j in range(13): a = j * 2.4 + r.normal() * .2; k = j / 12; d, y = .36 - .24 * k + r.normal() * .03, .48 + .42 * k; F.append((a, d, y, .40, .38, .35 + .35 * k, .95)); ps += vara((.03 * math.cos(a), .24, .03 * math.sin(a)), (d * math.cos(a), y, d * math.sin(a)), .010, .007, h, 6, False)
    return ps + folhas(F, m)

# ---- sobre a bancada
def ramo(tom, semente, secas=False):
    """Flores colhidas e deitadas, com os talos juntos."""
    r = rng(semente); fo, fl = VINCA(); pinta = lambda im, t: (lambda a: Image.fromarray(np.dstack([np.clip(a[..., :3].mean(2, keepdims=True) / (165 if t is tom else 105) * np.array(t), 0, 255), a[..., 3:]]).astype(np.uint8)))(np.asarray(im, float)); quad = lambda im: cartao(fecha(im.resize((128, 128), Image.LANCZOS))); talo = mat(None, (.14, .12, .06) if secas else (.08, .15, .05)); verde = (92, 78, 46) if secas else (74, 112, 54); mf = quad(pinta(fl[0], tom)); mv = quad(pinta(fo[0].rotate(-62, expand=True, resample=Image.BICUBIC), verde)); ps = []
    def carta(p, l, m, g): # quadradinho levemente inclinado, visto dos dois lados
        t = r.normal(size=2) * .3; u = np.array([math.cos(g), t[0], math.sin(g)]) * l / 2; v = np.array([-math.sin(g), t[1], math.cos(g)]) * l / 2; p = np.array(p) + (0, max(0, abs(u[1]) + abs(v[1]) - p[1] + .002), 0); Q = np.array([p - u + v, p + u + v, p + u - v, p - u - v]); ps.append((Q, np.tile((0, 1., 0), (4, 1)), np.array([(0, 1), (1, 1), (1, 0), (0, 0)], float), np.array([[0, 1, 2], [0, 2, 3]]), m))
    for i in range(9):
        a = r.normal() * .42; L = r.uniform(.17, .32); f = lambda t: np.array([-.14 + L * t * math.cos(a * t), .008 + .012 * (i % 3) + .012 * t, L * t * math.sin(a) + (i % 3 - 1) * .006]); [ps.extend(vara(f(k / 3), f((k + 1) / 3), .0026, .002, talo, 5, False)) for k in range(3)]
        for t in (.45, .68, .88): carta(f(t) + (0, .004, r.choice((-1, 1)) * .018), .055, mv, r.random() * 6.28)
        for _ in range(0 if secas and i % 2 else 3): carta(f(1) + r.normal(size=3) * (.02, .006, .02) + (0, .014, 0), r.uniform(.042, .06), mf, r.random() * 6.28)
    return ps
def cristais():
    r = rng("cristais"); ps = []; tons = [mat(None, c, emissiveFactor=[.03, .05, .08]) for c in ((.34, .52, .72), (.52, .46, .74), (.66, .76, .84))]; pedra_ = mat(foto("plaster_grey_04", 128, (.42, .4, .4)))
    for i in range(9): a = i * 2.4; d = .012 + .011 * i; L, g = r.uniform(.05, .12) * (1.25 - i * .06), .022 - .0014 * i; e = np.array([math.cos(a) * .75, 1.1 - i * .07, math.sin(a) * .75]); e /= np.linalg.norm(e); p = np.array([d * math.cos(a), .006, d * math.sin(a)]); ps += vara(p, p + e * L * .75, g, g * .9, tons[i % 3], 6, False) + vara(p + e * L * .75, p + e * L, g * .9, .0008, tons[i % 3], 6, False)
    for i in range(8): a = i * .785; ps += bola(.085 * math.cos(a), .012, .085 * math.sin(a), .024 + .008 * r.random(), pedra_, 6, 4, .6)
    return ps + bola(0, .004, 0, .085, pedra_, 10, 4, .28)
def luneta():
    couro = mat(foto("fabric_leather_01", 256, capa_((58, 36, 26)))); ouro = mat(None, (.62, .42, .13)); vidro = mat(None, (.25, .38, .45)); ps = []; x = -.2
    for L, g, m in ((.15, .030, couro), (.12, .024, ouro), (.10, .019, ouro)): ps += vara((x, .032, 0), (x + L, .032, 0), g, g, m, 18) + vara((x - .004, .032, 0), (x + .008, .032, 0), g + .003, g + .003, ouro, 18) + vara((x + L - .01, .032, 0), (x + L, .032, 0), g + .002, g + .002, ouro, 18); x += L
    return ps + vara((-.2055, .032, 0), (-.204, .032, 0), .026, .026, vidro, 18)
def carta():
    r = rng("carta"); W, H = 420, 280; f = np.clip(np.array((222, 205, 168.)) * (1 + .08 * (r.random((H, W, 1)) - .5)), 0, 255).astype(np.uint8); im = Image.fromarray(f); g = ImageDraw.Draw(im); g.line([(0, 0), (W / 2, H * .58), (W, 0)], fill=(150, 128, 92), width=4); g.line([(0, H), (W * .4, H * .48)], fill=(182, 162, 124), width=3); g.line([(W, H), (W * .6, H * .48)], fill=(182, 162, 124), width=3); lacre = mat(None, (.42, .035, .03)); e = simples(.21, .14, mat(jpg_(im)), .005); e[:-1] = [(*q[:4], mat(None, (.62, .53, .38))) for q in e[:-1]]; return e + disco(0, .01, .018, .004, .010, lacre, 14) + disco(0, .01, .011, .010, .012, mat(None, (.52, .06, .05)), 10)
jpg_ = lambda im: K.jpg(im, 86)
def corda():
    m = mat(foto("wood_floor_worn", 128, capa_((150, 118, 74)))); ps = []; n = 26
    for v in range(5):
        R, y = .105 + .012 * (v % 2) - .006 * v, .012 + .016 * v; Q = [(R * math.cos(t) * (1 + .03 * math.sin(3 * t + v)), y + .003 * math.sin(2 * t + v), R * .9 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, n + 1)]
        for i in range(n): ps += vara(Q[i], Q[i + 1], .0105, .0105, m, 6, False)
    P = [(.1, .02, 0), (.15, .012, .04), (.2, .011, .03), (.24, .011, .07)]; return ps + [x for i in range(3) for x in vara(P[i], P[i + 1], .0105, .0105, m, 6, i == 2)]

def cadeira_azul():
    """A cadeira pintada em madeira escura, com assento e encosto estofados."""
    ps = assenta(bruta("painted_wooden_chair_01", 512, capa_((92, 58, 38)))[0]); t = mat(foto("velour_velvet", 256, capa_(AZUL))); ouro = mat(None, (.5, .36, .14)); n = 12
    def coxim(w, d, h): # tampo abaulado, com as bordas arredondadas
        g = np.linspace(-1, 1, n); X, Z = np.meshgrid(g, g); H = h * (np.clip(1 - abs(X) ** 6, 0, 1) * np.clip(1 - abs(Z) ** 6, 0, 1)) ** .4 * (1 - .18 * (X ** 2 + Z ** 2) / 2); P = np.stack([X * w / 2, H, Z * d / 2], -1).reshape(-1, 3); I = np.array([q for i in range(n - 1) for j in range(n - 1) for q in ([i*n+j, (i+1)*n+j, (i+1)*n+j+1], [i*n+j, (i+1)*n+j+1, i*n+j+1])]); return [(P, K.normais(P, I), P[:, [0, 2]] * 3, I, t)]
    ps += muda(coxim(.39, .42, .05), em=(0, .445, .035)); c, s = math.cos(math.radians(82)), math.sin(math.radians(82))
    for lado in (1, -1): ps += muda(coxim(.31, .33, .035), [[lado, 0, 0], [0, c, -s * lado], [0, s * lado, c * 1]] if lado > 0 else [[-1, 0, 0], [0, c, s], [0, -s, c]], (0, .74, -.205 if lado > 0 else -.235))
    return ps
# ---- peças que antes tinham forma simples. Nas que mudam de cor ("pinta": "cor"), a parte colorida vem primeiro e tem foto
OURO = (.52, .33, .09)
def esfera(r, y, m, n=28, k=16, forma=None):
    """Esfera com a imagem aberta como um mapa-múndi. `forma(d)`: raio em cada direção."""
    t, a = np.meshgrid(np.linspace(0, np.pi, k + 1), np.linspace(0, 2 * np.pi, n + 1), indexing="ij"); D = np.stack([np.sin(t) * np.sin(a), np.cos(t), np.sin(t) * np.cos(a)], -1).reshape(-1, 3); R = forma(D) if forma else np.full(len(D), r); P = D * R[:, None] + (0, y, 0); I = np.array([q for i in range(k) for j in range(n) for q in ([i*(n+1)+j, (i+1)*(n+1)+j, (i+1)*(n+1)+j+1], [i*(n+1)+j, (i+1)*(n+1)+j+1, i*(n+1)+j+1])]); N = K.normais(P, I)
    for i in range(k + 1): N[i*(n+1)] = N[i*(n+1)+n] = N[i*(n+1)] + N[i*(n+1)+n] # sem emenda
    N[:n+1] = N[:n+1].sum(0); N[-n-1:] = N[-n-1:].sum(0); N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)); return [(P, N, np.stack([a.ravel() / 2 / np.pi, t.ravel() / np.pi], 1), I, m)]
def nuvem(semente, cor, base=.55, brilho=True, w=256, h=128, **e):
    """Líquido ou névoa dentro do vidro, com o reflexo já pintado."""
    r = rng(semente); f = lambda q: np.asarray(Image.fromarray((np.tile(r.random((max(2, h // q), max(2, w // q))), (1, 3)) * 255).astype(np.uint8)).resize((w * 3, h), Image.BICUBIC), float)[:, w:2 * w] / 255; y = np.linspace(0, 1, h)[:, None]; v = base + (.5 * (f(48) - .5) + .3 * (f(20) - .5)) * np.sin(y * np.pi) ** 1.5;  v = v * (1.15 - .4 * y); C = np.array(cor, float) * v[..., None] / base
    if brilho:
        X, Y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); g = np.exp(-(((X - .12) / .05) ** 2 + ((Y - .27) / .07) ** 2) ** 2)[..., None]; C = C * (1 - g) + 250 * g
    return mat(jpg_(Image.fromarray(np.clip(C, 0, 255).astype(np.uint8))), **e)
def pocao():
    l = nuvem("pocao", (150, 60, 190), emissiveFactor=[.09, .03, .12]); vidro = mat(None, (.50, .62, .64)); rolha = mat(None, (.42, .27, .14)); fio = mat(None, (.36, .27, .15)); a = np.linspace(.25, np.pi - .42, 11); corpo = [(.001, 0)] + [(.078 * math.sin(t), .0755 - .078 * math.cos(t)) for t in a]
    ps = torno(corpo, l, n=26); topo = corpo[-1]; ps = [(p[0], p[1], np.stack([np.arctan2(p[0][:, 0], p[0][:, 2]) / 2 / np.pi % 1, 1 - p[0][:, 1] / .16], 1), p[3], p[4]) for p in ps]
    return ps + torno([(topo[0], topo[1]), (.024, .158), (.022, .19), (.031, .195), (.031, .203), (.02, .204)], vidro, n=22) + torno([(.019, .19), (.021, .222), (.018, .226), (.0005, .226)], rolha, n=16) + torno([(.0235, .164), (.0285, .168), (.0235, .172)], fio, n=16) + torno([(.0235, .172), (.0285, .176), (.0235, .18)], fio, n=16)
def caneca():
    w = mat(foto("wood_floor_worn", 256, (.95, .74, .54))); fe = mat(None, (.13, .13, .14)); cerveja = mat(None, (.75, .62, .38)); R = lambda y: .072 - .055 * y; ps = torno([(R(0) * .98, 0), (R(0), .006), (R(.17), .17), (R(.17) - .003, .174), (R(.17) - .011, .174), (R(.15) - .012, .145)], w, n=24); ps = [(p[0], p[1], np.stack([np.arctan2(p[0][:, 0], p[0][:, 2]) * .35, p[0][:, 1] * 2.2], 1), p[3], p[4]) for p in ps]
    for y in (.022, .132): ps += torno([(R(y), y), (R(y) + .004, y + .002), (R(y) + .004, y + .016), (R(y), y + .018)], fe, n=24)
    r = rng("espuma"); ps += disco(0, 0, R(.15) - .011, .13, .152, cerveja, 20)[:1]
    for _ in range(16): a, d = r.random() * 6.28, r.random() ** .5 * .045; ps += bola(d * math.cos(a), .151, d * math.sin(a), .006 + .008 * r.random(), mat(None, (.86, .8, .66)), 7, 4, .5)
    P = [(R(.14), .142, 0), (.10, .147, 0), (.118, .128, 0), (.119, .08, 0), (.108, .048, 0), (R(.04), .04, 0)]; return ps + [x for i in range(5) for x in vara(P[i], P[i + 1], .009, .009, w, 8)] + [x for q in P[1:5] for x in bola(*q, .009, w, 8, 5)]
def vaso_flores():
    va = assenta(bruta("ceramic_vase_01", 256, alvo=1400)[0]); a, b = K.caixa(va); va = muda(va, e=.21 / (b - a)[1]); a, b = K.caixa(va); r = rng("vasoflores"); w, h = 64, 128; X, Y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(0, 1, h)); pt = mat(jpg_(Image.fromarray(np.clip(np.array((210, 80, 79.)) * (1.12 - .42 * Y + .07 * np.sin(X * 22) * Y)[..., None], 0, 255).astype(np.uint8)))); miolo = mat(None, (.62, .40, .07)); talo = mat(None, (.09, .16, .05)); fm = cartao(fecha(desenho(lambda t: np.sin(np.clip(t, 0, 1) ** .7 * np.pi) ** .8 * .9, (64, 104, 46), (120, 150, 82), 6, "fv", 128, 256))); ps, F = [], []
    for i in range(13):
        g = i * 2.4; d = .022 * math.sqrt(i * 2.2); c = np.array([d * math.cos(g), .37 - .9 * d * d * 8 + r.normal() * .012, d * math.sin(g)]); eixo = np.array([math.cos(g) * d * 6, 1, math.sin(g) * d * 6]); eixo /= np.linalg.norm(eixo); u = np.cross(eixo, (0, 0, 1.)); u /= np.linalg.norm(u); v = np.cross(eixo, u); L = r.uniform(.034, .046); ps += vara((.01 * math.cos(g), .19, .01 * math.sin(g)), c, .0025, .0022, talo, 5, False); P, U, I = [], [], []
        for voltas, (np_, incl, esc) in enumerate(((7, .3, 1), (5, .85, .72))):
            for j in range(np_):
                q = (j + voltas * .5) / np_ * 6.283; f = u * math.cos(q) + v * math.sin(q); s = np.cross(eixo, f); k0 = len(P)
                for t, l in ((0, .16), (.45, .5), (.85, .42), (1, .12)): c2 = c + (f * math.cos(incl * (1 - t * .5)) + eixo * math.sin(incl * (1 - t * .5))) * L * esc * t; P += [c2 - s * l * L * esc, c2 + s * l * L * esc]; U += [(0, 1 - t), (1, 1 - t)]
                for m in range(3): z = k0 + m * 2; I += [[z, z + 1, z + 3], [z, z + 3, z + 2]]
        P, I = np.array(P), np.array(I); ps.append((P, np.tile(eixo * .8 + np.array([0, .2, 0]), (len(P), 1)), np.array(U, float), I, ({**pt[0], "doubleSided": True}, pt[1], False))); ps += bola(*(c + eixo * .006), .0085, miolo, 8, 5, .7)
    for j in range(9): F.append((j * 2.4 + .8, .02, .2, .13 + .03 * r.random(), .05, .9 - .06 * j, 1.1))
    ps.sort(key=lambda q: q[4][1] is not pt[1]); return ps + va + folhas(F, fm)
def cranio():
    n = lambda *v: np.array(v, float) / np.linalg.norm(v); G = lambda D, c, s: np.exp(-(1 - np.clip(D @ n(*c), -1, 1)) / s); olho = lambda D: sum(G(D, (s * .44, .1, .9), .034) for s in (1, -1)); nariz = lambda D: G(D, (0, -.26, .96), .010)
    def forma(D): x, y, z = D.T; R = .092 * (1 + .13 * np.clip(-z, 0, 1) ** 2 + .04 * np.clip(y, 0, 1)); R = R * (1 - .16 * abs(x) ** 2); R = R - .030 * olho(D) - .016 * nariz(D) + .008 * sum(G(D, (s * .72, -.3, .62), .03) for s in (1, -1)) + .006 * G(D, (0, .2, .97), .06); R = R + .030 * np.clip(-(y + .35), 0, 1) * np.clip(z + .3, 0, 1) - .022 * sum(G(D, (s * .95, -.55, .1), .09) for s in (1, -1)) - .03 * G(D, (0, -.75, -.66), .22); return R
    w, h = 512, 256; t, a = np.meshgrid((np.arange(h) + .5) / h * np.pi, (np.arange(w) + .5) / w * 2 * np.pi, indexing="ij"); D = np.stack([np.sin(t) * np.sin(a), np.cos(t), np.sin(t) * np.cos(a)], -1).reshape(-1, 3); r = rng("cranio"); f = lambda e: ((np.asarray(Image.fromarray((np.tile(r.random((h // e, w // e)), (1, 3)) * 255).astype(np.uint8)).resize((w * 3, h), Image.BICUBIC), float)[:, w:2 * w] / 255 - .5) * np.sin(t) ** 1.3).reshape(-1) # sem emenda nem raios no topo
    esc = np.clip(1 - 1.5 * np.clip(olho(D) - .18, 0, 1) - 1.7 * np.clip(nariz(D) - .25, 0, 1), .06, 1); x, y, z = D.T; dentes = (z > .45) & (y < -.55) & (y > -.76); risca = np.where(dentes, np.clip(abs(np.sin(np.arctan2(x, z) * 17)) * 2.6, .3, 1), 1) * np.where((z > .4) & (abs(y + .655) < .012), .25, 1); C = np.array((214, 200, 164.)) * ((1 + .2 * f(32) + .1 * f(8)) * esc * risca * (1 - .25 * np.clip(-y, 0, 1)))[:, None]
    return esfera(0, .1, mat(jpg_(Image.fromarray(np.clip(C, 0, 255).astype(np.uint8).reshape(h, w, 3)))), 52, 34, forma)
def moedas():
    r = rng("moedas"); im = np.ones((128, 128)); y, x = np.mgrid[0:128, 0:128]; d = np.hypot(x - 63.5, y - 63.5) / 64; g = np.arctan2(y - 63.5, x - 63.5); im = .82 + .3 * (abs(d - .9) < .07) - .25 * (abs(d - .8) < .025) + .22 * (d < .34 + .12 * np.cos(5 * g)) - .12 * (abs(d - .62) < .03) * (np.cos(24 * g) > 0) + .08 * (r.random((128, 128)) - .5); faces = [mat(jpg_(Image.fromarray(np.clip(im[..., None] * np.array(c), 0, 255).astype(np.uint8)))) for c in ((214, 160, 62), (188, 132, 44), (186, 188, 190))]; bordas = [mat(None, c) for c in ((.42, .26, .06), (.34, .2, .04), (.36, .37, .38))]; ps = []; chao = []
    for i in range(34):
        k = 2 if i % 9 == 4 else i % 2; a, q = r.random() * 6.28, .115 * r.random() ** .6; p = np.array([q * math.cos(a), q * .85 * math.sin(a)]); y0 = sum(.0045 for c in chao if np.hypot(*(c - p)) < .034); chao.append(p); incl = min(.5, y0 * 9) * r.normal(); R = .0235; c = disco(0, 0, R, 0, .004, faces[k], 18); topo = (c[0][0], c[0][1], .5 + c[0][0][:, [0, 2]] / R / 2, c[0][3], faces[k]); m = [topo, (*c[1][:4], bordas[k])]; ci, si = math.cos(incl * .6), math.sin(incl * .6); ps += muda(muda(m, [[ci, -si, 0], [si, ci, 0], [0, 0, 1]]), giro(r.random() * 360), (p[0], y0 + abs(si) * R, p[1]))
    return ps
def suporte(R, y):
    m = mat(None, OURO); ps = torno([(.001, .012), (.05, .014), (.066, .008), (.07, 0)], m, n=24) + torno([(.02, .012), (.013, .03), (.022, y - R * .93), (.034, y - R * .86)], m, n=20)
    for k in range(4):
        t = k * 1.5708 + .785; Q = [((R + .004) * math.sin(b) * math.cos(t), y - (R + .004) * math.cos(b), (R + .004) * math.sin(b) * math.sin(t)) for b in (.3, .7, 1.1, 1.45)]; ps += [x for i in range(3) for x in vara(Q[i], Q[i + 1], .0062 - .0012 * i, .005 - .0012 * i, m, 6)] + bola(*Q[3], .0055, m, 7, 5)
    return ps
def orbe(): return esfera(.095, .185, nuvem("orbe", (207, 228, 255), .8, emissiveFactor=[.42, .52, .68])) + suporte(.095, .185)
def bola_cristal(): return esfera(.1, .16, nuvem("bola", (143, 184, 238), .5, emissiveFactor=[.07, .12, .2])) + suporte(.1, .16)
def candelabro():
    fe = mat(None, (.055, .055, .062)); cera = mat(None, (.80, .72, .55)); fogo = mat(None, (1, .62, .2), emissiveFactor=[1, .62, .22]); ps = torno([(.028, .13), (.016, .16), (.014, .5), (.026, .53), (.026, .56), (.014, .59), (.013, 1.2), (.03, 1.24), (.012, 1.29), (.011, 1.42)], fe, n=14)
    for k in range(3):
        a = k * 2.0944; c, s = math.cos(a), math.sin(a); Q = [(.015, .16), (.08, .15), (.16, .07), (.21, .012), (.235, .02)]; ps += [x for i in range(4) for x in vara((Q[i][0] * c, Q[i][1], Q[i][0] * s), (Q[i+1][0] * c, Q[i+1][1], Q[i+1][0] * s), .012, .011, fe, 8)]
    for i in range(6):
        a = i * 1.2566; d = .2 if i < 5 else 0; y = 1.42 if i < 5 else 1.5; c, s = math.cos(a), math.sin(a); Q = [(.012, 1.22), (.09, 1.2), (.17, 1.27), (.2, 1.4)] if i < 5 else [(0, 1.38), (0, 1.5)]; ps += [x for j in range(len(Q) - 1) for x in vara((Q[j][0] * c, Q[j][1], Q[j][0] * s), (Q[j+1][0] * c, Q[j+1][1], Q[j+1][0] * s), .0075, .0075, fe, 7)]; h = .15 - .02 * (i % 3)
        ps += muda(torno([(.001, -.012), (.022, -.01), (.043, .006), (.045, .012), (.038, .008), (.02, .002)], fe, n=16) + torno([(.02, 0), (.019, h), (.014, h + .003), (.001, h - .002)], cera, n=12) + torno([(.0005, h), (.0095, h + .016), (.0075, h + .032), (.0005, h + .062)], fogo, n=9), em=(d * c, y, d * s))
    return ps
def moldes():
    V = {"varia": True}
    return {
        "cadeira_azul": ("Cadeira estofada azul", "movel", {"apoio": .49}, cadeira_azul),
        "planta_roseta": ("Planta em roseta", "pequeno", V, roseta), "planta_larga": ("Planta de folhas largas", "movel", V, folha_larga), "costela_adao": ("Costela-de-adão", "movel", V, costela),
        **{"ramo_" + i: (f"Flores {n} colhidas", "pequeno", V, lambda c=c, i=i: ramo(c, i)) for i, n, c in (("roxo", "roxas", (128, 78, 200)), ("rosa", "rosas", (214, 120, 176)), ("azul", "azuis", (78, 112, 214)), ("vermelho", "vermelhas", (190, 44, 48)))}, "ervas_secas": ("Ervas secas", "pequeno", V, lambda: ramo((150, 116, 70), "ervas", True)),
        "cristais": ("Cristais", "pequeno", {}, cristais), "pocao": ("Poção", "pequeno", {"_papel": "pocao", "pinta": "cor", "cor": "#b03fd0"}, pocao), "caneca": ("Caneca", "pequeno", {"_papel": "caneca"}, caneca), "vaso_flores": ("Vaso de flores", "pequeno", {"_papel": "flores", "pinta": "cor", "cor": "#d2504f"}, vaso_flores), "cranio": ("Crânio", "pequeno", {"_papel": "cranio"}, cranio), "moedas": ("Moedas", "pequeno", {"_papel": "moedas"}, moedas),
        "orbe": ("Luz mágica", "pequeno", {"_papel": "orbe", "pinta": "cor", "cor": "#cfe4ff", "luz": 6, "corLuz": "cor"}, orbe), "bola_cristal": ("Bola de cristal", "pequeno", {"_papel": "bola_cristal", "pinta": "cor", "cor": "#8fb8ee"}, bola_cristal), "candelabro": ("Candelabro de pé", "movel", {"_papel": "candelabro", "luz": 6}, candelabro),
        "luneta": ("Luneta", "pequeno", {}, luneta), "carta": ("Carta lacrada", "pequeno", {}, carta), "corda": ("Corda enrolada", "pequeno", {}, corda),
    }
def todas(so=()):
    r = []
    for i, (nome, grupo, extra, f) in moldes().items():
        if so and i not in so: continue
        try: r.append((i, ficha(nome, grupo, extra.get("_papel"), extra), grava_glb(i, assenta(f()))))
        except Exception as e: import traceback; traceback.print_exc(); r.append((i, None, "FALHOU " + repr(e)[:200]))
    return r
if __name__ == "__main__":
    arq = K.C + "Realista/conjunto.json"; J = json.load(open(arq, encoding="utf-8"))
    for i, f, t in todas(sys.argv[1:]):
        print(i, t)
        if f: J[i + ".glb"] = f
    K.grava(arq, J)
