import { expect, test } from 'vitest';
import { fundoDosVales, nevoaDe } from '../src/mapa/nevoa';
import { novaCidade, validar as lerCidade } from '../src/cidade/modelo';
import { novaRegiao, validar as lerRegiao } from '../src/regiao/modelo';

test('lê a névoa do arquivo e recusa o que não serve', () => {
  expect(nevoaDe(undefined)).toBeUndefined();
  expect(nevoaDe({ quanto: 0, altura: 1 })).toBeUndefined();
  expect(nevoaDe({ quanto: 'muita' })).toBeUndefined();
  expect(nevoaDe({ quanto: 3, altura: -1, cor: 'red' })).toEqual({ quanto: 1, altura: 0 });
  expect(nevoaDe({ quanto: 0.4, altura: 0.6, cor: '#a1B2c3' })).toEqual({
    quanto: 0.4,
    altura: 0.6,
    cor: '#a1B2c3',
  });
});
test('a névoa vai e volta no arquivo dos dois editores', () => {
  const nevoa = { quanto: 0.5, altura: 0.2 };
  expect(lerRegiao({ ...novaRegiao(60), nevoa }).nevoa).toEqual(nevoa);
  expect(lerCidade({ ...novaCidade(600), nevoa }).nevoa).toEqual(nevoa);
  expect('nevoa' in lerRegiao(novaRegiao(60))).toBe(false);
});
test('um pico estreito não levanta a névoa, um planalto largo sim', () => {
  const n = 129,
    em = (x: number, y: number) => y * n + x,
    h = new Float32Array(n * n);
  h[em(30, 30)] = h[em(31, 30)] = 50;
  for (let y = 70; y < 129; y++) for (let x = 70; x < 129; x++) h[em(x, y)] = 40;
  const f = fundoDosVales(h, n);
  expect(f[em(30, 30)]).toBe(0);
  expect(f[em(100, 100)]).toBeCloseTo(40, 3);
  expect(f[em(72, 72)]).toBeLessThan(20);
  expect(f.every((v) => v >= 0 && v <= 40.01)).toBe(true);
});
