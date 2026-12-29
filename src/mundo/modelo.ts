/** Mapa de um mundo, desenhado como atlas. O papel tem 1500 unidades de largura e a altura do formato escolhido; `km` diz quanto a largura mede. */
import type { Ponto } from '../regiao/modelo';
import { coresDe, type Cores } from '../cores';
export const LARG = 1500;
/** Altura do papel aberto agora. Só `redimensionar`, em papel.ts, muda. */
export let ALTU = 1000;
export const porAltura = (v: number) => {
  ALTU = v;
};
export type TipoLinha = 'rio' | 'estrada' | 'rota' | 'muralha' | 'serra';
export interface Linha {
  id: string;
  tipo: TipoLinha;
  pontos: Ponto[];
  largura: number;
  nome?: string;
}
/** Pedaços de natureza colocados um a um. */
export type Solto =
  'montanha' | 'nevada' | 'vulcao' | 'colina' | 'arvore' | 'pinho' | 'selva' | 'galho';
export type Tema = 'sombria' | 'vulcanica' | 'gelada' | 'arida' | 'elfica';
export type TipoMarco =
  | 'capital'
  | 'cidade'
  | 'vila'
  | 'porto'
  | 'fortaleza'
  | 'ruina'
  | 'maravilha'
  | 'torre'
  | 'templo'
  | 'acampamento'
  | Solto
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
  /** cor do nome */ cor?: string;
  /** quanto o nome aparece, de 0 a 1 */ opac?: number;
  /** jeito da construção */ tema?: Tema;
  /** qual dos desenhos do mesmo tipo */ v?: number;
  /** região feita no outro editor */ mapa?: { nome: string; dados: string };
  /** km de lado do pedaço que vira região */ lado?: number;
}
/** Um país é a cor `n` pintada no papel. */
export interface Pais {
  n: number;
  nome: string;
  cor: string;
}
export const ESTILOS = ['pergaminho', 'atlas', 'pintado', 'satelite', 'tinta'] as const;
export type Estilo = (typeof ESTILOS)[number];
/** Imagem por baixo do desenho, para decalcar. Não sai na exportação. */
export interface Fundo {
  /** a imagem, dentro do arquivo */ img: string;
  /** altura dividida pela largura */ prop: number;
  x: number;
  y: number;
  /** largura no papel */ w: number;
  opac: number;
  ver: boolean;
}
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
  fundo?: Fundo;
  /** tamanho das manchas urbanas no estilo Satélite */ urbano?: number;
  /** canto da barra de escala; sem isto, embaixo à esquerda */ regua?: Ponto;
}
export const TEXTO: TipoMarco[] = ['nome', 'mar', 'titulo', 'regiao'],
  ENFEITE: TipoMarco[] = ['rosa', 'navio', 'serpente'],
  SOLTOS: TipoMarco[] = [
    'montanha',
    'nevada',
    'vulcao',
    'colina',
    'arvore',
    'pinho',
    'selva',
    'galho',
  ],
  /** O que é só desenho: não tem nome nem notas, e as estradas não encostam. */
  MUDOS: TipoMarco[] = [...ENFEITE, ...SOLTOS],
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
const fundoBom = (f?: Fundo) => !!f && /^data:image\//.test(f.img) && f.w > 0;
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
    extras = {
      ...(cores && { cores }),
      ...(fundoBom(r.fundo) && { fundo: r.fundo }),
      ...(r.regua && { regua: r.regua }),
      ...((r.urbano ?? 0) > 0 && { urbano: r.urbano }),
    },
    pos = (v: number, p: number) => (v > 0 ? v : p);
  return {
    ...extras,
    tipo: 'mundo',
    versao: 1,
    nome: r.nome || b.nome,
    km: pos(r.km, b.km),
    linhas: r.linhas,
    marcos: r.marcos,
    paises: r.paises.filter((p) => p.n > 0 && p.n <= MAX_PAISES),
    estilo: ESTILOS.includes(r.estilo) ? r.estilo : b.estilo,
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
  torre: ['Torre do Mago', 'Olho Alto', 'Agulha de Vidro'],
  templo: ['Templo do Sol', 'Santuário Antigo', 'Casa dos Ecos'],
  acampamento: ['Acampamento', 'Tendas do Vau', 'Pouso dos Nômades'],
  maravilha: ['Torre Eterna', 'Árvore do Mundo', 'Portão de Prata'],
  regiao: ['Região do Norte', 'Região Central', 'Região do Sul', 'Fronteira'],
  rosa: [''],
  navio: [''],
  serpente: [''],
};
export function sortearNome(t: TipoMarco, usados: string[] = [], ac: () => number = Math.random) {
  const l = MUDOS.includes(t) ? [''] : SO[t];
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
