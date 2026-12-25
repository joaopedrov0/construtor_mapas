"""Aumenta uma textura de pedras assentadas costurando pedaços dela mesma pelas juntas (image quilting), para a repetição não aparecer.
Uso: python ferramentas/calcada.py   -> regrava conjuntos/Realista/materiais/calcamento*.jpg (8 m em vez de 2 m)"""
import io, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from preparar_conjuntos import arquivos, baixa, jpg, C

def costura(cor, rel, vezes, lado, borda, semente=7):
    """`cor` e `rel`: imagens quadradas que se repetem. Devolve as duas `vezes` maiores, também repetíveis."""
    n = cor.shape[0]; N = n * vezes; passo = lado - borda; q = N // passo; assert q * passo == N, (N, passo); rng = np.random.default_rng(semente); T = np.concatenate([cor, (rel - 128) * .6], 2).astype(np.float32); P = np.tile(T, (2, 2, 1)); R = np.tile(rel, (2, 2, 1)).astype(np.float32); K = np.tile(cor, (2, 2, 1)).astype(np.float32)
    S = np.zeros((N, N, T.shape[2]), np.float32); cheio = np.zeros((N, N), bool); sc, sr = np.zeros((N, N, 3), np.float32), np.zeros((N, N, 3), np.float32); usos = np.zeros((n, n), np.float32); F = np.fft.rfft2(T, axes=(0, 1)); F2 = np.fft.rfft2((T ** 2).sum(2))
    def corte(e): # caminho mais barato de cima a baixo
        a = e.copy()
        for i in range(1, len(a)): d = np.pad(a[i - 1], 1, constant_values=1e18); a[i] += np.minimum(np.minimum(d[:-2], d[1:-1]), d[2:])
        c = [int(a[-1].argmin())]
        for i in range(len(a) - 2, -1, -1): j = c[-1]; k = max(0, j - 1); c.append(k + int(a[i, k:j + 2].argmin()))
        return np.array(c[::-1])
    for v in range(q):
        for u in range(q):
            iy, ix = np.ix_((np.arange(lado) + v * passo) % N, (np.arange(lado) + u * passo) % N); m = cheio[iy, ix]; alvo = S[iy, ix]
            if m.any(): # erro de cada recorte possível, por Fourier
                M = np.zeros((n, n), np.float32); A = np.zeros((n, n, T.shape[2]), np.float32); M[:lado, :lado] = m; A[:lado, :lado] = alvo * m[..., None]; e = np.fft.irfft2(F2 * np.conj(np.fft.rfft2(M)), (n, n)) - 2 * np.fft.irfft2((F * np.conj(np.fft.rfft2(A, axes=(0, 1)))).sum(2), (n, n)); e += (alvo[m] ** 2).sum(); e = np.maximum(e, 0) / m.sum(); e = e * (1 + usos)
                y, x = divmod(int(rng.choice(np.argsort(e.ravel())[:4])), n)
            else: y, x = rng.integers(0, n, 2)
            Y, X = np.ogrid[:n, :n]; d2 = ((Y - y + n // 2) % n - n // 2) ** 2 + ((X - x + n // 2) % n - n // 2) ** 2; usos += 1.2 * np.exp(-d2 / (2 * (n / 14) ** 2))
            novo = P[y:y + lado, x:x + lado]; dif = ((novo - alvo) ** 2).sum(2); usa = np.ones((lado, lado), bool); I = np.arange(lado); b = borda
            if m[lado // 2, 0]: usa &= I[None, :] >= corte(dif[:, :b])[:, None]
            if m[0, lado // 2]: usa &= I[:, None] >= corte(dif[:b].T)[None, :]
            if m[lado // 2, -1]: usa &= I[None, :] <= (lado - b + corte(dif[:, -b:]))[:, None]
            if m[-1, lado // 2]: usa &= I[:, None] <= (lado - b + corte(dif[-b:].T))[None, :]
            usa |= ~m
            for D, O in ((S, P), (sc, K), (sr, R)): w = D[iy, ix]; w[usa] = O[y:y + lado, x:x + lado][usa]; D[iy, ix] = w
            cheio[iy, ix] = True
    return sc.clip(0, 255).astype(np.uint8), sr.clip(0, 255).astype(np.uint8)
def refazer(pasta=C + "Realista/materiais"):
    f = arquivos("cobblestone_floor_08"); cor, rel = (np.asarray(Image.open(io.BytesIO(baixa(f[a]["1k"]["jpg"]["url"]))).convert("RGB").resize((512, 512), Image.LANCZOS)) for a in ("Diffuse", "nor_gl")); c, r = costura(cor, rel, 4, 184, 56)
    D = pasta + "/calcamento"; open(D + ".jpg", "wb").write(jpg(Image.fromarray(c), 80)); open(D + "_relevo.jpg", "wb").write(jpg(Image.fromarray(r).resize((1024, 1024), Image.LANCZOS), 84)); print("ok", c.shape, os.path.getsize(D + ".jpg") // 1024, os.path.getsize(D + "_relevo.jpg") // 1024, "KB")
if __name__ == "__main__": refazer(*sys.argv[1:2])
