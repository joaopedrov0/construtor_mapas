/** Mapa de uma cidade. Tudo em metros; o chão, os bairros e a mata ficam em `Chao`. As casas não são guardadas: `casario.ts` as ergue a partir do traçado. */
import { tonsDe, type Tons } from '../tons';
import { suave, type Ponto } from '../regiao/modelo';
import { coresDe, type Cores } from '../cores';
import { danosDe, type Dano } from './danos';
import { vidaDe, type Vida } from '../vida';
import { nevoaDe, type Nevoa } from '../mapa/nevoa';
import { nomeVulcao } from '../mapa/fogo';
export type { Ponto };
/** Em terra quando vazio. */
import type { Onde } from '../ilha';
export type Telhas = 'comum' | 'oriental';
export { foraDaIlha, raioIlha, type Onde } from '../ilha';
export type TipoVia = 'avenida' | 'rua' | 'viela' | 'estrada' | 'ponte' | 'rio' | 'muralha';
export interface Via {
  id: string;
  tipo: TipoVia;
  pontos: Ponto[];
  /** m */ largura: number;
  nome?: string;
  /** só nas pontes: metros das pontas até o chão */ alta?: number;
  /** a última ponta, se tiver outra altura */ altaFim?: number;
}
export type TipoBairro =
  'comum' | 'comercial' | 'nobre' | 'pobre' | 'porto' | 'militar' | 'sagrado' | 'praca' | 'jardim';
/** Movimento de 0 a 1 na madrugada, manhã, tarde e noite. */
export type Ritmo = [number, number, number, number];
export interface Bairro {
  n: number;
  nome: string;
  tipo: TipoBairro;
  telhado?: Telhas;
  /** cores próprias das casas */ tons?: Tons;
  ritmo?: Ritmo;
  notas?: string;
  /** uma anotação por período */ avisos?: string[];
}
export type TipoMarco =
  | 'castelo'
  | 'palacio'
  | 'templo'
  | 'mercado'
  | 'taverna'
  | 'guilda'
  | 'quartel'
  | 'torre'
  | 'biblioteca'
  | 'arena'
  | 'ferreiro'
  | 'moinho'
  | 'fonte'
  | 'cemiterio'
  | 'doca'
  | 'casa'
  | 'vulcao'
  | 'area';
export interface Marco {
  id: string;
  tipo: TipoMarco;
  x: number;
  y: number;
  nome: string;
  tamanho?: number;
  giro?: number;
  /** só do vulcão: 0 é adormecido, vazio é 1 */ fumaca?: number;
  /** vazio segue a cidade */ telhado?: Telhas;
  tons?: Tons;
  ritmo?: Ritmo;
  notas?: string;
  avisos?: string[];
  /** construção feita no outro editor */ mapa?: { nome: string; dados: string };
}
export type Filtro = '' | 'pergaminho' | 'pb';
export { COR_NATURAL, TINTAS, type Cores, type Tinta } from '../cores';
export interface Cidade {
  tipo: 'cidade';
  versao: 1;
  nome: string;
  /** lado do mapa, em metros */ lado: number;
  vias: Via[];
  bairros: Bairro[];
  marcos: Marco[];
  /** casas apagadas à mão */ vazios: { x: number; y: number; r: number }[];
  /** 0 a 24 */ hora: number;
  filtro: Filtro;
  cores?: Cores;
  vida?: Vida;
  nevoa?: Nevoa;
  onde?: Onde;
  telhado?: 'oriental';
  tons?: Tons;
  /** árvores da mata e das ruas; vazio mistura as duas */ arvores?: 'copa' | 'pinheiro';
  danos?: Dano[];
  grade: { tipo: 'hex' | 'quadrado' | 'nenhuma'; m: number };
  /** metros por minuto, a pé */ passo: number;
}

export const LADOS: [number, string][] = [
    [600, 'Vila'],
    [1200, 'Cidade'],
    [2400, 'Capital'],
    [3000, 'Reino'],
  ],
  MAX_BAIRROS = 40;
export const novoId = () => Math.random().toString(36).slice(2, 9);
export const novaCidade = (lado = 1200): Cidade => ({
  tipo: 'cidade',
  versao: 1,
  nome: 'Cidade sem nome',
  lado,
  vias: [],
  bairros: [],
  marcos: [],
  vazios: [],
  hora: 10,
  filtro: '',
  grade: { tipo: 'nenhuma', m: 50 },
  passo: 75,
});
export const LARGURA: Record<TipoVia, number> = {
  avenida: 9,
  rua: 5.5,
  viela: 3,
  estrada: 6,
  ponte: 6,
  rio: 22,
  muralha: 3.4,
};
/** Vias no chão, com calçamento e casas dos lados. */
export const anda = (t: TipoVia) => t !== 'rio' && t !== 'muralha' && t !== 'ponte';
export const ALTA_MAX = 40;
export const NOME_BAIRRO: Record<TipoBairro, string> = {
  comum: 'Moradias',
  comercial: 'Comércio',
  nobre: 'Nobre',
  pobre: 'Pobre',
  porto: 'Porto',
  militar: 'Militar',
  sagrado: 'Sagrado',
  praca: 'Praça',
  jardim: 'Jardim',
};
export const COR_BAIRRO: Record<TipoBairro, string> = {
  comum: '#c9a56b',
  comercial: '#d9793f',
  nobre: '#8d6bc4',
  pobre: '#8a7a68',
  porto: '#3f8fae',
  militar: '#b34a45',
  sagrado: '#e2d28a',
  praca: '#cfcabc',
  jardim: '#6fa552',
};

// ---- horário e movimento
export const PERIODOS = ['Madrugada', 'Manhã', 'Tarde', 'Noite'],
  CENTROS = [3, 9, 15, 21];
export const RITMO_BAIRRO: Record<TipoBairro, Ritmo> = {
  comum: [0.04, 0.5, 0.55, 0.25],
  comercial: [0.05, 0.9, 0.8, 0.3],
  nobre: [0.03, 0.25, 0.35, 0.3],
  pobre: [0.15, 0.45, 0.5, 0.55],
  porto: [0.45, 0.85, 0.6, 0.4],
  militar: [0.2, 0.45, 0.45, 0.25],
  sagrado: [0.04, 0.5, 0.3, 0.2],
  praca: [0.06, 0.8, 0.75, 0.45],
  jardim: [0.02, 0.25, 0.5, 0.15],
};
export const RITMO_MARCO: Record<TipoMarco, Ritmo> = {
  castelo: [0.15, 0.4, 0.45, 0.3],
  palacio: [0.05, 0.3, 0.4, 0.55],
  templo: [0.05, 0.75, 0.35, 0.4],
  mercado: [0.05, 1, 0.8, 0.1],
  taverna: [0.35, 0.15, 0.45, 1],
  guilda: [0.05, 0.6, 0.7, 0.3],
  quartel: [0.3, 0.5, 0.5, 0.35],
  torre: [0.1, 0.15, 0.2, 0.25],
  biblioteca: [0.02, 0.4, 0.6, 0.1],
  arena: [0.02, 0.2, 0.95, 0.4],
  ferreiro: [0.02, 0.7, 0.65, 0.1],
  moinho: [0.05, 0.5, 0.4, 0.05],
  fonte: [0.05, 0.7, 0.6, 0.35],
  cemiterio: [0.02, 0.1, 0.12, 0.03],
  doca: [0.7, 0.9, 0.55, 0.35],
  casa: [0.05, 0.3, 0.3, 0.3],
  vulcao: [0, 0, 0, 0],
  area: [0, 0, 0, 0],
};
/** Quanto cada período pesa em uma hora: no meio dele, só ele; entre dois, um pouco de cada. */
export function pesos(h: number): Ritmo {
  const r: Ritmo = [0, 0, 0, 0],
    u = ((((h - 3) % 24) + 24) % 24) / 6,
    i = Math.floor(u) % 4,
    t = u - Math.floor(u),
    s = t * t * (3 - 2 * t);
  r[i] = 1 - s;
  r[(i + 1) % 4] += s;
  return r;
}
export const periodo = (h: number) => Math.floor((((h % 24) + 24) % 24) / 6);
export const atividade = (r: Ritmo, h: number) => pesos(h).reduce((s, p, i) => s + p * r[i], 0);
export const ritmoDe = (q: Bairro | Marco): Ritmo =>
  q.ritmo ?? ('n' in q ? RITMO_BAIRRO[q.tipo] : RITMO_MARCO[q.tipo]);
export const nivel = (v: number) =>
  v < 0.07
    ? 'Deserto'
    : v < 0.2
      ? 'Quase vazio'
      : v < 0.4
        ? 'Calmo'
        : v < 0.65
          ? 'Movimentado'
          : v < 0.85
            ? 'Cheio'
            : 'Lotado';
export const relogio = (h: number) => {
  const m = Math.round(h * 60) % 1440;
  return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
};
/** 1 de dia, 0 de noite, com a passagem no nascer e no pôr do sol. */
export const claridade = (h: number) => {
  const f = (a: number, b: number) => {
    const v = Math.max(0, Math.min(1, (h - a) / (b - a)));
    return v * v * (3 - 2 * v);
  };
  return f(5, 7) * (1 - f(17.4, 19.4));
};

const num = (v: number, d = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: d });
/** "420 m · 6 minutos a pé" */
export function caminhada(m: number, passo: number) {
  const t = Math.max(1, Math.round(m / passo));
  return `${m >= 1000 ? `${num(m / 1000, 1)} km` : `${num(m)} m`} · ${t} ${t > 1 ? 'minutos' : 'minuto'} a pé`;
}
export const traco = (v: Pick<Via, 'pontos'>): Ponto[] => suave(v.pontos);

export function validar(d: unknown): Cidade {
  const r = d as Cidade & { andares?: unknown };
  if (r?.andares)
    throw new Error(
      'Este arquivo é de uma construção. Abra no editor de construções, ou coloque em um lugar da cidade.',
    );
  const outro = (r as { tipo?: string })?.tipo;
  if (outro === 'regiao' || outro === 'mundo')
    throw new Error(
      `Este arquivo é de ${outro === 'mundo' ? 'um mundo' : 'uma região'}, não de uma cidade.`,
    );
  if (
    r?.tipo !== 'cidade' ||
    r.versao !== 1 ||
    !(r.lado > 0) ||
    ![r.vias, r.marcos, r.bairros].every(Array.isArray)
  )
    throw new Error('Este arquivo não é uma cidade do Construtor.');
  const b = novaCidade(r.lado),
    cores = coresDe(r.cores),
    vida = vidaDe(r.vida),
    nevoa = nevoaDe(r.nevoa),
    danos = danosDe(r.danos),
    tons = tonsDe(r.tons);
  return {
    ...(tons && { tons }),
    ...(r.arvores === 'copa' || r.arvores === 'pinheiro' ? { arvores: r.arvores } : {}),
    ...(cores && { cores }),
    ...(vida && { vida }),
    ...(nevoa && { nevoa }),
    ...(danos && { danos }),
    ...(r.onde === 'ceu' || r.onde === 'mar' ? { onde: r.onde } : {}),
    ...(r.telhado === 'oriental' ? { telhado: 'oriental' as const } : {}),
    tipo: 'cidade',
    versao: 1,
    nome: r.nome || b.nome,
    lado: r.lado,
    vias: r.vias,
    bairros: r.bairros.filter((q) => q.n > 0 && q.n <= MAX_BAIRROS),
    marcos: r.marcos,
    vazios: Array.isArray(r.vazios) ? r.vazios : [],
    hora: r.hora >= 0 && r.hora <= 24 ? r.hora : b.hora,
    filtro: ['', 'pergaminho', 'pb'].includes(r.filtro) ? r.filtro : '',
    grade: { ...b.grade, ...r.grade },
    passo: r.passo > 0 ? r.passo : b.passo,
  };
}

const NB: Record<TipoBairro, string[]> = {
  comum: [
    'Vila dos Oleiros',
    'Bairro Velho',
    'Ladeira Alta',
    'Vila do Poço',
    'Bairro das Cerejeiras',
    'Rua Comprida',
    'Vila Nova',
    'Baixada',
  ],
  comercial: [
    'Bairro dos Mercadores',
    'Rua do Ouro',
    'Bazar Velho',
    'Alfaiates',
    'Rua das Especiarias',
  ],
  nobre: ['Colina dos Nobres', 'Alto do Falcão', 'Jardins Reais', 'Monte Claro'],
  pobre: ['Lamaçal', 'Becos Tortos', 'Fora dos Muros', 'Vila das Cinzas', 'Buraco'],
  porto: ['Cais Velho', 'Bairro dos Marinheiros', 'Armazéns', 'Ribeira'],
  militar: ['Bairro da Guarda', 'Campo de Armas'],
  sagrado: ['Bairro dos Sinos', 'Claustro', 'Terra Santa'],
  praca: ['Praça do Mercado', 'Praça da Coroa', 'Largo do Leão', 'Praça Velha'],
  jardim: ['Jardim das Rosas', 'Bosque da Rainha', 'Horto'],
};
const NM: Partial<Record<TipoMarco, string[]>> = {
  castelo: ['Castelo da Alvorada', 'Fortaleza Cinzenta'],
  palacio: ['Palácio do Regente', 'Solar dos Valmor', 'Mansão do Barão'],
  templo: ['Templo do Sol', 'Catedral Branca', 'Capela dos Sinos'],
  mercado: ['Mercado Central', 'Feira Velha'],
  taverna: [
    'O Javali Dourado',
    'A Caneca Furada',
    'O Corvo Bêbado',
    'O Último Gole',
    'Três Lanternas',
  ],
  guilda: ['Guilda dos Aventureiros', 'Guilda dos Mercadores', 'Casa dos Escribas'],
  quartel: ['Quartel da Guarda', 'Casa de Armas'],
  torre: ['Torre do Arcano', 'Torre da Maga'],
  biblioteca: ['Biblioteca Antiga', 'Arquivo Real'],
  arena: ['Arena de Areia', 'Coliseu'],
  ferreiro: ['Bigorna Negra', 'Forja do Anão'],
  moinho: ['Moinho Velho', 'Moinho do Rio'],
  fonte: ['Fonte dos Desejos', 'Poço do Largo'],
  cemiterio: ['Campo Santo', 'Cemitério Velho'],
  doca: ['Doca do Rei', 'Cais da Lua', 'Doca dos Pescadores'],
  casa: [
    'Casa do Boticário',
    'Casa da Vidente',
    'Loja de Itens Mágicos',
    'Casa do Prefeito',
    'Padaria',
  ],
  area: ['Campos do Sul', 'Costa', 'Várzea'],
};
const livre = (l: string[], u: string[], ac: () => number) => {
  const s = l.filter((n) => !u.includes(n));
  return s.length
    ? s[Math.floor(ac() * s.length)]
    : `${l[Math.floor(ac() * l.length)]} ${u.length + 1}`;
};
export const nomeBairro = (t: TipoBairro, usados: string[] = [], ac: () => number = Math.random) =>
    livre(NB[t], usados, ac),
  nomeMarco = (t: TipoMarco, usados: string[] = [], ac: () => number = Math.random) =>
    t === 'vulcao' ? nomeVulcao(usados) : livre(NM[t]!, usados, ac);
/** Lugares que são uma construção; o vulcão e os nomes de área não são. */
export const construido = (m: Pick<Marco, 'tipo'>) => m.tipo !== 'area' && m.tipo !== 'vulcao';
export const nomeCidade = (ac: () => number = Math.random) => {
  const de = (l: string[]) => l[Math.floor(ac() * l.length)];
  return `${de(['Porto', 'Vau', 'Monte', 'Pedra', 'Vila', 'Forte', 'Ponte', 'Campo'])} ${de(['Claro', 'do Corvo', 'do Rei', 'Alto', 'da Bruma', 'do Lobo', 'dos Ventos', 'Velho', 'da Aurora'])}`;
};
