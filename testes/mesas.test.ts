import { describe, expect, it } from 'vitest';
import { CATALOGO } from '../src/catalogo';
import { montarObjeto } from '../src/geometria';
import { apoios } from '../src/mesas';
import { novoAndar, novoProjeto, type Andar, type Medida, type Objeto } from '../src/modelo';
import { apoio, def, medidaDe, redimensionar, sobre } from '../src/objetos';
import { enfileirar } from '../src/plantio';
import { contornoDe } from '../src/sombras';

const mesa = (medida?: Medida, tipo = 'mesa_medida'): Objeto => ({
    id: 'm',
    tipo,
    x: 4,
    y: 4,
    giro: 0,
    escala: 1,
    medida,
  }),
  prato = (x: number, y: number): Objeto => ({
    id: 'p',
    tipo: 'prato',
    x,
    y,
    giro: 0,
    escala: 1,
  }),
  andar = (objetos: Objeto[], sala = false): Andar => {
    const a = { ...novoAndar('Térreo'), objetos };
    if (!sala) return a;
    const celulas: Record<string, string> = {};
    for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) celulas[`${x},${y}`] = 'sala';
    return { ...a, celulas };
  };
/** Largura, profundidade, altura e menor grossura do tampo do que foi montado. */
const caixa = (o: Objeto) => {
  let [u, v, h] = [0, 0, 0];
  for (const b of montarObjeto(o, 3).values())
    for (let i = 0; i < b.p.length; i += 3) {
      u = Math.max(u, Math.abs(b.p[i]) * 2);
      h = Math.max(h, b.p[i + 1]);
      v = Math.max(v, Math.abs(b.p[i + 2]) * 2);
    }
  return [u, v, h];
};

describe('mesas sob medida', () => {
  it.each<[string, Medida]>([
    ['mesa_medida', [0.5, 0.5]],
    ['mesa_medida', [7.3, 1.4]],
    ['mesa_medida', [12, 6]],
    ['mesa_redonda_medida', [0.5, 0.5]],
    ['mesa_redonda_medida', [8, 8]],
  ])('%s de %s m: o tampo tem o tamanho pedido e a altura de sempre', (tipo, medida) => {
    const [u, v, h] = caixa(mesa(medida, tipo));
    expect(u).toBeCloseTo(medida[0], 1);
    expect(Math.abs(v - medida[1])).toBeLessThan(0.03);
    expect(h).toBeCloseTo(0.78);
  });
  it('mesas compridas ganham pés, sem vão grande demais', () => {
    expect(apoios(-1, 1)).toEqual([-1, 1]);
    const l = apoios(-5.9, 5.9);
    expect(l).toHaveLength(6);
    l.slice(1).forEach((x, i) => {
      expect(x - l[i]).toBeLessThanOrEqual(2.6);
    });
  });
  it('medidas inválidas ou fora do limite são ajustadas', () => {
    const d = CATALOGO.mesa_medida;
    expect(medidaDe(d, [99, 0.1])).toEqual([12, 0.5]);
    expect(medidaDe(d, [NaN, 1])).toEqual([2, 1]);
    expect(medidaDe(CATALOGO.mesa_redonda_medida, [3, 1])).toEqual([3, 3]);
    expect(def({ tipo: 'mesa', medida: [9, 9] })).toBe(CATALOGO.mesa);
  });
  it('o prato fica em cima até a borda; na redonda, a quina é chão', () => {
    const alto = (m: Objeto, x: number, y: number) => apoio(andar([m, prato(x, y)]), prato(x, y));
    expect(alto(mesa([6, 1]), 5.9, 4)).toBeCloseTo(0.78);
    expect(alto(mesa(), 5.9, 4)).toBe(0);
    const r = mesa([6, 6], 'mesa_redonda_medida');
    expect(alto(r, 5.9, 4)).toBeCloseTo(0.78);
    expect(alto(r, 5.8, 5.8)).toBe(0);
    expect(sobre(r, { x: 5.8, y: 5.8 })).toBe(false);
  });
  it('encostada na parede, cresce para dentro da sala e leva o que está em cima', () => {
    const y = 0.1 + 0.5 / 1.5,
      a = andar([{ ...mesa(), y }, prato(4, y)], true),
      n = redimensionar(a, 'm', [2, 3]),
      [m, p] = n.objetos;
    expect(m.medida).toEqual([2, 3]);
    expect(m.y).toBeCloseTo(0.1 + 1.5 / 1.5, 3);
    expect(p.y).toBeCloseTo(m.y, 3);
    expect(redimensionar(n, 'm', [2, 1]).objetos[0].y).toBeCloseTo(y, 3);
  });
  it('no meio da sala, ou solta fora da malha, fica onde está', () => {
    for (const [x, y] of [
      [6, 6],
      [6.13, 5.87],
    ]) {
      const [m] = redimensionar(andar([{ ...mesa(), x, y }], true), 'm', [4, 2]).objetos;
      expect([m.x, m.y, m.medida]).toEqual([x, y, [4, 2]]);
    }
  });
  it('em linha, as mesas ficam encostadas no tamanho escolhido', () => {
    const l = enfileirar(
      novoProjeto(),
      0,
      [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
      ],
      'mesa_medida',
      50,
      1,
      0,
      [3, 1],
    );
    expect(l.map((o) => [o.x, o.medida])).toEqual([1, 3, 5, 7].map((x) => [x, [3, 1]]));
  });
  it('o contorno acompanha a medida de cada mesa', () => {
    const larg = (m: Medida) => Math.max(...contornoDe(mesa(m)).map((q) => q.x)) - 4;
    expect(larg([6, 1])).toBeCloseTo(2);
    expect(larg([3, 1])).toBeCloseTo(1);
  });
});
