import { expect, test } from 'vitest';
import { erguer, movimentar } from '../src/cidade/casario';
import { danosDe, daCasa, juntar, lerDano, marca, pintarDanos } from '../src/cidade/danos';
import { gerar } from '../src/cidade/gerador';
import { lugar } from '../src/cidade/lugares';
import { foraDaIlha, novaCidade, raioIlha, validar } from '../src/cidade/modelo';
import { vidaDe } from '../src/vida';

test('vida e clima: só o que está ligado e dentro do limite passa pelo arquivo', () => {
  expect(vidaDe({ neve: 3, peixes: 0.4, folhas: 0, passaros: '1', outro: 1 })).toEqual({
    neve: 1,
    peixes: 0.4,
  });
  for (const v of [undefined, null, 5, {}, { neve: 0 }]) expect(vidaDe(v)).toBeUndefined();
});
test('ruína e fogo somam pelo maior, e reconstruir apaga na ordem certa', () => {
  const l = juntar(undefined, [
      marca('ruina', 300, 300, 80, 0.8),
      marca('incendio', 300, 300, 60, 0.5),
    ])!,
    d = pintarDanos(l, 1200);
  expect(lerDano(d, 1200, 300, 300)[0]).toBeCloseTo(0.8, 1);
  expect(lerDano(d, 1200, 300, 300)[1]).toBeCloseTo(0.5, 1);
  expect(lerDano(d, 1200, 450, 300)).toEqual([0, 0]);
  const c = [...l, marca('refazer', 300, 300, 40, 1)],
    e = pintarDanos(c, 1200);
  expect(lerDano(e, 1200, 300, 300)).toEqual([0, 0]);
  expect(lerDano(e, 1200, 300, 350)[0]).toBeGreaterThan(0.2);
  expect(
    lerDano(pintarDanos([...c, marca('ambos', 300, 300, 50, 1)], 1200), 1200, 300, 300),
  ).toEqual([1, 1]);
  expect(juntar(l, [marca('refazer', 300, 300, 250, 1)])).toBeUndefined();
  expect(juntar(undefined, [marca('refazer', 0, 0, 50, 1)])).toBeUndefined();
  expect(daCasa(1, 0.9)).toBe(1);
  expect(daCasa(0.2, 0.9)).toBeLessThan(daCasa(0.2, 0.1));
});
test('arquivo: lugar, telhado e danos voltam; o que é estranho é ignorado', () => {
  const c = {
      ...novaCidade(),
      onde: 'ceu' as const,
      telhado: 'oriental' as const,
      danos: [marca('ambos', 10, 20, 30, 0.7)],
    },
    v = validar(JSON.parse(JSON.stringify(c)));
  expect([v.onde, v.telhado, v.danos]).toEqual([c.onde, c.telhado, c.danos]);
  const r = validar({
    ...c,
    onde: 'lua',
    telhado: 3,
    danos: [{ x: 'a' }, { x: 1, y: 1, r: -4, q: 1, f: 1 }],
  });
  expect('onde' in r || 'telhado' in r || 'danos' in r).toBe(false);
  expect(danosDe([{ x: 1, y: 1, r: 5, q: 9, f: -1 }])).toEqual([{ x: 1, y: 1, r: 5, q: 1, f: 0 }]);
});
test('ilha no céu: nada é erguido fora dela', () => {
  for (let a = -3.1; a < 3.1; a += 0.1) expect(raioIlha(a)).toBeGreaterThan(0.4);
  const { c, t } = gerar({ semente: 7, lado: 600, agua: 'rio', muralha: true }),
    i = { ...c, onde: 'ceu' as const },
    o = erguer(i, t),
    dentro = (p: { x: number; y: number }) => !foraDaIlha('ceu', 600, p.x, p.y);
  expect(o.casas.length).toBeGreaterThan(100);
  for (const l of [o.casas, o.torres, o.portoes, o.postes, o.arvores])
    expect(l.every(dentro)).toBe(true);
  for (let k = 0; k < o.gente.length; k += 6)
    expect(dentro({ x: o.gente[k], y: o.gente[k + 1] })).toBe(true);
  expect(foraDaIlha(undefined, 600, 0, 0)).toBe(false);
});
test('as pessoas fogem de onde há fogo', () => {
  const { c, t } = gerar({ semente: 7, lado: 600, agua: 'nenhuma', muralha: false }),
    a = movimentar(c, t),
    b = movimentar({ ...c, danos: [marca('incendio', 300, 300, 120, 1)] }, t),
    o = (96 * 192 + 96) * 4 + 1;
  expect(a[o]).toBeGreaterThan(20);
  expect(b[o]).toBe(0);
  expect(b[4 * (20 * 192 + 20) + 1]).toBe(a[4 * (20 * 192 + 20) + 1]);
});
test('todo lugar tem a versão oriental, com medidas parecidas', () => {
  for (const n of [
    'castelo',
    'palacio',
    'templo',
    'mercado',
    'taverna',
    'guilda',
    'quartel',
    'torre',
    'biblioteca',
    'ferreiro',
    'moinho',
    'cemiterio',
    'doca',
    'casa',
  ] as const) {
    const [a, b] = [false, true].map((q) => {
      const g = lugar(n, 'x', () => 1, 0, q)!;
      expect(g.attributes.position.array.every(Number.isFinite), n).toBe(true);
      g.computeBoundingBox();
      return g;
    });
    expect(b.attributes.position.count, n).not.toBe(a.attributes.position.count);
    expect(b.boundingBox!.max.y / a.boundingBox!.max.y, n).toBeGreaterThan(0.75);
    expect(b.boundingBox!.max.y / a.boundingBox!.max.y, n).toBeLessThan(1.3);
  }
});
