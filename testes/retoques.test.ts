import { expect, test } from 'vitest';
import { beiras, caminhoEm, faixa, noCaminho } from '../src/caminhos';
import { BEIRAL, beiralMax } from '../src/telhados';
import type { Caminho } from '../src/modelo';
const lago: Caminho = { id: 'l', mat: 'agua', largura: 8, redondo: 4, pontos: [{ x: 10, y: 5 }] };
test('lago oval: dentro, fora e margem', () => {
  expect(noCaminho(lago, { x: 13.5, y: 5 })).toBe(true);
  expect(noCaminho(lago, { x: 10, y: 7.5 })).toBe(false);
  expect(noCaminho(lago, { x: 10, y: 7.5 }, 0.6)).toBe(true);
  expect(caminhoEm([lago], { x: 7, y: 5 })?.id).toBe('l');
});
test('a margem fecha a volta e fica perto da medida pedida', () => {
  const b = beiras(lago),
    xs = b.map((p) => p.x),
    ys = b.map((p) => p.y);
  expect(b.length).toBeGreaterThan(20);
  expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(8.6, 0);
  expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(4.6, 0);
});
test('toda a água fica virada para cima, também no relevo', () => {
  for (const fina of [false, true]) {
    const { p, i, a, tom } = faixa(lago, fina);
    expect(a.length).toBe(p.length / 3);
    expect(tom.length).toBe(a.length);
    for (let k = 0; k < i.length; k += 3) {
      const [A, B, C] = [i[k], i[k + 1], i[k + 2]].map((n) => [p[n * 3], p[n * 3 + 2]]),
        n = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]);
      expect(n).toBeGreaterThan(-1e-9);
    }
  }
});
test('o beiral padrão cabe em qualquer formato e telhado íngreme tem limite menor', () => {
  for (const forma of ['duas', 'quatro', 'cone'] as const)
    expect(beiralMax({ forma })).toBeGreaterThanOrEqual(BEIRAL);
  expect(beiralMax({ forma: 'cone' })).toBeLessThan(beiralMax({ forma: 'quatro' }));
  expect(beiralMax({ forma: 'quatro', angulo: 75 })).toBeGreaterThan(0.05);
});
