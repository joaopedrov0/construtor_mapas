import { expect, test } from 'vitest';
import { CATALOGO } from '../src/catalogo';
import { cercarVao, lance, vaos } from '../src/escadas';
import { montarAndar } from '../src/geometria';
import { lugar } from '../src/grupos';
import {
  arestasDe,
  celulasRet,
  nivelEm,
  novoAndar,
  novoProjeto,
  pintar,
  tetos,
  type Andar,
  type Escada,
  type Projeto,
} from '../src/modelo';
import { trechos } from '../src/paredes';
import { pintarPontos, pintavel } from '../src/pintura';
import { enfileirar, espalhar } from '../src/plantio';
import { Pincelada, type Pincel } from '../src/relevo';
import { apoios } from '../src/sustento';
import { procurar } from '../src/Achar';

const sala = (a: Andar, x: number, y: number, w: number, h: number, id = 's') =>
  pintar(a, celulasRet({ x, y, w, h }), id);
const casa = (n: number, f: (a: Andar, i: number) => Andar = (a) => a): Projeto => {
  const p = novoProjeto();
  p.ambientes = [
    { id: 's', nome: 's', piso: 'madeira', parede: 'pedra' },
    { id: 't', nome: 't', piso: 'madeira', parede: 'tijolo' },
  ];
  p.cobertura = { forma: 'reto' };
  p.andares = Array.from({ length: n }, (_, i) => f(sala(novoAndar(`${i}`), 0, 0, 8, 8), i));
  return p;
};
const alt = (p: Projeto, i: number, m = '', telhado = false) => {
  const ys = [
    ...montarAndar(p, i, { alturaParede: () => Infinity, luz: 1, telhado, corte: Infinity }),
  ]
    .filter(([k]) => k.startsWith(m))
    .flatMap(([, b]) => b.p.filter((_, j) => j % 3 === 1));
  return [Math.min(...ys), Math.max(...ys)];
};
const pincel: Pincel = { altura: 4, tamanho: 6, encosta: 4, modo: 'altura' },
  morro = (x: number, y: number, d: Partial<Pincel> = {}) =>
    new Pincelada({}, { ...pincel, ...d }).passar({ x, y }, { x, y });

test('a construção fica no nível do ponto mais alto embaixo dela, e o terreno desce em volta', () => {
  const p = casa(1, (a) => ({ ...a, relevo: morro(0, 0) })),
    a = p.andares[0];
  expect(nivelEm(a, 1, 1)).toBe(4);
  expect(nivelEm(a, -0.5, -0.5)).toBeCloseTo(4, 1);
  expect(nivelEm(a, 30, 30)).toBe(0);
  expect(nivelEm(a, 9, 9)).toBeCloseTo(0, 1);
  for (let x = 0; x <= 8; x++) expect(nivelEm(a, x + 0.001, -0.001)).toBeLessThanOrEqual(4.01);
  const vale = casa(1, (a) => ({ ...a, relevo: morro(4, 4, { altura: -3, tamanho: 20 }) }));
  expect(nivelEm(vale.andares[0], 4, 4)).toBeCloseTo(-3);
  expect(nivelEm(vale.andares[0], 40, 40)).toBe(0);
});
test.each([undefined, 'madeira', 'muro'] as const)(
  'sustentação %s desce até o terreno; aplainar não tem nada embaixo',
  (sustento) => {
    const p = casa(1, (a) => ({ ...a, relevo: morro(0, 0), sustento })),
      [m] = alt(p, 0);
    expect(m).toBeLessThan(0);
    expect(m).toBeGreaterThan(-0.7);
    p.andares = [{ ...p.andares[0], sustento: 'aplainar' }];
    expect(alt(p, 0)[0]).toBeGreaterThan(nivelEm(p.andares[0], 1, 1) - 0.3);
    expect(apoios(p.andares[0]).length).toBeGreaterThan(15);
  },
);
test('cômodo com altura própria sobe sozinho, mas não atravessa o andar de cima', () => {
  const p = casa(1, (a) => sala(a, 8, 0, 4, 4, 't'));
  p.ambientes[1].altura = 5;
  const t = tetos(p, 0);
  expect([t('s'), t('t')]).toEqual([3, 5]);
  expect(alt(p, 0, 'parede:tijolo')[1]).toBeCloseTo(5.02);
  expect(alt(p, 0, 'telhado', true)[1]).toBeGreaterThan(5);
  const q = { ...p, andares: [p.andares[0], sala(novoAndar('1'), 8, 0, 4, 4, 's')] };
  expect(tetos(q, 0)('t')).toBe(3);
});
test('a parede de baixo não chega ao piso de cima', () => {
  const p = casa(2);
  expect(alt(p, 0, 'parede')[1]).toBeLessThan(3.02);
  expect(alt(p, 1, 'piso')[0]).toBeCloseTo(3.02);
  expect(alt(p, 1, 'parede')[0]).toBeLessThan(alt(p, 0, 'parede')[1]);
});
const esc = (d: Partial<Escada> = {}): Escada => ({
  id: 'e',
  pontos: [
    { x: 2.5, y: 7 },
    { x: 2.5, y: 2.5 },
  ],
  largura: 1,
  ate: 'andar',
  ...d,
});
test('escada deixa espaço embaixo, a não ser que seja fechada', () => {
  const a = casa(1).andares[0],
    u = lance(esc(), a).degraus.at(-1)!;
  expect(u.de).toBeGreaterThan(2.4);
  expect(lance(esc({ fechada: true }), a).degraus.at(-1)!.de).toBe(0);
});
test.each([
  ['reta', esc()],
  [
    'curva',
    esc({
      pontos: [
        { x: 2.5, y: 6.5 },
        { x: 2.5, y: 3 },
        { x: 5.5, y: 3 },
      ],
    }),
  ],
  [
    'caracol',
    esc({
      caracol: 1,
      pontos: [
        { x: 4, y: 4 },
        { x: 5, y: 4 },
      ],
    }),
  ],
])('abertura da escada %s: quadrados inteiros, com saída e cerca em volta', (_, e) => {
  const p = casa(2, (a, i) => (i ? a : { ...a, escadas: [e] })),
    v = vaos(p, 1);
  expect(v.cel.size).toBeGreaterThan(1);
  expect(v.furos.flat().every((q) => Number.isInteger(q.x) && Number.isInteger(q.y))).toBe(true);
  expect(v.saidas.size).toBeGreaterThan(0);
  const q = cercarVao(p, 1, { tipo: 'madeira' }),
    l = arestasDe(q.andares[1]).filter((a) => a.tipo === 'baixa');
  expect(l.length).toBeGreaterThan(2);
  expect(l.some((a) => v.saidas.has(a.chave))).toBe(false);
  expect(cercarVao(q, 1).andares[1].arestas).toEqual({});
});
test('piso da abertura termina no degrau, sem buraco na saída', () => {
  const p = casa(2, (a, i) => (i ? a : { ...a, escadas: [esc()] })),
    v = vaos(p, 1),
    area = v.patamar.reduce(
      (s, q) =>
        s +
        Math.abs(
          q.reduce((n, a, i) => {
            const b = q[(i + 1) % q.length];
            return n + a.x * b.y - b.x * a.y;
          }, 0),
        ) /
          2,
      0,
    );
  expect(area).toBeCloseTo(0.5, 1);
});
test('duas janelas duplas viram uma larga', () => {
  const a = {
      ...casa(1).andares[0],
      arestas: { 'h,2,0': 'janela', 'h,3,0': 'janela' } as Andar['arestas'],
      modelos: { 'h,2,0': { tipo: 'dupla' }, 'h,3,0': { tipo: 'dupla' } } as Andar['modelos'],
    },
    l = trechos(a).filter((t) => t.tipo === 'janela');
  expect(l.length).toBe(1);
  expect(l[0].q.x - l[0].p.x).toBe(2);
});
test('cama de casal bem mais larga que a de solteiro', () => {
  expect(CATALOGO.cama_casal.larg / CATALOGO.cama.larg).toBeGreaterThan(1.7);
});
test('área: densidade muda a quantidade, e nada nasce dentro da casa nem no caminho', () => {
  const p = casa(1);
  p.caminhos = [
    {
      id: 'c',
      mat: 'terra',
      largura: 2,
      pontos: [
        { x: 10, y: -5 },
        { x: 10, y: 20 },
      ],
    },
  ];
  const r = { x: -10, y: -10, w: 40, h: 40 },
    muita = espalhar(p, 0, r, 'arvore', 90, 7),
    pouca = espalhar(p, 0, r, 'arvore', 10, 7);
  expect(muita.length).toBeGreaterThan(pouca.length * 3);
  expect(muita.length).toBeLessThanOrEqual(600);
  for (const o of muita) {
    expect(o.x > 0 && o.x < 8 && o.y > 0 && o.y < 8).toBe(false);
    expect(Math.abs(o.x - 10) > 1 || o.y < -5 || o.y > 20).toBe(true);
  }
  expect(new Set(muita.map((o) => o.giro)).size).toBeGreaterThan(20);
  expect(espalhar(p, 0, r, 'arvore', 90, 7).map((o) => o.x)).toEqual(muita.map((o) => o.x));
});
test('linha: as peças ficam encostadas e viradas para a linha', () => {
  const p = casa(1),
    l = enfileirar(
      p,
      0,
      [
        { x: 0, y: 12 },
        { x: 6, y: 12 },
        { x: 6, y: 18 },
      ],
      'banco',
      50,
      1,
    ),
    a = l.filter((o) => o.giro === 0);
  expect(l.length).toBe(12);
  for (let i = 1; i < a.length; i++) expect(a[i].x - a[i - 1].x).toBeLessThanOrEqual(1.01);
  expect(l.at(-1)!.giro).toBe(90);
});
test('pintar: tecido claro e madeira escura mudam separados, ferragem não muda', () => {
  const foto = () =>
      new Uint8ClampedArray([
        200, 195, 185, 255, 60, 35, 20, 255, 180, 178, 170, 255, 80, 45, 25, 255,
      ]),
    a = foto();
  pintarPontos(a, 'ambos', '#2f4f86');
  expect(a[2]).toBeGreaterThan(a[0]);
  expect([a[4], a[5], a[6]]).toEqual([60, 35, 20]);
  const b = foto();
  pintarPontos(b, 'ambos', undefined, '#d6d0c3');
  expect(b[4]).toBeGreaterThan(150);
  expect(b[0]).toBe(200);
  const c = new Uint8ClampedArray([120, 70, 40, 255, 110, 60, 35, 255, 128, 128, 130, 255]);
  pintarPontos(c, 'madeira', undefined, '#2b2523');
  expect(c[8]).toBe(128);
  expect(c[0]).toBeLessThan(70);
  expect(pintavel('sofa')).toMatchObject({ madeira: false, cor: 'tecido' });
  expect(pintavel('mesa')).toMatchObject({ madeira: true, cor: null });
  expect(pintavel('cama')).toMatchObject({ madeira: true, cor: 'tecido' });
});
test('cada peça mora em um tipo só, pelo que ela é', () => {
  const s = (nome: string, grupo = 'movel') => {
    const l = lugar({ nome, grupo } as never);
    return `${l.cat}/${l.tipo}`;
  };
  expect([
    s('Mesa redonda'),
    s('Trono gótico'),
    s('Baú do tesouro'),
    s('Barril'),
    s('Cama azul'),
    s('Tapete'),
    s('Banheira'),
    s('Fogueira'),
    s('Banco de pedra', 'jardim'),
    s('Poço', 'jardim'),
    s('Pinheiro', 'jardim'),
    s('Cerca viva', 'jardim'),
    s('Vela', 'pequeno'),
    s('Toco de árvore', 'jardim'),
    s('Pilar de madeira', 'estrutura'),
  ]).toEqual([
    'Mobília/Mesas',
    'Mobília/Assentos',
    'Mobília/Armários e baús',
    'Mobília/Armários e baús',
    'Mobília/Camas',
    'Mobília/Tapetes',
    'Mobília/Outros',
    'Construção/Pátio',
    'Construção/Pátio',
    'Construção/Pátio',
    'Natureza/Árvores',
    'Natureza/Plantas',
    'Mobília/Luz e fogo',
    'Natureza/Pedras e madeira',
    'Construção/Colunas',
  ]);
});
test('busca ignora acentos, aceita várias palavras e outros nomes', () => {
  const f = () => {},
    l = [
      { nome: 'Mureta', onde: 'Parede', icone: 'baixa' as const, tambem: 'varanda', fazer: f },
      { nome: 'Chaminé', onde: 'Telhado', icone: 'chamine' as const, fazer: f },
    ];
  expect(procurar(l, 'chamine')[0].nome).toBe('Chaminé');
  expect(procurar(l, 'varanda parede')[0].nome).toBe('Mureta');
  expect(procurar(l, 'xyz')).toEqual([]);
});
