import { describe, expect, it } from 'vitest';
import { Malha } from '../src/mapa/malha';
import { Medidor, NIVEIS } from '../src/ritmo';

const varios = (m: Medidor, n: number, ms: number) => {
  for (let i = 0; i < n; i++) m.anotar(ms);
  return m.nivel;
};
describe('resolução em movimento', () => {
  it('uma placa rápida nunca perde resolução', () => {
    expect(varios(new Medidor(), 500, 9)).toBe(0);
  });
  it('um engasgo isolado não conta', () => {
    const m = new Medidor();
    for (let i = 0; i < 50; i++) {
      varios(m, 3, 300);
      varios(m, 1, 9);
    }
    expect(m.nivel).toBe(0);
  });
  it('uma placa lenta desce um nível de cada vez, até o último', () => {
    const m = new Medidor();
    expect(varios(m, 4, 60)).toBe(1);
    expect(varios(m, 4, 40)).toBe(2);
    expect(varios(m, 100, 40)).toBe(NIVEIS.length - 1);
  });
  it('volta quando sobra tempo para o nível de cima, sem ficar oscilando', () => {
    const m = new Medidor();
    varios(m, 4, 60);
    // 12 ms a 70% dariam uns 24 ms inteiros: fica onde está
    expect(varios(m, 100, 12)).toBe(1);
    expect(varios(m, 20, 6)).toBe(0);
  });
});
describe('malha do chão', () => {
  const area = (m: Malha) => {
    const p = m.g.attributes.position,
      ix = m.g.index?.array ?? [];
    let s = 0;
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
      s +=
        ((p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a)) -
          (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))) /
        2;
    }
    return s;
  };
  it('de longe usa um quarto dos triângulos e cobre o mesmo chão, virado para cima', () => {
    const m = new Malha(33);
    expect(m.g.index?.count).toBe(32 * 32 * 6);
    expect(area(m)).toBeCloseTo(1);
    expect(m.ajustar(60)).toBe(true);
    expect(m.g.index?.count).toBe(16 * 16 * 6);
    expect(area(m)).toBeCloseTo(1);
  });
  it('só avisa quando troca', () => {
    const m = new Malha(33);
    expect(m.ajustar(1000)).toBe(false);
    expect(m.ajustar(60)).toBe(true);
    expect(m.ajustar(50)).toBe(false);
    expect(m.ajustar(Infinity)).toBe(true);
  });
});
