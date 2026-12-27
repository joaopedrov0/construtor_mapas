/** Estado do editor de cidades. O chão fica fora do React: é grande e muda a cada quadro do pincel. */
import { create } from 'zustand';
import { baixar, guardarItem, lerItem } from '../correio';
import {
  Chao,
  guardar,
  ler,
  TUDO,
  type Area,
  type Copia,
  type Guardado,
  type Operacao,
} from './chao';
import { deFrente, gerar, type Receita } from './gerador';
import { juntar, marca, type Estrago } from './danos';
import {
  LARGURA,
  MAX_BAIRROS,
  nomeBairro,
  nomeMarco,
  novaCidade,
  novoId,
  validar,
  type Bairro,
  type Cidade,
  type Marco,
  type Ponto,
  type TipoBairro,
  type TipoMarco,
  type TipoVia,
  type Via,
} from './modelo';
import type { Motor } from './motor';
export type Ferramenta =
  | 'selecionar'
  | 'regua'
  | 'apagar'
  | 'pincel'
  | 'via'
  | 'marco'
  | 'dano'
  | 'hora'
  | 'cena'
  | 'exportar';
export type Selecao = { tipo: 'marco' | 'via' | 'bairro'; id: string } | null;
interface Passo {
  r?: [Cidade, Cidade];
  t?: { area: Area; antes: Copia; depois: Copia };
  lado?: [number, number];
}
interface Estado {
  r: Cidade;
  f: Ferramenta;
  op: Operacao;
  pincel: { raio: number; forca: number };
  bairro: number;
  via: TipoVia;
  marco: TipoMarco;
  estrago: Estrago;
  sel: Selecao;
  traco: Ponto[];
  planta: boolean;
  rumo: number;
  calor: boolean;
  gente: boolean;
  andando: boolean;
  correndo: boolean;
  erguendo: boolean;
  antes: Passo[];
  depois: Passo[];
  pendente: boolean;
  aviso: string;
  carregando: string;
  marca: { tag: string; t: number };
  por: (s: Partial<Omit<Estado, 'por'>>) => void;
  mudar: (f: (r: Cidade) => Cidade, tag?: string) => void;
  pintou: (area: Area, antes: Copia, r?: (r: Cidade) => Cidade) => void;
  desfazer: () => void;
  refazer: () => void;
  abrir: (r: Cidade, c: Copia, pendente?: boolean) => void;
}
export const chao = new Chao(1200),
  vista: { motor: Motor | null } = { motor: null };
const LIMITE = 80,
  zera = { tag: '', t: 0 };
const aplicar = (p: Passo, i: 0 | 1) => {
  if (p.lado) chao.lado = p.lado[i];
  if (p.t) chao.repor(p.t.area, i ? p.t.depois : p.t.antes);
};
export const usar = create<Estado>((set, get) => ({
  r: novaCidade(),
  f: 'selecionar',
  op: 'bairro',
  pincel: { raio: 50, forca: 0.7 },
  bairro: 0,
  via: 'rua',
  marco: 'taverna',
  estrago: 'ambos',
  sel: null,
  traco: [],
  planta: false,
  rumo: 0,
  calor: false,
  gente: true,
  andando: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  correndo: false,
  erguendo: false,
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
      junta =
        tag &&
        tag === s.marca.tag &&
        (agora - s.marca.t < 1200 || tag.startsWith('dano')) &&
        u?.r &&
        !u.t;
    set({
      r,
      antes: junta
        ? [...s.antes.slice(0, -1), { r: [u.r![0], r] }]
        : [...s.antes, { r: [s.r, r] as [Cidade, Cidade] }].slice(-LIMITE),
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
          r: r === s.r ? undefined : ([s.r, r] as [Cidade, Cidade]),
          t: { area, antes: chao.recorte(area, antes), depois: chao.recorte(area) },
        },
      ].slice(-LIMITE),
      depois: [],
      marca: zera,
      pendente: true,
    });
  },
  // a hora fica como está: voltar uma casa não devia trazer a noite junto
  desfazer: () => {
    const s = get(),
      p = s.antes[s.antes.length - 1];
    if (!p) return;
    aplicar(p, 0);
    set({
      antes: s.antes.slice(0, -1),
      depois: [p, ...s.depois],
      r: p.r ? { ...p.r[0], hora: s.r.hora } : s.r,
      traco: [],
      marca: zera,
      pendente: true,
    });
    if (p.t) vista.motor?.chaoMudou();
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
      r: p.r ? { ...p.r[1], hora: s.r.hora } : s.r,
      traco: [],
      marca: zera,
      pendente: true,
    });
    if (p.t) vista.motor?.chaoMudou();
    limpa();
  },
  abrir: (r, c, pendente = false) => {
    const s = get(),
      p: Passo = {
        r: [s.r, r],
        t: { area: TUDO, antes: chao.copia(), depois: c },
        lado: [chao.lado, r.lado],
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
      bairro: r.bairros[0]?.n ?? 0,
      marca: zera,
    });
    vista.motor?.mostrar(r);
    vista.motor?.chaoMudou();
    vista.motor?.enquadrar();
  },
}));
function limpa() {
  const { sel, r, bairro } = usar.getState();
  if (
    sel &&
    !(sel.tipo === 'marco'
      ? r.marcos.some((q) => q.id === sel.id)
      : sel.tipo === 'via'
        ? r.vias.some((q) => q.id === sel.id)
        : r.bairros.some((q) => String(q.n) === sel.id))
  )
    usar.setState({ sel: null });
  if (!r.bairros.some((b) => b.n === bairro)) usar.setState({ bairro: r.bairros[0]?.n ?? 0 });
}

export const muda = {
  marco: (id: string, d: Partial<Marco>, tag = '') =>
    usar
      .getState()
      .mudar(
        (r) => ({ ...r, marcos: r.marcos.map((m) => (m.id === id ? { ...m, ...d } : m)) }),
        tag && tag + id,
      ),
  via: (id: string, d: Partial<Via>, tag = '') =>
    usar
      .getState()
      .mudar(
        (r) => ({ ...r, vias: r.vias.map((m) => (m.id === id ? { ...m, ...d } : m)) }),
        tag && tag + id,
      ),
  bairro: (n: number, d: Partial<Bairro>, tag = '') =>
    usar
      .getState()
      .mudar(
        (r) => ({ ...r, bairros: r.bairros.map((b) => (b.n === n ? { ...b, ...d } : b)) }),
        tag && tag + n,
      ),
  cidade: (d: Partial<Cidade>) =>
    usar.getState().mudar((r) => ({ ...r, ...d }), 'c' + Object.keys(d)[0]),
};
/** Mudar a hora não entra no desfazer. */
export const porHora = (hora: number) =>
  usar.setState((s) => ({
    r: { ...s.r, hora: Math.round((((hora % 24) + 24) % 24) * 100) / 100 },
  }));
export const tirar = (s: Selecao) => {
  if (!s) return;
  if (s.tipo === 'bairro') {
    tirarBairro(+s.id);
    return;
  }
  usar
    .getState()
    .mudar((r) =>
      s.tipo === 'marco'
        ? { ...r, marcos: r.marcos.filter((m) => m.id !== s.id) }
        : { ...r, vias: r.vias.filter((m) => m.id !== s.id) },
    );
  limpa();
};
export function tirarBairro(n: number) {
  const s = usar.getState(),
    antes = chao.copia();
  chao.apagarBairro(n);
  s.pintou(TUDO, antes, (r) => ({ ...r, bairros: r.bairros.filter((b) => b.n !== n) }));
  vista.motor?.chaoMudou();
  limpa();
}
export const apagarCasa = (p: Ponto) => {
  const c = vista.motor?.casaEm(p);
  if (c)
    usar.getState().mudar((r) => ({
      ...r,
      vazios: [
        ...r.vazios,
        { x: +c.x.toFixed(1), y: +c.y.toFixed(1), r: +(Math.min(c.w, c.d) / 2).toFixed(1) },
      ],
    }));
  return !!c;
};
export function novoBairro(tipo: TipoBairro) {
  const s = usar.getState(),
    n = Array.from({ length: MAX_BAIRROS }, (_, i) => i + 1).find(
      (k) => !s.r.bairros.some((b) => b.n === k),
    );
  if (!n) {
    s.por({ aviso: `O mapa aceita até ${MAX_BAIRROS} bairros.` });
    return;
  }
  s.mudar((r) => ({
    ...r,
    bairros: [
      ...r.bairros,
      {
        n,
        tipo,
        nome: nomeBairro(
          tipo,
          r.bairros.map((b) => b.nome),
        ),
      },
    ],
  }));
  s.por({ bairro: n, f: 'pincel', op: 'bairro' });
}
export function colocar(p: Ponto) {
  const s = usar.getState(),
    m: Marco = {
      id: novoId(),
      tipo: s.marco,
      x: p.x,
      y: p.y,
      nome: nomeMarco(
        s.marco,
        s.r.marcos.map((q) => q.nome),
      ),
      ...(s.marco === 'area' ? {} : { giro: deFrente(s.r, p) }),
    };
  s.mudar((r) => ({ ...r, marcos: [...r.marcos, m] }));
  s.por({ sel: { tipo: 'marco', id: m.id } });
}
export function concluirVia() {
  const s = usar.getState();
  if (s.f !== 'via') return;
  if (s.traco.length < 2) {
    s.por({ traco: [] });
    return;
  }
  const l: Via = { id: novoId(), tipo: s.via, pontos: s.traco, largura: LARGURA[s.via] };
  s.mudar((r) => ({ ...r, vias: [...r.vias, l] }));
  s.por({ traco: [], sel: { tipo: 'via', id: l.id } });
}
/** Pincel de destruição. Um arrasto inteiro é um passo só do desfazer. */
export function estragar(ps: Ponto[], gesto: string) {
  const s = usar.getState();
  s.mudar((r) => {
    const danos = juntar(
      r.danos,
      ps.map((p) => marca(s.estrago, p.x, p.y, s.pincel.raio, s.pincel.forca)),
    );
    return danos === r.danos || (!danos && !r.danos) ? r : { ...r, danos };
  }, gesto);
}
/** Muda o lugar da cidade. O fundo do mar já vem com peixes. */
export const mudarOnde = (onde: Cidade['onde']) =>
  usar.getState().mudar((r) =>
    r.onde === onde
      ? r
      : {
          ...r,
          onde,
          vida: onde === 'mar' && !r.vida?.peixes ? { ...r.vida, peixes: 0.6 } : r.vida,
        },
  );
/** Transforma as vielas automáticas em ruas comuns, para poder mexer nelas. */
export function fixarVielas() {
  const s = usar.getState(),
    v = vista.motor?.obra?.vielas ?? [];
  if (!v.length) {
    s.por({ aviso: 'Não há vielas automáticas para fixar.' });
    return;
  }
  s.mudar((r) => ({
    ...r,
    vias: [
      ...r.vias,
      ...v.map((q) => ({
        ...q,
        id: novoId(),
        pontos: q.pontos
          .filter((_, i) => i % 2 === 0 || i === q.pontos.length - 1)
          .map((p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) })),
      })),
    ],
  }));
  s.por({ aviso: `${v.length} vielas agora podem ser editadas uma a uma.` });
}
export function vazia(lado: number) {
  usar.getState().abrir(novaCidade(lado), new Chao(lado).copia());
}
export function sortear(r: Receita) {
  const g = gerar(r);
  usar.getState().abrir(g.c, g.t.copia(), true);
}

// ---- arquivo e salvamento automático
const limpo = (n: string) =>
  n
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'cidade';
export const nomeArquivo = () => limpo(usar.getState().r.nome);
export async function salvar() {
  const { r } = usar.getState(),
    g = await guardar(chao.copia());
  baixar(
    new Blob([JSON.stringify({ ...r, chao: g })], { type: 'application/json' }),
    `${limpo(r.nome)}.cidade.json`,
  );
  if (usar.getState().r === r) usar.setState({ pendente: false });
  await gravar();
}
export async function abrirArquivo(f?: File) {
  if (!f) return;
  try {
    const d = JSON.parse(await f.text()) as Cidade & { chao: Guardado },
      r = validar(d);
    usar.getState().abrir(r, await ler(d.chao));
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
  r: Cidade;
  c: Copia;
  pendente: boolean;
}
let relogioG = 0,
  falhou = false;
const gravar = async () => {
  clearTimeout(relogioG);
  const { r, pendente } = usar.getState();
  try {
    await guardarItem('cidade', { r, c: chao.copia(), pendente } satisfies Salvo);
    falhou = false;
  } catch {
    if (!falhou)
      usar.setState({ aviso: 'O navegador não conseguiu salvar automaticamente. Use “Salvar”.' });
    falhou = true;
  }
};
export const EXEMPLO: Receita = {
  semente: 7,
  lado: 1200,
  agua: 'mar',
  muralha: true,
  rumo: 0.5,
  nome: 'Porto Claro',
};
export async function comecar() {
  let s: Salvo | undefined;
  try {
    s = await lerItem<Salvo>('cidade');
    if (s) usar.getState().abrir(validar(s.r), s.c, s.pendente);
  } catch (e) {
    console.warn('Cidade salva ilegível; abrindo o exemplo.', e);
    s = undefined;
  }
  if (!s) {
    sortear(EXEMPLO);
    usar.setState({ pendente: false });
  }
  usar.setState({ carregando: '', antes: [] });
  usar.subscribe((a, b) => {
    if (a.antes !== b.antes || a.r !== b.r || a.pendente !== b.pendente) {
      clearTimeout(relogioG);
      relogioG = window.setTimeout(gravar, 700);
    }
  });
  addEventListener('visibilitychange', () => {
    if (document.hidden) gravar();
  });
}
