import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  criarHistoria,
  mudarLugar,
  trocar,
  type Acoes,
  type Campo,
  type Comum,
  type Passo,
} from '../src/mapa/historia';
import { limpo } from '../src/mapa/arquivo';

interface Mapa {
  nome: string;
  lado?: number;
  hora?: number;
}
type E = Comum<Mapa, number, number[]>;
/** Um terreno de quatro números, em que a área é a posição mudada (-1: tudo). */
function monta(limite = 80) {
  const campo: Campo<number, number[]> & { v: number[] } = {
    lado: 60,
    v: [0, 0, 0, 0],
    copia: (): number[] => [...campo.v],
    recorte: (a: number, de: number[] = campo.v): number[] => (a < 0 ? [...de] : [de[a]]),
    repor: (a: number, c: number[]) => {
      if (a < 0) campo.v = [...c];
      else campo.v[a] = c[0];
    },
  };
  let s: E = {
    r: { nome: 'a', lado: 60, hora: 8 },
    antes: [] as Passo<Mapa, number, number[]>[],
    depois: [],
    pendente: false,
    aviso: '',
    carregando: '',
    marca: { tag: '', t: 0 },
  };
  const conta = { redesenhou: 0, mostrou: 0 };
  const a: Acoes<Mapa, number, number[]> = criarHistoria<Mapa, number, number[]>(
    () => s,
    (d) => {
      s = { ...s, ...d };
    },
    {
      campo,
      tudo: -1,
      limite,
      redesenhar: () => conta.redesenhou++,
      mostrar: () => conta.mostrou++,
      limpar: () => undefined,
      aoAbrir: () => ({}),
      sempreJunta: (t) => t === 'dano',
      manter: (r, atual) => ({ ...r, hora: atual.hora }),
    },
  );
  const pinta = (i: number, v: number, f?: (r: Mapa) => Mapa) => {
    const antes = campo.copia();
    campo.v[i] = v;
    a.pintou(i, antes, f);
  };
  return { a, campo, conta, pinta, s: () => s, por: (d: Partial<E>) => (s = { ...s, ...d }) };
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('mudanças seguidas com a mesma marca são um passo só; com pausa, outro', () => {
  const m = monta(),
    nome = (n: string) => m.a.mudar((r) => ({ ...r, nome: n }), 'nome');
  nome('b');
  nome('c');
  expect(m.s().antes).toHaveLength(1);
  vi.advanceTimersByTime(2000);
  nome('d');
  expect(m.s().antes).toHaveLength(2);
  m.a.desfazer();
  expect(m.s().r.nome).toBe('c');
  m.a.desfazer();
  expect(m.s().r.nome).toBe('a');
  m.a.refazer();
  m.a.refazer();
  expect(m.s().r.nome).toBe('d');
});
it('marca sem limite de tempo junta mesmo depois de uma pausa', () => {
  const m = monta();
  m.a.mudar((r) => ({ ...r, nome: 'b' }), 'dano');
  vi.advanceTimersByTime(9000);
  m.a.mudar((r) => ({ ...r, nome: 'c' }), 'dano');
  expect(m.s().antes).toHaveLength(1);
});
it('mudança que não muda nada não vira passo', () => {
  const m = monta();
  m.a.mudar((r) => r);
  expect(m.s().antes).toHaveLength(0);
  expect(m.s().pendente).toBe(false);
});
it('pincel volta só a área pintada, junto com o que mudou no mapa', () => {
  const m = monta();
  m.pinta(1, 5);
  m.pinta(2, 7, (r) => ({ ...r, nome: 'pintado' }));
  m.a.desfazer();
  expect(m.campo.v).toEqual([0, 5, 0, 0]);
  expect(m.s().r.nome).toBe('a');
  m.a.refazer();
  expect(m.campo.v).toEqual([0, 5, 7, 0]);
  expect(m.s().r.nome).toBe('pintado');
  expect(m.conta.redesenhou).toBe(2);
});
it('mudança depois do pincel não se junta a ele', () => {
  const m = monta();
  m.a.mudar((r) => ({ ...r, nome: 'b' }), 'nome');
  m.pinta(0, 1);
  m.a.mudar((r) => ({ ...r, nome: 'c' }), 'nome');
  expect(m.s().antes).toHaveLength(3);
});
it('mudar depois de desfazer apaga o que seria refeito', () => {
  const m = monta();
  m.a.mudar((r) => ({ ...r, nome: 'b' }));
  m.a.desfazer();
  m.a.mudar((r) => ({ ...r, nome: 'c' }));
  expect(m.s().depois).toHaveLength(0);
  m.a.refazer();
  expect(m.s().r.nome).toBe('c');
});
it('abrir outro mapa pode ser desfeito, com terreno e tamanho', () => {
  const m = monta();
  m.a.abrir({ nome: 'novo', lado: 120 }, [1, 2, 3, 4]);
  expect([m.campo.lado, ...m.campo.v]).toEqual([120, 1, 2, 3, 4]);
  m.a.desfazer();
  expect([m.campo.lado, ...m.campo.v]).toEqual([60, 0, 0, 0, 0]);
  expect(m.s().r.nome).toBe('a');
  expect(m.conta.mostrou).toBe(1);
});
it('o primeiro mapa carregado não entra no desfazer', () => {
  const m = monta();
  m.por({ carregando: 'Carregando…' });
  m.a.abrir({ nome: 'salvo' }, [1, 1, 1, 1], true);
  expect(m.s().antes).toHaveLength(0);
  expect(m.s().pendente).toBe(true);
});
it('desfazer não mexe no que deve ficar, e a lista tem limite', () => {
  const m = monta(3);
  for (const n of ['b', 'c', 'd', 'e']) m.a.mudar((r) => ({ ...r, nome: n }));
  expect(m.s().antes).toHaveLength(3);
  m.por({ r: { ...m.s().r, hora: 22 } });
  m.a.desfazer();
  expect(m.s().r).toMatchObject({ nome: 'd', hora: 22 });
});
it('troca um item, muda o lugar e limpa o nome do arquivo', () => {
  const l = [
    { id: 'a', v: 1 },
    { id: 'b', v: 1 },
  ];
  expect(trocar(l, 'b', { v: 2 })).toEqual([l[0], { id: 'b', v: 2 }]);
  const r: { onde?: string; vida?: { peixes?: number } } = { onde: 'ceu' };
  expect(mudarLugar(r, 'ceu')).toBe(r);
  expect(mudarLugar(r, 'mar').vida?.peixes).toBe(0.6);
  expect(mudarLugar({ ...r, vida: { peixes: 0.2 } }, 'mar').vida?.peixes).toBe(0.2);
  expect(limpo('Vale do Sol, São João!', 'regiao')).toBe('Vale_do_Sol_Sao_Joao');
  expect(limpo('???', 'regiao')).toBe('regiao');
});
