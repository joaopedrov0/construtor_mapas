import { expect, test } from 'vitest';
import { caminhoEm, faixa, suave } from '../src/caminhos';
import { CATALOGO } from '../src/catalogo';
import { converter } from '../src/estilos';
import { novoAndar, novoProjeto, validar, type Caminho, type Objeto } from '../src/modelo';
import { bloqueia, encaixar } from '../src/objetos';

const c = (d: Partial<Caminho> = {}): Caminho => ({
  id: 'c',
  mat: 'terra',
  largura: 2,
  pontos: [
    { x: 0, y: 0 },
    { x: 5, y: 0 },
    { x: 5, y: 6 },
  ],
  ...d,
});
test('a curva passa pelos pontos clicados', () => {
  const s = suave(c().pontos);
  for (const p of c().pontos)
    expect(s.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-6)).toBe(true);
  expect(suave(c().pontos, true)).toHaveLength(3);
});
test.each(['terra', 'agua'])('faixa válida e virada para cima: %s', (mat) => {
  for (const reto of [undefined, true]) {
    const f = faixa(c({ mat, reto }));
    expect([...f.p, ...f.a, ...f.tom].every(Number.isFinite)).toBe(true);
    let cima = 0;
    for (let t = 0; t < f.i.length; t += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => f.i[t + k] * 3),
        y =
          (f.p[b + 2] - f.p[a + 2]) * (f.p[d] - f.p[a]) -
          (f.p[b] - f.p[a]) * (f.p[d + 2] - f.p[a + 2]);
      cima += +(y > 0);
    }
    expect(cima / (f.i.length / 3)).toBeGreaterThan(0.95);
    expect(Math.max(...f.i)).toBeLessThan(f.p.length / 3);
  }
});
test('canto reto mantém a largura', () => {
  const f = faixa(c({ reto: true })),
    v: number[] = [];
  for (let i = 0; i < f.p.length; i += 3)
    v.push(Math.max(f.p[i] / 1.5, 0) > 5.7 && f.p[i + 2] / 1.5 < -0.7 ? 1 : 0);
  expect(v.some(Boolean)).toBe(true);
});
test('pontos repetidos ou um só não desenham nada', () => {
  expect(
    faixa(
      c({
        pontos: [
          { x: 1, y: 1 },
          { x: 1, y: 1 },
        ],
      }),
    ).i,
  ).toEqual([]);
});
test('clique acha o caminho de cima', () => {
  const a = c(),
    b = c({
      id: 'd',
      pontos: [
        { x: 2, y: -3 },
        { x: 2, y: 3 },
      ],
    });
  expect(caminhoEm([a, b], { x: 2, y: 0 })?.id).toBe('d');
  expect(caminhoEm([a, b], { x: 0.5, y: 0.5 })?.id).toBe('c');
  expect(caminhoEm([a, b], { x: 9, y: 9 })).toBeUndefined();
});
test('jardim não bloqueia a visão, e plantas ficam onde foram soltas', () => {
  const o: Objeto = { id: 'o', tipo: 'arvore', x: 0, y: 0, giro: 0, escala: 1 };
  expect(bloqueia(o)).toBe(false);
  expect(encaixar(novoAndar('a'), o, { x: 1.23, y: 4.56 }, false)).toEqual({ x: 1.23, y: 4.56 });
  expect(encaixar(novoAndar('a'), { ...o, tipo: 'poco' }, { x: 1.23, y: 4.56 }, false)).toEqual({
    x: 1,
    y: 4.5,
  });
});
test('trocar de estilo leva caminhos e árvores junto', () => {
  const p = {
      ...novoProjeto(),
      estilo: 'estilizado' as const,
      caminhos: [c(), c({ id: 'r', mat: 'agua' })],
      andares: [
        {
          ...novoAndar('a'),
          objetos: [{ id: 'o', tipo: 'arvore', x: 0, y: 0, giro: 0, escala: 1 }],
        },
      ],
    },
    r = converter(p, 'realista');
  expect(r.caminhos!.map((q) => q.mat)).toEqual(['realista/terra', 'agua']);
  expect(r.andares[0].objetos[0].tipo).toContain('carvalho');
  expect(converter(r, 'estilizado').andares[0].objetos[0].tipo).toBe('arvore');
  expect(validar(JSON.parse(JSON.stringify(r))).caminhos).toHaveLength(2);
});
test('cada peça simples de jardim tem par no realista', () => {
  for (const [t, d] of Object.entries(CATALOGO))
    if (d.grupo === 'jardim' && !t.startsWith('glb:'))
      expect(
        converter(
          {
            ...novoProjeto(),
            estilo: 'estilizado',
            andares: [
              {
                ...novoAndar('a'),
                objetos: [{ id: 'o', tipo: t, x: 0, y: 0, giro: 0, escala: 1 }],
              },
            ],
          },
          'realista',
        ).andares[0].objetos[0].tipo,
        t,
      ).toContain('glb:Realista/');
});
