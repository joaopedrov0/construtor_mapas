/** Estado do editor de regiões. O terreno fica fora do React: é grande e muda a cada quadro do pincel. */
import { create } from 'zustand';
import type { Cores } from '../cores';
import type { Vida } from '../vida';
import { criarArquivo } from '../mapa/arquivo';
import { RAIO_VULCAO, type Molde } from '../mapa/fogo';
import { criarHistoria, mudarLugar, trocar, type Acoes, type Comum } from '../mapa/historia';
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
import { guardar, ler, Terreno, TUDO, type Area, type Copia, type Operacao } from './terreno';
export type Ferramenta =
  'selecionar' | 'regua' | 'apagar' | 'pincel' | 'linha' | 'marco' | 'cena' | 'grade' | 'exportar';
export type Selecao = { tipo: 'marco' | 'linha'; id: string } | null;
interface Estado extends Comum<Regiao, Area, Copia>, Acoes<Regiao, Area, Copia> {
  f: Ferramenta;
  op: Operacao;
  pincel: { raio: number; altura: number; forca: number };
  linha: TipoLinha;
  marco: TipoMarco;
  /** o próximo vulcão */ molde: Molde;
  sel: Selecao;
  traco: Ponto[];
  planta: boolean;
  rumo: number;
  /** vida do mapa se mexendo */ andando: boolean;
  por: (s: Partial<Omit<Estado, 'por'>>) => void;
}
export const terreno = new Terreno(60);
export const vista: { motor: Motor | null } = { motor: null };
export const usar = create<Estado>((set, get) => ({
  r: novaRegiao(),
  f: 'selecionar',
  op: 'montanhas',
  pincel: { raio: 5, altura: 2600, forca: 0.7 },
  linha: 'rio',
  marco: 'cidade',
  molde: { raio: 0.09, altura: 2400, lava: true },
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
  ...criarHistoria<Regiao, Area, Copia>(get, set, {
    campo: terreno,
    tudo: TUDO,
    limite: 80,
    redesenhar: () => vista.motor?.terrenoMudou(),
    mostrar: (r) => {
      vista.motor?.mostrar(r);
      vista.motor?.terrenoMudou();
      vista.motor?.enquadrar();
    },
    limpar: () => {
      limparSelecao();
    },
    aoAbrir: () => ({ sel: null, f: 'selecionar' }),
  }),
}));
function limparSelecao() {
  const { sel, r } = usar.getState();
  if (sel && !(sel.tipo === 'marco' ? r.marcos : r.linhas).some((q) => q.id === sel.id))
    usar.setState({ sel: null });
}

// ---- mudanças
export const muda = {
  marco: (id: string, d: Partial<Marco>, tag = '') =>
    usar.getState().mudar((r) => ({ ...r, marcos: trocar(r.marcos, id, d) }), tag && tag + id),
  linha: (id: string, d: Partial<Linha>, tag = '') =>
    usar.getState().mudar((r) => ({ ...r, linhas: trocar(r.linhas, id, d) }), tag && tag + id),
  cena: (d: Partial<Regiao['cena']>) =>
    usar.getState().mudar((r) => ({ ...r, cena: { ...r.cena, ...d } }), 'cena' + Object.keys(d)[0]),
  cores: (cores?: Cores, junto?: string) => usar.getState().mudar((r) => ({ ...r, cores }), junto),
  vida: (vida?: Vida, junto?: string) => usar.getState().mudar((r) => ({ ...r, vida }), junto),
  /** no fundo do mar, já aparecem peixes */ onde: (onde: Regiao['onde']) =>
    usar.getState().mudar((r) => mudarLugar(r, onde)),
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
  if (m.tipo === 'vulcao') erguer(m);
  else s.mudar((r) => ({ ...r, marcos: [...r.marcos, m] }));
  s.por({ sel: { tipo: 'marco', id: m.id } });
}
/** Ergue a montanha no terreno e põe o lugar em cima, em um passo só do desfazer. */
function erguer(m: Marco) {
  const { molde, pintou } = usar.getState(),
    antes = terreno.copia(),
    base = Math.max(5, terreno.em(m.x, m.y)),
    area = terreno.vulcao({ ...molde, x: m.x, y: m.y, base, semente: Math.random() * 1e4 }),
    v: Marco = {
      ...m,
      tamanho: +((molde.raio * 60) / RAIO_VULCAO).toFixed(2),
      ...(molde.lava ? {} : { fumaca: 0 }),
    };
  pintou(area, antes, (r) => ({ ...r, marcos: [...r.marcos, v] }));
  vista.motor?.terrenoMudou();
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

export const { nomeArquivo, salvar, abrirArquivo, comecar } = criarArquivo({
  usar,
  campo: terreno,
  tipo: 'regiao',
  chave: 'aberta',
  parte: 'terreno',
  guardar,
  ler,
  validar,
  exemplo: abrirExemplo,
});
