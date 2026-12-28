import { describe, expect, it } from 'vitest';
import { torre } from '../src/exemplo';
import { montarEstrutura, montarObjetos, type Baldes, type Opcoes } from '../src/geometria';
import type { Projeto } from '../src/modelo';
import { alturaNoTelhado } from '../src/noTelhado';
import { daEstrutura, dosObjetos, Estoque, iguais } from '../src/prontas';
import { RUIDO, sorte, texturaDeRuido } from '../src/ruido';

const o: Opcoes = { alturaParede: () => Infinity, luz: 1, telhado: true, corte: Infinity },
  resumo = (B: Baldes) =>
    JSON.stringify(
      [...B].map(([k, b]) => [k, b.p.map((v) => Math.round(v * 1e3)), b.c, b.i.length]),
    ),
  andar = (p: Projeto, f: (a: Projeto['andares'][number]) => object, n = 0): Projeto => ({
    ...p,
    andares: p.andares.map((a, i) => (i === n ? { ...a, ...f(a) } : a)),
  }),
  p = torre(),
  MUDAM: [string, Projeto][] = [
    ['nome', { ...p, nome: 'outro' }],
    ['hora', { ...p, sol: { ...p.sol, periodo: 'noite' } }],
    ['efeitos', { ...p, efeitos: { grama: 1, nevoa: 1 } }],
    ['vida', { ...p, vida: { neve: 1 } }],
    ['mar', { ...p, onde: 'mar' }],
    ['copas', { ...p, copas: 0.2 }],
    ['curvas', { ...p, curvas: true }],
    ['tom do telhado', { ...p, tomTelhado: '#336699' }],
    ['formato do telhado', { ...p, cobertura: undefined }],
    ['peça no telhado', { ...p, noTelhado: [{ id: 'c', tipo: 'chamine', x: 4, y: 4 }] }],
    ['piso', { ...p, ambientes: p.ambientes.map((a) => ({ ...a, tomPiso: '#ff0000' })) }],
    ['altura', andar(p, (a) => ({ altura: a.altura + 1 }))],
    ['célula', andar(p, (a) => ({ celulas: { ...a.celulas, '40,40': p.ambientes[0].id } }))],
    ['relevo', andar(p, () => ({ relevo: { '0,0': 2, '1,0': 2, '0,1': 2, '1,1': 2 } }))],
    ['objetos', andar(p, (a) => ({ objetos: a.objetos.slice(1) }))],
    ['nome do andar', andar(p, () => ({ nome: 'x' }))],
  ];
describe('peças guardadas', () => {
  const E = p.andares.map((_, i) => resumo(montarEstrutura(p, i, o))),
    O = p.andares.map((_, i) => resumo(montarObjetos(p, i, o)));
  it.each(MUDAM)('%s: o que muda de forma nunca é reaproveitado', (_, q) => {
    q.andares.forEach((_, i) => {
      if (resumo(montarEstrutura(q, i, o)) !== E[i])
        expect(iguais(daEstrutura(p), daEstrutura(q))).toBe(false);
      if (resumo(montarObjetos(q, i, o)) !== O[i])
        expect(iguais(dosObjetos(p), dosObjetos(q))).toBe(false);
    });
  });
  it('nome, hora, efeitos e móveis não remontam paredes', () => {
    for (const n of ['nome', 'hora', 'efeitos', 'copas', 'objetos', 'nome do andar']) {
      const q = MUDAM.find((m) => m[0] === n)?.[1] ?? p;
      expect(iguais(daEstrutura(p), daEstrutura(q)), n).toBe(true);
    }
  });
  it('refaz só quando precisa e devolve a mesma geometria', () => {
    const e = new Estoque(),
      pega = (q: Projeto) => e.pegar('0', q, daEstrutura(q), () => montarEstrutura(q, 0, o)),
      a = pega(p);
    expect(pega({ ...p, nome: 'b' })).toBe(a);
    expect(e.feitas).toBe(1);
    expect(pega(MUDAM[11][1])).not.toBe(a);
    expect(e.feitas).toBe(2);
  });
  it('a altura do telhado acompanha as peças reaproveitadas, com e sem relevo', () => {
    for (const q of [p, MUDAM[13][1]]) {
      const e = new Estoque(),
        pega = (q: Projeto) =>
          q.andares.forEach((_, i) =>
            e.pegar(String(i), q, daEstrutura(q), () => montarEstrutura(q, i, o)),
          ),
        novo = { ...q, nome: 'b' },
        pontos = Array.from({ length: 400 }, (_, i) => [(i % 20) + 0.5, Math.floor(i / 20) + 0.5]);
      pega(q);
      const antes = pontos.map(([x, y]) => alturaNoTelhado(q, x, y));
      pega(novo);
      expect(e.feitas).toBe(q.andares.length);
      expect(Math.max(...antes)).toBeGreaterThan(0);
      expect(pontos.map(([x, y]) => alturaNoTelhado(novo, x, y))).toEqual(antes);
    }
  });
});
describe('ruído pronto', () => {
  it('sorteios bem espalhados, sempre os mesmos', () => {
    const l = Array.from(
      { length: 4096 },
      (_, i) => sorte((i % 64) - 32, Math.floor(i / 64) - 32)[0],
    );
    expect(Math.min(...l)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...l)).toBeLessThan(1);
    expect(l.reduce((a, b) => a + b, 0) / l.length).toBeCloseTo(0.5, 1);
    expect(new Set(l).size).toBeGreaterThan(3800);
    expect(texturaDeRuido()).toBe(texturaDeRuido());
    expect(texturaDeRuido().image.width).toBe(RUIDO);
  });
});
