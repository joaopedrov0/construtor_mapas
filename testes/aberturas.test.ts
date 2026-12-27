import { describe, expect, it } from 'vitest';
import { converter } from '../src/estilos';
import { torre } from '../src/exemplo';
import { montarAndar, type Baldes } from '../src/geometria';
import {
  mudarAresta,
  novoProjeto,
  pintar,
  celulasRet,
  QUADRADO as Q,
  type Projeto,
} from '../src/modelo';
const op = (h = Infinity) => ({ alturaParede: () => h, luz: 1, telhado: false, corte: h }),
  alto = (B: Baldes) =>
    Math.max(...[...B.values()].flatMap((b) => b.p.filter((_, i) => i % 3 === 1))),
  tri = (B: Baldes) => [...B.values()].reduce((n, b) => n + b.i.length / 3, 0);
const sala = (altura: number, f: 'porta' | 'janela'): Projeto => {
  const p = novoProjeto();
  p.ambientes = [{ id: 'a', nome: 'A', piso: 'realista/lajes', parede: 'realista/castelo' }];
  p.andares[0] = mudarAresta(
    pintar({ ...p.andares[0], altura }, celulasRet({ x: 0, y: 0, w: 3, h: 3 }), 'a'),
    'h,1,0',
    f,
  );
  return p;
};

describe('portas e janelas realistas', () => {
  it('cabem em qualquer altura de andar e de corte, sem números inválidos', () => {
    for (const f of ['porta', 'janela'] as const)
      for (const H of [2, 2.4, 3, 6])
        for (const c of [0.35, 1.25, Infinity]) {
          const B = montarAndar(sala(H, f), 0, op(c));
          for (const b of B.values()) {
            expect(
              b.p.every(Number.isFinite) &&
                b.n.every(Number.isFinite) &&
                b.u.every(Number.isFinite),
            ).toBe(true);
            expect(b.i.every((i) => i < b.p.length / 3)).toBe(true);
            expect((b.p.length / 3) * 2).toBe(b.u.length);
          }
          expect(alto(B)).toBeLessThanOrEqual(Math.min(H, c) + 0.021);
        }
  });
  it('ficam dentro do quadrado delas', () => {
    for (const f of ['porta', 'janela'] as const) {
      const b = montarAndar(sala(3, f), 0, op()).get('obj:realista/cantaria')!;
      for (let i = 0; i < b.p.length; i += 3) {
        expect(b.p[i]).toBeGreaterThan(Q);
        expect(b.p[i]).toBeLessThan(2 * Q);
        expect(Math.abs(b.p[i + 2])).toBeLessThan(0.25);
      }
    }
  });
  it('faces apontam para o lado da normal', () => {
    for (const f of ['porta', 'janela'] as const)
      for (const b of montarAndar(sala(3, f), 0, op()).values())
        for (let i = 0; i < b.i.length; i += 3) {
          const [A, C, D] = [0, 1, 2].map((k) => b.p.slice(b.i[i + k] * 3, b.i[i + k] * 3 + 3)),
            u = C.map((v, k) => v - A[k]),
            v = D.map((q, k) => q - A[k]),
            n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            N = b.n.slice(b.i[i] * 3, b.i[i] * 3 + 3);
          if (Math.hypot(...n) > 1e-7)
            expect(n[0] * N[0] + n[1] * N[1] + n[2] * N[2]).toBeGreaterThan(0);
        }
  });
  it('o estilizado continua com as aberturas simples', () => {
    const a = torre(),
      B = montarAndar(a, 0, op());
    expect(B.has('porta')).toBe(true);
    expect([...B.keys()].some((k) => k.includes('cantaria'))).toBe(false);
    expect(tri(montarAndar(converter(a, 'realista'), 0, op()))).toBeLessThan(40000);
  });
});
