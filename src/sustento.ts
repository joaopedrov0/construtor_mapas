/** O que segura a construção onde o terreno fica mais baixo que ela: colunas, estacas ou fundação. Recebe a parte de uma casa, com alturas contadas do piso dela. */
import type { Balde } from './geometria';
import { capa } from './baixas';
import { chave, dentro, lerChave, QUADRADO as Q, type Andar, type Ponto } from './modelo';
import { alturaRelevo, campo, type Sustento } from './relevo';

export const SUSTENTOS: [Sustento, string][] = [
  ['pedra', 'Colunas de pedra'],
  ['madeira', 'Estacas de madeira'],
  ['muro', 'Fundação fechada'],
  ['aplainar', 'Aplainar o terreno'],
];
/** Onde ficam as colunas da malha: nas quinas e a cada dois quadrados. */
export function apoios(an: Andar): Ponto[] {
  const r = new Map<string, Ponto>(),
    tem = (x: number, y: number) => chave(x, y) in an.celulas;
  for (const k in an.celulas) {
    const [cx, cy] = lerChave(k);
    for (const [x, y] of [
      [cx, cy],
      [cx + 1, cy],
      [cx, cy + 1],
      [cx + 1, cy + 1],
    ]) {
      if (r.has(chave(x, y))) continue;
      const [a, b, c, d] = [tem(x - 1, y - 1), tem(x, y - 1), tem(x - 1, y), tem(x, y)],
        n = +a + +b + +c + +d;
      if (
        n % 2 ||
        (n === 2 && a === d) ||
        (n === 4 ? !(x % 2) && !(y % 2) : a === b ? !(x % 2) : !(y % 2))
      )
        r.set(chave(x, y), { x, y });
    }
  }
  for (const f of an.formas)
    if (f.amb) {
      let resto = 0;
      f.pontos.forEach((p, i) => {
        const q = f.pontos[(i + 1) % f.pontos.length],
          l = Math.hypot(q.x - p.x, q.y - p.y);
        for (; resto <= l; resto += 2) {
          const x = p.x + ((q.x - p.x) * resto) / (l || 1),
            y = p.y + ((q.y - p.y) * resto) / (l || 1);
          r.set(`${x.toFixed(2)},${y.toFixed(2)}`, { x, y });
        }
        resto -= l;
      });
      const xs = f.pontos.map((q) => q.x),
        ys = f.pontos.map((q) => q.y);
      for (let y = Math.ceil(Math.min(...ys) / 2) * 2; y < Math.max(...ys); y += 2)
        for (let x = Math.ceil(Math.min(...xs) / 2) * 2; x < Math.max(...xs); x += 2)
          if (
            [
              [0, 0],
              [0.7, 0],
              [-0.7, 0],
              [0, 0.7],
              [0, -0.7],
            ].every(([a, b]) => dentro(f.pontos, x + a, y + b))
          )
            r.set(chave(x, y), { x, y });
    }
  return [...r.values()];
}
export function sustentar(
  an: Andar,
  y0: number,
  real: boolean,
  luz: number,
  balde: (m: string) => Balde,
  face: (amb: string) => Balde,
) {
  if (an.sustento === 'aplainar' || !campo(an)) return;
  const tipo = an.sustento ?? 'pedra',
    chao = (x: number, y: number) => alturaRelevo(an, x, y),
    E = 0.15,
    tem = (x: number, y: number) => chave(x, y) in an.celulas;
  const [PEDRA, CLARA] = capa(real),
    MAD = real ? 'obj:realista/madeira_obj' : 'obj:madeira',
    TOM: [number, number, number] = real ? [0.2, 0.125, 0.075] : [0.24, 0.13, 0.06],
    base = tipo === 'madeira' ? MAD : PEDRA,
    tom = tipo === 'madeira' ? TOM : (CLARA.map((c) => c * 0.8) as [number, number, number]);
  const com = (m: string, t: [number, number, number], f: (b: Balde) => void) => {
    const b = balde(m),
      a = b.tom;
    b.tom = t;
    f(b);
    b.tom = a;
  };
  // laje embaixo do piso, onde ele sai do chão
  for (const k in an.celulas) {
    const [x, y] = lerChave(k);
    if (
      [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].every(([a, b]) => chao(x + a, y + b) > -0.05)
    )
      continue;
    const s = (a: number, b: number) => (tem(x + a, y + b) ? 0 : E);
    com(base, tom, (b) =>
      b.caixa(
        x * Q - s(-1, 0),
        y0 - 0.22,
        y * Q - s(0, -1),
        (x + 1) * Q + s(1, 0),
        y0 - 0.006,
        (y + 1) * Q + s(0, 1),
        1,
        luz,
      ),
    );
  }
  for (const f of an.formas)
    if (f.amb && f.pontos.some((p) => chao(p.x, p.y) < -0.05))
      com(base, tom, (b) => b.prisma(f.pontos, y0 - 0.22, y0 - 0.006, luz));
  if (tipo === 'muro') {
    const lado = (p: Ponto, q: Ponto, amb: string, junta: number) => {
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      if (l < 1e-6) return;
      const m = Math.min(
        ...[0, 0.25, 0.5, 0.75, 1].map((t) => chao(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t)),
      );
      if (m < -0.02)
        face(amb).parede(
          p,
          q,
          -junta,
          l * Q + junta,
          -0.18,
          0.18,
          y0 + m - 0.4,
          y0 - 0.004,
          1,
          luz,
        );
    };
    for (const k in an.celulas) {
      const [x, y] = lerChave(k),
        a = an.celulas[k];
      if (!tem(x, y - 1)) lado({ x, y }, { x: x + 1, y }, a, 0.17);
      if (!tem(x, y + 1)) lado({ x, y: y + 1 }, { x: x + 1, y: y + 1 }, a, 0.17);
      if (!tem(x - 1, y)) lado({ x, y }, { x, y: y + 1 }, a, 0.165);
      if (!tem(x + 1, y)) lado({ x: x + 1, y }, { x: x + 1, y: y + 1 }, a, 0.165);
    }
    for (const f of an.formas)
      if (f.amb)
        f.pontos.forEach((p, i) => lado(p, f.pontos[(i + 1) % f.pontos.length], f.amb!, 0));
    return;
  }
  for (const { x, y } of apoios(an)) {
    const h = chao(x, y);
    if (h > -0.12) continue;
    const X = x * Q,
      Z = y * Q,
      cx = (r: number, a: number, b: number) =>
        com(base, tipo === 'madeira' ? TOM : CLARA, (g) =>
          g.caixa(X - r, y0 + a, Z - r, X + r, y0 + b, Z + r, 1, luz),
        );
    if (tipo === 'madeira') {
      cx(0.11, h - 0.5, -0.22);
      if (h < -1.3)
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (
            tem(
              Math.floor(x + a * 0.5 - (b ? 0.01 : 0)),
              Math.floor(y + b * 0.5 - (a ? 0.01 : 0)),
            ) ||
            tem(Math.floor(x + a * 0.5), Math.floor(y + b * 0.5))
          )
            com(MAD, TOM, (g) =>
              g.barra([X, y0 - 1.05, Z], [X + a * 0.75, y0 - 0.24, Z + b * 0.75], 0.05, luz),
            );
      continue;
    }
    const baixa = h > -0.9;
    cx(0.23, h - 0.5, -0.22);
    if (baixa) continue;
    cx(0.33, h - 0.5, h + 0.22);
    cx(0.32, -0.44, -0.22);
  }
}
