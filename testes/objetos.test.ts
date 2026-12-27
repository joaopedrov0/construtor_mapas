import { expect, test } from 'vitest';
import { CATALOGO } from '../src/catalogo';
import { montarAndar, montarObjeto } from '../src/geometria';
import {
  ambienteEm,
  apagarArea,
  celulasRet,
  circulo,
  contornoReto,
  cruzado,
  novoAndar,
  novoProjeto,
  pintar,
  validar,
  type Andar,
  type Captura,
  type Objeto,
} from '../src/modelo';
import { apoio, cantos, encaixar, transformar, viradoNaParede } from '../src/objetos';
import { mudarForma, trechos } from '../src/paredes';
import { gerarUvtt } from '../src/uvtt';
const sala = (w = 6, h = 6, id = 'a') =>
  pintar(novoAndar('t'), celulasRet({ x: 0, y: 0, w, h }), id);
const ob = (tipo: string, x: number, y: number, giro = 0): Objeto => ({
  id: tipo,
  tipo,
  x,
  y,
  giro,
  escala: 1,
});
const forma = (an: Andar, pontos: { x: number; y: number }[], amb?: string): Andar => ({
  ...an,
  formas: [
    ...an.formas,
    { id: 'f' + an.formas.length, pontos, fechada: !!amb, amb, aberturas: [] },
  ],
});
const total = (an: Andar) =>
  trechos(an).reduce((s, t) => s + Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y), 0);
const cap: Captura = {
  id: 'c',
  nome: 'c',
  andar: 't',
  x: 0,
  y: 0,
  w: 6,
  h: 6,
  pxPorQuadrado: 70,
  grade: false,
  sombraOcultos: true,
};

test('sem formas livres, os trechos são exatamente os da malha', () => {
  expect(total(sala())).toBe(24);
});
test('triângulo solto: três paredes no comprimento certo', () => {
  const a = forma(
    novoAndar('t'),
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 0, y: 4 },
    ],
    'a',
  );
  expect(total(a)).toBeCloseTo(12);
  expect(ambienteEm(a, 1, 1)).toBe('a');
  expect(ambienteEm(a, 2.9, 3.9)).toBeUndefined();
});
test('círculo do mesmo ambiente se funde com a sala; de outro, ganha parede', () => {
  const c = circulo({ x: 6, y: 3 }, 2),
    junto = forma(sala(), c, 'a'),
    outro = forma(sala(), c, 'b'),
    per = total(forma(novoAndar('t'), c, 'b'));
  expect(total(junto)).toBeCloseTo(24 - 4 + per / 2, 1);
  expect(total(outro)).toBeCloseTo(24 - 4 + per, 1);
});
test('porta em parede curva tem 1 quadrado, e repetir desfaz', () => {
  const a = forma(novoAndar('t'), circulo({ x: 0, y: 0 }, 3), 'a'),
    b = mudarForma(a, 'f0', 2, 'porta'),
    p = trechos(b).filter((t) => t.tipo === 'porta');
  expect(p).toHaveLength(1);
  expect(Math.hypot(p[0].q.x - p[0].p.x, p[0].q.y - p[0].p.y)).toBeCloseTo(1, 1);
  expect(total(b)).toBeCloseTo(total(a), 1);
  expect(mudarForma(b, 'f0', 2.1, 'porta').formas[0].aberturas).toEqual([]);
});
test('porta no ponto onde o círculo começa não duplica nem some', () => {
  const a = mudarForma(forma(novoAndar('t'), circulo({ x: 0, y: 0 }, 3), 'a'), 'f0', 0, 'porta');
  expect(trechos(a).filter((t) => t.tipo === 'porta')).toHaveLength(1);
});
test('contornos: reto vira malha, diagonal não, cruzado é detectado', () => {
  expect(
    contornoReto([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ]),
  ).toBe(true);
  expect(
    contornoReto([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ]),
  ).toBe(false);
  expect(
    cruzado([
      { x: 0, y: 0 },
      { x: 2, y: 2 },
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ]),
  ).toBe(true);
  expect(cruzado(circulo({ x: 0, y: 0 }, 2))).toBe(false);
});
test('pequeno pousa na mesa e anda e gira com ela', () => {
  const a = { ...sala(), objetos: [ob('tapete', 3, 3), ob('mesa', 3, 3), ob('prato', 3.5, 3)] };
  expect(apoio(a, a.objetos[2])).toBeCloseTo(0.78);
  const b = transformar(a, 'mesa', { x: 4, y: 2, giro: 90 });
  expect(b.objetos[2].x).toBeCloseTo(4);
  expect(b.objetos[2].y).toBeCloseTo(2.5);
  expect(b.objetos[0]).toEqual(a.objetos[0]);
  expect(apoio(b, b.objetos[2])).toBeCloseTo(0.78);
});
test('móvel encosta na parede sem atravessar; pequeno fica onde soltar; Alt solta', () => {
  const a = sala(),
    e = ob('estante', 0, 0),
    q = encaixar(a, e, { x: 2.1, y: 0.3 }, false);
  expect(q.y - 0.4 / 1.5 / 2).toBeCloseTo(0.1);
  expect(encaixar(a, ob('prato', 0, 0), { x: 2.13, y: 3.37 }, false)).toEqual({ x: 2.13, y: 3.37 });
  expect(encaixar(a, e, { x: 2.13, y: 3.37 }, true)).toEqual({ x: 2.13, y: 3.37 });
});
test('apagar uma área leva piso, objetos e formas inteiras', () => {
  const a = forma(
      { ...sala(), objetos: [ob('mesa', 1, 1), ob('cama', 5, 5)] },
      circulo({ x: 1.5, y: 1.5 }, 1),
      'b',
    ),
    b = apagarArea(a, { x: 0, y: 0, w: 3, h: 3 });
  expect(b.formas).toEqual([]);
  expect(b.objetos.map((o) => o.tipo)).toEqual(['cama']);
  expect(Object.keys(b.celulas)).toHaveLength(27);
});
test('uvtt: coluna e estante bloqueiam, mesa não, vela ilumina, curva vira linha contínua', () => {
  const u = gerarUvtt(
    forma(
      {
        ...sala(),
        objetos: [
          ob('coluna', 3, 3),
          ob('estante', 1, 1),
          ob('mesa', 4, 4),
          ob('vela', 4, 4),
          ob('coluna_quadrada', 20, 3),
        ],
      },
      circulo({ x: 3, y: 3 }, 2),
      'b',
    ),
    cap,
    '',
  );
  expect(u.objects_line_of_sight).toHaveLength(1);
  expect(u.lights.map((l) => l.position)).toEqual([{ x: 4, y: 4 }]);
  expect(
    u.line_of_sight.filter(
      (l) => l.length > 4 && l.every((p) => Math.hypot(p.x - 3, p.y - 3) < 0.4),
    ),
  ).toHaveLength(1);
  expect(Math.max(...u.line_of_sight.map((l) => l.length))).toBeGreaterThan(20);
  for (const l of u.line_of_sight)
    for (const p of l) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(6);
    }
});
test('todas as peças do catálogo cabem no tamanho declarado', () => {
  const fora: string[] = [];
  for (const [t, d] of Object.entries(CATALOGO)) {
    let u = 0,
      v = 0,
      h = 0;
    for (const b of montarObjeto({ tipo: t }, 3).values()) {
      expect(b.p.every(Number.isFinite), t).toBe(true);
      expect(Math.max(...b.i), t).toBeLessThan(b.p.length / 3);
      for (let i = 0; i < b.p.length; i += 3) {
        u = Math.max(u, Math.abs(b.p[i]));
        h = Math.max(h, b.p[i + 1]);
        v = Math.max(v, Math.abs(b.p[i + 2]));
      }
    }
    expect(h, t).toBeGreaterThan(0);
    if (u > d.larg / 2 + 0.04 || v > d.prof / 2 + 0.04 || (d.alt && h > d.alt + 0.06))
      fora.push(`${t}: ${(u * 2).toFixed(2)} x ${(v * 2).toFixed(2)} x ${h.toFixed(2)}`);
  }
  expect(fora).toEqual([]);
});
test('piso do círculo tem a área certa e olha para cima', () => {
  const p = novoProjeto();
  p.ambientes = [{ id: 'a', nome: 'a', piso: 'madeira', parede: 'pedra' }];
  p.andares = [forma(novoAndar('t'), circulo({ x: 0, y: 0 }, 3), 'a')];
  const g = montarAndar(p, 0, { alturaParede: () => 1, luz: 1, telhado: false, corte: 1 }).get(
    'piso:madeira',
  )!;
  let s = 0;
  for (let i = 0; i < g.i.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => g.i[i + k] * 3),
      ar =
        (g.p[b + 2] - g.p[a + 2]) * (g.p[c] - g.p[a]) -
        (g.p[b] - g.p[a]) * (g.p[c + 2] - g.p[a + 2]);
    expect(ar).toBeGreaterThan(-1e-9);
    s += ar / 2;
  }
  expect(s / 2.25).toBeGreaterThan(27);
  expect(s / 2.25).toBeLessThan(28.3);
});
test('projeto salvo antes das formas e objetos ainda abre', () => {
  const p = novoProjeto() as unknown as { andares: Record<string, unknown>[] };
  delete p.andares[0].formas;
  delete p.andares[0].objetos;
  const q = validar(p);
  expect(q.andares[0].formas).toEqual([]);
  expect(q.andares[0].objetos).toEqual([]);
});
test('em parede curva ou diagonal, o móvel vira de costas para ela e nenhuma quina entra', () => {
  const C = { x: 10, y: 10 },
    torre = forma(novoAndar('t'), circulo(C, 4), 'a'),
    e = ob('estante', 0, 0);
  for (let g = 0; g < 360; g += 7)
    for (const dentro of [true, false]) {
      const a = (g * Math.PI) / 180,
        R = dentro ? 3.65 : 4.35,
        r = encaixar(torre, e, { x: C.x + R * Math.cos(a), y: C.y + R * Math.sin(a) }, false),
        q = { ...e, ...r, giro: r.giro! };
      expect(r.giro, `${g} ${dentro}`).toBeDefined();
      const frente = (q.giro * Math.PI) / 180,
        para =
          (-Math.sin(frente) * Math.cos(a) + Math.cos(frente) * Math.sin(a)) * (dentro ? -1 : 1);
      expect(para).toBeGreaterThan(0.98);
      const d = cantos(q).map((c) => Math.hypot(c.x - C.x, c.y - C.y));
      if (dentro) {
        expect(Math.max(...d)).toBeLessThan(3.92);
        expect(Math.max(...d)).toBeGreaterThan(3.8);
      } else expect(Math.hypot(q.x - C.x, q.y - C.y) - 0.4 / 1.5 / 2).toBeGreaterThan(4.07);
      expect(viradoNaParede(torre, q)).toBe(0);
    }
  const tri = forma(
      novoAndar('t'),
      [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 0, y: 8 },
      ],
      'a',
    ),
    r = encaixar(tri, e, { x: 3.7, y: 3.7 }, false);
  expect(r.giro).toBe(135);
  expect((8 - r.x - r.y) / Math.SQRT2 - 0.4 / 1.5 / 2).toBeCloseTo(0.1, 2);
  expect(encaixar(tri, e, { x: 3.7, y: 3.7 }, false, 90).giro).toBe(225);
  expect(encaixar(tri, e, { x: 1.9, y: 2.1 }, false)).toEqual({ x: 2, y: 2 });
  expect(encaixar(tri, e, { x: 3.7, y: 3.7 }, true).giro).toBeUndefined();
  expect(encaixar(tri, ob('prato', 0, 0), { x: 3.7, y: 3.7 }, false).giro).toBeUndefined();
});
test('onde dois ambientes se juntam ou há vão aberto, não há parede para encostar', () => {
  const e = ob('estante', 0, 0),
    junto = forma(sala(), circulo({ x: 6, y: 3 }, 2), 'a');
  expect(encaixar(junto, e, { x: 4.4, y: 3 }, false).giro).toBeUndefined();
  expect(encaixar(junto, e, { x: 7.7, y: 3 }, false).giro! - 90).toBeLessThanOrEqual(1);
  const t = forma(novoAndar('t'), circulo({ x: 0, y: 0 }, 3), 'a');
  expect(
    encaixar(mudarForma(t, 'f0', 0, 'aberto'), e, { x: 2.7, y: 0 }, false).giro,
  ).toBeUndefined();
});
