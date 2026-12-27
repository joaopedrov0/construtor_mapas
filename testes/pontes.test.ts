import { expect, test } from 'vitest';
import { caminhoEm } from '../src/caminhos';
import { Balde } from '../src/geometria';
import type { Caminho } from '../src/modelo';
import { montarPonte } from '../src/pontes';

const c = (mat: string, d: Partial<Caminho> = {}): Caminho => ({
    id: mat,
    mat,
    largura: 1.5,
    pontos: [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
    ],
    ...d,
  }),
  monta = (q: Caminho, real = true) => {
    const B = new Map<string, Balde>();
    montarPonte(
      q,
      (m) => {
        let b = B.get(m);
        if (!b) B.set(m, (b = new Balde()));
        return b;
      },
      real,
      1,
    );
    return B;
  };
const alturas = (B: Map<string, Balde>) =>
  [...B.values()].flatMap((b) => b.p.filter((_, i) => i % 3 === 1));
test.each(['ponte_madeira', 'ponte_pedra'])(
  'geometria válida, com as faces para fora: %s',
  (mat) => {
    for (const real of [true, false])
      for (const pontos of [
        [
          { x: 0, y: 0 },
          { x: 5, y: 0 },
        ],
        [
          { x: 0, y: 0 },
          { x: 3, y: 1 },
          { x: 5, y: 4 },
        ],
      ])
        for (const [k, b] of monta(c(mat, { pontos }), real)) {
          expect([...b.p, ...b.n, ...b.u].every(Number.isFinite), k).toBe(true);
          expect(b.i.length).toBeGreaterThan(0);
          for (let t = 0; t < b.i.length; t += 3) {
            const [A, B2, C] = [0, 1, 2].map((j) => b.p.slice(b.i[t + j] * 3, b.i[t + j] * 3 + 3)),
              u = B2.map((v, j) => v - A[j]),
              v = C.map((w, j) => w - A[j]),
              n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
              m = b.i[t] * 3;
            if (Math.hypot(...n) > 1e-6)
              expect(n[0] * b.n[m] + n[1] * b.n[m + 1] + n[2] * b.n[m + 2], k).toBeGreaterThan(0);
          }
        }
  },
);
test('o meio é mais alto, sem afundar no chão', () => {
  for (const mat of ['ponte_madeira', 'ponte_pedra']) {
    const h = alturas(monta(c(mat)));
    expect(Math.min(...h)).toBeGreaterThan(-0.15);
    expect(Math.max(...h)).toBeGreaterThan(1.2);
    expect(Math.max(...h)).toBeLessThan(2.2);
  }
});
test('curta demais não desenha', () => {
  expect(
    monta(
      c('ponte_madeira', {
        pontos: [
          { x: 0, y: 0 },
          { x: 0.1, y: 0 },
        ],
      }),
    ).size,
  ).toBe(0);
});
test('clique pega a ponte antes do rio, mesmo desenhada primeiro', () => {
  expect(
    caminhoEm(
      [
        c('ponte_pedra'),
        c('agua', {
          pontos: [
            { x: 2, y: -4 },
            { x: 2, y: 4 },
          ],
        }),
      ],
      { x: 2, y: 0 },
    )?.id,
  ).toBe('ponte_pedra');
});
