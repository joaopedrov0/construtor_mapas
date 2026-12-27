import { expect, test } from 'vitest';
import { montarAndar } from '../src/geometria';
import {
  novoAndar,
  novoProjeto,
  pintar,
  type Cobertura,
  type NoTelhado,
  type Projeto,
} from '../src/modelo';
import { impede } from '../src/noTelhado';

const cel = (x0: number, y0: number, w: number, h: number) =>
    Array.from({ length: w * h }, (_, i): [number, number] => [
      x0 + (i % w),
      y0 + Math.floor(i / w),
    ]),
  op = { alturaParede: () => Infinity, luz: 1, telhado: true, corte: Infinity };
const casa = (c: Cobertura['forma'], noTelhado: NoTelhado[] = [], dois = false): Projeto => ({
  ...novoProjeto(),
  cobertura: { forma: c },
  noTelhado,
  ambientes: [{ id: 'a', nome: 'a', piso: 'madeira', parede: 'pedra' }],
  andares: [
    pintar(novoAndar('t', 3), cel(0, 0, 8, 6), 'a'),
    ...(dois ? [pintar(novoAndar('c', 3), cel(0, 0, 4, 6), 'a')] : []),
  ],
});
const peca = (tipo: NoTelhado['tipo'], x: number, y: number): NoTelhado => ({
  id: tipo + x,
  tipo,
  x,
  y,
});
/** Triângulos por andar; confere números e se cada face olha para a própria normal. */
function tris(p: Projeto, i = 0) {
  let n = 0,
    topo = 0;
  for (const [k, b] of montarAndar(p, i, op)) {
    expect([...b.p, ...b.n, ...b.u].every(Number.isFinite), k).toBe(true);
    for (let t = 0; t < b.i.length; t += 3) {
      const [A, B, C] = [0, 1, 2].map((j) => b.p.slice(b.i[t + j] * 3, b.i[t + j] * 3 + 3)),
        u = B.map((v, j) => v - A[j]),
        v = C.map((w, j) => w - A[j]),
        c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        m = b.i[t] * 3;
      if (Math.hypot(...c) > 1e-6)
        expect(c[0] * b.n[m] + c[1] * b.n[m + 1] + c[2] * b.n[m + 2], k).toBeGreaterThan(0);
      n++;
      topo = Math.max(topo, A[1], B[1], C[1]);
    }
  }
  return { n, topo };
}

test.each(['reto', 'duas', 'quatro', 'cone', 'oriental'] as const)(
  'chaminé passa do telhado: %s',
  (f) => {
    const sem = tris(casa(f)),
      com = tris(casa(f, [peca('chamine', 4, 3)]));
    expect(com.topo).toBeGreaterThan(sem.topo + 0.9);
  },
);
test.each(['duas', 'quatro', 'cone', 'oriental'] as const)(
  'janela nos dois lados do telhado: %s',
  (f) => {
    const p = casa(f);
    tris(p);
    for (const y of [1, 5]) {
      expect(impede(p, 'janela', 4, y)).toBeNull();
      expect(tris(casa(f, [peca('janela', 4, y)])).n).toBeGreaterThan(tris(p).n + 40);
    }
  },
);
test('janela não passa da cumeeira', () => {
  expect(tris(casa('duas', [peca('janela', 4, 1.5)])).topo).toBeLessThanOrEqual(
    tris(casa('duas')).topo + 0.05,
  );
});
test('recusa telhado reto, cumeeira e fora do prédio', () => {
  const r = casa('reto'),
    q = casa('duas');
  tris(r);
  tris(q);
  expect(impede(r, 'janela', 4, 1)).toContain('inclinado');
  expect(impede(q, 'janela', 4, 3)).toContain('inclinado');
  expect(impede(q, 'chamine', 20, 3)).toContain('Não há telhado');
  expect(impede(r, 'chamine', 4, 1)).toBeNull();
});
test('a peça fica no andar mais alto daquele ponto', () => {
  const p = casa('quatro', [peca('chamine', 2, 3)], true),
    s = casa('quatro', [], true);
  expect(tris(p, 0).n).toBe(tris(s, 0).n);
  expect(tris(p, 1).n).toBeGreaterThan(tris(s, 1).n);
});
test('sem telhado por baixo, a peça só não aparece', () => {
  const p = casa('quatro', [peca('chamine', 30, 30), peca('janela', 4, 3)]);
  expect(tris(p).n).toBe(tris(casa('quatro')).n);
});
