/** Estado do editor de mundo. O papel fica fora do React: é grande e muda a cada quadro do pincel. */
import { create } from 'zustand';
import { criarArquivo } from '../mapa/arquivo';
import { criarHistoria, trocar, type Acoes, type Comum } from '../mapa/historia';
import type { Ponto } from '../regiao/modelo';
import { gerar, type Receita } from './gerador';
import {
  CORES,
  MAX_PAISES,
  nomePais,
  novoId,
  novoMundo,
  SOLTOS,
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
import { ALTU, LARG } from './modelo';
import type { Motor } from './motor';
import { VARIA } from './simbolos';
import { guardar as guardarTerreno } from '../regiao/terreno';
import { recortar, pedaco } from './recorte';
import { guardar, ler, Papel, TUDO, type Area, type Copia, type Operacao } from './papel';
export type Ferramenta =
  | 'selecionar'
  | 'regua'
  | 'apagar'
  | 'pincel'
  | 'balde'
  | 'linha'
  | 'marco'
  | 'cena'
  | 'fundo'
  | 'grade'
  | 'exportar';
export type Selecao = { tipo: 'marco' | 'linha'; id: string } | null;
interface Estado extends Comum<Mundo, Area, Copia>, Acoes<Mundo, Area, Copia> {
  f: Ferramenta;
  op: Operacao;
  pincel: { raio: number; forca: number };
  pais: number;
  linha: TipoLinha;
  marco: TipoMarco;
  /** tamanho das peças de natureza ao colocar */ tam: number;
  /** cor do pincel de cor própria */ tinta: string;
  sel: Selecao;
  traco: Ponto[];
  /** ver o mundo como globo, sem editar */ globo: boolean;
  por: (s: Partial<Omit<Estado, 'por'>>) => void;
}
export const papel = new Papel();
export const vista: { motor: Motor | null } = { motor: null };
export const usar = create<Estado>((set, get) => ({
  r: novoMundo(),
  f: 'selecionar',
  op: 'terra',
  pincel: { raio: 45, forca: 0.8 },
  pais: 1,
  linha: 'rio',
  marco: 'cidade',
  tam: 1,
  tinta: '#c8703a',
  sel: null,
  traco: [],
  globo: false,
  antes: [],
  depois: [],
  pendente: false,
  aviso: '',
  carregando: 'Carregando o mapa…',
  marca: { tag: '', t: 0 },
  por: (s) => set(s),
  ...criarHistoria<Mundo, Area, Copia>(get, set, {
    campo: papel,
    tudo: TUDO,
    limite: 60,
    redesenhar: () => vista.motor?.papelMudou(),
    mostrar: (r) => {
      vista.motor?.mostrar(r);
      vista.motor?.papelMudou();
      vista.motor?.enquadrar();
    },
    limpar: () => {
      limpa();
    },
    aoAbrir: (r) => ({ sel: null, f: 'selecionar', pais: r.paises[0]?.n ?? 0 }),
  }),
}));
function limpa() {
  const { sel, r, pais } = usar.getState();
  if (sel && !(sel.tipo === 'marco' ? r.marcos : r.linhas).some((q) => q.id === sel.id))
    usar.setState({ sel: null });
  if (!r.paises.some((p) => p.n === pais)) usar.setState({ pais: r.paises[0]?.n ?? 0 });
}

export const muda = {
  marco: (id: string, d: Partial<Marco>, tag = '') =>
    usar.getState().mudar((r) => ({ ...r, marcos: trocar(r.marcos, id, d) }), tag && tag + id),
  linha: (id: string, d: Partial<Linha>, tag = '') =>
    usar.getState().mudar((r) => ({ ...r, linhas: trocar(r.linhas, id, d) }), tag && tag + id),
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
    solto = SOLTOS.includes(s.marco),
    m: Marco = {
      ...(solto && { tamanho: s.tam, v: Math.floor(Math.random() * (VARIA[s.marco] ?? 1)) }),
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
    // quem planta uma serra coloca várias seguidas: o painel de cada uma só atrapalharia
    sel: solto ? null : { tipo: 'marco', id: m.id },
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
export const BASE: Record<TipoLinha, number> = {
  rio: 2.6,
  estrada: 1.6,
  rota: 1.5,
  muralha: 2.4,
  serra: 1,
};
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
  for (let j = 4; j < ALTU; j += 6)
    for (let i = 4; i < LARG; i += 6)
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
        q.nome.replace(/\s*\n\s*/g, ' ') || 'Região sem nome',
        (l) => vista.motor!.caminho(l),
      ),
      dados = JSON.stringify({ ...r, terreno: await guardarTerreno(t.copia()) });
    muda.marco(id, { mapa: { nome: r.nome, dados }, lado: q.lado ?? pedaco(s.r) });
    s.por({ aviso: '' });
  } catch (e) {
    s.por({ aviso: (e as Error).message });
  }
}

export const EXEMPLO: Receita = { semente: 12, terra: 0.36, blocos: 2, paises: 8 };
export const { nomeArquivo, salvar, abrirArquivo, comecar } = criarArquivo({
  usar,
  campo: papel,
  tipo: 'mundo',
  chave: 'mundo',
  parte: 'papel',
  guardar,
  ler,
  validar,
  exemplo: () => {
    sortear(EXEMPLO);
  },
});
