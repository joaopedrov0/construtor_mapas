/** Acabamento da borda de um telhado reto de contorno livre. */
import { chave, dentroDeForma, QUADRADO as Q, type Andar, type Ponto } from './modelo';

const PASSO = 0.25;
/** Os trechos da borda de A até B sem piso do andar de cima. `meia` é a metade da largura do acabamento, em metros. */
export function beiradas(A: Ponto, B: Ponto, meia: number, cima?: Andar): [Ponto, Ponto][] {
  const l = Math.hypot(B.x - A.x, B.y - A.y);
  if (l < 1e-6) return [];
  if (!cima) return [[A, B]];
  const n = Math.max(1, Math.ceil(l / PASSO)),
    lado = { x: (-(B.y - A.y) / l) * (meia / Q), y: ((B.x - A.x) / l) * (meia / Q) },
    em = (t: number): Ponto => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }),
    pisado = (q: Ponto) =>
      chave(Math.floor(q.x), Math.floor(q.y)) in cima.celulas ||
      dentroDeForma(cima, q.x, q.y) !== undefined,
    // um tico para dentro de cada ponta: encostar no piso vizinho não conta
    tapado = (i: number) =>
      [0.02, 0.5, 0.98].some((d) =>
        [-0.98, 0, 0.98].some((s) => {
          const q = em((i + d) / n);
          return pisado({ x: q.x + lado.x * s, y: q.y + lado.y * s });
        }),
      ),
    r: [Ponto, Ponto][] = [];
  let de = -1;
  for (let i = 0; i <= n; i++) {
    const livre = i < n && !tapado(i);
    if (livre && de < 0) de = i;
    if (!livre && de >= 0) {
      r.push([em(de / n), em(i / n)]);
      de = -1;
    }
  }
  return r;
}
