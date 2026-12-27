import { expect, test } from 'vitest';
import { camadas, ligarPontes, perfil, pontoNaPonte } from '../src/caminhos';
import { pontear } from '../src/cidade/casario';
import { validar, novaCidade, traco, type Via } from '../src/cidade/modelo';
import { nivelar, sobras, type Pista } from '../src/cruzar';
import { mascaraDe } from '../src/efeitos';
import { Balde } from '../src/geometria';
import { novoAndar, novoProjeto, pintar, type Caminho } from '../src/modelo';
import { montarPonte } from '../src/pontes';
import { vincular } from '../src/relevo';

const c = (id: string, mat: string, ...q: [number, number][]): Caminho => ({
  id,
  mat,
  largura: 2,
  pontos: q.map(([x, y]) => ({ x, y })),
});
const monta = (q: Caminho) => {
  const B = new Map<string, Balde>(),
    a = novoAndar('t');
  montarPonte(
    q,
    (m) => {
      let b = B.get(m);
      if (!b) B.set(m, (b = new Balde()));
      return b;
    },
    true,
    1,
    a,
  );
  return [...B.values()];
};
/** Vértices acima do tabuleiro dentro de um quadro no meio do cruzamento, em metros. */
const mureta = (q: Caminho, x: number, y: number, r: number, h: number) =>
  monta(q).reduce((n, b) => {
    for (let i = 0; i < b.p.length; i += 3)
      if (Math.abs(b.p[i] - x) < r && Math.abs(b.p[i + 2] - y) < r && b.p[i + 1] > h + 0.3) n++;
    return n;
  }, 0);

test('sobra da mureta: some só o trecho fechado', () => {
  expect(sobras(() => false)).toEqual([[0, 1]]);
  expect(sobras(() => true)).toEqual([]);
  const r = sobras((u) => u > 0.3 && u < 0.6);
  expect(r.length).toBe(2);
  expect(r[0][1]).toBeCloseTo(0.3, 1);
  expect(r[1][0]).toBeCloseTo(0.6, 1);
});
test('pista que cruza outra passa na altura dela e volta às próprias pontas', () => {
  const l = (f: (i: number) => { x: number; y: number }, z: number): Pista => ({
      p: Array.from({ length: 41 }, (_, i) => f(i)),
      z: Array(41).fill(z),
      w: 1,
    }),
    a = l((i) => ({ x: i - 20, y: 0.01 }), 1),
    z = nivelar(a, [l((i) => ({ x: 0.01, y: i - 20 }), 2)], 3);
  expect(z[20]).toBeCloseTo(2, 5);
  expect([z[0], z[40]]).toEqual([1, 1]);
  expect(Math.max(...z.slice(1).map((v, i) => Math.abs(v - z[i])))).toBeLessThan(0.12);
  expect(nivelar(a, [l((i) => ({ x: 0.01, y: i - 20 }), 9)], 3)).toBe(a.z);
});
test.each(['ponte_madeira', 'ponte_pedra'])(
  '%s: no cruzamento as duas ficam na mesma altura e sem mureta no meio',
  (mat) => {
    const a = c('a', mat, [0, 4], [12, 4]),
      b = c('b', mat, [6, 0], [6, 8]),
      an = novoAndar('t');
    ligarPontes([a, b]);
    const ha = perfil(a, an).y(0.5),
      hb = perfil(b, an).y(0.5);
    expect(hb).toBeCloseTo(ha, 2);
    expect(mureta(a, 9, 6, 1.3, ha)).toBe(0);
    expect(mureta(b, 9, 6, 1.3, ha)).toBe(0);
    expect(mureta(a, 9, 6, 2.6, ha)).toBeGreaterThan(0);
    ligarPontes([a]);
    expect(mureta(a, 9, 6, 1.65, ha)).toBeGreaterThan(0);
  },
);
test('no cruzamento de duas pontes de madeira não falta tábua, mesmo com outras pontes no mapa', () => {
  const l = [
    c('z', 'ponte_pedra', [40, 0], [40, 9]),
    c('a', 'ponte_madeira', [0, 4], [12, 4]),
    c('b', 'ponte_madeira', [6, 0], [6, 8]),
  ];
  ligarPontes(l);
  const em = (q: Caminho) => {
    const h = perfil(q, novoAndar('t')).y(0.5);
    return monta(q).reduce((n, b) => {
      for (let i = 0; i < b.p.length; i += 3)
        if (Math.abs(b.p[i] - 9) < 0.8 && Math.abs(b.p[i + 1] - h) < 0.1) n++;
      return n;
    }, 0);
  };
  expect(em(l[1])).toBeGreaterThan(20);
});
test('ponta que encosta no meio de outra ponte sobe até ela, mesmo traçada antes', () => {
  const a = c('a', 'ponte_pedra', [6, 4], [6, 10]),
    b = c('b', 'ponte_pedra', [0, 4], [12, 4]),
    an = novoAndar('t');
  ligarPontes([a, b]);
  expect(perfil(a, an).y(0)).toBeCloseTo(perfil(b, an).y(0.5), 1);
  expect(perfil(a, an).pousa).toEqual([true, false]);
  expect(pontoNaPonte([a], an, 6, 4.5)!).toBeGreaterThan(0.9);
});
test('pontes que se encostam uma na outra em roda não travam', () => {
  const l = [
    c('a', 'ponte_pedra', [0, 0], [8, 0]),
    c('b', 'ponte_pedra', [6, 0], [6, 8]),
    c('d', 'ponte_pedra', [6, 6], [2, 0]),
  ];
  ligarPontes(l);
  for (const q of l) expect(Number.isFinite(perfil(q, novoAndar('t')).y(0.5))).toBe(true);
});
test('caminhos iguais ficam na mesma camada; pedra por cima da terra; rio e vau na ordem do traçado', () => {
  const k = (q: Caminho) => q.mat,
    ids = (l: Caminho[]) => camadas(l, k).map((g) => g.map((q) => q.id).join(''));
  const h = (id: string, mat: string, y: number) => c(id, mat, [0, y], [10, y]),
    v = (id: string, mat: string, x: number) => c(id, mat, [x, -3], [x, 13]);
  expect(ids([h('a', 'terra', 2), v('b', 'terra', 5)])).toEqual(['ab']);
  expect(ids([h('a', 'calcamento', 2), v('b', 'terra', 5)])).toEqual(['b', 'a']);
  expect(ids([h('a', 'terra', 2), h('r', 'agua', 8), v('b', 'terra', 5)])).toEqual(['r', 'ab']);
  expect(ids([v('b', 'terra', 5), h('r', 'agua', 8)])).toEqual(['b', 'r']);
  expect(
    ids([h('a', 'calcamento', 2), v('r', 'agua', 5), c('t', 'terra', [0, 2], [10, 2])])
      .join('')
      .split('')
      .sort()
      .join(''),
  ).toBe('art');
});
test('caminho que passa por cima de si mesmo não abre buraco para a grama', () => {
  const p = novoProjeto();
  p.caminhos = [c('a', 'realista/calcamento', [0, 0], [10, 0], [10, 8], [4, 8], [4, -6])];
  const m = mascaraDe(p, p.andares),
    em = (x: number, y: number) =>
      m.d[
        (Math.floor(((y - m.y) / m.h) * m.H) * m.W + Math.floor(((x - m.x) / m.w) * m.W)) * 4 + 1
      ];
  const v = traco({ pontos: p.caminhos[0].pontos });
  expect(v.length).toBeGreaterThan(5);
  expect(em(4, 0)).toBe(0);
  expect(em(7, 4)).toBeGreaterThan(0);
});

// ---- cidade: rio deitado entre y 40 e 60, margens a 4 m
const rio = (_: number, y: number) => (y > 40 && y < 60 ? -2 : 4),
  via = (id: string, tipo: Via['tipo'], q: [number, number][], d: Partial<Via> = {}): Via => ({
    id,
    tipo,
    largura: 6,
    pontos: q.map(([x, y]) => ({ x, y })),
    ...d,
  });
test('cidade: pontes que se cruzam no rio se nivelam e abrem as muretas', () => {
  const [a, b] = pontear(
    [
      via('a', 'rua', [
        [50, 0],
        [50, 100],
      ]),
      via('b', 'rua', [
        [20, 20],
        [80, 80],
      ]),
    ],
    rio,
  );
  const em = (q: typeof a) =>
    q.z[
      q.p.reduce(
        (m, p, i) =>
          Math.hypot(p.x - 50, p.y - 50) < Math.hypot(q.p[m].x - 50, q.p[m].y - 50) ? i : m,
        0,
      )
    ];
  expect(em(a)).toBeCloseTo(em(b), 1);
  expect(a.abre!.length).toBeGreaterThan(0);
});
test('cidade: rua que para no meio de uma ponte ganha a própria ponte; a que para na água, não', () => {
  const a = via('a', 'rua', [
    [50, 0],
    [50, 100],
  ]);
  expect(
    pontear(
      [
        a,
        via('b', 'rua', [
          [90, 10],
          [50, 50],
        ]),
      ],
      rio,
    ).length,
  ).toBe(2);
  expect(
    pontear(
      [
        a,
        via('b', 'rua', [
          [90, 10],
          [75, 50],
        ]),
      ],
      rio,
    ).length,
  ).toBe(1);
});
test('cidade: a ponte começa depois da rua que acompanha a margem', () => {
  const y0 = (l: Via[]) =>
      pontear(l, (x, y) =>
        y > 40 && y < 60 ? -2 : y <= 40 ? Math.min(8, 1 + (40 - y) * 0.4) : 4,
      )[0].a.y,
    a = via('a', 'rua', [
      [50, 0],
      [50, 100],
    ]);
  expect(
    y0([
      a,
      via('m', 'rua', [
        [0, 30],
        [100, 30],
      ]),
    ]),
  ).toBeGreaterThan(y0([a]));
  expect(
    y0([
      a,
      via('m', 'rua', [
        [0, 30],
        [100, 30],
      ]),
    ]),
  ).toBeGreaterThan(33);
});
test('cidade: ponte livre sem água, no chão ou no alto, e o arquivo guarda a altura', () => {
  const plano = () => 4,
    z = (alta?: number) =>
      pontear(
        [
          via(
            'p',
            'ponte',
            [
              [10, 10],
              [70, 10],
            ],
            { alta },
          ),
        ],
        plano,
      )[0];
  expect(z().z[0]).toBeCloseTo(4.12, 5);
  expect(z(12).z[0]).toBeCloseTo(16.12, 5);
  expect(Math.min(...z(12).z)).toBeGreaterThan(16);
  expect(z().livre).toBe(true);
  const u = z().p;
  expect([u[0].x, u[u.length - 1].x]).toEqual([10, 70]);
  expect(
    pontear(
      [
        via('p', 'ponte', [
          [10, 10],
          [11, 10],
        ]),
      ],
      plano,
    ),
  ).toEqual([]);
  const q = novaCidade();
  q.vias = [
    via(
      'p',
      'ponte',
      [
        [10, 10],
        [70, 10],
      ],
      { alta: 12 },
    ),
  ];
  expect(validar(JSON.parse(JSON.stringify(q))).vias[0].alta).toBe(12);
});
test('cidade: ponte alta passa por cima de outra sem se juntar, e a baixa se junta', () => {
  const plano = () => 4,
    em = (alta: number) =>
      pontear(
        [
          via('a', 'ponte', [
            [0, 50],
            [100, 50],
          ]),
          via(
            'b',
            'ponte',
            [
              [50, 0],
              [50, 100],
            ],
            { alta },
          ),
        ],
        plano,
      )[1];
  const meio = (q: ReturnType<typeof em>) => q.z[Math.round((q.z.length - 1) / 2)];
  expect(meio(em(15))).toBeGreaterThan(20);
  expect(meio(em(1))).toBeLessThan(6.3);
});
test('cidade: uma ponte leva do chão até o meio de outra bem alta, mesmo traçada antes', () => {
  const plano = () => 4,
    alta = via(
      'a',
      'ponte',
      [
        [0, 50],
        [100, 50],
      ],
      { alta: 20 },
    ),
    rampa = via('b', 'ponte', [
      [50, 50],
      [50, 130],
    ]);
  for (const l of [
    [alta, rampa],
    [rampa, alta],
  ]) {
    const r = pontear(l, plano),
      q = r.find((o) => o.via === 'b')!,
      a = r.find((o) => o.via === 'a')!;
    expect(q.z[0]).toBeCloseTo(a.z[Math.round((a.z.length - 1) / 2)], 0);
    expect(q.z[q.z.length - 1]).toBeCloseTo(4.12, 2);
    expect(a.abre!.length).toBeGreaterThan(0);
  }
});
test('cidade: rampas em sequência descem de uma ponte alta até o chão, e cada ponta pode ter a sua altura', () => {
  const plano = () => 4,
    r = pontear(
      [
        via('c', 'ponte', [
          [50, 90],
          [120, 90],
        ]),
        via(
          'b',
          'ponte',
          [
            [50, 50],
            [50, 130],
          ],
          { altaFim: 10 },
        ),
        via(
          'a',
          'ponte',
          [
            [0, 50],
            [100, 50],
          ],
          { alta: 20 },
        ),
      ],
      plano,
    ),
    de = (id: string) => r.find((o) => o.via === id)!;
  expect(de('b').z[0]).toBeGreaterThan(23);
  expect(de('b').z.at(-1)).toBeCloseTo(14.12, 1);
  expect(de('c').z[0]).toBeGreaterThan(17);
  expect(de('c').z.at(-1)).toBeCloseTo(4.12, 1);
  const g = pontear(
    [
      via(
        'a',
        'ponte',
        [
          [0, 0],
          [60, 0],
        ],
        { alta: 20, altaFim: 0 },
      ),
    ],
    plano,
  )[0];
  expect([g.z[0], g.z.at(-1)!].map(Math.round)).toEqual([24, 4]);
});
test('construção: do térreo até uma ponte entre andares, com a ponta no andar dela', () => {
  const cel: [number, number][] = [
      [0, 0],
      [0, 1],
      [14, 0],
      [14, 1],
    ],
    ans = [0, 1, 2].map((i) => pintar(novoAndar(`a${i}`), cel, 'x')),
    alta = { ...c('a', 'ponte_pedra', [1, 1], [14, 1]), de: ans[2].id, ate: ans[2].id },
    r = { ...c('r', 'ponte_pedra', [7, 1], [7, 14]), de: ans[2].id };
  vincular(ans);
  ligarPontes([r, alta]);
  const f = perfil(r, ans[0]);
  expect(Math.abs(f.y(0) - perfil(alta, ans[0]).y(6 / 13))).toBeLessThan(0.2);
  expect(f.y(1)).toBeLessThan(0.2);
  expect(f.pousa).toEqual([true, false]);
});
