import { expect, test } from 'vitest';
import { montarAndar } from '../src/geometria';
import { barreiras, enxerga, sols } from '../src/luzes';
import {
  celulasRet,
  mudarAresta,
  novoAndar,
  novoProjeto,
  pintar,
  SOL,
  type Captura,
  type Modelo,
} from '../src/modelo';
import { mudarForma, trechos } from '../src/paredes';
import { rastro } from '../src/aberturas';
import { gerarUvtt } from '../src/uvtt';
const sala = (altura = 3) =>
    pintar(novoAndar('t', altura), celulasRet({ x: 0, y: 0, w: 6, h: 6 }), 'a'),
  por = (m: Modelo, f: 'porta' | 'janela' = 'porta', k = 'h,3,0', a = sala()) =>
    mudarAresta(a, k, f, m),
  cap = (): Captura => ({
    id: 'c',
    nome: 'c',
    andar: 't',
    x: -1,
    y: -1,
    w: 8,
    h: 8,
    pxPorQuadrado: 70,
    grade: false,
    sombraOcultos: true,
  });
const D: Modelo = { tipo: 'dupla' };

test('mesmo modelo desfaz, outro modelo troca', () => {
  const a = por({ aberta: true });
  expect(a.modelos).toEqual({ 'h,3,0': { aberta: true } });
  const b = por(D, 'porta', 'h,3,0', a);
  expect(b.arestas).toEqual(a.arestas);
  expect(b.modelos).toEqual({ 'h,3,0': D });
  const c = por(D, 'porta', 'h,3,0', b);
  expect(c.arestas).toEqual({});
  expect(c.modelos).toEqual({});
});
test('parede que some leva o modelo junto', () => {
  const a = pintar(por(D), celulasRet({ x: 0, y: -2, w: 6, h: 2 }), 'a');
  expect(a.modelos).toEqual({});
});
test('duplas vizinhas viram um portão, e mexer em uma muda as duas', () => {
  for (const [k1, k2] of [
    ['h,2,0', 'h,3,0'],
    ['v,0,2', 'v,0,3'],
  ]) {
    const a = por(D, 'porta', k2, por(D, 'porta', k1)),
      p = trechos(a).filter((t) => t.tipo === 'porta');
    expect(p).toHaveLength(1);
    expect(Math.hypot(p[0].q.x - p[0].p.x, p[0].q.y - p[0].p.y)).toBe(2);
    expect(trechos(a).reduce((s, t) => s + Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y), 0)).toBe(24);
    const b = por({ ...D, aberta: true }, 'porta', k2, a);
    expect(b.modelos![k1]).toEqual({ tipo: 'dupla', aberta: true });
    expect(trechos(b).filter((t) => t.tipo === 'porta')).toHaveLength(1);
  }
  const tres = ['h,1,0', 'h,2,0', 'h,3,0'].reduce((a, k) => por(D, 'porta', k, a), sala());
  expect(trechos(tres).filter((t) => t.tipo === 'porta')).toHaveLength(2);
});
test('luz e visão: fechada tapa, aberta e grade deixam, seteira só pela fresta', () => {
  const ve = (m: Modelo, f: 'porta' | 'janela', x0: number, x1: number) =>
    enxerga({ x: x0, y: 3 }, { x: x1, y: -2 }, barreiras(por(m, f)));
  expect(ve({}, 'porta', 3.5, 3.5)).toBe(false);
  expect(ve(D, 'porta', 3.5, 3.5)).toBe(false);
  expect(ve({ aberta: true }, 'porta', 3.5, 3.5)).toBe(true);
  expect(ve({ tipo: 'grade' }, 'porta', 3.5, 3.5)).toBe(true);
  expect(ve({ tipo: 'seteira' }, 'janela', 3.5, 3.5)).toBe(true);
  expect(ve({ tipo: 'seteira' }, 'janela', 3.2, 3.2)).toBe(false);
  const portao = por(D, 'porta', 'h,3,0', por(D, 'porta', 'h,2,0'));
  for (const x of [2.5, 3.5])
    expect(enxerga({ x, y: 3 }, { x, y: -2 }, barreiras(portao))).toBe(false);
});
test('sol entra rente ao chão pela porta aberta', () => {
  const s = { ...SOL, azimute: 0, elevacao: 45 };
  expect(sols(por({}), s)).toEqual([]);
  const r = sols(por({ aberta: true }), s);
  expect(r).toHaveLength(10);
  expect(Math.min(...r.flat().map((p) => p.y))).toBeCloseTo(0);
});
test('uvtt: fechada, aberta e fresta', () => {
  const u = (m: Modelo, f: 'porta' | 'janela' = 'porta') => gerarUvtt(por(m, f), cap(), '');
  expect(u({}).portals[0].closed).toBe(true);
  expect(u({ aberta: true }).portals[0].closed).toBe(false);
  expect(u({ tipo: 'grade' }).portals[0].closed).toBe(false);
  const s = u({ tipo: 'seteira' }, 'janela'),
    [a, b] = s.portals[0].bounds;
  expect(Math.abs(b.x - a.x)).toBeCloseTo(0.2);
  expect(s.line_of_sight.length).toBe(u({}, 'janela').line_of_sight.length + 2);
});
test('parede livre também aceita variações', () => {
  const a = {
      ...novoAndar('t'),
      formas: [
        {
          id: 'f',
          pontos: [
            { x: 0, y: 0 },
            { x: 4, y: 4 },
          ],
          fechada: false,
          aberturas: [],
        },
      ],
    },
    b = mudarForma(a, 'f', 2, 'porta', { aberta: true });
  expect(rastro(trechos(b).find((t) => t.tipo === 'porta')!)).toHaveLength(1);
  expect(mudarForma(b, 'f', 2, 'porta', { aberta: true }).formas[0].aberturas).toEqual([]);
  expect(mudarForma(b, 'f', 2, 'porta', {}).formas[0].aberturas).toEqual([{ s: 2, tipo: 'porta' }]);
});
test('porta externa abre para dentro, e o giro inverte', () => {
  for (const [k, dentro] of [
    ['h,3,0', (q: { x: number; y: number }) => q.y > 0],
    ['h,3,6', (q) => q.y < 6],
    ['v,0,3', (q) => q.x > 0],
    ['v,6,3', (q) => q.x < 6],
  ] as [string, (q: { x: number; y: number }) => boolean][])
    for (const giro of [0, 1, 2, 3]) {
      const [[, q]] = rastro(
        trechos(por({ aberta: true, giro }, 'porta', k)).find((t) => t.tipo === 'porta')!,
      );
      expect(dentro(q)).toBe(giro < 2);
    }
});
test('geometria válida em todas as alturas, cortes e estilos', () => {
  const casos: [Modelo, 'porta' | 'janela'][] = [
    [{ aberta: true }, 'porta'],
    [{ aberta: true, giro: 3 }, 'porta'],
    [D, 'porta'],
    [{ ...D, aberta: true }, 'porta'],
    [{ tipo: 'grade' }, 'porta'],
    [{ tipo: 'grade', aberta: true }, 'porta'],
    [{ tipo: 'seteira' }, 'janela'],
    [{ tipo: 'grade' }, 'janela'],
  ];
  for (const estilo of ['realista', 'estilizado'] as const)
    for (const [m, f] of casos)
      for (const H of [2, 3, 5])
        for (const c of [0.35, 1.25, Infinity]) {
          const p = {
              ...novoProjeto(),
              estilo,
              andares: [
                por(m, f, 'h,3,0', m.tipo === 'dupla' ? por(m, f, 'h,2,0', sala(H)) : sala(H)),
              ],
            },
            B = montarAndar(p, 0, { alturaParede: () => c, luz: 1, telhado: false, corte: c });
          for (const b of B.values()) {
            expect(b.p.every(Number.isFinite) && b.n.every(Number.isFinite)).toBe(true);
            let y = 0;
            for (let i = 1; i < b.p.length; i += 3) y = Math.max(y, b.p[i]);
            expect(y, JSON.stringify([estilo, m, f, H, c])).toBeLessThanOrEqual(
              Math.min(H, c) + 0.021,
            );
            for (let i = 0; i < b.i.length; i += 3) {
              const v = [0, 1, 2].map((k) => b.p.slice(b.i[i + k] * 3, b.i[i + k] * 3 + 3)),
                s = v[1].map((q, k) => q - v[0][k]),
                t = v[2].map((q, k) => q - v[0][k]),
                n = b.n.slice(b.i[i] * 3, b.i[i] * 3 + 3),
                z =
                  (s[1] * t[2] - s[2] * t[1]) * n[0] +
                  (s[2] * t[0] - s[0] * t[2]) * n[1] +
                  (s[0] * t[1] - s[1] * t[0]) * n[2];
              if (z < -1e-7)
                throw new Error('face virada: ' + JSON.stringify([estilo, m, f, H, c]));
            }
          }
        }
});
