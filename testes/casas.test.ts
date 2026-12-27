import { expect, test } from 'vitest';
import { ehPonte, perfil, pontoNaPonte } from '../src/caminhos';
import { casas, mudarSustento, parte } from '../src/casas';
import { lance, vaos } from '../src/escadas';
import { montarAndar } from '../src/geometria';
import { barreiras, mapaDeLuz } from '../src/luzes';
import { alturaNoTelhado } from '../src/noTelhado';
import {
  celulasRet,
  nivelEm,
  novoAndar,
  novoProjeto,
  pintar,
  validar,
  type Andar,
  type Objeto,
  type Projeto,
} from '../src/modelo';
import { apoio } from '../src/objetos';
import { campo, obras, Pincelada, vincular } from '../src/relevo';
import { gerarUvtt } from '../src/uvtt';

const sala = (a: Andar, x: number, y: number, w = 4, h = 4) =>
    pintar(a, celulasRet({ x, y, w, h }), 's'),
  O = { alturaParede: () => Infinity, luz: 1, telhado: false, corte: Infinity };
/** Casa A em x 0–4, na planície; casa B em x 14–18, em um platô de 6 m. */
const duas = (n = 1, d: Partial<Andar> = {}): Projeto => {
  const p = novoProjeto();
  p.ambientes = [{ id: 's', nome: 's', piso: 'madeira', parede: 'pedra' }];
  p.cobertura = { forma: 'reto' };
  const relevo = new Pincelada({}, { altura: 6, tamanho: 12, encosta: 2, modo: 'altura' }).passar(
    { x: 16, y: 2 },
    { x: 16, y: 2 },
  );
  p.andares = Array.from({ length: n }, (_, i) => ({
    ...sala(sala(novoAndar(`${i}`), 0, 0), 14, 0),
    ...(i ? {} : { relevo, ...d }),
  }));
  vincular(p.andares);
  return p;
};
const ys = (p: Projeto, i: number, k: string, x0: number, x1: number, telhado = false) => {
  const r: number[] = [];
  for (const [m, b] of montarAndar(p, i, { ...O, telhado }))
    if (m.startsWith(k))
      for (let j = 0; j < b.p.length; j += 3)
        if (b.p[j] >= x0 * 1.5 && b.p[j] <= x1 * 1.5) r.push(b.p[j + 1]);
  return [Math.min(...r), Math.max(...r)];
};
const ob = (tipo: string, x: number, y: number): Objeto => ({
  id: tipo + x,
  tipo,
  x,
  y,
  giro: 0,
  escala: 1,
});

test('duas casas ficam cada uma no próprio nível, e o terreno não muda', () => {
  const a = duas().andares[0];
  expect(obras(a)!.casas.map((c) => c.y)).toEqual([0, 6]);
  expect([nivelEm(a, 2, 2), nivelEm(a, 16, 2), nivelEm(a, 40, 40)]).toEqual([0, 6, 0]);
  expect(campo(a)!.max).toBeCloseTo(6);
});
test('pisos, paredes, andares de cima e telhados sobem com a casa', () => {
  const p = duas(2);
  expect(ys(p, 0, 'piso', -1, 5)[1]).toBeCloseTo(0.02, 1);
  expect(ys(p, 0, 'piso', 13, 19)[1]).toBeCloseTo(6.02, 1);
  expect(ys(p, 1, 'piso', -1, 5)[0]).toBeCloseTo(3.02, 1);
  expect(ys(p, 1, 'piso', 13, 19)[0]).toBeCloseTo(9.02, 1);
  expect(ys(p, 1, '', -1, 5, true)[1]).toBeLessThan(7);
  expect(ys(p, 1, '', 13, 19, true)[1]).toBeGreaterThan(12);
  expect(alturaNoTelhado(p, 16, 2) - alturaNoTelhado(p, 2, 2)).toBeCloseTo(6);
});
test('casa no fundo de um vale: o telhado abaixo de zero continua valendo', () => {
  const p = duas();
  p.andares = [
    {
      ...p.andares[0],
      relevo: new Pincelada({}, { altura: -12, tamanho: 14, encosta: 2, modo: 'altura' }).passar(
        { x: 16, y: 2 },
        { x: 16, y: 2 },
      ),
    },
  ];
  montarAndar(p, 0, { ...O, telhado: true });
  expect(nivelEm(p.andares[0], 16, 2)).toBeCloseTo(-12);
  expect(alturaNoTelhado(p, 16, 2)).toBeLessThan(-7);
});
test('um andar de cima que liga duas casas deixa as duas no mesmo nível', () => {
  const p = duas(2);
  p.andares = [p.andares[0], sala(p.andares[1], 4, 0, 10)];
  vincular(p.andares);
  expect(obras(p.andares[0])!.casas.map((c) => c.y)).toEqual([6]);
  expect([nivelEm(p.andares[0], 2, 2), nivelEm(p.andares[1], 8, 2)]).toEqual([6, 6]);
});
test('móveis e escadas acompanham a casa, e a abertura do piso continua no lugar', () => {
  const p = duas(2, {
      objetos: [ob('mesa', 16, 2), ob('mesa', 2, 2)],
      escadas: [
        {
          id: 'e',
          pontos: [
            { x: 17.5, y: 3.5 },
            { x: 17.5, y: 0.5 },
          ],
          largura: 1,
          ate: 'andar',
        },
      ],
    }),
    a = p.andares[0],
    l = lance(a.escadas[0], a);
  expect(a.objetos.map((o) => apoio(a, o))).toEqual([6, 0]);
  expect([l.base, l.topo, l.chega]).toEqual([6, 9, true]);
  const v = vaos(p, 1);
  expect(v.cel.size).toBeGreaterThan(0);
  expect([...v.cel].every((k) => k.startsWith('17,'))).toBe(true);
});
test.each(['ponte_madeira', 'ponte_pedra'])('%s liga o piso das duas casas', (mat) => {
  const p = duas(),
    a = p.andares[0],
    c = {
      id: 'p',
      mat,
      largura: 2,
      pontos: [
        { x: 4, y: 2 },
        { x: 14, y: 2 },
      ],
    },
    f = perfil(c, a);
  expect(ehPonte(c)).toBe(true);
  expect([f.B(0), f.B(1)]).toEqual([0, 6]);
  expect(pontoNaPonte([c], a, 9, 2)!).toBeGreaterThan(3);
  const perto = {
    ...c,
    pontos: [
      { x: 4.6, y: 2 },
      { x: 13.3, y: 2 },
    ],
  };
  expect([perfil(perto, a).B(0), perfil(perto, a).B(1)]).toEqual([0, 6]);
});
test('ponte entre casas passa por cima do vale', () => {
  const p = duas(),
    r = new Pincelada({}, { altura: 6, tamanho: 40, encosta: 2, modo: 'altura' }).passar(
      { x: 9, y: 2 },
      { x: 9, y: 2 },
    );
  p.andares = [
    {
      ...p.andares[0],
      relevo: new Pincelada(r, { altura: -4, tamanho: 4, encosta: 1, modo: 'altura' }).passar(
        { x: 9, y: -10 },
        { x: 9, y: 14 },
      ),
    },
  ];
  const a = p.andares[0],
    c = {
      id: 'p',
      mat: 'ponte_madeira',
      largura: 2,
      pontos: [
        { x: 4, y: 2 },
        { x: 14, y: 2 },
      ],
    };
  expect(nivelEm(a, 9, 2)).toBeCloseTo(-4);
  expect(pontoNaPonte([c], a, 9, 2)!).toBeGreaterThan(6);
});
test('cada casa pode ter a própria estrutura embaixo, e isso volta ao abrir', () => {
  const p = duas(),
    a = mudarSustento(p.andares[0], 1, 'muro');
  expect(obras(a)!.casas.map((c) => c.sustento)).toEqual(['pedra', 'muro']);
  const v = validar(JSON.parse(JSON.stringify({ ...p, andares: [a] }))).andares[0];
  expect(obras(v)!.casas.map((c) => c.sustento)).toEqual(['pedra', 'muro']);
  expect(obras(mudarSustento(a, null, 'madeira'))!.casas.map((c) => c.sustento)).toEqual([
    'madeira',
    'madeira',
  ]);
});
test('as partes somadas têm tudo do andar, sem repetir', () => {
  const p = duas(1, {
      objetos: [ob('mesa', 16, 2), ob('arvore', 9, 9)],
      arestas: { 'h,9,9': 'baixa', 'h,14,0': 'porta' },
    }),
    a = p.andares[0],
    o = obras(a)!,
    l = casas(p)!.map((c) => c.p.andares[0]);
  expect(l.length).toBe(3);
  expect(l.reduce((s, q) => s + Object.keys(q.celulas).length, 0)).toBe(32);
  expect(l.map((q) => q.objetos.length)).toEqual([0, 1, 1]);
  expect(l.map((q) => Object.keys(q.arestas).length)).toEqual([0, 1, 1]);
  expect(parte(a, 0, o)).toBe(parte(a, 0, o));
});
test('terreno plano não divide nada; a luz e o .uvtt não mudam com o relevo', () => {
  const p = duas(1, { objetos: [ob('tocha', 2, 2), ob('tocha', 16, 2)] }),
    a = p.andares[0],
    plano = { ...a, relevo: undefined };
  expect(casas({ ...p, andares: [plano] })).toBeNull();
  expect(barreiras(a).length).toBe(barreiras(plano).length);
  const ar = { x: 0, y: 0, w: 1, h: 1 },
    sol = { ...p.sol, ligado: false },
    n = (q?: Andar) => mapaDeLuz(a, sol, ar, undefined, undefined, q).pos.length,
    o = obras(a)!;
  expect(n(parte(a, 0, o)) + n(parte(a, 1, o))).toBe(n());
  const cap = {
      id: 'c',
      nome: 'c',
      andar: a.id,
      x: -1,
      y: -1,
      w: 24,
      h: 8,
      pxPorQuadrado: 50,
      grade: false,
    },
    u = (q: Andar) => gerarUvtt(q, cap as never, '');
  expect(u(a)).toEqual(u(plano));
});
