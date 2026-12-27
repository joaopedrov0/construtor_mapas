/** Condições das fichas. O fim é marcado em uma rodada, e não em uma contagem: assim, voltar a vez devolve o que tinha acabado. */
import type { Ficha } from './estado';
import type { Combate } from './turnos';
export interface Condicao {
  nome: string;
  /** acaba no fim da vez da ficha nesta rodada; vazio dura até ser tirada */ fim?: number;
}
interface Tipo {
  icone: string;
  cor: string;
  /** não sai do lugar */ para?: boolean;
  /** não enxerga */ cego?: boolean;
}
/** Desenhos de traço em uma grade de 24. */
export const CONDICOES: Record<string, Tipo> = {
  Agarrado: {
    cor: '#e0a458',
    para: true,
    icone:
      'M7 12V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V6a1.5 1.5 0 0 1 3 0v5M16 11V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-4 0-5-3-8-7a1.5 1.5 0 0 1 3-2',
  },
  Amedrontado: {
    cor: '#b99be8',
    icone:
      'M5 21V11a7 7 0 0 1 14 0v10l-3-2-2 2-2-2-2 2-2-2zM9.5 10v1.5M14.5 10v1.5M10.5 16a1.5 1.5 0 0 1 3 0',
  },
  Atordoado: {
    cor: '#f0d264',
    para: true,
    icone: 'M12 3l2.5 6 6.5.5-5 4.200 1.600 6.300-5.600-3.5L6.400 20 8 13.700 3 9.5 9.5 9z',
  },
  Caído: { cor: '#e0a458', icone: 'M12 3v12M7 10l5 5 5-5M4 20h16' },
  Cego: { cor: '#c9d1d3', cego: true, icone: 'M2 12c5-8 15-8 20 0c-5 8-15 8-20 0M4 4l16 16' },
  Concentrado: {
    cor: '#7cc4f0',
    icone: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 11.5v1',
  },
  Contido: {
    cor: '#e0a458',
    para: true,
    icone: 'M10 14l4-4M8 11l-3 3a3.5 3.5 0 0 0 5 5l3-3M16 13l3-3a3.5 3.5 0 0 0-5-5l-3 3',
  },
  Enfeitiçado: {
    cor: '#f08fb4',
    icone: 'M12 20C4 14 3 11 3 8.5a4.5 4.5 0 0 1 9-1a4.5 4.5 0 0 1 9 1C21 11 20 14 12 20z',
  },
  Envenenado: {
    cor: '#8fd16a',
    icone: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.5 14a2.5 2.5 0 0 0 2.5 3',
  },
  Exausto: { cor: '#c9d1d3', icone: 'M4 5h8l-8 8h8M14 12h6l-6 7h6' },
  Inconsciente: {
    cor: '#f08a7c',
    para: true,
    cego: true,
    icone:
      'M5 12a7 7 0 1 1 14 0c0 2-1 3-2 4v4H7v-4c-1-1-2-2-2-4zM8 10l3 3M11 10l-3 3M13 10l3 3M16 10l-3 3',
  },
  Invisível: {
    cor: '#7cc4f0',
    icone:
      'M12 3a4 4 0 0 1 4 4M8 7a4 4 0 0 1 1.5-3M16 9.5a4 4 0 0 1-3 1.5M9.5 10.5L9 10M5 21c0-2 .5-3.5 1.5-4.800M9.5 14.300c1.600-.5 3.400-.5 5 0M17.5 16.200c1 1.300 1.5 2.800 1.5 4.800',
  },
  Paralisado: { cor: '#f0d264', para: true, icone: 'M13 2L5 13h6l-1 9 9-12h-6z' },
  Petrificado: {
    cor: '#c9d1d3',
    para: true,
    icone: 'M4 19l3-11 6-4 6 5 1 10zM7 8l5 4 7-3M12 12l-1 7',
  },
  Surdo: { cor: '#c9d1d3', icone: 'M7 10a5 5 0 0 1 9-3M17 11c0 3-3 4-3 7a3 3 0 0 1-5 2M4 4l16 16' },
};
const OUTRA: Tipo = {
  cor: '#d7dedc',
  icone: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8v5M12 16v.01',
};
export const tipoDe = (nome: string) => CONDICOES[nome] ?? OUTRA;
/** A vez da ficha nesta rodada já terminou? */
const jogou = (id: string, c: Combate) => {
  const i = c.ordem.findIndex((o) => o.id === id);
  return i >= 0 && i < c.ordem.findIndex((o) => o.id === c.vez);
};
export interface Ativa {
  nome: string;
  /** vezes que a ficha ainda joga com ela */ restam?: number;
}
type F = Pick<Ficha, 'id' | 'condicoes'>;
export function ativas(f: F, c?: Combate): Ativa[] {
  return (f.condicoes ?? []).flatMap((q) => {
    if (q.fim === undefined) return [{ nome: q.nome }];
    if (!c) return [];
    const restam = q.fim - c.rodada + (jogou(f.id, c) ? 0 : 1);
    return restam > 0 ? [{ nome: q.nome, restam }] : [];
  });
}
/** Põe ou troca uma condição. `rodadas` conta as vezes que a ficha ainda joga com ela. */
export function por(f: F, nome: string, rodadas?: number, c?: Combate): Condicao[] {
  const q: Condicao =
      rodadas && c ? { nome, fim: c.rodada + rodadas - (jogou(f.id, c) ? 0 : 1) } : { nome },
    l = f.condicoes ?? [],
    i = l.findIndex((k) => k.nome === nome);
  return i < 0 ? [...l, q] : l.map((k, j) => (j === i ? q : k));
}
export const tirar = (f: F, nome: string): Condicao[] | undefined => {
  const l = (f.condicoes ?? []).filter((q) => q.nome !== nome);
  return l.length ? l : undefined;
};
/** O que acabou entre dois momentos do combate. */
export const acabou = (f: F, a: Combate, b: Combate) => {
  const fica = new Set(ativas(f, b).map((q) => q.nome));
  return ativas(f, a)
    .filter((q) => !fica.has(q.nome))
    .map((q) => q.nome);
};
export const parada = (f: F, c?: Combate) => ativas(f, c).find((q) => tipoDe(q.nome).para)?.nome;
export const semVer = (f: F, c?: Combate) => ativas(f, c).some((q) => tipoDe(q.nome).cego);
/** Sem combate não há rodadas: o que tinha prazo sai. */
export const semPrazo = <T extends F>(f: T): T =>
  f.condicoes?.some((q) => q.fim !== undefined)
    ? { ...f, condicoes: f.condicoes.filter((q) => q.fim === undefined) }
    : f;
export function lerCondicoes(d: unknown): Condicao[] {
  if (!Array.isArray(d)) return [];
  const ja = new Set<string>(),
    r: Condicao[] = [];
  for (const q of d as Condicao[]) {
    const nome = typeof q?.nome === 'string' ? q.nome.trim().slice(0, 40) : '';
    if (!nome || ja.has(nome) || r.length >= 20) continue;
    ja.add(nome);
    r.push(
      typeof q.fim === 'number' && isFinite(q.fim) ? { nome, fim: Math.round(q.fim) } : { nome },
    );
  }
  return r;
}
