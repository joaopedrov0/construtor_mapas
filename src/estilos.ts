/** Estilos visuais: o que combina com o quê. Só dados e funções puras, sem carregar modelos nem texturas. */
import { CATALOGO, CONSTRUIDAS, type Estilo, type Grupo } from './catalogo';
import type { Ajustes } from './glb';
import type { Projeto } from './modelo';

export const ESTILOS: [Estilo, string][] = [
  ['realista', 'Realista'],
  ['estilizado', 'Estilizado'],
];
type Uso = 'piso' | 'parede' | 'terreno' | 'telhado';
/** `papel`: o material desenhado que este substitui. `tamanho`: metros por repetição. `fundo`: profundidade das juntas, em metros, no que tem mapa de altura. */
export interface Material {
  id: string;
  nome: string;
  usos: (Uso | 'obj')[];
  papel?: string;
  tamanho: number;
  fundo?: number;
}
export type Ficha = Record<string, Partial<Ajustes>> & {
  _conjunto?: { estilo?: Estilo; creditos?: string };
};
export const FICHAS = Object.fromEntries(
  Object.entries(
    import.meta.glob<Ficha>('/conjuntos/*/conjunto.json', { import: 'default', eager: true }),
  ).map(([c, f]) => [c.split('/')[2], f]),
);
const listas = import.meta.glob<Material[]>('/conjuntos/Realista/materiais.json', {
  import: 'default',
  eager: true,
});
export const REAIS = new Map(
  Object.values(listas)
    .flat()
    .map((m) => ['realista/' + m.id, m]),
);
const DESENHADOS: Record<Uso, [string, string][]> = {
  piso: [
    ['madeira', 'Madeira'],
    ['pedra', 'Pedra'],
    ['ladrilho', 'Ladrilho'],
    ['marmore', 'Mármore'],
    ['terra', 'Terra'],
    ['tapete', 'Tapete'],
  ],
  parede: [
    ['pedra', 'Pedra'],
    ['tijolo', 'Tijolo'],
    ['madeira', 'Madeira'],
    ['reboco', 'Reboco'],
    ['rocha', 'Rocha'],
  ],
  terreno: [
    ['grama', 'Grama'],
    ['terra', 'Terra'],
    ['neve', 'Neve'],
    ['areia', 'Areia'],
    ['vazio', 'Vazio (preto)'],
  ],
  telhado: [['telhado', 'Telhas']],
};
export const estiloMat = (id: string): Estilo =>
  id.startsWith('realista/') ? 'realista' : 'estilizado';
/** Materiais de um uso no estilo pedido. O que está em uso aparece sempre. */
export const materiais = (uso: Uso, e: Estilo, todos: boolean, atual: string): [string, string][] =>
  [
    ...[...REAIS]
      .filter(([, m]) => m.usos.includes(uso))
      .map(([id, m]): [string, string] => [id, m.nome]),
    ...DESENHADOS[uso],
  ].filter(([id]) => todos || id === 'vazio' || estiloMat(id) === e || id === atual);

const daFicha = (t: string) => {
    const m = /^glb:([^/]+)\/(.+)$/.exec(t);
    return m ? FICHAS[m[1]]?.[m[2]] : undefined;
  },
  papel = (t: string) =>
    CONSTRUIDAS[t]?.papel ??
    daFicha(t)?.papel ??
    (CATALOGO[t]?.estilo === 'estilizado' && !CATALOGO[t].conjunto ? t : undefined);
export const estiloPeca = (t: string): Estilo | undefined => {
  const m = /^glb:([^/]+)\//.exec(t);
  return (
    CONSTRUIDAS[t]?.estilo ??
    (m ? FICHAS[m[1]]?._conjunto?.estilo : undefined) ??
    CATALOGO[t]?.estilo
  );
};
const REAL = new Map<string, string>();
for (const [t, d] of Object.entries(CONSTRUIDAS)) REAL.set(d.papel!, t);
for (const [c, f] of Object.entries(FICHAS))
  if (f._conjunto?.estilo === 'realista')
    for (const [a, q] of Object.entries(f as Record<string, Partial<Ajustes>>))
      if (q.papel) REAL.set(q.papel, `glb:${c}/${a}`);
/** Peças construídas que já têm um modelo melhor no conjunto. Só são lidas se um mapa ainda as usar. */
export const SUPERADAS = new Set(
  Object.entries(CONSTRUIDAS)
    .filter(([t, d]) => REAL.get(d.papel!) !== t)
    .map(([t]) => t),
);
/** Mapas feitos antes de existir o modelo melhor passam a usá-lo, menos as peças que foram pintadas. */
export function atualizar(p: Projeto): Projeto {
  const velha = (o: { tipo: string; cor?: string }) =>
    SUPERADAS.has(o.tipo) &&
    (!o.cor || daFicha(REAL.get(CONSTRUIDAS[o.tipo].papel!)!)?.pinta === 'cor');
  return p.andares.some((a) => a.objetos.some(velha))
    ? {
        ...p,
        andares: p.andares.map((a) => ({
          ...a,
          objetos: a.objetos.map((o) =>
            velha(o) ? { ...o, tipo: REAL.get(CONSTRUIDAS[o.tipo].papel!)! } : o,
          ),
        })),
      }
    : p;
}
/** A mesma peça no outro estilo; sem equivalente, devolve a própria. */
export function peca(t: string, e: Estilo) {
  const de = estiloPeca(t),
    k = papel(t);
  if (!de || de === e || !k) return t;
  return (e === 'realista' ? REAL.get(k) : k in CATALOGO ? k : undefined) ?? t;
}
export function mat(uso: Uso, id: string, e: Estilo) {
  if (estiloMat(id) === e) return id;
  if (e === 'estilizado') return REAIS.get(id)?.papel ?? id;
  return [...REAIS].find(([, m]) => m.papel === id && m.usos.includes(uso))?.[0] ?? id;
}
export const padrao = (e: Estilo): Record<Grupo, string> => ({
  movel: peca('mesa', e),
  pequeno: peca('prato', e),
  estrutura: peca('coluna', e),
  jardim: peca('arvore', e),
});
export const estiloDe = (p: Projeto): Estilo => p.estilo ?? 'estilizado';
export const telhadoDe = (p: Projeto) => p.telhado ?? 'telhado';
/** Quantas peças e materiais do projeto são de outro estilo. */
export function misturados(p: Projeto) {
  const e = estiloDe(p),
    fora = (id: string) => +(id !== 'vazio' && estiloMat(id) !== e);
  return (
    p.andares.reduce(
      (n, a) =>
        n +
        a.objetos.filter((o) => {
          const q = estiloPeca(o.tipo);
          return q && q !== e;
        }).length,
      0,
    ) +
    p.ambientes.reduce((n, a) => n + fora(a.piso) + fora(a.parede), 0) +
    fora(p.terreno) +
    fora(telhadoDe(p))
  );
}
/** Troca tudo que tem equivalente. O que não tem fica como está. */
export function converter(p: Projeto, e: Estilo): Projeto {
  return {
    ...p,
    estilo: e,
    terreno: mat('terreno', p.terreno, e),
    telhado: mat('telhado', telhadoDe(p), e),
    ...(p.caminhos
      ? { caminhos: p.caminhos.map((c) => ({ ...c, mat: mat('terreno', c.mat, e) })) }
      : {}),
    ambientes: p.ambientes.map((a) => ({
      ...a,
      piso: mat('piso', a.piso, e),
      parede: mat('parede', a.parede, e),
    })),
    andares: p.andares.map((a) => ({
      ...a,
      objetos: a.objetos.map((o) => {
        const tipo = peca(o.tipo, e);
        return tipo === o.tipo ? o : { ...o, tipo };
      }),
    })),
  };
}
