import { describe, expect, it } from 'vitest';
import {
  ate,
  comprimento,
  novaRegiao,
  sortearNome,
  suave,
  tracado,
  validar,
  viagem,
} from '../src/regiao/modelo';
import { guardar, ler, N, Terreno, TUDO, type Operacao } from '../src/regiao/terreno';
import { unir } from '../src/mapa/gestos';
import { exemplo } from '../src/regiao/exemplo';
const traco = (t: Terreno, op: Operacao, x: number, y: number, vezes = 1, raio = 8, forca = 1) => {
  const antes = t.h.slice();
  let a = null;
  for (let i = 0; i < vezes; i++)
    a = unir(a, t.pintar({ op, raio, altura: 3000, forca }, x, y, 100, antes));
  return a!;
};
describe('terreno', () => {
  it('terra surge do mar e o mar volta a cobrir', () => {
    const t = new Terreno(60, 'mar');
    expect(t.em(30, 30)).toBeLessThan(0);
    traco(t, 'terra', 30, 30);
    expect(t.em(30, 30)).toBeGreaterThan(0);
    expect(t.em(50, 50)).toBeLessThan(0);
    traco(t, 'mar', 30, 30);
    expect(t.em(30, 30)).toBeLessThan(0);
  });
  it('montanha sobe, e repassar no mesmo traço não empilha', () => {
    const a = new Terreno(60),
      b = new Terreno(60);
    traco(a, 'montanhas', 30, 30);
    traco(b, 'montanhas', 30, 30, 25);
    expect(a.h.reduce((x, y) => Math.max(x, y))).toBeGreaterThan(1200);
    expect(b.h).toEqual(a.h);
  });
  it('a beira do pincel não vira degrau', () => {
    const t = new Terreno(60),
      antes = t.h.slice();
    traco(t, 'montanhas', 30, 30, 10);
    let m = 0;
    for (let g = 0; g < 360; g += 5) {
      const x = 30 + Math.cos(g) * 7.9,
        y = 30 + Math.sin(g) * 7.9,
        i = Math.round((y / 60) * 512) * N + Math.round((x / 60) * 512);
      m = Math.max(m, Math.abs(t.h[i] - antes[i]));
    }
    expect(m).toBeLessThan(60);
  });
  it('um clima toma o lugar do outro; planície limpa', () => {
    const t = new Terreno(60);
    traco(t, 'deserto', 30, 30);
    expect(t.clima('deserto', 30, 30)).toBeGreaterThan(0.9);
    traco(t, 'neve', 30, 30);
    expect(t.clima('neve', 30, 30)).toBeGreaterThan(0.9);
    expect(t.clima('deserto', 30, 30)).toBeLessThan(0.1);
    traco(t, 'floresta', 30, 30);
    expect(t.clima('neve', 30, 30)).toBeGreaterThan(0.9);
    traco(t, 'planicie', 30, 30);
    expect(t.clima('neve', 30, 30) + t.clima('floresta', 30, 30)).toBeLessThan(0.1);
  });
  it('lago é plano', () => {
    const t = new Terreno(60);
    traco(t, 'montanhas', 30, 30);
    traco(t, 'lago', 30, 30, 1, 5);
    for (const [x, y] of [
      [30, 30],
      [31, 30],
      [30, 28.6],
    ])
      expect(t.em(x, y)).toBeCloseTo(100, 0);
  });
  it('pinta na borda e fora do mapa sem quebrar', () => {
    const t = new Terreno(30);
    for (const op of ['montanhas', 'suavizar', 'floresta', 'mar'] as Operacao[])
      for (const [x, y] of [
        [0, 0],
        [30, 30],
        [-3, 12],
      ])
        traco(t, op, x, y, 1, 5);
    expect(t.h.every(Number.isFinite)).toBe(true);
  });
  it('recorte e reposição desfazem exatamente', () => {
    const t = new Terreno(60),
      c = t.copia(),
      a = traco(t, 'montanhas', 12, 40);
    const depois = t.recorte(a);
    t.repor(a, t.recorte(a, c));
    expect(t.h).toEqual(c.h);
    t.repor(a, depois);
    expect(t.h).not.toEqual(c.h);
  });
  it('arquivo guarda e devolve o terreno', async () => {
    const { t } = exemplo(),
      g = await guardar(t.copia()),
      c = await ler(JSON.parse(JSON.stringify(g)));
    let m = 0;
    for (let i = 0; i < c.h.length; i++) m = Math.max(m, Math.abs(c.h[i] - t.h[i]));
    expect(m).toBeLessThan(0.13);
    for (const k of ['a', 'b'] as const) {
      expect(c[k].length).toBe(t[k].length);
      expect(c[k].every((v, i) => v === t[k][i])).toBe(true);
    }
    expect(g.alturas.length + g.climas.length).toBeLessThan(1.2e6);
    await expect(ler({ ...g, n: 9 })).rejects.toThrow();
    expect(TUDO.x1).toBe(N - 1);
  });
});
describe('linhas e viagem', () => {
  const p = [
    { x: 0, y: 0 },
    { x: 10, y: 4 },
    { x: 20, y: 0 },
  ];
  it('a curva passa pelos pontos', () => {
    for (const q of p) expect(ate(q, suave(p))).toBeLessThan(1e-6);
    expect(comprimento(suave(p))).toBeGreaterThan(21.5);
  });
  it('o rio serpenteia, mas começa e termina no lugar', () => {
    const l = tracado({ tipo: 'rio', pontos: p });
    expect(Math.hypot(l[0].x, l[0].y)).toBeLessThan(1e-6);
    expect(ate(p[2], l)).toBeLessThan(1e-6);
    expect(comprimento(l)).toBeGreaterThan(comprimento(suave(p)));
  });
  it('dias de viagem', () => {
    expect(viagem(60, 30)).toBe('60 km · 2 dias');
    expect(viagem(30, 30)).toBe('30 km · 1 dia');
    expect(viagem(45, 30)).toBe('45 km · 1,5 dia');
  });
});
describe('arquivo', () => {
  it('aceita região e recusa construção', () => {
    const r = novaRegiao(120);
    expect(validar(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(() => validar({ andares: [] })).toThrow(/construção/);
    expect(() => validar({})).toThrow();
    expect(() => validar(null)).toThrow();
  });
  it('nomes sorteados não se repetem à toa', () => {
    const u: string[] = [];
    for (let i = 0; i < 12; i++) u.push(sortearNome('vila', u));
    expect(new Set(u).size).toBe(12);
    expect(sortearNome('area')).not.toMatch(/undefined/);
  });
});
