import { describe, expect, it } from 'vitest';
import {
  CONJUNTOS,
  CONJUNTOS_MUNDO,
  coresDe,
  doMundo,
  igual,
  limpas,
  so,
  TINTAS,
} from '../src/cores';
import { daAgua } from '../src/luzes';
import { novoProjeto, validar as construcao } from '../src/modelo';
import { novoMundo, validar as mundo } from '../src/mundo/modelo';
import { claridade, TONS, tonsDo } from '../src/mundo/simbolos';
import { novaRegiao, validar as regiao } from '../src/regiao/modelo';
const suja = { agua: '#ff4a0c', grama: 'vermelho', brilho: 3 },
  limpa = { agua: '#ff4a0c', brilho: 1 };
describe('cores do cenário', () => {
  it('cada editor guarda as válidas e descarta o resto', () => {
    expect(coresDe(suja)).toEqual(limpa);
    expect(limpas({ agua: undefined, brilho: 0 })).toBeUndefined();
    expect(regiao({ ...novaRegiao(60), cores: suja }).cores).toEqual(limpa);
    expect(mundo({ ...novoMundo(), cores: suja }).cores).toEqual(limpa);
    expect(construcao({ ...novoProjeto(), cores: suja }).cores).toEqual(limpa);
    for (const v of [regiao(novaRegiao(60)), mundo(novoMundo()), construcao(novoProjeto())])
      expect('cores' in v).toBe(false);
  });
  it('o conjunto leva só as tintas do editor e continua reconhecido', () => {
    const usa = ['agua', 'pedra'] as const,
      lava = CONJUNTOS.find((q) => q[0] === 'Lava')![1],
      c = so(lava, usa);
    expect(Object.keys(c)).toEqual(['agua', 'pedra']);
    expect(igual(c, lava, usa)).toBe(true);
    expect(igual({}, lava, usa)).toBe(false);
  });
  it('um mundo de conjunto pronto gera regiões do mesmo conjunto', () => {
    for (const [n, q] of CONJUNTOS_MUNDO)
      expect(doMundo(q)).toEqual(
        n === 'Natural' ? undefined : CONJUNTOS.find((k) => k[0] === n)![1],
      );
    expect(doMundo({ agua: '#123456' })).toBeUndefined();
    expect(doMundo()).toBeUndefined();
  });
  it('no mundo, a pena sempre contrasta com a terra e com o mar', () => {
    for (const estilo of ['pergaminho', 'atlas'] as const)
      for (const [n, cores] of CONJUNTOS_MUNDO) {
        const t = tonsDo({ estilo, cores });
        expect(Math.abs(claridade(t.tinta) - claridade(t.papel)), n).toBeGreaterThan(0.35);
        expect(Math.abs(claridade(t.nomeMar) - claridade(t.mar)), n).toBeGreaterThan(0.25);
      }
    expect(tonsDo({ estilo: 'tinta', cores: CONJUNTOS_MUNDO[5][1] })).toBe(TONS.tinta);
  });
  it('a água só vira fonte de luz com brilho, e em quantidade limitada', () => {
    const rio = {
        id: 'r',
        mat: 'agua',
        largura: 3,
        pontos: [
          { x: 0, y: 0 },
          { x: 400, y: 0 },
        ],
      },
      terra = { ...rio, id: 't', mat: 'terra' };
    expect(daAgua({ caminhos: [rio] })).toEqual([]);
    expect(daAgua({ caminhos: [terra], cores: { brilho: 1 } })).toEqual([]);
    const f = daAgua({ caminhos: [rio], cores: { brilho: 1, agua: '#ff4a0c' } });
    expect(f.length).toBeGreaterThan(40);
    expect(f.length).toBeLessThan(83);
    expect(f.every((q) => /^#[0-9a-f]{6}$/.test(q.cor))).toBe(true);
  });
  it('as tintas têm ordem fixa: é a dos sombreadores', () =>
    expect(TINTAS).toEqual(['grama', 'arvores', 'pedra', 'terra', 'agua', 'lavoura', 'areia']));
});
