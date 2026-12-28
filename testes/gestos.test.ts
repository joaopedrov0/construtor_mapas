import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  aoLongo,
  arrastar,
  caminhar,
  comPonto,
  emTraco,
  maisPerto,
  naLinha,
  pintar,
  pontoEm,
  type Area,
} from '../src/mapa/gestos';

const P = (x: number, y = 0) => ({ x, y });
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('carimbos ficam igualmente separados, terminam no mouse e têm limite', () => {
  expect(caminhar(P(0), P(4), 5)).toEqual([]);
  expect(caminhar(P(0), P(10), 5)).toEqual([P(5), P(10)]);
  const l = caminhar(P(0), P(1000), 1);
  expect(l).toHaveLength(24);
  expect(l.at(-1)).toEqual(P(1000));
});
it('movimento curto se acumula até valer um carimbo', () => {
  const l: number[] = [],
    g = aoLongo(
      P(0),
      () => 10,
      (q) => l.push(...q.map((k) => k.x)),
    );
  for (const x of [4, 8, 12]) g.mover(P(x), 0, 0);
  expect(l).toEqual([12]);
});
it('pincel junta a área toda, repete parado e para ao soltar', () => {
  const l: number[] = [];
  let fim: Area | null = null;
  const g = pintar({
    p: P(10, 10),
    passo: () => 5,
    carimbar: (p) => {
      l.push(p.x);
      return { x0: p.x - 1, y0: p.y - 1, x1: p.x + 1, y1: p.y + 1 };
    },
    mudou: () => undefined,
    repete: 60,
    fim: (a) => {
      fim = a;
    },
  });
  vi.advanceTimersByTime(125);
  expect(l).toEqual([10, 10, 10]);
  g.mover(P(15, 10), 0, 0);
  vi.advanceTimersByTime(60);
  expect(l.at(-1)).toBe(15);
  g.soltar?.();
  const n = l.length;
  vi.advanceTimersByTime(500);
  expect(l).toHaveLength(n);
  expect(fim).toEqual({ x0: 9, y0: 9, x1: 16, y1: 11 });
});
it('clique não tira o lugar do lugar; arrasto respeita a borda', () => {
  const l: { x: number; y: number }[] = [],
    g = arrastar(P(50, 50), P(48, 52), 3, P(100, 100), (p) => l.push(p));
  g.mover(P(51, 51), 0, 0);
  expect(l).toEqual([]);
  g.mover(P(60, 50), 0, 0);
  g.mover(P(51, 50), 0, 0);
  g.mover(P(500, -90), 0, 0);
  expect(l).toEqual([P(58, 52), P(49, 52), P(100, 0)]);
});
it('ponto mais próximo na linha e na lista', () => {
  const v = [P(0), P(10), P(10, 10)];
  expect(naLinha(P(4, 3), v)).toEqual(P(4, 0));
  expect(naLinha(P(12, 5), v)).toEqual(P(10, 5));
  expect(naLinha(P(-5, 0), v)).toEqual(P(0));
  expect(maisPerto(P(3), [P(0), P(5), P(9)], 4)).toEqual(P(5));
  expect(maisPerto(P(3), [P(9)], 4)).toBeNull();
});
it('acha o ponto na tela e troca só ele', () => {
  const l = [P(0), P(10), P(20)],
    naTela = (p: { x: number; y: number }) => P(p.x * 10, 0);
  expect(pontoEm(l, naTela, 104, 3)).toBe(1);
  expect(pontoEm(l, naTela, 150, 0)).toBe(-1);
  expect(comPonto(l, 1, P(7))).toEqual([P(0), P(7), P(20)]);
});
it('o traço segue o mouse, menos durante um gesto', () => {
  const t = [P(0)],
    ima = (p: { x: number; y: number }) => P(Math.round(p.x));
  expect(emTraco(t, { p: P(3.4), gesto: null }, ima)).toEqual([P(0), P(3)]);
  expect(emTraco(t, { p: P(3.4), gesto: { mover: () => undefined } }, ima)).toEqual(t);
  expect(emTraco([], { p: P(3.4), gesto: null }, ima)).toEqual([]);
});
