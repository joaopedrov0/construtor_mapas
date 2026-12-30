/** Estado do editor de cidades. O chão fica fora do React: é grande e muda a cada quadro do pincel. */
import { create } from 'zustand';
import { criarArquivo } from '../mapa/arquivo';
import type { Molde } from '../mapa/fogo';
import { criarHistoria, mudarLugar, trocar, type Acoes, type Comum } from '../mapa/historia';
import { Chao, guardar, ler, TUDO, type Area, type Copia, type Operacao } from './chao';
import { RAIO } from './casario';
import { deFrente, gerar, type Receita } from './gerador';
import { juntar, marca, type Estrago } from './danos';
import {
  construido,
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
interface Estado extends Comum<Cidade, Area, Copia>, Acoes<Cidade, Area, Copia> {
  f: Ferramenta;
  op: Operacao;
  pincel: { raio: number; forca: number };
  bairro: number;
  via: TipoVia;
  marco: TipoMarco;
  /** o próximo vulcão */ molde: Molde;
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
  por: (s: Partial<Omit<Estado, 'por'>>) => void;
}
export const chao = new Chao(1200),
  vista: { motor: Motor | null } = { motor: null };
export const usar = create<Estado>((set, get) => ({
  r: novaCidade(),
  f: 'selecionar',
  op: 'bairro',
  pincel: { raio: 50, forca: 0.7 },
  bairro: 0,
  via: 'rua',
  marco: 'taverna',
  molde: { raio: 0.2, altura: 110, lava: true },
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
  marca: { tag: '', t: 0 },
  por: (s) => set(s),
  ...criarHistoria<Cidade, Area, Copia>(get, set, {
    campo: chao,
    tudo: TUDO,
    limite: 80,
    redesenhar: () => vista.motor?.chaoMudou(),
    mostrar: (r) => {
      vista.motor?.mostrar(r);
      vista.motor?.chaoMudou();
      vista.motor?.enquadrar();
    },
    limpar: () => {
      limpa();
    },
    aoAbrir: (r) => ({ sel: null, f: 'selecionar', bairro: r.bairros[0]?.n ?? 0 }),
    sempreJunta: (tag) => tag.startsWith('dano'),
    // a hora fica como está: voltar uma casa não devia trazer a noite junto
    manter: (r, atual) => ({ ...r, hora: atual.hora }),
  }),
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
    usar.getState().mudar((r) => ({ ...r, marcos: trocar(r.marcos, id, d) }), tag && tag + id),
  via: (id: string, d: Partial<Via>, tag = '') =>
    usar.getState().mudar((r) => ({ ...r, vias: trocar(r.vias, id, d) }), tag && tag + id),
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
      ...(!construido({ tipo: s.marco }) ? {} : { giro: deFrente(s.r, p) }),
    };
  if (m.tipo === 'vulcao') erguer(m);
  else s.mudar((r) => ({ ...r, marcos: [...r.marcos, m] }));
  s.por({ sel: { tipo: 'marco', id: m.id } });
}
/** Ergue a montanha no chão e põe o lugar em cima, em um passo só do desfazer. */
function erguer(m: Marco) {
  const { molde, pintou } = usar.getState(),
    antes = chao.copia(),
    base = Math.max(1.5, chao.em(m.x, m.y, chao.h)),
    area = chao.vulcao({ ...molde, x: m.x, y: m.y, base, semente: Math.random() * 1e4 }),
    v: Marco = {
      ...m,
      tamanho: +((molde.raio * chao.lado) / RAIO.vulcao).toFixed(2),
      ...(molde.lava ? {} : { fumaca: 0 }),
    };
  pintou(area, antes, (r) => ({ ...r, marcos: [...r.marcos, v] }));
  vista.motor?.chaoMudou();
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
  usar.getState().mudar((r) => mudarLugar(r, onde));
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

export const EXEMPLO: Receita = {
  semente: 7,
  lado: 1200,
  agua: 'mar',
  muralha: true,
  rumo: 0.5,
  nome: 'Porto Claro',
};
export const { nomeArquivo, salvar, abrirArquivo, comecar } = criarArquivo({
  usar,
  campo: chao,
  tipo: 'cidade',
  chave: 'cidade',
  parte: 'chao',
  guardar,
  ler,
  validar,
  exemplo: () => {
    sortear(EXEMPLO);
  },
});
