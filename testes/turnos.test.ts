import { describe, expect, it } from 'vitest';
import {
  acertar,
  comecar,
  entrar,
  lerCombate,
  passar,
  sair,
  trocarIni,
  type Combate,
} from '../src/mesa/turnos';
import type { Ficha } from '../src/mesa/estado';
const f = (id: string, x: Partial<Ficha> = {}) => ({ id, lado: 'jogador', ...x }) as Ficha,
  fs = [f('a'), f('b', { bonus: 3 }), f('c', { lado: 'inimigo', vida: 5, vidaMax: 5 })];
const dados =
    (...n: number[]) =>
    () =>
      n.shift()!,
  ids = (c: Combate) => c.ordem.map((o) => o.id).join(''),
  base = comecar(fs, dados(15, 5, 10))!;
describe('ordem de turnos', () => {
  it('vai do maior para o menor, e o bônus conta e desempata', () => {
    expect(ids(base)).toBe('acb');
    expect(base.ordem.map((o) => o.ini)).toEqual([15, 10, 8]);
    expect([base.vez, base.rodada]).toEqual(['a', 1]);
    expect(ids(comecar(fs, dados(8, 5, 8))!)).toBe('bac');
    expect(comecar([])).toBeUndefined();
  });
  it('a volta completa muda a rodada, e voltar desfaz', () => {
    let c = { ...base, andou: 4 };
    c = passar(c, fs);
    expect([c.vez, c.rodada, c.andou]).toEqual(['c', 1, 0]);
    c = passar(passar(c, fs), fs);
    expect([c.vez, c.rodada]).toEqual(['a', 2]);
    c = passar(c, fs, -1);
    expect([c.vez, c.rodada]).toEqual(['b', 1]);
    expect(passar(base, fs, -1)).toBe(base);
  });
  it('inimigo sem vida perde a vez; personagem não', () => {
    const m = [
      f('a', { vida: 0, vidaMax: 9 }),
      fs[1],
      f('c', { lado: 'inimigo', vida: 0, vidaMax: 5 }),
    ];
    expect(passar(base, m).vez).toBe('b');
    expect(passar(passar(base, m), m).vez).toBe('a');
    expect(comecar(m, dados(1, 1, 20))!.vez).toBe('b');
  });
  it('quem some do mapa sai da ordem, e a vez dele segue', () => {
    const c = passar(base, fs),
      d = acertar(c, [fs[0], fs[1]])!;
    expect([ids(d), d.vez, d.rodada]).toEqual(['ab', 'b', 1]);
    const u = acertar({ ...base, vez: 'b' }, [fs[0], fs[2]])!;
    expect([u.vez, u.rodada]).toEqual(['a', 2]);
    expect(acertar(base, fs)).toBe(base);
    expect(acertar(base, [])).toBeUndefined();
    expect(ids(sair(base, 'c', fs)!)).toBe('ab');
  });
  it('entrar e trocar o número reordena sem mudar a vez', () => {
    const g = [...fs, f('d')];
    expect(ids(entrar(base, 'd', 12, g))).toBe('adcb');
    const t = trocarIni(base, 'b', 30, fs);
    expect([ids(t), t.vez]).toEqual(['bac', 'a']);
    expect(ids(sair(entrar(base, 'd', 12, g), 'a', g)!)).toBe('dcb');
  });
  it('tirar uma ficha não traz para a ordem quem estava fora', () => {
    const g = [...fs, f('d')];
    expect(ids(sair(base, 'a', g)!)).toBe('cb');
  });
  it('lê do arquivo só o que faz sentido', () => {
    expect(lerCombate(JSON.parse(JSON.stringify(base)), fs)).toEqual(base);
    expect(
      lerCombate(
        {
          rodada: -3,
          vez: 'z',
          ordem: [{ id: 'a', ini: 4 }, { id: 'a', ini: 9 }, { id: 'x', ini: 1 }, null],
        },
        fs,
      ),
    ).toEqual({ rodada: 1, andou: 0, vez: 'a', ordem: [{ id: 'a', ini: 4 }] });
    expect(lerCombate(undefined, fs)).toBeUndefined();
    expect(lerCombate({ ordem: [] }, fs)).toBeUndefined();
  });
});
