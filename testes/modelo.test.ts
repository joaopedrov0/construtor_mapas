import { expect, test } from 'vitest';
import {
  arestasDe,
  base,
  celulasContorno,
  celulasRet,
  mudarAresta,
  novoAndar,
  pintar,
  validar,
  type Captura,
} from '../src/modelo';
import { gerarUvtt, juntar } from '../src/uvtt';
import { torre } from '../src/exemplo';
const sala = (w = 3, h = 2) => pintar(novoAndar('t'), celulasRet({ x: 0, y: 0, w, h }), 'a');
const cap = (o: Partial<Captura> = {}): Captura => ({
  id: 'c',
  nome: 'c',
  andar: 't',
  x: 0,
  y: 0,
  w: 3,
  h: 2,
  pxPorQuadrado: 70,
  grade: false,
  sombraOcultos: true,
  ...o,
});

test('a silhueta gera só as paredes do contorno', () => {
  const a = arestasDe(sala());
  expect(a).toHaveLength(10);
  expect(a.every((e) => e.tipo === 'parede')).toBe(true);
});
test('dois ambientes vizinhos dividem uma única parede', () => {
  const a = pintar(
    sala(),
    [
      [3, 0],
      [3, 1],
    ],
    'b',
  );
  expect(arestasDe(a).filter((e) => e.o === 'v' && e.x === 3)).toHaveLength(2);
  expect(arestasDe(a)).toHaveLength(14);
});
test('ampliar o mesmo ambiente remove a parede do meio e a porta que estava nela', () => {
  let a = mudarAresta(sala(), 'v,3,0', 'porta');
  a = pintar(a, [[3, 0]], 'a');
  expect(a.arestas).toEqual({});
  expect(arestasDe(a).some((e) => e.chave === 'v,3,0')).toBe(false);
});
test('apagar tudo não deixa parede solta', () => {
  const a = pintar(
    mudarAresta(sala(), 'h,0,0', 'janela'),
    celulasRet({ x: 0, y: 0, w: 3, h: 2 }),
    undefined,
  );
  expect(arestasDe(a)).toEqual([]);
});
test('porta e janela só entram onde há parede, e repetir desfaz', () => {
  const a = sala();
  expect(mudarAresta(a, 'v,1,0', 'porta')).toBe(a);
  const b = mudarAresta(a, 'h,1,0', 'porta');
  expect(b.arestas).toEqual({ 'h,1,0': 'porta' });
  expect(mudarAresta(b, 'h,1,0', 'porta').arestas).toEqual({});
});
test('parede manual dentro do ambiente e abertura no contorno', () => {
  let a = mudarAresta(sala(), 'v,1,0', 'parede');
  expect(arestasDe(a)).toHaveLength(11);
  a = mudarAresta(a, 'v,1,0', 'parede');
  expect(arestasDe(a)).toHaveLength(10);
  expect(arestasDe(mudarAresta(a, 'h,0,0', 'aberto'))).toHaveLength(9);
});
test('contorno em L', () => {
  expect(
    celulasContorno([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 0, y: 4 },
    ]),
  ).toHaveLength(12);
});
test('altura de cada andar soma na base dos de cima', () => {
  const p = torre();
  expect([0, 1, 2].map((i) => base(p, i))).toEqual([0, 4, 7]);
});
test('junta trechos e respeita vãos', () => {
  expect(
    juntar([
      { o: 'h', x: 0, y: 0 },
      { o: 'h', x: 1, y: 0 },
      { o: 'h', x: 3, y: 0 },
    ]),
  ).toEqual([
    [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ],
    [
      { x: 3, y: 0 },
      { x: 4, y: 0 },
    ],
  ]);
});
test('uvtt: porta interrompe a parede e tudo é relativo ao canto da captura', () => {
  const a = pintar(novoAndar('t'), celulasRet({ x: 5, y: 5, w: 3, h: 2 }), 'a');
  const u = gerarUvtt(
    mudarAresta(mudarAresta(a, 'h,6,5', 'porta'), 'v,5,5', 'janela'),
    cap({ x: 4, y: 4, w: 5, h: 4 }),
    'img',
  );
  expect(u.resolution.map_size).toEqual({ x: 5, y: 4 });
  expect(u.portals).toHaveLength(2);
  expect(u.portals.find((p) => p.closed)!.bounds).toEqual([
    { x: 2, y: 1 },
    { x: 3, y: 1 },
  ]);
  expect(u.line_of_sight).toContainEqual([
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ]);
  expect(u.line_of_sight).toContainEqual([
    { x: 3, y: 1 },
    { x: 4, y: 1 },
  ]);
  expect(u.line_of_sight).toContainEqual([
    { x: 1, y: 3 },
    { x: 4, y: 3 },
  ]);
});
test('uvtt: paredes fora da área não entram', () => {
  const u = gerarUvtt(sala(6, 6), cap({ x: 0, y: 0, w: 2, h: 2 }), '');
  expect(u.line_of_sight).toHaveLength(2);
});
test('projeto inválido é recusado e o exemplo é aceito', () => {
  expect(() => validar({ a: 1 })).toThrow();
  expect(validar(JSON.parse(JSON.stringify(torre()))).andares).toHaveLength(3);
});
