import { expect, test } from 'vitest';
import { CATALOGO } from '../src/catalogo';
import { torre } from '../src/exemplo';
import { acesa, afastar, barreiras, enxerga, fontes, mapaDeLuz, sols, visivel } from '../src/luzes';
import {
  celulasRet,
  mudarAresta,
  novoAndar,
  novoProjeto,
  pintar,
  SOL,
  validar,
  type Objeto,
  type Ponto,
} from '../src/modelo';
import { trechos } from '../src/paredes';
import { contornoDe, LADO, mascara } from '../src/sombras';
import { gerarUvtt } from '../src/uvtt';
const sala = () => pintar(novoAndar('t'), celulasRet({ x: 0, y: 0, w: 6, h: 6 }), 'a'),
  ob = (tipo: string, x: number, y: number, giro = 0): Objeto => ({
    id: tipo,
    tipo,
    x,
    y,
    giro,
    escala: 1,
  });
const area = (p: Ponto[]) =>
  Math.abs(
    p.reduce((s, a, i) => {
      const b = p[(i + 1) % p.length];
      return s + a.x * b.y - b.x * a.y;
    }, 0) / 2,
  );

test('luz no meio da sala preenche a sala e não atravessa a parede', () => {
  const v = visivel({ x: 3, y: 3 }, 20, barreiras(sala()));
  expect(area(v)).toBeCloseTo(36, 1);
  for (const p of v) {
    expect(p.x).toBeGreaterThan(-1e-6);
    expect(p.x).toBeLessThan(6 + 1e-6);
  }
});
test('porta fechada bloqueia; janela e vão deixam passar', () => {
  const c = { x: 3, y: 3 },
    fora = { x: 3.5, y: -2 },
    v = (t: 'porta' | 'janela' | 'aberto') =>
      enxerga(c, fora, barreiras(mudarAresta(sala(), 'h,3,0', t)));
  expect(v('porta')).toBe(false);
  expect(v('janela')).toBe(true);
  expect(v('aberto')).toBe(true);
});
test('coluna faz sombra, mesa não, e a coluna em si é iluminada', () => {
  const com = (t: string) => barreiras({ ...sala(), objetos: [ob(t, 4, 3)] }),
    c = { x: 1, y: 3 };
  expect(enxerga(c, { x: 5.5, y: 3 }, com('coluna'))).toBe(false);
  expect(enxerga(c, { x: 5.5, y: 3 }, com('mesa'))).toBe(true);
  expect(enxerga(c, { x: 4, y: 3 }, com('coluna'))).toBe(true);
  expect(area(visivel(c, 20, com('coluna')))).toBeLessThan(35.5);
});
test('tocha e lustre não fazem sombra em volta de si', () => {
  for (const t of ['tocha', 'lustre'])
    expect(barreiras({ ...sala(), objetos: [ob(t, 3, 3)] })).toHaveLength(4);
});
test('sol entra só pela janela voltada para ele, na distância certa', () => {
  const a = mudarAresta(mudarAresta(sala(), 'h,2,0', 'janela'), 'h,2,6', 'janela'),
    r = sols(a, { ...SOL, azimute: 0, elevacao: 45 }),
    ys = r.flat().map((p) => p.y);
  expect(r).toHaveLength(10);
  expect(Math.min(...ys)).toBeCloseTo(0.95 / 1.5);
  expect(Math.max(...ys)).toBeCloseTo(2.05 / 1.5);
  expect(sols(a, { ...SOL, azimute: 90 })).toHaveLength(0);
  for (const p of sols(mudarAresta(sala(), 'h,2,0', 'janela'), {
    ...SOL,
    azimute: 0,
    elevacao: 10,
  }).flat())
    expect(p.y).toBeLessThanOrEqual(6 + 1e-6);
});
test('janela acesa depende de haver luz atrás dela', () => {
  const a = { ...mudarAresta(sala(), 'h,2,0', 'janela'), objetos: [ob('vela', 2.5, 2)] },
    t = trechos(a).find((k) => k.tipo === 'janela')!;
  expect(acesa(t, fontes(a), barreiras(a))).toBe(true);
  expect(acesa(t, fontes({ ...a, objetos: [ob('vela', 2.5, 5.5)] }), barreiras(a))).toBe(false);
});
test('força zero apaga as luzes; o mapa só tem números válidos', () => {
  const p = torre(),
    ar = { x: 0, y: 0, w: 1, h: 1 },
    n = { ...SOL, periodo: 'noite' as const };
  expect(mapaDeLuz(p.andares[0], { ...n, forca: 0, ligado: false }, ar).pos).toEqual([]);
  for (const an of p.andares) {
    const m = mapaDeLuz(an, n, ar);
    expect(m.pos.length).toBeGreaterThan(100);
    expect([...m.pos, ...m.rel, ...m.cor].every(Number.isFinite)).toBe(true);
    expect(m.rel.reduce((s, x) => Math.max(s, Math.abs(x)), 0)).toBeLessThanOrEqual(1 + 1e-6);
    expect(m.cor.length / 3).toBe(m.pos.length / 2);
  }
});
test('sombra da cadeira segue os pés, e a do prato é redonda', () => {
  const em = (t: string, x: number, z: number) => {
    const m = mascara(t);
    return m.a[
      Math.floor(((z / m.v + 1) / 2) * LADO) * LADO + Math.floor(((x / m.u + 1) / 2) * LADO)
    ];
  };
  expect(em('cadeira', 0.21, 0.21)).toBeGreaterThan(em('cadeira', 0, 0.21) + 0.08);
  expect(em('prato', 0.15, 0)).toBeGreaterThan(em('prato', 0.15, 0.15) * 2.5);
  expect(em('mesa_redonda', 0.66, 0.66)).toBeLessThan(0.12);
  for (const t in CATALOGO) {
    if (CATALOGO[t].semSombra) continue;
    const m = mascara(t);
    expect(Math.max(...m.a), t).toBeGreaterThan(0.2);
    let b = 0;
    for (let i = 0; i < LADO; i++)
      b = Math.max(b, m.a[i], m.a[i * LADO], m.a[(LADO - 1) * LADO + i], m.a[i * LADO + LADO - 1]);
    expect(b, t + ' cortada na borda').toBeLessThan(0.06);
  }
});
test('contorno convexo acompanha giro e posição', () => {
  const c = contornoDe(ob('estante', 5, 5, 90)),
    x = c.map((p) => p.x),
    y = c.map((p) => p.y);
  expect(Math.max(...x) - Math.min(...x)).toBeCloseTo(0.4 / 1.5, 2);
  expect(Math.max(...y) - Math.min(...y)).toBeCloseTo(1.45 / 1.5, 2);
});
test('uvtt com luz pintada não repete as luzes', () => {
  const p = torre(),
    c = p.capturas[1],
    a = gerarUvtt(p.andares[0], c, ''),
    b = gerarUvtt(p.andares[0], { ...c, luzNoUvtt: true }, '');
  expect(a.lights.length).toBe(9);
  expect(a.environment.baked_lighting).toBe(false);
  expect(b.lights).toEqual([]);
  expect(b.environment.baked_lighting).toBe(true);
  expect(a.lights.every((l) => /^ff[0-9a-f]{6}$/.test(l.color))).toBe(true);
});
test('projeto salvo antes da iluminação abre de dia', () => {
  const p = JSON.parse(JSON.stringify(novoProjeto()));
  p.sol = { ligado: false, azimute: 10, elevacao: 20 };
  expect(validar(p).sol).toEqual({ ...SOL, ligado: false, azimute: 10, elevacao: 20 });
});

test('luz bem na linha da parede ilumina um lado só: o da frente da peça', () => {
  const duas = pintar(sala(), celulasRet({ x: 6, y: 0, w: 6, h: 6 }), 'b'),
    bs = barreiras(duas),
    v = (x: number, giro: number) => {
      const f = afastar({ x, y: 3.2, giro }, bs);
      return [enxerga(f, { x: 4, y: 3 }, bs), enxerga(f, { x: 8, y: 3 }, bs)];
    };
  expect(v(6, 90)).toEqual([true, false]);
  expect(v(6, 270)).toEqual([false, true]);
  for (const g of [0, 45, 180]) expect(v(6, g).filter(Boolean)).toHaveLength(1);
  expect(v(5.95, 270)).toEqual([true, false]);
  expect(v(6.05, 90)).toEqual([false, true]);
  const longe = { x: 3, y: 3, giro: 0 };
  expect(afastar(longe, bs)).toBe(longe);
  const canto = afastar({ x: 6, y: 0, giro: 90 }, bs);
  expect(canto.y).toBeGreaterThan(0.1);
  expect(canto.x).toBeLessThan(5.9);
  const m = mapaDeLuz(
    { ...duas, objetos: [ob('candelabro', 6, 3, 90)] },
    { ...SOL, periodo: 'noite' },
    { x: 0, y: 0, w: 1, h: 1 },
  );
  let max = 0;
  for (let i = 0; i < m.pos.length; i += 2) max = Math.max(max, m.pos[i]);
  expect(max).toBeLessThan(6.001);
});
