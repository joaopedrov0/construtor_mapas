import { describe, expect, it } from 'vitest';
import {
  acabou,
  ativas,
  CONDICOES,
  lerCondicoes,
  parada,
  por,
  semPrazo,
  semVer,
  tirar,
  type Condicao,
} from '../src/mesa/condicoes';
import { passar, type Combate } from '../src/mesa/turnos';
import type { Ficha } from '../src/mesa/estado';
const fs = ['a', 'b', 'c'].map((id) => ({ id, lado: 'jogador' }) as Ficha),
  c0: Combate = {
    rodada: 1,
    vez: 'b',
    andou: 0,
    ordem: [
      { id: 'a', ini: 3 },
      { id: 'b', ini: 2 },
      { id: 'c', ini: 1 },
    ],
  };
const com = (id: string, condicoes?: Condicao[]) => ({ id, condicoes }),
  resta = (f: { id: string; condicoes?: Condicao[] }, c: Combate) => ativas(f, c)[0]?.restam;
describe('condições', () => {
  it('dura as vezes pedidas, para quem já jogou e para quem ainda vai jogar', () => {
    for (const id of ['a', 'b', 'c'])
      for (const n of [1, 2, 3]) {
        const f = com(id, por(com(id), 'Caído', n, c0));
        expect(resta(f, c0)).toBe(n);
        let c = c0,
          jogadas = 0;
        for (let k = 0; k < 14; k++) {
          const antes = resta(f, c);
          if (c.vez === id && antes) jogadas++;
          const d = passar(c, fs);
          if (antes) expect(resta(f, d) ?? 0).toBe(c.vez === id ? antes - 1 : antes);
          c = d;
        }
        expect(jogadas).toBe(n);
        expect(resta(f, c)).toBeUndefined();
      }
  });
  it('voltar a vez devolve a condição que acabou', () => {
    const f = com('b', por(com('b'), 'Cego', 1, c0)),
      d = passar(c0, fs);
    expect(acabou(f, c0, d)).toEqual(['Cego']);
    expect(semVer(f, d)).toBe(false);
    expect(semVer(f, passar(d, fs, -1))).toBe(true);
  });
  it('sem prazo fica até tirar; pôr de novo troca em vez de repetir', () => {
    let l = por(com('a'), 'Contido');
    expect(l).toEqual([{ nome: 'Contido' }]);
    l = por(com('a', l), 'Contido', 2, c0);
    expect(l).toHaveLength(1);
    expect(parada(com('a', l), c0)).toBe('Contido');
    expect(tirar(com('a', l), 'Contido')).toBeUndefined();
    expect(ativas(com('a', [{ nome: 'Marcado' }]))).toEqual([{ nome: 'Marcado' }]);
  });
  it('sem combate, o que tinha prazo sai', () => {
    const f = semPrazo(com('a', [{ nome: 'Cego', fim: 3 }, { nome: 'Surdo' }]));
    expect(f.condicoes).toEqual([{ nome: 'Surdo' }]);
    expect(ativas(com('a', [{ nome: 'Cego', fim: 3 }]))).toEqual([]);
  });
  it('lê do arquivo só o que faz sentido', () => {
    expect(
      lerCondicoes([
        { nome: 'Cego', fim: 2 },
        { nome: 'Cego' },
        { nome: ' ' },
        null,
        { nome: 'x'.repeat(90) },
      ]),
    ).toEqual([{ nome: 'Cego', fim: 2 }, { nome: 'x'.repeat(40) }]);
    expect(lerCondicoes('x')).toEqual([]);
    expect(Object.keys(CONDICOES)).toHaveLength(15);
  });
});
