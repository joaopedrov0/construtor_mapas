import { expect, test } from 'vitest';
import {
  ALCANCE,
  distancias,
  mascaraDe,
  temAcabamento,
  temGrama,
  type Mascara,
} from '../src/efeitos';
import {
  celulasRet,
  circulo,
  novoAndar,
  novoProjeto,
  pintar,
  validar,
  type Projeto,
} from '../src/modelo';

const em = (m: Mascara, x: number, y: number, c = 0) =>
  (m.d[(Math.floor(((y - m.y) / m.h) * m.H) * m.W + Math.floor(((x - m.x) / m.w) * m.W)) * 4 + c] /
    255) *
  ALCANCE;
const casa = (): Projeto => {
  const p = novoProjeto();
  p.andares = [pintar(novoAndar('0'), celulasRet({ x: 0, y: 0, w: 4, h: 3 }), 's')];
  return p;
};
test('distância até o ponto marcado', () => {
  const m = new Uint8Array(25);
  m[12] = 1;
  const d = distancias(m, 5, 5);
  expect([d[12], d[13], d[10]]).toEqual([0, 1, 2]);
  expect(d[18]).toBeCloseTo(Math.SQRT2);
});
test('a máscara é zero na casa e cresce para fora, inclusive com coordenadas negativas', () => {
  const p = casa();
  p.andares = [pintar(p.andares[0], celulasRet({ x: -6, y: -5, w: 2, h: 2 }), 's')];
  const m = mascaraDe(p, p.andares);
  expect(em(m, 2, 1.5)).toBe(0);
  expect(em(m, -5, -4)).toBe(0);
  expect(em(m, 5, 1.5)).toBeGreaterThan(0.8);
  expect(em(m, 5, 1.5)).toBeLessThan(1.2);
  expect(em(m, m.x + 0.1, m.y + m.h - 0.1)).toBe(ALCANCE);
});
test('torre redonda e andares de cima contam como construção', () => {
  const p = casa(),
    torre = {
      ...novoAndar('1'),
      formas: [
        { id: 'f', pontos: circulo({ x: 10, y: 2 }, 2), fechada: true, amb: 's', aberturas: [] },
      ],
    };
  expect(em(mascaraDe(p, [p.andares[0], torre]), 10, 2)).toBe(0);
  expect(
    em(
      mascaraDe(
        {
          ...p,
          caminhos: [
            {
              id: 'c',
              mat: 'agua',
              largura: 1,
              pontos: [
                { x: 9, y: 9 },
                { x: 14, y: 9 },
              ],
            },
          ],
        },
        p.andares,
      ),
      10,
      2,
    ),
  ).toBe(ALCANCE);
});
test('caminhos ficam em um canal só deles; pontes não contam', () => {
  const p = casa(),
    c = {
      id: 'c',
      largura: 2,
      pontos: [
        { x: 0, y: 7 },
        { x: 8, y: 7 },
      ],
    },
    m = mascaraDe({ ...p, caminhos: [{ ...c, mat: 'agua' }] }, p.andares);
  expect(em(m, 4, 7, 1)).toBe(0);
  expect(em(m, 4, 7)).toBe(ALCANCE);
  const q = mascaraDe({ ...p, caminhos: [{ ...c, mat: 'ponte_madeira' }] }, p.andares);
  expect(em(q, 2, 1, 1)).toBe(ALCANCE);
});
test('varanda sem telhado é construção, mas não é coberta; a água tem canal próprio', () => {
  const p = casa();
  p.ambientes = [
    { id: 's', nome: 's', piso: 'pedra', parede: 'pedra' },
    { id: 'v', nome: 'v', piso: 'pedra', parede: 'pedra', aberto: true },
  ];
  p.andares = [pintar(p.andares[0], celulasRet({ x: 8, y: 0, w: 4, h: 3 }), 'v')];
  p.caminhos = [
    {
      id: 'c',
      mat: 'terra',
      largura: 1,
      pontos: [
        { x: 0, y: 8 },
        { x: 5, y: 8 },
      ],
    },
    {
      id: 'r',
      mat: 'agua',
      largura: 1,
      pontos: [
        { x: 0, y: 13 },
        { x: 5, y: 13 },
      ],
    },
  ];
  const m = mascaraDe(p, p.andares);
  expect([em(m, 10, 1.5), em(m, 10, 1.5, 2) > 1, em(m, 2, 1.5, 2)]).toEqual([0, true, 0]);
  expect([em(m, 3, 8, 1), em(m, 3, 8, 3), em(m, 3, 13, 3)]).toEqual([0, 3, 0]);
});
test('mapa vazio e mapa enorme não quebram', () => {
  const p = novoProjeto();
  expect(mascaraDe(p, p.andares).d.length).toBeGreaterThan(0);
  p.andares = [
    pintar(
      novoAndar('0'),
      [
        [0, 0],
        [600, 10],
      ],
      's',
    ),
  ];
  const m = mascaraDe(p, p.andares);
  expect(Math.max(m.W, m.H)).toBeLessThanOrEqual(1024);
});
test('só o que muda a imagem pede acabamento, e o arquivo guarda os efeitos', () => {
  expect(
    [undefined, {}, { nevoa: 1, grama: 1 }, { grao: 0.1 }, { filtro: 'pb' as const }].map(
      temAcabamento,
    ),
  ).toEqual([false, false, false, true, true]);
  expect(temGrama({ ...casa(), terreno: 'realista/areia' })).toBe(false);
  const e = { nevoa: 0.5, filtro: 'antigo' as const };
  expect(validar(JSON.parse(JSON.stringify({ ...casa(), efeitos: e }))).efeitos).toEqual(e);
});
