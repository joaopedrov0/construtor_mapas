import { describe, expect, it } from 'vitest';
import { gerar } from '../src/mundo/gerador';
import { nomePais, novoMundo, validar, viagem } from '../src/mundo/modelo';
import { distancias, guardar, ler, Papel, SW, TUDO, W, type Copia } from '../src/mundo/papel';
const conta = (l: Uint8Array, f: (v: number) => boolean) => l.reduce((s, v) => s + +f(v), 0);
const igual = (a: Copia, b: Copia) =>
  (['t', 'a', 'b', 'p'] as const).every(
    (k) => a[k].length === b[k].length && a[k].every((v, i) => v === b[k][i]),
  );
describe('papel', () => {
  it('terra, mar e limpeza do que afundou', () => {
    const p = new Papel();
    expect(p.terra(700, 500)).toBe(false);
    p.pintar('terra', 700, 500, 120, 1);
    expect(p.terra(700, 500)).toBe(true);
    p.pintar('montanhas', 700, 500, 60, 1);
    p.pintar('pais', 700, 500, 60, 1, 3);
    expect(p.camada('montanhas', 700, 500)).toBeGreaterThan(0.9);
    expect(p.pais(700, 500)).toBe(3);
    p.pintar('mar', 700, 500, 60, 1);
    expect([p.terra(700, 500), p.camada('montanhas', 700, 500), p.pais(700, 500)]).toEqual([
      false,
      0,
      0,
    ]);
  });
  it('país não pinta o mar; preencher respeita a ilha e o vizinho', () => {
    const p = new Papel();
    p.pintar('terra', 300, 500, 100, 1);
    p.pintar('terra', 900, 500, 100, 1);
    p.pintar('pais', 600, 500, 80, 1, 1);
    expect(conta(p.p, (v) => v > 0)).toBe(0);
    expect(p.preencher(600, 500, 1)).toBeNull();
    p.preencher(300, 500, 1);
    expect(p.pais(300, 500)).toBe(1);
    expect(p.pais(900, 500)).toBe(0);
    expect(p.preencher(300, 500, 1)).toBeNull();
    p.apagarPais(1);
    expect(conta(p.p, (v) => v > 0)).toBe(0);
  });
  it('um clima toma o lugar do outro e campo limpa tudo', () => {
    const p = new Papel();
    p.pintar('terra', 500, 500, 200, 1);
    p.pintar('deserto', 500, 500, 80, 1);
    p.pintar('neve', 500, 500, 80, 1);
    p.pintar('floresta', 500, 500, 80, 1);
    expect(p.camada('deserto', 500, 500)).toBeLessThan(0.05);
    expect(p.camada('neve', 500, 500)).toBeGreaterThan(0.95);
    p.pintar('limpar', 500, 500, 80, 1);
    expect(p.camada('neve', 500, 500) + p.camada('floresta', 500, 500)).toBeLessThan(0.05);
    expect(p.terra(500, 500)).toBe(true);
  });
  it('distância até a costa', () => {
    const p = new Papel();
    for (let j = 0; j < 800; j++) p.t.fill(255, j * W + 600, (j + 1) * W);
    const d = distancias(p.t);
    expect(d[200 * SW + 340]).toBeCloseTo(100, -1);
    expect(d[200 * SW + 260]).toBeCloseTo(-100, -1);
  });
  it('recorte e arquivo devolvem tudo igual', async () => {
    const { p } = gerar({ semente: 5, terra: 0.3, blocos: 2, paises: 4 }),
      c = p.copia(),
      g = await guardar(c);
    expect(igual(await ler(JSON.parse(JSON.stringify(g))), c)).toBe(true);
    expect(g.dados.length).toBeLessThan(2.5e6);
    const a = p.pintar('terra', 40, 40, 90, 1),
      d = p.recorte(a);
    p.repor(a, p.recorte(a, c));
    expect(igual(p.copia(), c)).toBe(true);
    p.repor(a, d);
    expect(igual(p.copia(), c)).toBe(false);
    expect(TUDO.x1).toBe(W - 1);
    await expect(ler({ ...g, w: 1 })).rejects.toThrow();
  });
});
describe('gerador', { timeout: 30000 }, () => {
  it('a semente decide o mundo, e a quantidade de terra é respeitada', () => {
    const r = { semente: 8, terra: 0.36, blocos: 2, paises: 6 },
      a = gerar(r),
      b = gerar(r),
      c = gerar({ ...r, semente: 9, terra: 0.5 });
    expect(b.m).toEqual(a.m);
    expect(igual(b.p, a.p)).toBe(true);
    expect(igual(c.p, a.p)).toBe(false);
    expect(conta(a.p.t, (v) => v > 127) / a.p.t.length).toBeCloseTo(0.36, 1);
    expect(conta(c.p.t, (v) => v > 127) / c.p.t.length).toBeCloseTo(0.5, 1);
  });
  it('cidades em terra, dentro de algum país, e rios que chegam ao mar', () => {
    for (const semente of [1, 2, 3]) {
      const { m, p } = gerar({ semente, terra: 0.36, blocos: 2, paises: 8 });
      expect(m.paises).toHaveLength(8);
      expect(new Set(m.paises.map((q) => q.nome)).size).toBe(8);
      for (const q of m.marcos.filter((k) =>
        ['capital', 'cidade', 'vila', 'porto'].includes(k.tipo),
      )) {
        expect(p.terra(q.x, q.y)).toBe(true);
        expect(p.pais(q.x, q.y)).toBeGreaterThan(0);
      }
      for (const l of m.linhas) {
        const f = l.pontos[l.pontos.length - 1];
        expect(p.terra(f.x, f.y)).toBe(false);
        expect(p.terra(l.pontos[0].x, l.pontos[0].y)).toBe(true);
      }
      expect(() => validar(JSON.parse(JSON.stringify(m)))).not.toThrow();
    }
  });
  it('aceita um mundo sem países', () => {
    const { m, p } = gerar({ semente: 4, terra: 0.24, blocos: 4, paises: 0 });
    expect(m.paises).toEqual([]);
    expect(conta(p.p, (v) => v > 0)).toBe(0);
  });
});
describe('arquivo e viagem', () => {
  it('recusa outros mapas com explicação', () => {
    expect(validar(novoMundo())).toEqual(novoMundo());
    expect(() => validar({ andares: [] })).toThrow(/construção/);
    expect(() => validar({ tipo: 'regiao' })).toThrow(/região/);
    expect(() => validar(null)).toThrow();
  });
  it('dias por terra e por mar', () => {
    const m = { km: 6000, kmDia: 30, kmMar: 150 };
    expect(viagem(150, m, 'terra')).toBe('600 km · 20 dias por terra');
    expect(viagem(150, m)).toBe('600 km · 20 dias por terra · 4 dias por mar');
    expect(nomePais()).toMatch(/^[A-Z]/);
  });
});
