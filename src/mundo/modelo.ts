/** Mapa de um mundo, desenhado como atlas. O papel tem sempre 1500 x 1000 unidades; `km` diz quanto isso mede de oeste a leste. */
import type { Ponto } from '../regiao/modelo';
import { coresDe, type Cores } from '../cores';
export const LARG = 1500,
  ALTU = 1000;
export type TipoLinha = 'rio' | 'estrada' | 'rota' | 'muralha';
export interface Linha {
  id: string;
  tipo: TipoLinha;
  pontos: Ponto[];
  largura: number;
  nome?: string;
}
export type TipoMarco =
  | 'capital'
  | 'cidade'
  | 'vila'
  | 'porto'
  | 'fortaleza'
  | 'ruina'
  | 'maravilha'
  | 'nome'
  | 'mar'
  | 'titulo'
  | 'rosa'
  | 'navio'
  | 'serpente'
  | 'regiao';
export interface Marco {
  id: string;
  tipo: TipoMarco;
  x: number;
  y: number;
  nome: string;
  tamanho?: number;
  giro?: number;
  /** curvatura do nome, de -1 a 1 */ arco?: number;
  notas?: string;
  /** região feita no outro editor */ mapa?: { nome: string; dados: string };
  /** km de lado do pedaço que vira região */ lado?: number;
}
/** Um país é a cor `n` pintada no papel. */
export interface Pais {
  n: number;
  nome: string;
  cor: string;
}
export type Estilo = 'pergaminho' | 'atlas' | 'tinta';
export interface Mundo {
  tipo: 'mundo';
  versao: 1;
  nome: string;
  km: number;
  linhas: Linha[];
  marcos: Marco[];
  paises: Pais[];
  estilo: Estilo;
  moldura: boolean;
  escala: boolean;
  grade: { tipo: 'hex' | 'quadrado' | 'nenhuma'; km: number };
  kmDia: number;
  kmMar: number;
  cores?: Cores;
}
export const TEXTO: TipoMarco[] = ['nome', 'mar', 'titulo', 'regiao'],
  ENFEITE: TipoMarco[] = ['rosa', 'navio', 'serpente'],
  CORES = [
    '#b5483a',
    '#3f7a94',
    '#c69433',
    '#5d8a4a',
    '#80568f',
    '#c9703a',
    '#3f8f80',
    '#a34a6b',
    '#6e7a35',
    '#4d62a0',
    '#94643c',
    '#58707c',
    '#b98a9a',
    '#8aa05a',
    '#7d3f3a',
    '#36607a',
  ],
  MAX_PAISES = 24;
export const novoId = () => Math.random().toString(36).slice(2, 9);
export const novoMundo = (): Mundo => ({
  tipo: 'mundo',
  versao: 1,
  nome: 'Mundo sem nome',
  km: 20000,
  linhas: [],
  marcos: [],
  paises: [],
  estilo: 'pergaminho',
  moldura: true,
  escala: true,
  grade: { tipo: 'nenhuma', km: 350 },
  kmDia: 30,
  kmMar: 150,
});
const num = (v: number, d = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: d }),
  dias = (km: number, v: number) => {
    const n = km / v,
      r = n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
    return `${num(r, 1)} ${r >= 2 ? 'dias' : 'dia'}`;
  };
export function viagem(
  unid: number,
  m: Pick<Mundo, 'km' | 'kmDia' | 'kmMar'>,
  por?: 'terra' | 'mar',
) {
  const km = (unid * m.km) / LARG,
    t = `${dias(km, m.kmDia)} por terra`,
    a = `${dias(km, m.kmMar)} por mar`;
  return `${num(km)} km · ${por === 'terra' ? t : por === 'mar' ? a : `${t} · ${a}`}`;
}
export function validar(d: unknown): Mundo {
  const r = d as Mundo & { andares?: unknown };
  if (r?.andares) throw new Error('Este arquivo é de uma construção, não de um mundo.');
  if ((r as { tipo?: string })?.tipo === 'regiao')
    throw new Error(
      'Este arquivo é de uma região. Abra no editor de regiões, ou coloque em um lugar do mapa.',
    );
  if (
    r?.tipo !== 'mundo' ||
    r.versao !== 1 ||
    !Array.isArray(r.linhas) ||
    !Array.isArray(r.marcos) ||
    !Array.isArray(r.paises)
  )
    throw new Error('Este arquivo não é um mundo do Construtor.');
  const b = novoMundo(),
    cores = coresDe(r.cores),
    pos = (v: number, p: number) => (v > 0 ? v : p);
  return {
    ...(cores && { cores }),
    tipo: 'mundo',
    versao: 1,
    nome: r.nome || b.nome,
    km: pos(r.km, b.km),
    linhas: r.linhas,
    marcos: r.marcos,
    paises: r.paises.filter((p) => p.n > 0 && p.n <= MAX_PAISES),
    estilo: ['pergaminho', 'atlas', 'tinta'].includes(r.estilo) ? r.estilo : b.estilo,
    moldura: r.moldura ?? true,
    escala: r.escala ?? true,
    grade: { ...b.grade, ...r.grade },
    kmDia: pos(r.kmDia, 30),
    kmMar: pos(r.kmMar, 150),
  };
}
const A = [
    'Val',
    'Kar',
    'Mor',
    'Eld',
    'Thal',
    'Ber',
    'Ast',
    'Ys',
    'Dun',
    'Nor',
    'Sar',
    'Vel',
    'Orm',
    'Lor',
    'Zar',
    'Hel',
  ],
  B = ['dó', 'ê', 'é', 'â', 'ú', 'ó'],
  C = ['ria', 'nia', 'lia', 'via', 'mia', 'thia', 'dia', 'sia'];
export const nomePais = (ac: () => number = Math.random, usados: string[] = []) => {
  let n = '';
  for (let i = 0; i < 40; i++) {
    const de = <T>(l: T[]) => l[Math.floor(ac() * l.length)];
    n = de(A) + de(B) + de(C);
    if (!usados.includes(n)) break;
  }
  return n;
};
const SO: Partial<Record<TipoMarco, string[]>> = {
  nome: [
    'Terras Baixas',
    'Costa Partida',
    'Montes Cinzentos',
    'Ermos do Leste',
    'Planície Dourada',
  ],
  mar: ['Mar das Brumas', 'Oceano Velho', 'Mar de Vidro', 'Golfo dos Ossos', 'Mar do Poente'],
  fortaleza: ['Forte Negro', 'Guarda do Norte', 'Passo de Ferro'],
  ruina: ['Ruínas de Ormund', 'Cidade Afogada', 'Salões Vazios'],
  maravilha: ['Torre Eterna', 'Árvore do Mundo', 'Portão de Prata'],
  regiao: ['Região do Norte', 'Região Central', 'Região do Sul', 'Fronteira'],
  rosa: [''],
  navio: [''],
  serpente: [''],
};
export function sortearNome(t: TipoMarco, usados: string[] = [], ac: () => number = Math.random) {
  const l = SO[t];
  if (l) return l.find((n) => !n || !usados.includes(n)) ?? l[Math.floor(ac() * l.length)];
  const f = ['mar', 'burgo', 'vau', 'forte', 'ponte', 'dale', 'porto', 'monte'];
  let n = '';
  for (let i = 0; i < 40; i++) {
    n =
      A[Math.floor(ac() * A.length)] +
      ['a', 'e', 'o', 'en', 'in'][Math.floor(ac() * 5)] +
      f[Math.floor(ac() * f.length)];
    if (!usados.includes(n)) break;
  }
  return n;
}
