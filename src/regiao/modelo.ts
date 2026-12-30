/** Mapa de uma região. Distâncias em km, alturas em metros; o relevo e os climas ficam em `Terreno`. */
import { tonsDe, type Tons } from '../tons';
import { coresDe, type Cores } from '../cores';
import { vidaDe, type Vida } from '../vida';
import { nevoaDe, type Nevoa } from '../mapa/nevoa';
import { ondeDe, type Onde } from '../ilha';
import { nomeVulcao } from '../mapa/fogo';
export type Telhas = 'comum' | 'oriental';
export interface Ponto {
  x: number;
  y: number;
}
export type TipoLinha = 'rio' | 'estrada' | 'trilha' | 'rota';
export interface Linha {
  id: string;
  tipo: TipoLinha;
  pontos: Ponto[];
  /** km; no rio, a da foz */ largura: number;
  nome?: string;
}
export type TipoMarco =
  | 'capital'
  | 'cidade'
  | 'vila'
  | 'porto'
  | 'acampamento'
  | 'castelo'
  | 'torre'
  | 'templo'
  | 'farol'
  | 'mina'
  | 'ruina'
  | 'caverna'
  | 'covil'
  | 'pedras'
  | 'vortice'
  | 'vulcao'
  | 'area';
export interface Marco {
  id: string;
  tipo: TipoMarco;
  x: number;
  y: number;
  nome: string;
  /** 1 é o normal */ tamanho?: number;
  giro?: number;
  /** só do vórtice */ cor?: string;
  /** só do vulcão: 0 é adormecido, vazio é 1 */ fumaca?: number;
  /** vazio segue a região */ telhado?: Telhas;
  tons?: Tons;
  notas?: string;
  /** construção feita no outro editor: nome e o arquivo inteiro */ mapa?: {
    nome: string;
    dados: string;
  };
}
export type TipoGrade = 'hex' | 'quadrado' | 'nenhuma';
export type Filtro = '' | 'pergaminho' | 'pb';
export interface Cena {
  /** de onde vem o sol, em graus a partir do norte */ azimute: number;
  elevacao: number;
  /** acima desta altura, em metros, há neve; 0 desliga */ neve: number;
  /** quantas vezes o relevo é mais alto do que seria */ exagero: number;
  filtro: Filtro;
  /** luz da lua no lugar do sol */ noite?: boolean;
}
export interface Regiao {
  tipo: 'regiao';
  versao: 1;
  nome: string;
  /** lado do mapa, em km */ lado: number;
  linhas: Linha[];
  marcos: Marco[];
  grade: { tipo: TipoGrade; km: number };
  cena: Cena;
  /** km por dia de viagem */ kmDia: number;
  cores?: Cores;
  vida?: Vida;
  nevoa?: Nevoa;
  onde?: Onde;
  telhado?: 'oriental';
  tons?: Tons;
  /** árvores das florestas; vazio mistura as duas */ arvores?: Arvores;
}
export type Arvores = 'copa' | 'pinheiro';

export const LADOS: [number, string][] = [
  [30, 'Pequena'],
  [60, 'Média'],
  [120, 'Grande'],
  [300, 'País'],
  [1250, 'Continente'],
];
export const CENA: Cena = { azimute: 315, elevacao: 38, neve: 2400, exagero: 1.6, filtro: '' };
export const novoId = () => Math.random().toString(36).slice(2, 9);
export const novaRegiao = (lado = 60): Regiao => ({
  tipo: 'regiao',
  versao: 1,
  nome: 'Região sem nome',
  lado,
  linhas: [],
  marcos: [],
  grade: {
    tipo: 'hex',
    km: lado <= 30 ? 2.5 : lado >= 500 ? 50 : lado >= 250 ? 25 : lado >= 120 ? 10 : 5,
  },
  cena: { ...CENA },
  kmDia: 30,
});
/** Largura normal de cada linha, em km, em uma região de 60 km. */
export const LARGURA: Record<TipoLinha, number> = {
  rio: 0.5,
  estrada: 0.26,
  trilha: 0.18,
  rota: 0.18,
};
/** Miniaturas e árvores crescem com o mapa, para continuarem visíveis. */
export const escala = (lado: number) => lado / 60;

export const comprimento = (p: Ponto[]) =>
  p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);
const num = (v: number, d = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: d });
/** "42 km · 1,4 dia" */
export function viagem(km: number, kmDia: number) {
  const d = km / kmDia,
    n = Math.round(d * 10) / 10;
  return `${num(km)} km · ${d < 0.1 ? 'menos de 0,1 dia' : `${num(n)} ${n >= 2 ? 'dias' : 'dia'}`}`;
}

/** Linha suave que passa por todos os pontos. */
export function suave(p: Ponto[]): Ponto[] {
  const v = p.filter((q, i) => !i || Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) > 1e-3);
  if (v.length < 3) return v;
  const r = [v[0]];
  for (let i = 0; i < v.length - 1; i++) {
    const a = v[i - 1] ?? v[i],
      b = v[i],
      c = v[i + 1],
      d = v[i + 2] ?? c,
      n = 12;
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        f = (a: number, b: number, c: number, d: number) =>
          0.5 *
          (2 * b +
            (c - a) * t +
            (2 * a - 5 * b + 4 * c - d) * t * t +
            (3 * b - a - 3 * c + d) * t * t * t);
      r.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) });
    }
  }
  return r;
}
/** O desenho de uma linha no mapa: suave e, no rio, com pequenas curvas naturais. */
export function tracado(l: Pick<Linha, 'tipo' | 'pontos'>, z = 1): Ponto[] {
  const p = suave(l.pontos);
  if (l.tipo !== 'rio' || p.length < 2) return p;
  const r: Ponto[] = [p[0]],
    total = comprimento(p);
  let s = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      d = Math.hypot(b.x - a.x, b.y - a.y),
      n = Math.max(1, Math.ceil(d / (0.15 * z)));
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        u = (s + d * t) / z,
        beira = Math.min(1, (s + d * t) / z, (total - s - d * t) / z),
        w =
          (Math.sin(u * 2.1 + l.pontos[0].x) * 0.16 + Math.sin(u * 4.7 + l.pontos[0].y) * 0.07) *
          z *
          Math.max(0, beira);
      r.push({
        x: a.x + (b.x - a.x) * t - ((b.y - a.y) / (d || 1)) * w,
        y: a.y + (b.y - a.y) * t + ((b.x - a.x) / (d || 1)) * w,
      });
    }
    s += d;
  }
  return r;
}
/** Distância de um ponto até uma linha. */
export function ate(p: Ponto, v: Ponto[]): number {
  let m = Infinity;
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1],
      dx = v[i].x - a.x,
      dy = v[i].y - a.y,
      t = Math.max(
        0,
        Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
      );
    m = Math.min(m, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t));
  }
  return m;
}

export function validar(d: unknown): Regiao {
  const r = d as Regiao & { andares?: unknown };
  if (r?.andares)
    throw new Error(
      'Este arquivo é de uma construção. Abra no editor de construções, ou coloque em um lugar do mapa.',
    );
  if (
    r?.tipo !== 'regiao' ||
    r.versao !== 1 ||
    !(r.lado > 0) ||
    !Array.isArray(r.linhas) ||
    !Array.isArray(r.marcos)
  )
    throw new Error('Este arquivo não é uma região do Construtor.');
  const b = novaRegiao(r.lado),
    cores = coresDe(r.cores),
    vida = vidaDe(r.vida),
    nevoa = nevoaDe(r.nevoa),
    onde = ondeDe(r.onde),
    tons = tonsDe(r.tons);
  return {
    ...(tons && { tons }),
    ...(r.arvores === 'copa' || r.arvores === 'pinheiro' ? { arvores: r.arvores } : {}),
    ...(onde && { onde }),
    ...(r.telhado === 'oriental' ? { telhado: 'oriental' as const } : {}),
    ...(cores && { cores }),
    ...(vida && { vida }),
    ...(nevoa && { nevoa }),
    tipo: 'regiao',
    versao: 1,
    nome: r.nome || b.nome,
    lado: r.lado,
    linhas: r.linhas,
    marcos: r.marcos,
    grade: { ...b.grade, ...r.grade },
    cena: { ...b.cena, ...r.cena },
    kmDia: r.kmDia > 0 ? r.kmDia : 30,
  };
}

const COMECO = [
    'Val',
    'Pedra',
    'Monte',
    'Ponte',
    'Alto',
    'Campo',
    'Fonte',
    'Bosque',
    'Porto',
    'Lago',
    'Serra',
    'Vau',
  ],
  FIM = [
    'clara',
    'do Corvo',
    'do Rei',
    'Velha',
    'do Lobo',
    'da Bruma',
    'Santa',
    'do Norte',
    'das Cinzas',
    'do Cervo',
    'da Aurora',
    'Funda',
    'do Ferro',
    'dos Ventos',
  ];
const PROPRIOS: Partial<Record<TipoMarco, string[]>> = {
  castelo: ['Forte', 'Castelo', 'Fortaleza'],
  torre: ['Torre', 'Atalaia'],
  templo: ['Templo', 'Santuário'],
  farol: ['Farol'],
  mina: ['Mina'],
  ruina: ['Ruínas', 'Ruína'],
  caverna: ['Gruta', 'Caverna'],
  covil: ['Covil', 'Toca'],
  pedras: ['Círculo', 'Marcos'],
  vortice: ['Vórtice', 'Olho', 'Turbilhão'],
  acampamento: ['Acampamento', 'Pouso'],
  porto: ['Porto', 'Baía'],
  area: ['Terras', 'Planícies', 'Mar'],
};
export function sortearNome(t: TipoMarco, usados: string[] = []): string {
  if (t === 'vulcao') return nomeVulcao(usados);
  let n = '';
  for (let i = 0; i < 30; i++) {
    const l = PROPRIOS[t] ?? COMECO;
    n = `${l[Math.floor(Math.random() * l.length)]} ${FIM.filter((f) => (PROPRIOS[t] ? /^d/.test(f) : true))[Math.floor(Math.random() * (PROPRIOS[t] ? FIM.filter((f) => /^d/.test(f)).length : FIM.length))]}`;
    if (!usados.includes(n)) break;
  }
  return n;
}
