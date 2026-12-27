import { describe, expect, it } from 'vitest';
import { novoProjeto, novoId, validar, ambienteEm, cruzado, type Projeto } from '../src/modelo';
import { trechos } from '../src/paredes';
import {
  abrirMuralhas,
  derrubar,
  erguer,
  escavar,
  gomos,
  salao,
  tunel,
  planta,
  MURO,
} from '../src/tracos';
const M = { piso: 'pedra', parede: 'pedra' },
  P = (...v: [number, number][]) => v.map(([x, y]) => ({ x, y })),
  linha = P([0, 0], [12, 0], [12, 10]),
  rua = (x: number, w = 2) => ({
    id: novoId(),
    pontos: P([x, -6], [x, 6]),
    largura: w,
    mat: 'terra',
  });
describe('muralhas', () => {
  it('cria galeria oca e passeio com ameias, no andar que faltava', () => {
    const r = erguer(novoProjeto(), 0, linha, { ...MURO, torres: false }, M)!;
    expect(r.p.andares.length).toBe(2);
    const passeio = r.p.ambientes.find((a) => a.aberto)!;
    expect(
      r.p.andares[1].formas.every((f) => f.amb === passeio.id && f.baixa?.tipo === 'ameia'),
    ).toBe(true);
    expect(trechos(r.p.andares[0]).every((t) => (t.a === undefined) !== (t.b === undefined))).toBe(
      true,
    );
  });
  it('abre dos dois lados onde passa um caminho, e acompanha quando ele muda', () => {
    const r = erguer(
        { ...novoProjeto(), caminhos: [rua(6)] },
        0,
        linha,
        { ...MURO, torres: false },
        M,
      )!,
      n = (p: Projeto) => p.andares[0].formas.flatMap((f) => f.aberturas).length;
    expect(n(r.p)).toBe(4);
    const fechado = (p: Projeto, x: number) =>
      trechos(p.andares[0]).filter(
        (t) =>
          Math.abs(t.p.y) === 1 &&
          Math.abs(t.q.y) === 1 &&
          Math.min(t.p.x, t.q.x) < x &&
          Math.max(t.p.x, t.q.x) > x,
      ).length;
    expect(fechado(r.p, 6)).toBe(0);
    expect(fechado(r.p, 3)).toBe(2);
    const m = abrirMuralhas({ ...r.p, caminhos: [rua(3)] });
    expect(fechado(m, 6)).toBe(2);
    expect(fechado(m, 3)).toBe(0);
    expect(abrirMuralhas(m)).toBe(m);
    expect(n(abrirMuralhas({ ...m, caminhos: [] }))).toBe(0);
  });
  it('respeita o que foi aberto à mão', () => {
    const r = erguer(novoProjeto(), 0, linha, { ...MURO, torres: false }, M)!,
      a = r.p.andares[0],
      p = {
        ...r.p,
        andares: [
          {
            ...a,
            formas: a.formas.map((f, i) =>
              i ? f : { ...f, aberturas: [{ s: 2, tipo: 'porta' as const }] },
            ),
          },
          r.p.andares[1],
        ],
      };
    expect(abrirMuralhas(p).andares[0].formas[0].aberturas).toEqual([{ s: 2, tipo: 'porta' }]);
  });
  it('não abre a emenda de dentro, nem para pontes', () => {
    const r = erguer(
      { ...novoProjeto(), caminhos: [{ ...rua(6), mat: 'ponte_madeira' }] },
      0,
      linha,
      MURO,
      M,
    )!;
    expect(r.p.andares[0].formas.flatMap((f) => f.aberturas)).toEqual([]);
  });
  it('fecha a volta, continua a que toca e recusa curva fechada demais', () => {
    expect(gomos(P([0, 0], [10, 0], [10, 10], [0, 10], [0, 0]), 2).length).toBe(4);
    expect(gomos(P([0, 0], [10, 0], [0, 1]), 2)).toEqual([]);
    expect(planta(P([3, 3]), MURO)).toEqual([]);
    const r = erguer(novoProjeto(), 0, linha, MURO, M)!,
      s = erguer(r.p, 0, P([12, 10], [20, 10]), MURO, M)!;
    expect(s.amb).toBe(r.amb);
    expect(s.p.ambientes.length).toBe(2);
    const d = derrubar(s.p, r.amb);
    expect(d.ambientes).toEqual([]);
    expect(d.andares.every((a) => !a.formas.length)).toBe(true);
  });
  it('sobrevive a salvar e abrir', () => {
    const r = erguer({ ...novoProjeto(), caminhos: [rua(6)] }, 0, linha, MURO, M)!;
    const s = JSON.stringify(r.p.andares);
    expect(JSON.stringify(validar(JSON.parse(JSON.stringify(r.p))).andares)).toBe(s);
  });
});
describe('cavernas', () => {
  it('salão irregular fica no retângulo, sem se cruzar', () => {
    for (let i = 0; i < 40; i++) {
      const s = salao({ x: 0, y: 0 }, { x: 4 + (i % 20), y: 4 + (i % 9) }, 1, i / 40);
      expect(cruzado(s)).toBe(false);
      expect(s.every((p) => p.x > -1.2 && p.x < 25 && p.y > -1.2 && p.y < 14)).toBe(true);
    }
  });
  it('túnel com curva fechada continua válido', () => {
    for (let i = 0; i < 30; i++) {
      const l = tunel(P([0, 0], [8, 0], [8, 4], [i % 9, 6]), 1 + (i % 5), 1, i / 30);
      expect(l.length).toBeGreaterThan(0);
      expect(l.every((q) => !cruzado(q))).toBe(true);
    }
    expect(tunel(P([0, 0]), 2, 1, 0)).toEqual([]);
  });
  it('salão e túnel viram uma caverna só, sem parede entre eles', () => {
    let r = escavar(novoProjeto(), 0, [salao({ x: 0, y: 0 }, { x: 10, y: 8 }, 0.5, 0.3)], null, M)!;
    r = escavar(r.p, 0, tunel(P([5, 4], [18, 4]), 2, 0.5, 0.4), null, M)!;
    expect(r.p.ambientes.length).toBe(1);
    expect(trechos(r.p.andares[0]).every((t) => (t.a === undefined) !== (t.b === undefined))).toBe(
      true,
    );
    for (let x = 5; x < 18; x += 0.5) expect(ambienteEm(r.p.andares[0], x, 4)).toBe(r.amb);
  });
});
