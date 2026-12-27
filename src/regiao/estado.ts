/** Estado do editor de regiões. O terreno fica fora do React: é grande e muda a cada quadro do pincel. */
import { create } from 'zustand';
import type { Cores } from '../cores';
import type { Vida } from '../vida';
import { baixar, guardarItem, lerItem } from '../correio';
import { exemplo } from './exemplo';
import type { Motor } from './motor';
import {
  LARGURA,
  novaRegiao,
  novoId,
  sortearNome,
  validar,
  type Linha,
  type Marco,
  type Ponto,
  type Regiao,
  type TipoLinha,
  type TipoMarco,
} from './modelo';
import {
  guardar,
  ler,
  Terreno,
  TUDO,
  type Area,
  type Copia,
  type Guardado,
  type Operacao,
} from './terreno';
export type Ferramenta =
  'selecionar' | 'regua' | 'apagar' | 'pincel' | 'linha' | 'marco' | 'cena' | 'grade' | 'exportar';
export type Selecao = { tipo: 'marco' | 'linha'; id: string } | null;
interface Passo {
  r?: [Regiao, Regiao];
  t?: { area: Area; antes: Copia; depois: Copia };
  lado?: [number, number];
}
interface Estado {
  r: Regiao;
  f: Ferramenta;
  op: Operacao;
  pincel: { raio: number; altura: number; forca: number };
  linha: TipoLinha;
  marco: TipoMarco;
  sel: Selecao;
  traco: Ponto[];
  planta: boolean;
  rumo: number;
  /** vida do mapa se mexendo */ andando: boolean;
  antes: Passo[];
  depois: Passo[];
  pendente: boolean;
  aviso: string;
  carregando: string;
  marca: { tag: string; t: number };
  por: (s: Partial<Omit<Estado, 'por'>>) => void;
  mudar: (f: (r: Regiao) => Regiao, tag?: string) => void;
  pintou: (area: Area, antes: Copia) => void;
  desfazer: () => void;
  refazer: () => void;
  abrir: (r: Regiao, c: Copia, pendente?: boolean) => void;
}
export const terreno = new Terreno(60);
export const vista: { motor: Motor | null } = { motor: null };
const LIMITE = 80;
const aplicar = (p: Passo, i: 0 | 1) => {
  if (p.lado) terreno.lado = p.lado[i];
  if (p.t) terreno.repor(p.t.area, i ? p.t.depois : p.t.antes);
};
export const usar = create<Estado>((set, get) => ({
  r: novaRegiao(),
  f: 'selecionar',
  op: 'montanhas',
  pincel: { raio: 5, altura: 2600, forca: 0.7 },
  linha: 'rio',
  marco: 'cidade',
  sel: null,
  traco: [],
  planta: false,
  rumo: 0,
  andando: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  antes: [],
  depois: [],
  pendente: false,
  aviso: '',
  carregando: 'Carregando o mapa…',
  marca: { tag: '', t: 0 },
  por: (s) => set(s),
  mudar: (f, tag = '') => {
    const s = get(),
      r = f(s.r),
      agora = Date.now();
    if (r === s.r) return;
    const u = s.antes[s.antes.length - 1],
      junta = tag && tag === s.marca.tag && agora - s.marca.t < 1200 && u?.r && !u.t;
    set({
      r,
      antes: junta
        ? [...s.antes.slice(0, -1), { r: [u.r![0], r] }]
        : [...s.antes, { r: [s.r, r] as [Regiao, Regiao] }].slice(-LIMITE),
      depois: [],
      marca: { tag, t: agora },
      pendente: true,
    });
  },
  pintou: (area, antes) =>
    set((s) => ({
      antes: [
        ...s.antes,
        { t: { area, antes: terreno.recorte(area, antes), depois: terreno.recorte(area) } },
      ].slice(-LIMITE),
      depois: [],
      marca: { tag: '', t: 0 },
      pendente: true,
    })),
  desfazer: () => {
    const s = get(),
      p = s.antes[s.antes.length - 1];
    if (!p) return;
    aplicar(p, 0);
    set({
      antes: s.antes.slice(0, -1),
      depois: [p, ...s.depois],
      r: p.r ? p.r[0] : s.r,
      traco: [],
      marca: { tag: '', t: 0 },
      pendente: true,
    });
    if (p.t) vista.motor?.terrenoMudou();
    limparSelecao();
  },
  refazer: () => {
    const s = get(),
      p = s.depois[0];
    if (!p) return;
    aplicar(p, 1);
    set({
      depois: s.depois.slice(1),
      antes: [...s.antes, p],
      r: p.r ? p.r[1] : s.r,
      traco: [],
      marca: { tag: '', t: 0 },
      pendente: true,
    });
    if (p.t) vista.motor?.terrenoMudou();
    limparSelecao();
  },
  abrir: (r, c, pendente = false) => {
    const s = get(),
      p: Passo = {
        r: [s.r, r],
        t: { area: TUDO, antes: terreno.copia(), depois: c },
        lado: [terreno.lado, r.lado],
      };
    aplicar(p, 1);
    set({
      r,
      antes: s.carregando ? [] : [...s.antes, p].slice(-LIMITE),
      depois: [],
      sel: null,
      traco: [],
      pendente,
      f: 'selecionar',
      marca: { tag: '', t: 0 },
    });
    vista.motor?.mostrar(r);
    vista.motor?.terrenoMudou();
    vista.motor?.enquadrar();
  },
}));
function limparSelecao() {
  const { sel, r } = usar.getState();
  if (sel && !(sel.tipo === 'marco' ? r.marcos : r.linhas).some((q) => q.id === sel.id))
    usar.setState({ sel: null });
}

// ---- mudanças
export const muda = {
  marco: (id: string, d: Partial<Marco>, tag = '') =>
    usar
      .getState()
      .mudar(
        (r) => ({ ...r, marcos: r.marcos.map((m) => (m.id === id ? { ...m, ...d } : m)) }),
        tag && tag + id,
      ),
  linha: (id: string, d: Partial<Linha>, tag = '') =>
    usar
      .getState()
      .mudar(
        (r) => ({ ...r, linhas: r.linhas.map((m) => (m.id === id ? { ...m, ...d } : m)) }),
        tag && tag + id,
      ),
  cena: (d: Partial<Regiao['cena']>) =>
    usar.getState().mudar((r) => ({ ...r, cena: { ...r.cena, ...d } }), 'cena' + Object.keys(d)[0]),
  cores: (cores?: Cores, junto?: string) => usar.getState().mudar((r) => ({ ...r, cores }), junto),
  vida: (vida?: Vida, junto?: string) => usar.getState().mudar((r) => ({ ...r, vida }), junto),
  /** no fundo do mar, já aparecem peixes */ onde: (onde: Regiao['onde']) =>
    usar.getState().mudar((r) =>
      r.onde === onde
        ? r
        : {
            ...r,
            onde,
            vida: onde === 'mar' && !r.vida?.peixes ? { ...r.vida, peixes: 0.6 } : r.vida,
          },
    ),
  telhado: (telhado: Regiao['telhado']) => usar.getState().mudar((r) => ({ ...r, telhado })),
};
export const tirar = (s: Selecao) => {
  if (!s) return;
  usar
    .getState()
    .mudar((r) =>
      s.tipo === 'marco'
        ? { ...r, marcos: r.marcos.filter((m) => m.id !== s.id) }
        : { ...r, linhas: r.linhas.filter((m) => m.id !== s.id) },
    );
  if (usar.getState().sel?.id === s.id) usar.setState({ sel: null });
};
export function colocar(p: Ponto) {
  const s = usar.getState(),
    m: Marco = {
      id: novoId(),
      tipo: s.marco,
      x: p.x,
      y: p.y,
      nome: sortearNome(
        s.marco,
        s.r.marcos.map((q) => q.nome),
      ),
    };
  s.mudar((r) => ({ ...r, marcos: [...r.marcos, m] }));
  s.por({ sel: { tipo: 'marco', id: m.id } });
}
export function concluirLinha() {
  const s = usar.getState();
  if (s.f !== 'linha') return;
  if (s.traco.length < 2) {
    s.por({ traco: [] });
    return;
  }
  const l: Linha = {
    id: novoId(),
    tipo: s.linha,
    pontos: s.traco,
    largura: +((LARGURA[s.linha] * s.r.lado) / 60).toFixed(3),
  };
  s.mudar((r) => ({ ...r, linhas: [...r.linhas, l] }));
  s.por({ traco: [], sel: { tipo: 'linha', id: l.id } });
}
export function nova(lado: number, tipo: 'terra' | 'mar') {
  const t = new Terreno(lado, tipo);
  usar.getState().abrir(novaRegiao(lado), t.copia());
}
export function abrirExemplo() {
  const e = exemplo();
  usar.getState().abrir(e.r, e.t.copia());
}

// ---- arquivo e salvamento automático
const limpo = (n: string) =>
  n
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'regiao';
export const nomeArquivo = () => limpo(usar.getState().r.nome);
export async function salvar() {
  const { r } = usar.getState(),
    g = await guardar(terreno.copia());
  baixar(
    new Blob([JSON.stringify({ ...r, terreno: g })], { type: 'application/json' }),
    `${limpo(r.nome)}.regiao.json`,
  );
  if (usar.getState().r === r) usar.setState({ pendente: false });
  await gravar();
}
export async function abrirArquivo(f?: File) {
  if (!f) return;
  try {
    const d = JSON.parse(await f.text()) as Regiao & { terreno: Guardado },
      r = validar(d);
    usar.getState().abrir(r, await ler(d.terreno));
  } catch (e) {
    usar.getState().por({
      aviso:
        e instanceof SyntaxError
          ? 'Este arquivo não é um mapa do Construtor.'
          : (e as Error).message,
    });
  }
}
interface Salvo {
  r: Regiao;
  c: Copia;
  pendente: boolean;
}
let relogio = 0,
  falhou = false;
const gravar = async () => {
  clearTimeout(relogio);
  const { r, pendente } = usar.getState();
  try {
    await guardarItem('aberta', { r, c: terreno.copia(), pendente } satisfies Salvo);
    falhou = false;
  } catch {
    if (!falhou)
      usar.setState({ aviso: 'O navegador não conseguiu salvar automaticamente. Use “Salvar”.' });
    falhou = true;
  }
};
export async function comecar() {
  let s: Salvo | undefined;
  try {
    s = await lerItem<Salvo>('aberta');
    if (s) usar.getState().abrir(validar(s.r), s.c, s.pendente);
  } catch (e) {
    console.warn('Região salva ilegível; abrindo o exemplo.', e);
    s = undefined;
  }
  if (!s) abrirExemplo();
  usar.setState({ carregando: '', antes: [] });
  usar.subscribe((a, b) => {
    if (a.antes !== b.antes || a.r !== b.r || a.pendente !== b.pendente) {
      clearTimeout(relogio);
      relogio = window.setTimeout(gravar, 700);
    }
  });
  addEventListener('visibilitychange', () => {
    if (document.hidden) gravar();
  });
}
