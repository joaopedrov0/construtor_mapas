import { expect, test } from 'vitest';
import { atrasDaParede, comodosEmJogo, nuncaVistos, pintarNevoa } from '../src/mesa/comodos';
import type { Ficha } from '../src/mesa/estado';
import { novoProjeto } from '../src/modelo';
import { tapa } from '../src/motor';

test('a parede do fundo do cômodo atual fica inteira, e a da frente abaixa', () => {
  // atrás dela há um cômodo já visto, e na frente está o personagem
  expect(tapa('cozinha', 'salao', ['salao'])).toBe(false);
  // ela taparia o personagem
  expect(tapa('salao', 'cozinha', ['salao'])).toBe(true);
  expect(tapa('salao', undefined, ['salao'])).toBe(true);
  // personagens nos dois lados: os dois precisam aparecer
  expect(tapa('cozinha', 'salao', ['cozinha', 'salao'])).toBe(true);
});
test('longe dos personagens e nos editores, a regra antiga continua', () => {
  expect(tapa('quarto', 'corredor', ['salao'])).toBe(true);
  expect(tapa('quarto', 'corredor')).toBe(true);
  expect(tapa(undefined, 'corredor')).toBe(false);
});
test('contam os cômodos dos personagens e os do caminho, só no andar mostrado', () => {
  const p = novoProjeto(),
    an = p.andares[0];
  an.celulas = { '0,0': 'a', '1,0': 'b', '2,0': 'c' };
  const f = (x: number, lado: string, andar = an.id) =>
    ({ x, y: 0.5, lado, andar }) as unknown as Ficha;
  const fichas = [
    f(0.5, 'jogador'),
    f(2.5, 'inimigo'),
    f(1.5, 'jogador', 'outro'),
    f(9, 'jogador'),
  ];
  expect(comodosEmJogo(p, 0, fichas)).toEqual(['a']);
  expect(comodosEmJogo(p, 0, fichas, [{ x: 1.5, y: 0.5, andar: 0 }])).toEqual(['a', 'b']);
});

/** Duas salas de 4 x 4 separadas em x = 4, vistas só até `ate`. */
function salas(ate: number) {
  const p = novoProjeto(),
    an = p.andares[0],
    c = { x: 0, y: 0, w: 48, h: 24, k: 6 },
    d = new Uint8Array(c.w * c.h);
  an.celulas = {};
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 8; x++) an.celulas[`${String(x)},${String(y)}`] = x < 4 ? 'a' : 'b';
  for (let y = 0; y < c.h; y++) for (let x = 0; x < ate * c.k; x++) d[y * c.w + x] = 255;
  return { an, c, d };
}
test('a estante encostada do outro lado da parede não conta como vista', () => {
  const { an, c, d } = salas(4),
    o = (id: string, x: number, giro: number) => ({
      id,
      tipo: 'estante',
      x,
      y: 2,
      giro,
      escala: 1,
    });
  an.objetos = [o('minha', 3.7, 90), o('vizinha', 4.3, 270)];
  expect(nuncaVistos(an, d, c)).toEqual(['vizinha']);
  expect(nuncaVistos(an, salas(5).d, c)).toEqual([]);
  expect(nuncaVistos(an, undefined, c)).toEqual(['minha', 'vizinha']);
});
test('a borda da névoa para na parede, mas continua suave dentro da sala', () => {
  const parede = salas(4),
    colunas = new Set(atrasDaParede(parede.an, parede.d, parede.c).map((i) => i % parede.c.w));
  expect([...colunas].sort()).toEqual([24, 25]);
  const meio = salas(2);
  expect(atrasDaParede(meio.an, meio.d, meio.c)).toEqual([]);
});

test('pelo vão da escada só aparece o que já se conhece do andar de baixo', () => {
  const { an, c, d } = salas(4),
    p = { ...novoProjeto(), andares: [{ ...an, id: 'terreo' }, an] },
    r = new Uint8Array(c.w * c.h * 4),
    abaixo = (x: number) => r[4 * (12 * c.w + x * c.k) + 3];
  pintarNevoa(r, { p, visto: { [an.id]: d } }, 1, d, c);
  expect([abaixo(2), abaixo(6)]).toEqual([0, 0]);
  pintarNevoa(r, { p, visto: { [an.id]: d, terreo: salas(8).d } }, 1, d, c);
  // memória, e não vista agora
  expect([abaixo(2), abaixo(6)]).toEqual([127, 127]);
  // no térreo, um terreno cavado segue a névoa do próprio andar
  pintarNevoa(r, { p, visto: { terreo: d } }, 0, d, c);
  expect([abaixo(2), abaixo(6)]).toEqual([255, 0]);
});
