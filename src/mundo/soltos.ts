/** Natureza colocada à mão: peças soltas e serras em linha. */
import type { Ponto } from '../regiao/modelo';
import { sorteio } from './gerador';
import { type Linha, type Marco, type Mundo } from './modelo';
import { K, Papel, W, H } from './papel';
import { TAM, type Nome } from './simbolos';

export interface Simbolo {
  n: Nome;
  v: number;
  x: number;
  y: number;
  w: number;
}
/** Picos ao longo da linha, um pouco fora do prumo, como serra desenhada à mão. */
export function serra(l: Linha, p: Ponto[], neve: (x: number, y: number) => boolean): Simbolo[] {
  const r: Simbolo[] = [],
    ac = sorteio(l.pontos.length * 131 + 7),
    base = TAM.montanha * l.largura;
  let falta = 0;
  for (let i = 1; i < p.length; i++) {
    falta -= Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    if (falta > 0) continue;
    const { x, y } = p[i],
      w = base * (0.75 + ac() * 0.5);
    falta = base * 0.52;
    r.push({
      n: neve(x, y) ? 'nevada' : 'montanha',
      v: Math.floor(ac() * 6),
      x: x + (ac() - 0.5) * base * 0.3,
      y: y + w * 0.32 + (ac() - 0.5) * base * 0.35,
      w,
    });
  }
  return r;
}
const CANAL: Partial<Record<Marco['tipo'], number>> = {
  montanha: 0,
  nevada: 0,
  vulcao: 0,
  colina: 1,
  arvore: 2,
  pinho: 2,
  selva: 3,
};
/** Pinta um círculo de densidade em um canal. */
function carimbo(b: Uint8Array, q: Ponto, raio: number, canal: number) {
  const R = raio * K,
    x = q.x * K,
    y = q.y * K,
    ate = Math.min(W - 1, x + R);
  for (let j = Math.max(0, Math.ceil(y - R)); j <= Math.min(H - 1, y + R); j++)
    for (let i = Math.max(0, Math.ceil(x - R)); i <= ate; i++) {
      const d = Math.min(1, Math.hypot(i - x, j - y) / R),
        o = (j * W + i) * 4 + canal;
      b[o] = Math.max(b[o], 255 * Math.min(1, 1.6 * (1 - d)));
    }
}
/** Relevo e matas do papel, já com o que foi colocado à mão. */
export function matas(p: Papel, m: Mundo, caminho: (l: Linha) => Ponto[]): Uint8Array {
  const b = p.b.slice();
  for (const q of m.marcos) {
    const n = CANAL[q.tipo];
    if (n !== undefined) carimbo(b, q, TAM[q.tipo as Nome] * (q.tamanho ?? 1) * 0.6, n);
  }
  for (const l of m.linhas.filter((k) => k.tipo === 'serra'))
    for (const q of caminho(l)) carimbo(b, q, TAM.montanha * l.largura * 0.55, 0);
  return b;
}
/** O papel com o que foi colocado à mão já pintado, para a região recortada também ter essas serras e matas. */
export const comSoltos = (p: Papel, m: Mundo, caminho: (l: Linha) => Ponto[]): Papel =>
  Object.assign(new Papel(), { t: p.t, a: p.a, c: p.c, d: p.d, p: p.p, b: matas(p, m, caminho) });
