/** Estado do editor de mundo. O papel fica fora do React: é grande e muda a cada quadro do pincel. */
import { create } from 'zustand';
import { baixar, guardarItem, lerItem } from '../correio';
import type { Ponto } from '../regiao/modelo';
import { gerar, type Receita } from './gerador';
import {
  CORES,
  MAX_PAISES,
  nomePais,
  novoId,
  novoMundo,
  sortearNome,
  TEXTO,
  validar,
  type Linha,
  type Marco,
  type Mundo,
  type Pais,
  type TipoLinha,
  type TipoMarco,
} from './modelo';
import type { Motor } from './motor';
import { guardar as guardarTerreno } from '../regiao/terreno';
import { recortar, pedaco } from './recorte';
import {
  guardar,
  ler,
  Papel,
  TUDO,
  type Area,
  type Copia,
  type Guardado,
  type Operacao,
} from './papel';
export type Ferramenta =
  | 'selecionar'
  | 'regua'
  | 'apagar'
  | 'pincel'
  | 'balde'
  | 'linha'
  | 'marco'
  | 'cena'
  | 'grade'
  | 'exportar';
export type Selecao = { tipo: 'marco' | 'linha'; id: string } | null;
interface Passo {
  r?: [Mundo, Mundo];
  t?: { area: Area; antes: Copia; depois: Copia };
}
interface Estado {
  r: Mundo;
  f: Ferramenta;
  op: Operacao;
  pincel: { raio: number; forca: number };
  pais: number;
  linha: TipoLinha;
  marco: TipoMarco;
  sel: Selecao;
  traco: Ponto[];
  /** ver o mundo como globo, sem editar */ globo: boolean;
  antes: Passo[];
  depois: Passo[];
  pendente: boolean;
  aviso: string;
  carregando: string;
  marca: { tag: string; t: number };
  por: (s: Partial<Omit<Estado, 'por'>>) => void;
  mudar: (f: (r: Mundo) => Mundo, tag?: string) => void;
  pintou: (area: Area, antes: Copia, r?: (r: Mundo) => Mundo) => void;
  desfazer: () => void;
  refazer: () => void;
  abrir: (r: Mundo, c: Copia, pendente?: boolean) => void;
}
export const papel = new Papel();
export const vista: { motor: Motor | null } = { motor: null };
const LIMITE = 60,
  zera = { tag: '', t: 0 };
const aplicar = (p: Passo, i: 0 | 1) => {
  if (p.t) papel.repor(p.t.area, i ? p.t.depois : p.t.antes);
};
export const usar = create<Estado>((set, get) => ({
  r: novoMundo(),
  f: 'selecionar',
  op: 'terra',
  pincel: { raio: 45, forca: 0.8 },
  pais: 1,
  linha: 'rio',
  marco: 'cidade',
  sel: null,
  traco: [],
  globo: false,
  antes: [],
  depois: [],
  pendente: false,
  aviso: '',
  carregando: 'Carregando o mapa…',
  marca: zera,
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
        : [...s.antes, { r: [s.r, r] as [Mundo, Mundo] }].slice(-LIMITE),
      depois: [],
      marca: { tag, t: agora },
      pendente: true,
    });
  },
  pintou: (area, antes, f) => {
    const s = get(),
      r = f ? f(s.r) : s.r;
    set({
      r,
      antes: [
        ...s.antes,
        {
          r: r === s.r ? undefined : ([s.r, r] as [Mundo, Mundo]),
          t: { area, antes: papel.recorte(area, antes), depois: papel.recorte(area) },
        },
      ].slice(-LIMITE),
      depois: [],
      marca: zera,
      pendente: true,
    });
  },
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
      marca: zera,
      pendente: true,
    });
    if (p.t) vista.motor?.papelMudou();
    limpa();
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
      marca: zera,
      pendente: true,
    });
    if (p.t) vista.motor?.papelMudou();
    limpa();
  },
  abrir: (r, c, pendente = false) => {
    const s = get(),
      p: Passo = { r: [s.r, r], t: { area: TUDO, antes: papel.copia(), depois: c } };
    aplicar(p, 1);
    set({
      r,
      antes: s.carregando ? [] : [...s.antes, p].slice(-LIMITE),
      depois: [],
      sel: null,
      traco: [],
      pendente,
      f: 'selecionar',
      pais: r.paises[0]?.n ?? 0,
      marca: zera,
    });
    vista.motor?.mostrar(r);
    vista.motor?.papelMudou();
    vista.motor?.enquadrar();
  },
}));
function limpa() {
  const { sel, r, pais } = usar.getState();
  if (sel && !(sel.tipo === 'marco' ? r.marcos : r.linhas).some((q) => q.id === sel.id))
    usar.setState({ sel: null });
  if (!r.paises.some((p) => p.n === pais)) usar.setState({ pais: r.paises[0]?.n ?? 0 });
}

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
  pais: (n: number, d: Partial<Pais>, tag = '') =>
    usar
      .getState()
      .mudar(
        (r) => ({ ...r, paises: r.paises.map((p) => (p.n === n ? { ...p, ...d } : p)) }),
        tag && tag + n,
      ),
  mundo: (d: Partial<Mundo>) =>
    usar.getState().mudar((r) => ({ ...r, ...d }), 'm' + Object.keys(d)[0]),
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
      nome:
        s.marco === 'titulo'
          ? s.r.nome
          : sortearNome(
              s.marco,
              s.r.marcos.map((q) => q.nome),
            ),
    };
  s.mudar((r) => ({ ...r, marcos: [...r.marcos, m] }));
  s.por({
    sel: { tipo: 'marco', id: m.id },
    ...(TEXTO.includes(s.marco) ? { f: 'selecionar' } : {}),
  });
}
export function concluirLinha() {
  const s = usar.getState();
  if (s.f !== 'linha') return;
  if (s.traco.length < 2) {
    s.por({ traco: [] });
    return;
  }
  const l: Linha = { id: novoId(), tipo: s.linha, pontos: s.traco, largura: BASE[s.linha] };
  s.mudar((r) => ({ ...r, linhas: [...r.linhas, l] }));
  s.por({ traco: [], sel: { tipo: 'linha', id: l.id } });
}
export const BASE: Record<TipoLinha, number> = { rio: 2.6, estrada: 1.6, rota: 1.5, muralha: 2.4 };
export function novoPais() {
  const s = usar.getState(),
    n = Array.from({ length: MAX_PAISES }, (_, i) => i + 1).find(
      (k) => !s.r.paises.some((p) => p.n === k),
    );
  if (!n) {
    s.por({ aviso: `O mapa aceita até ${MAX_PAISES} países.` });
    return;
  }
  const p: Pais = {
    n,
    nome: nomePais(
      Math.random,
      s.r.paises.map((q) => q.nome),
    ),
    cor: CORES.find((c) => !s.r.paises.some((q) => q.cor === c)) ?? CORES[n % CORES.length],
  };
  s.mudar((r) => ({ ...r, paises: [...r.paises, p] }));
  s.por({ pais: n, ...(s.f === 'balde' ? {} : { f: 'pincel', op: 'pais' }) });
}
export function tirarPais(n: number) {
  const s = usar.getState(),
    antes = papel.copia();
  papel.apagarPais(n);
  s.pintou(TUDO, antes, (r) => ({ ...r, paises: r.paises.filter((p) => p.n !== n) }));
  vista.motor?.papelMudou();
  limpa();
}
/** Põe o nome do país no meio do território dele. */
export function nomearPais(n: number) {
  const s = usar.getState(),
    p = s.r.paises.find((q) => q.n === n)!;
  let m = -Infinity,
    x = 0,
    y = 0,
    area = 0,
    sx = 0,
    sy = 0;
  const pts: [number, number][] = [];
  for (let j = 4; j < 1000; j += 6)
    for (let i = 4; i < 1500; i += 6)
      if (papel.pais(i, j) === n && papel.terra(i, j)) {
        area++;
        sx += i;
        sy += j;
        pts.push([i, j]);
      }
  if (!area) {
    s.por({ aviso: `Pinte o território de ${p.nome} primeiro.` });
    return;
  }
  for (const [i, j] of pts) {
    const v =
      Math.min(70, vista.motor!.distancia(i, j)) -
      Math.hypot(i - sx / area, j - sy / area) * 0.5 -
      s.r.marcos.filter(
        (q) =>
          !TEXTO.includes(q.tipo) &&
          Math.abs(q.x - i) < p.nome.length * 11 + 20 &&
          Math.abs(q.y - j) < 38,
      ).length *
        60;
    if (v > m) {
      m = v;
      x = i;
      y = j;
    }
  }
  const id = novoId();
  s.mudar((r) => ({
    ...r,
    marcos: [
      ...r.marcos.filter((q) => !(q.tipo === 'nome' && q.nome === p.nome)),
      {
        id,
        tipo: 'nome',
        nome: p.nome,
        x,
        y,
        tamanho: +Math.max(
          0.6,
          Math.min(1.8, Math.sqrt(area * 23) / 16 / Math.max(4, p.nome.length)),
        ).toFixed(1),
        arco: 0.2,
      },
    ],
  }));
  s.por({ sel: { tipo: 'marco', id }, f: 'selecionar' });
}
export function sortear(r: Receita) {
  const g = gerar(r);
  usar.getState().abrir(g.m, g.p.copia(), true);
}
export function vazio() {
  usar.getState().abrir(novoMundo(), new Papel().copia());
}

/** Gera a região do pedaço em volta de um lugar e a guarda nele. */
export async function criarRegiao(id: string) {
  const s = usar.getState(),
    q = s.r.marcos.find((k) => k.id === id)!;
  s.por({ aviso: 'Criando a região…' });
  await new Promise((ok) => setTimeout(ok, 60));
  try {
    const { r, t } = recortar(
        usar.getState().r,
        papel,
        q,
        q.lado ?? pedaco(s.r),
        q.nome || 'Região sem nome',
        (l) => vista.motor!.caminho(l),
      ),
      dados = JSON.stringify({ ...r, terreno: await guardarTerreno(t.copia()) });
    muda.marco(id, { mapa: { nome: r.nome, dados }, lado: q.lado ?? pedaco(s.r) });
    s.por({ aviso: '' });
  } catch (e) {
    s.por({ aviso: (e as Error).message });
  }
}

const limpo = (n: string) =>
  n
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'mundo';
export const nomeArquivo = () => limpo(usar.getState().r.nome);
export async function salvar() {
  const { r } = usar.getState(),
    g = await guardar(papel.copia());
  baixar(
    new Blob([JSON.stringify({ ...r, papel: g })], { type: 'application/json' }),
    `${limpo(r.nome)}.mundo.json`,
  );
  if (usar.getState().r === r) usar.setState({ pendente: false });
  await gravar();
}
export async function abrirArquivo(f?: File) {
  if (!f) return;
  try {
    const d = JSON.parse(await f.text()) as Mundo & { papel: Guardado },
      r = validar(d);
    usar.getState().abrir(r, await ler(d.papel));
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
  r: Mundo;
  c: Copia;
  pendente: boolean;
}
let relogio = 0,
  falhou = false;
const gravar = async () => {
  clearTimeout(relogio);
  const { r, pendente } = usar.getState();
  try {
    await guardarItem('mundo', { r, c: papel.copia(), pendente } satisfies Salvo);
    falhou = false;
  } catch {
    if (!falhou)
      usar.setState({ aviso: 'O navegador não conseguiu salvar automaticamente. Use “Salvar”.' });
    falhou = true;
  }
};
export const EXEMPLO: Receita = { semente: 12, terra: 0.36, blocos: 2, paises: 8 };
export async function comecar() {
  let s: Salvo | undefined;
  try {
    s = await lerItem<Salvo>('mundo');
    if (s) usar.getState().abrir(validar(s.r), s.c, s.pendente);
  } catch (e) {
    console.warn('Mundo salvo ilegível; abrindo o exemplo.', e);
    s = undefined;
  }
  if (!s) {
    sortear(EXEMPLO);
    usar.setState({ pendente: false });
  }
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
