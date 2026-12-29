/** Formato do papel: muda a altura e mantém o desenho no meio. */
import { type Mundo } from './modelo';
import { H, K, W, type Copia } from './papel';

/** Nome, linhas da grade e proporção. */
export const FORMATOS = [
  ['2:1', 600],
  ['16:9', 676],
  ['3:2', 800],
  ['4:3', 900],
  ['Quadrado', 1200],
] as const;
const POR_PONTO = { t: 1, a: 4, b: 4, c: 4, d: 4, p: 1 } as const;
/** O papel com outra altura. O que não cabe é cortado em cima e embaixo por igual; o que sobra vira mar. */
export function comAltura(c: Copia, h: number): Copia {
  const de = c.h ?? H,
    sobe = Math.round((h - de) / 2),
    n = Math.min(h, de),
    lida = Math.max(0, -sobe),
    posta = Math.max(0, sobe);
  const parte = (k: keyof typeof POR_PONTO) => {
    const l = W * POR_PONTO[k],
      s = new Uint8Array(l * h);
    s.set(c[k].subarray(lida * l, (lida + n) * l), posta * l);
    return s;
  };
  return {
    t: parte('t'),
    a: parte('a'),
    b: parte('b'),
    c: parte('c'),
    d: parte('d'),
    p: parte('p'),
    h,
  };
}
/** Leva lugares, linhas e fundo junto com o desenho. */
export function descer(m: Mundo, de: number, h: number): Mundo {
  const dy = Math.round((h - de) / 2) / K,
    move = <T extends { y: number }>(q: T): T => ({ ...q, y: q.y + dy }),
    dentro = (q: { y: number }) => q.y >= 0 && q.y <= h / K;
  return {
    ...m,
    marcos: m.marcos.map(move).filter(dentro),
    linhas: m.linhas.map((l) => ({ ...l, pontos: l.pontos.map(move) })),
    ...(m.fundo && { fundo: move(m.fundo) }),
    regua: undefined,
  };
}
