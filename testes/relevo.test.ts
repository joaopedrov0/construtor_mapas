import { expect, test } from 'vitest';
import { pontoNaPonte } from '../src/caminhos';
import { montarAndar } from '../src/geometria';
import {
  ambienteEm,
  nivelEm,
  novoAndar,
  novoProjeto,
  pintar,
  validar,
  type Andar,
  type Caminho,
  type Objeto,
} from '../src/modelo';
import { apoio } from '../src/objetos';
import {
  alturaRelevo,
  areaRelevo,
  campo,
  malhaRelevo,
  Pincelada,
  vazio,
  type Pincel,
} from '../src/relevo';

const P = (d: Partial<Pincel> = {}): Pincel => ({
    altura: 3,
    tamanho: 4,
    encosta: 2,
    modo: 'altura',
    ...d,
  }),
  risca = (r: Record<string, number>, x: number, y: number, d?: Partial<Pincel>) =>
    new Pincelada(r, P(d)).passar({ x, y }, { x, y });
const ob = (tipo: string, x: number, y: number): Objeto => ({
    id: tipo + x,
    tipo,
    x,
    y,
    giro: 0,
    escala: 1,
  }),
  com = (relevo: Record<string, number>, d: Partial<Andar> = {}): Andar => ({
    ...novoAndar('t'),
    relevo,
    ...d,
  });
test('pincelada chega à altura no meio e some fora da encosta', () => {
  const a = com(risca({}, 10, 10));
  expect(nivelEm(a, 10, 10)).toBeCloseTo(3);
  expect(nivelEm(a, 10, 16)).toBe(0);
  const m = nivelEm(a, 10, 13);
  expect(m).toBeGreaterThan(0.3);
  expect(m).toBeLessThan(2.7);
});
test('passar duas vezes na mesma pincelada não acumula; aplainar limpa tudo', () => {
  const p = new Pincelada({}, P());
  p.passar({ x: 5, y: 5 }, { x: 5, y: 5 });
  const um = { ...p.r };
  p.passar({ x: 5, y: 5 }, { x: 5, y: 5 });
  expect(p.r).toEqual(um);
  expect(vazio(risca(um, 5, 5, { altura: 0, tamanho: 14, encosta: 0.5 }))).toBe(true);
});
test('suavizar diminui o degrau', () => {
  const r = risca({}, 5, 5, { encosta: 0.5 }),
    passo = (q: Record<string, number>) => {
      const a = com(q);
      let m = 0;
      for (let x = 5; x < 9; x += 0.5)
        m = Math.max(m, Math.abs(nivelEm(a, x, 5) - nivelEm(a, x + 0.5, 5)));
      return m;
    },
    p = new Pincelada(r, P({ modo: 'suavizar', tamanho: 10 }));
  for (let i = 0; i < 5; i++) p.passar({ x: 5, y: 5 }, { x: 5, y: 5 });
  expect(passo(p.r)).toBeLessThan(passo(r) * 0.7);
});
test('com o terreno aplainado, a construção continua plana, por dentro e na parede', () => {
  const p = novoProjeto();
  let a = pintar(
    com(risca({}, 3, 3, { tamanho: 14 }), { sustento: 'aplainar' }),
    [
      [2, 2],
      [3, 2],
      [2, 3],
      [3, 3],
    ],
    's',
  );
  p.ambientes = [{ id: 's', nome: 's', piso: 'madeira', parede: 'pedra' }];
  for (const [x, y] of [
    [2.5, 2.5],
    [1.99, 3],
    [3, 1.99],
    [4.01, 4.01],
  ])
    expect(nivelEm(a, x, y)).toBeCloseTo(3);
  expect(ambienteEm(a, 2.5, 2.5)).toBe('s');
  expect(nivelEm(a, 6, 3)).toBeGreaterThan(2.5);
  const y = (q: Andar) =>
    [
      ...montarAndar({ ...p, andares: [q] }, 0, {
        alturaParede: () => Infinity,
        luz: 1,
        telhado: false,
        corte: Infinity,
      }).values(),
    ].reduce((s, b) => s + b.p.length, 0);
  expect(y(a)).toBe(y({ ...a, relevo: undefined }));
});
test('a malha passa pelas mesmas alturas das regras e fica virada para cima', () => {
  const a = com(risca(risca({}, 4, 4), 7, 5, { altura: -4, encosta: 1 })),
    c = campo(a)!,
    m = malhaRelevo(c, 300, 4);
  expect([...m.p, ...m.n, ...m.u].every(Number.isFinite)).toBe(true);
  for (let t = 0; t < m.i.length; t += 3) {
    const [q, r, s] = [0, 1, 2].map((k) =>
      Array.from(m.p.subarray(m.i[t + k] * 3, m.i[t + k] * 3 + 3)),
    );
    expect((r[2] - q[2]) * (s[0] - q[0]) - (r[0] - q[0]) * (s[2] - q[2])).toBeGreaterThan(0);
    if (t % 21 === 0) {
      const g = [0, 1, 2].map((k) => (q[k] + r[k] + s[k]) / 3);
      expect(alturaRelevo(a, g[0] / 1.5, g[2] / 1.5)).toBeCloseTo(g[1], 3);
    }
  }
  const ar = areaRelevo(a)!;
  expect(ar.w).toBeGreaterThan(6);
});
test('árvore, móvel e livro acompanham o morro', () => {
  const a = com(risca({}, 10, 10));
  expect(apoio(a, ob('arvore', 10, 10))).toBeCloseTo(3);
  a.objetos = [ob('mesa', 10, 10)];
  expect(apoio(a, ob('prato', 10, 10))).toBeCloseTo(3.78);
  const enc = ob('arvore', 10, 13);
  expect(apoio(a, enc)).toBeLessThanOrEqual(nivelEm(a, 10, 13));
});
const ponte = (mat: string, d: Partial<Caminho> = {}): Caminho => ({
  id: mat,
  mat,
  largura: 2,
  pontos: [
    { x: 0, y: 5 },
    { x: 6, y: 5 },
  ],
  ...d,
});
test.each(['ponte_madeira', 'ponte_pedra'])(
  'objetos ficam em cima da %s, e só em cima dela',
  (mat) => {
    const a = novoAndar('t'),
      c = [ponte(mat)],
      h = pontoNaPonte(c, a, 3, 5)!;
    expect(h).toBeGreaterThan(0.6);
    expect(apoio(a, ob('bau', 3, 5), c)).toBeCloseTo(h);
    expect(apoio(a, ob('bau', 3, 5))).toBe(0);
    for (const [x, y] of [
      [3, 6.2],
      [-0.5, 5],
      [6.5, 5],
    ])
      expect(pontoNaPonte(c, a, x, y)).toBeUndefined();
    expect(pontoNaPonte(c, a, 0.2, 5)!).toBeLessThan(h);
    a.objetos = [ob('mesa', 3, 5)];
    expect(apoio(a, ob('prato', 3, 5), c)).toBeCloseTo(h + 0.78, 1);
  },
);
test('ponte em curva não tem buraco no meio', () => {
  const c = [
      ponte('ponte_madeira', {
        pontos: [
          { x: 0, y: 0 },
          { x: 3, y: 1 },
          { x: 5, y: 4 },
        ],
      }),
    ],
    a = novoAndar('t');
  expect(pontoNaPonte(c, a, 3, 1)).toBeGreaterThan(0.4);
});
test('ponte liga margens altas por cima da vala', () => {
  let r = risca({}, 5, 5, { altura: 4, tamanho: 16, encosta: 2 });
  r = new Pincelada(r, P({ altura: -2, tamanho: 2, encosta: 0.5 })).passar(
    { x: 5, y: -2 },
    { x: 5, y: 12 },
  );
  const a = com(r),
    c = [
      ponte('ponte_pedra', {
        pontos: [
          { x: 1.5, y: 5 },
          { x: 8.5, y: 5 },
        ],
      }),
    ];
  expect(nivelEm(a, 5, 5)).toBeLessThan(-1.5);
  expect(pontoNaPonte(c, a, 5, 5)).toBeGreaterThan(4);
});
test('cerca do lado de fora sobe com o terreno, também abaixo de zero', () => {
  for (const altura of [6, -4]) {
    const p = novoProjeto(),
      a = com(risca({}, 5, 5, { altura, tamanho: 10 }));
    a.arestas = { 'h,5,5': 'baixa' };
    p.andares = [a];
    const ys = [
      ...montarAndar(p, 0, {
        alturaParede: () => Infinity,
        luz: 1,
        telhado: false,
        corte: Infinity,
      }).values(),
    ].flatMap((b) => b.p.filter((_, i) => i % 3 === 1));
    expect(Math.max(...ys)).toBeCloseTo(altura + 1.02, 1);
    expect(Math.min(...ys)).toBeLessThanOrEqual(altura + 0.1);
  }
});
test('salvar e abrir mantém o relevo', () => {
  const p = novoProjeto();
  p.andares[0].relevo = risca({}, 2, 2);
  expect(validar(JSON.parse(JSON.stringify(p))).andares[0].relevo).toEqual(p.andares[0].relevo);
});
