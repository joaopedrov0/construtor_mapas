import { describe, expect, it } from 'vitest';
import { validar as construcao, novoProjeto } from '../src/modelo';
import { novaRegiao, validar as regiao } from '../src/regiao/modelo';
import { miniatura } from '../src/regiao/miniaturas';
import { ehPlanta } from '../src/objetos';
describe('ambiente em região e construção', () => {
  it('guarda onde o mapa fica e os efeitos, e recusa valores estranhos', () => {
    const p = construcao({ ...novoProjeto(), vida: { neve: 0.5, nada: 1 }, onde: 'mar' });
    expect(p.vida).toEqual({ neve: 0.5 });
    expect(p.onde).toBe('mar');
    const q = construcao({ ...novoProjeto(), vida: {}, onde: 'lua' });
    expect('vida' in q).toBe(false);
    expect('onde' in q).toBe(false);
    const r = regiao({ ...novaRegiao(), onde: 'ceu', telhado: 'oriental' });
    expect([r.onde, r.telhado]).toEqual(['ceu', 'oriental']);
    const s = regiao({ ...novaRegiao(), onde: 'lua', telhado: 'x' });
    expect('onde' in s || 'telhado' in s).toBe(false);
  });
  it('miniaturas orientais são válidas e diferentes das comuns', () => {
    for (const t of [
      'capital',
      'cidade',
      'vila',
      'porto',
      'castelo',
      'torre',
      'templo',
      'farol',
      'mina',
    ] as const) {
      const a = miniatura(t, 'm', () => 0)!,
        b = miniatura(t, 'm', () => 0, 0, true)!;
      expect(b.attributes.position.count).not.toBe(a.attributes.position.count);
      expect([...b.attributes.position.array].every(Number.isFinite)).toBe(true);
      expect([...b.attributes.normal.array].every(Number.isFinite)).toBe(true);
    }
  });
  it('só plantas viram algas', () => {
    const q = (tipo: string) => ehPlanta({ id: 'a', tipo, x: 0, y: 0, giro: 0, escala: 1 });
    expect(['arvore', 'pinheiro', 'arbusto'].every(q)).toBe(true);
    expect(['pedra', 'toco', 'poco', 'mesa'].some(q)).toBe(false);
  });
});
