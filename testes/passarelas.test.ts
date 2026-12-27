import { expect, test } from 'vitest';
import { perfil, pontoNaPonte, RAMPA_MAX } from '../src/caminhos';
import { Balde } from '../src/geometria';
import {
  celulasRet,
  novoAndar,
  novoProjeto,
  pintar,
  validar,
  type Andar,
  type Caminho,
  type Projeto,
} from '../src/modelo';
import { montarPonte } from '../src/pontes';
import { Pincelada, vincular } from '../src/relevo';

/** Duas torres de `n` andares de 3 m: x 0–4 e x 14–18. Com `morro`, a segunda fica em um platô de 6 m. */
const torres = (n = 3, morro = false): Projeto => {
  const p = novoProjeto();
  p.andares = Array.from({ length: n }, (_, i) =>
    [0, 14].reduce((a, x) => pintar(a, celulasRet({ x, y: 0, w: 4, h: 4 }), 's'), {
      ...novoAndar(`${i}`),
      id: 'a' + i,
    } as Andar),
  );
  if (morro)
    p.andares[0].relevo = new Pincelada(
      {},
      { altura: 6, tamanho: 12, encosta: 2, modo: 'altura' },
    ).passar({ x: 16, y: 2 }, { x: 16, y: 2 });
  vincular(p.andares);
  return p;
};
const ponte = (d: Partial<Caminho> = {}): Caminho => ({
  id: 'p',
  mat: 'ponte_madeira',
  largura: 2,
  pontos: [
    { x: 4, y: 2 },
    { x: 14, y: 2 },
  ],
  ...d,
});
const alturas = (c: Caminho, p: Projeto, x0: number, x1: number, afasta = 0) => {
  const B = new Map<string, Balde>(),
    r: number[] = [];
  montarPonte(
    c,
    (m) => {
      let b = B.get(m);
      if (!b) B.set(m, (b = new Balde()));
      return b;
    },
    true,
    1,
    p.andares[0],
    afasta,
  );
  for (const b of B.values())
    for (let i = 0; i < b.p.length; i += 3) {
      expect(Number.isFinite(b.p[i + 1])).toBe(true);
      if (b.p[i] >= x0 * 1.5 && b.p[i] <= x1 * 1.5) r.push(b.p[i + 1]);
    }
  return [Math.min(...r), Math.max(...r)];
};

test('passarela liga o mesmo andar de cima das duas torres', () => {
  const p = torres(),
    f = perfil(ponte({ de: 'a2', ate: 'a2' }), p.andares[0]);
  expect([f.B(0), f.B(1), f.de, f.ate]).toEqual([6, 6, 2, 2]);
  expect(f.solta).toEqual([false, false]);
});
test('ponte liga andares diferentes, também com as torres em níveis diferentes', () => {
  const c = ponte({ ate: 'a2' }),
    d = ponte({ de: 'a1', ate: 'a0' }),
    p = torres(),
    q = torres(3, true),
    B = (c: Caminho, p: Projeto) => {
      const f = perfil(c, p.andares[0]);
      return [f.B(0), f.B(1)];
    };
  expect(B(c, p)).toEqual([0, 6]);
  expect(B(d, p)).toEqual([3, 0]);
  expect(B(c, q)).toEqual([0, 12]);
  expect(B(ponte({ de: 'a2', ate: 'a0' }), q)).toEqual([6, 6]);
});
test('mudar a altura de um andar de baixo move a ponta', () => {
  const p = torres(),
    c = ponte({ de: 'a1', ate: 'a1' });
  expect(perfil(c, p.andares[0]).B(0)).toBe(3);
  p.andares = p.andares.map((a, i) => (i ? a : { ...a, altura: 5 }));
  vincular(p.andares);
  expect(perfil(c, p.andares[0]).B(0)).toBe(5);
});
test('cada andar pega o trecho mais perto dele, medido do próprio piso', () => {
  const p = torres(),
    cs = [ponte({ ate: 'a1' })],
    [t, u, d] = p.andares;
  expect(pontoNaPonte(cs, t, 5, 2)!).toBeLessThan(1);
  expect(pontoNaPonte(cs, u, 5, 2)).toBeUndefined();
  expect(pontoNaPonte(cs, t, 13, 2)).toBeUndefined();
  expect(pontoNaPonte(cs, u, 13.9, 2)!).toBeCloseTo(0.1, 0);
  expect(pontoNaPonte(cs, d, 9, 2)).toBeUndefined();
});
test('objeto no chão não sobe para a passarela que passa por cima', () => {
  const p = torres(),
    cs = [ponte({ de: 'a1', ate: 'a1' })];
  expect(pontoNaPonte(cs, p.andares[0], 9, 2)).toBeUndefined();
  expect(pontoNaPonte(cs, p.andares[1], 9, 2)!).toBeGreaterThan(0.1);
});
test('ponta no ar é avisada, e a rampa íngreme também', () => {
  const p = torres();
  expect(
    perfil(
      ponte({
        de: 'a1',
        ate: 'a1',
        pontos: [
          { x: 4, y: 2 },
          { x: 9, y: 2 },
        ],
      }),
      p.andares[0],
    ).solta,
  ).toEqual([false, true]);
  expect(perfil(ponte({ ate: 'a2' }), p.andares[0]).rampa).toBeLessThan(RAMPA_MAX);
  expect(
    perfil(
      ponte({
        ate: 'a2',
        pontos: [
          { x: 10, y: 2 },
          { x: 14, y: 2 },
        ],
      }),
      p.andares[0],
    ).rampa,
  ).toBeGreaterThan(RAMPA_MAX);
});
test.each(['ponte_madeira', 'ponte_pedra'])('%s no alto deixa livre o que está embaixo', (mat) => {
  const p = torres();
  expect(alturas(ponte({ mat, de: 'a1', ate: 'a1' }), p, 7, 11)[0]).toBeGreaterThan(2.3);
  expect(alturas(ponte({ mat, ate: 'a1' }), p, 4, 5)[0]).toBeLessThan(0);
});
test('com os andares separados, cada ponta acompanha o seu', () => {
  const p = torres(),
    c = ponte({ ate: 'a1' }),
    a = alturas(c, p, 13, 14),
    b = alturas(c, p, 13, 14, 3);
  expect(b[1] - a[1]).toBeGreaterThan(2.6);
  expect(b[1] - a[1]).toBeLessThan(3.4);
});
test('andar que não existe mais vale como térreo, e o arquivo salvo guarda os andares', () => {
  const p = torres();
  expect(perfil(ponte({ de: 'x' }), p.andares[0]).de).toBe(0);
  p.caminhos = [ponte({ ate: 'a2' })];
  expect(validar(JSON.parse(JSON.stringify(p))).caminhos![0].ate).toBe('a2');
});
