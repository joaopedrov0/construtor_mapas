import { expect, test } from 'vitest';
import { montarAndar } from '../src/geometria';
import {
  circulo,
  novoAndar,
  novoProjeto,
  pintar,
  type Andar,
  type Cobertura,
  type Forma,
  type Projeto,
} from '../src/modelo';

const cel = (x0: number, y0: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i): [number, number] => [x0 + (i % w), y0 + Math.floor(i / w)]);
const andar = (rs: [number, number, number, number][], amb = 'a', altura = 3): Andar => ({
  ...rs.reduce((a, r) => pintar(a, cel(...r), amb), novoAndar('x', altura)),
  altura,
});
const proj = (c: Cobertura | undefined, ...andares: Andar[]): Projeto => ({
  ...novoProjeto(),
  cobertura: c,
  ambientes: ['a', 'b'].map((id) => ({ id, nome: id, piso: 'madeira', parede: 'pedra' })),
  andares,
});
const op = { alturaParede: () => Infinity, luz: 1, telhado: true, corte: Infinity };
/** Pontos das faces do telhado que olham para cima; confere também se toda face está virada para a própria normal. */
function telha(p: Projeto, i = 0) {
  const r: number[][][] = [];
  for (const [k, b] of montarAndar(p, i, op)) {
    expect([...b.p, ...b.n, ...b.u].every(Number.isFinite), k).toBe(true);
    for (let t = 0; t < b.i.length; t += 3) {
      const [A, B, C] = [0, 1, 2].map((j) => b.p.slice(b.i[t + j] * 3, b.i[t + j] * 3 + 3)),
        u = B.map((v, j) => v - A[j]),
        v = C.map((w, j) => w - A[j]),
        c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        m = b.i[t] * 3;
      if (Math.hypot(...c) > 1e-6)
        expect(c[0] * b.n[m] + c[1] * b.n[m + 1] + c[2] * b.n[m + 2], k).toBeGreaterThan(0);
      if (k.startsWith('telhado:') && b.n[m + 1] > 0.05) r.push([A, B, C]);
    }
  }
  return r;
}
/** Altura do telhado sobre um ponto, em quadrados. */
function altura(ts: number[][][], x: number, y: number) {
  let h = -1;
  const X = x * 1.5,
    Y = y * 1.5;
  for (const [a, b, c] of ts) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((b[2] - c[2]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[2])) / d,
      v = ((c[2] - a[2]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[2])) / d;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6)
      h = Math.max(h, u * a[1] + v * b[1] + (1 - u - v) * c[1]);
  }
  return h;
}
const tg = (g: number) => Math.tan((g * Math.PI) / 180),
  CASA: [number, number, number, number][] = [[0, 0, 8, 4]],
  L: [number, number, number, number][] = [
    [0, 0, 8, 4],
    [0, 4, 4, 5],
  ];

test('quatro águas: sobe igual dos quatro lados até a cumeeira', () => {
  const t = telha(proj({ forma: 'quatro', angulo: 45 }, andar(CASA))),
    h = (x: number, y: number) => altura(t, x, y),
    b = h(4, 0.01);
  expect(h(4, 2) - b).toBeCloseTo(3, 1);
  expect(h(1, 2) - h(4, 1)).toBeCloseTo(0, 5);
  expect(h(2, 2)).toBeCloseTo(h(6, 2), 5);
  expect(h(4, -0.2)).toBeLessThan(b);
});
test('duas águas: a cumeeira vai de ponta a ponta, e dá para virar', () => {
  const t = telha(proj({ forma: 'duas', angulo: 45 }, andar(CASA)));
  expect(altura(t, 0.1, 2)).toBeCloseTo(altura(t, 4, 2), 5);
  const v = telha(proj({ forma: 'duas', angulo: 45, cruza: true }, andar(CASA)));
  expect(altura(v, 4, 0.1)).toBeCloseTo(altura(v, 4, 2), 5);
  expect(altura(v, 4, 2)).toBeGreaterThan(altura(t, 4, 2) + 2);
});
test.each(['duas', 'quatro', 'cone', 'oriental'] as const)(
  'nenhum buraco em planta em L: %s',
  (forma) => {
    const t = telha(proj({ forma }, andar(L)));
    for (let x = 0.07; x < 8; x += 0.31)
      for (let y = 0.07; y < 9; y += 0.31)
        if (y < 4 || x < 4) expect(altura(t, x, y), `${x},${y}`).toBeGreaterThan(3);
  },
);
test('cômodos vizinhos dividem um telhado só', () => {
  const a = pintar(andar([[0, 0, 4, 4]]), cel(4, 0, 4, 4), 'b'),
    u = telha(proj({ forma: 'quatro' }, { ...a, altura: 3 })),
    i = telha(proj({ forma: 'quatro' }, andar(CASA)));
  for (const [x, y] of [
    [2, 1],
    [4, 2],
    [7, 3],
  ])
    expect(altura(u, x, y)).toBeCloseTo(altura(i, x, y), 5);
});
test('formato próprio do ambiente e varanda sem telhado', () => {
  const a = { ...pintar(andar([[0, 0, 4, 4]]), cel(4, 0, 4, 4), 'b'), altura: 3 },
    p = proj({ forma: 'quatro' }, a),
    q = {
      ...p,
      ambientes: [p.ambientes[0], { ...p.ambientes[1], cobertura: { forma: 'reto' as const } }],
    };
  expect(altura(telha(q), 6, 2)).toBeLessThan(3.3);
  expect(
    altura(telha({ ...p, ambientes: [p.ambientes[0], { ...p.ambientes[1], aberto: true }] }), 6, 2),
  ).toBe(-1);
});
test('sob o andar de cima não há telhado, e em volta ele se encosta na parede', () => {
  const t = telha(
    proj({ forma: 'quatro', angulo: 45 }, andar([[0, 0, 10, 10]]), andar([[2, 2, 6, 6]])),
  );
  expect(altura(t, 5, 5)).toBe(-1);
  expect(altura(t, 1.9, 5)).toBeGreaterThan(altura(t, 0.5, 5) + 0.5);
  expect(altura(t, 1.9, 5)).toBeLessThan(3 + 1.3);
});
test('torre redonda do andar de cima fura o telhado de baixo', () => {
  const f: Forma = {
      id: 'f',
      pontos: circulo({ x: 5, y: 5 }, 1.5),
      fechada: true,
      amb: 'b',
      aberturas: [],
    },
    t = telha(
      proj({ forma: 'quatro' }, andar([[0, 0, 10, 10]]), { ...novoAndar('c'), formas: [f] }),
    );
  expect(altura(t, 5, 5)).toBe(-1);
  expect(altura(t, 2, 5)).toBeGreaterThan(3);
});
test('contornos livres: cone na torre, duas águas na diagonal', () => {
  const f = (pontos: Forma['pontos']): Andar => ({
    ...novoAndar('c', 3),
    formas: [{ id: 'f', pontos, fechada: true, amb: 'a', aberturas: [] }],
  });
  const c = telha(proj({ forma: 'cone', angulo: 60 }, f(circulo({ x: 5, y: 5 }, 2))));
  expect(altura(c, 5, 5) - altura(c, 6, 5)).toBeCloseTo(1.5 * tg(60), 0);
  const d = telha(
    proj(
      { forma: 'duas' },
      f([
        { x: 0, y: 2 },
        { x: 4, y: 0 },
        { x: 6, y: 4 },
        { x: 2, y: 6 },
      ]),
    ),
  );
  for (const [x, y] of [
    [3, 3],
    [1, 2.2],
    [4.5, 3],
  ])
    expect(altura(d, x, y)).toBeGreaterThan(3);
});
test('projeto antigo continua com laje reta', () => {
  const t = telha(proj(undefined, andar(CASA)));
  expect(altura(t, 1, 1)).toBeCloseTo(altura(t, 4, 2), 5);
});
const livre = (pontos: Forma['pontos']): Andar => ({
    ...novoAndar('c', 3),
    formas: [{ id: 'f', pontos, fechada: true, amb: 'a', aberturas: [] }],
  }),
  pt = (...l: number[]) =>
    l.reduce<Forma['pontos']>((r, v, i) => {
      if (i % 2) r[r.length - 1].y = v;
      else r.push({ x: v, y: 0 });
      return r;
    }, []);
const FORMAS: [string, Forma['pontos']][] = [
  ['L', pt(0, 0, 8, 0, 8, 4, 4, 4, 4, 9, 0, 9)],
  ['U', pt(0, 0, 9, 0, 9, 7, 6, 7, 6, 3, 3, 3, 3, 7, 0, 7)],
  ['seta', pt(0, 0, 8, 3, 0, 6, 2.5, 3)],
  [
    'estrela',
    Array.from({ length: 10 }, (_, i) => ({
      x: 5 + (i % 2 ? 2 : 5) * Math.cos((i * Math.PI) / 5),
      y: 5 + (i % 2 ? 2 : 5) * Math.sin((i * Math.PI) / 5),
    })),
  ],
  [
    'lua',
    [
      ...Array.from({ length: 17 }, (_, i) => ({
        x: 5 + 4 * Math.cos(0.6 + i * 0.314),
        y: 5 + 4 * Math.sin(0.6 + i * 0.314),
      })),
      ...Array.from({ length: 9 }, (_, i) => ({
        x: 6.6 + 2.3 * Math.cos(5.2 - i * 0.52),
        y: 5 + 2.3 * Math.sin(5.2 - i * 0.52),
      })),
    ],
  ],
];
const dentroDe = (p: Forma['pontos'], x: number, y: number) => {
  let d = false;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) d = !d;
  });
  return d;
};
test.each(FORMAS)(
  'contorno com reentrâncias: sem buraco, sem salto e com a inclinação certa: %s',
  (_, c) => {
    for (const pontos of [c, [...c].reverse()]) {
      const t = telha(proj({ forma: 'cone', angulo: 45 }, livre(pontos)));
      let saltos = 0,
        n = 0;
      for (let x = 0.11; x < 10; x += 0.23)
        for (let y = 0.13; y < 10; y += 0.23) {
          if (!dentroDe(pontos, x, y)) continue;
          const h = altura(t, x, y),
            borda =
              Math.min(
                ...pontos.map((a, i) => {
                  const b = pontos[(i + 1) % pontos.length],
                    l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2,
                    s = Math.max(
                      0,
                      Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l2),
                    );
                  return Math.hypot(a.x + (b.x - a.x) * s - x, a.y + (b.y - a.y) * s - y);
                }),
              ) * 1.5;
          expect(h, `${x},${y}`).toBeGreaterThan(3);
          expect(h - 3.3, `${x},${y}`).toBeLessThan(borda + 0.35);
          expect(h - 3, `${x},${y}`).toBeGreaterThan(borda * 0.55);
          n++;
          if (dentroDe(pontos, x + 0.02, y) && Math.abs(altura(t, x + 0.02, y) - h) > 0.06)
            saltos++;
        }
      expect(n).toBeGreaterThan(80);
      expect(saltos / n).toBeLessThan(0.005);
    }
  },
);
test('contorno em L livre fica igual ao mesmo L feito na malha', () => {
  const a = telha(proj({ forma: 'quatro', angulo: 40 }, livre(FORMAS[0][1]))),
    b = telha(proj({ forma: 'quatro', angulo: 40 }, andar(L)));
  for (const [x, y] of [
    [1, 1],
    [6, 2],
    [2, 2],
    [2, 7],
    [3.5, 3.5],
    [1, 8],
  ])
    expect(altura(a, x, y)).toBeCloseTo(altura(b, x, y), 1);
});
test('todo cômodo coberto tem forro, menos a varanda', () => {
  const forro = (p: Projeto) => {
    let s = 0;
    for (const [k, b] of montarAndar(p, 0, op))
      if (/^obj:.*madeira/.test(k))
        for (let t = 0; t < b.i.length; t += 3)
          if (b.n[b.i[t] * 3 + 1] < -0.9) {
            const [A, B, C] = [0, 1, 2].map((j) => b.p.slice(b.i[t + j] * 3, b.i[t + j] * 3 + 3));
            s += Math.abs((B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0])) / 2 / 2.25;
          }
    return s;
  };
  for (const forma of ['reto', 'duas', 'cone'] as const) {
    expect(forro(proj({ forma }, andar(CASA)))).toBeCloseTo(32);
    expect(forro(proj({ forma }, livre(FORMAS[0][1])))).toBeCloseTo(52);
  }
  const p = proj({ forma: 'duas' }, andar(CASA));
  expect(forro({ ...p, ambientes: p.ambientes.map((a) => ({ ...a, aberto: true })) })).toBe(0);
});
test('oriental: curvo, com os cantos erguidos e uma aba entre os andares', () => {
  const t = telha(proj({ forma: 'oriental' }, andar(CASA))),
    h = (x: number, y: number) => altura(t, x, y);
  expect(h(4, 1.9) - h(4, 1.4)).toBeGreaterThan((h(4, 0.5) - h(4, 0.02)) * 1.6);
  expect(h(-0.4, -0.4)).toBeGreaterThan(h(4, -0.4) + 0.2);
  const alto = proj({ forma: 'oriental' }, andar(CASA), andar(CASA)),
    a = telha(alto);
  expect(altura(a, 4, 2)).toBe(-1);
  expect(altura(a, 4, -0.4)).toBeGreaterThan(2.8);
  expect(altura(telha({ ...alto, cobertura: { forma: 'quatro' } }), 4, -0.4)).toBe(-1);
  expect(altura(telha(alto, 1), 4, 2)).toBeGreaterThan(7);
  const o = telha(
    proj(
      { forma: 'oriental' },
      {
        ...novoAndar('c', 3),
        formas: [
          {
            id: 'f',
            pontos: circulo({ x: 5, y: 5 }, 3).filter(
              (_, i, l) => i % Math.round(l.length / 8) === 0,
            ),
            fechada: true,
            amb: 'a',
            aberturas: [],
          },
        ],
      },
    ),
  );
  expect(altura(o, 5, 5)).toBeGreaterThan(altura(o, 6.5, 5) + 1);
  expect(altura(o, 7.2, 5)).toBeGreaterThan(3);
});
test('reto: a borda do cômodo livre não atravessa o piso do terraço de cima', () => {
  const forma = (id: string, ...pontos: [number, number][]): Forma => ({
      id,
      pontos: pontos.map(([x, y]) => ({ x, y })),
      fechada: true,
      amb: 'a',
      aberturas: [],
    }),
    // a borda x = 8 vai de y = 4 a y = 14, e o terraço só cobre até y = 8
    baixo = { ...novoAndar('b', 3), formas: [forma('f', [0, 4], [8, 4], [8, 14], [5, 14])] },
    cima = { ...novoAndar('c', 3), formas: [forma('t', [2, 1], [12, 1], [12, 8], [2, 8])] },
    t = telha(proj({ forma: 'reto' }, baixo, cima));
  for (const x of [7.9, 8, 8.1])
    for (const y of [4.5, 6, 7.8]) expect(altura(t, x, y), `${x},${y}`).toBeLessThan(3.03);
  expect(altura(t, 8.05, 11)).toBeGreaterThan(3.05);
  expect(altura(telha(proj({ forma: 'reto' }, baixo)), 8.05, 6)).toBeGreaterThan(3.05);
});
