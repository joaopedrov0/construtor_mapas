import { create } from 'zustand';
import { torre } from './exemplo';
import type { Estilo, Grupo } from './catalogo';
import type { Passagem } from './passagens';
import {
  arestasDe,
  limpo,
  celulasContorno,
  contornoReto,
  cruzado,
  novoAndar,
  novoId,
  pintar,
  validar,
  type Ambiente,
  type Andar,
  type Caminho,
  type Captura,
  type Escada,
  type Medida,
  type Modelo,
  type Objeto,
  type Ponto,
  type Projeto,
} from './modelo';
import { def, emCima, norm, transformar } from './objetos';
import { atualizar, converter, estiloDe, mat, padrao } from './estilos';
import { garantir } from './pecas';
import { cercarVao } from './escadas';
import {
  abrirMuralhas,
  derrubar,
  erguer,
  escavar,
  GRUTA,
  MURO,
  type Gruta,
  type Muro,
} from './tracos';
import type { Pincel } from './relevo';

export type Ferramenta =
  | 'selecionar'
  | 'retangulo'
  | 'pincel'
  | 'circulo'
  | 'contorno'
  | 'apagar'
  | 'livre'
  | 'parede'
  | 'porta'
  | 'janela'
  | 'aberto'
  | 'baixa'
  | 'nivel'
  | 'escada'
  | 'muralha'
  | 'caverna'
  | 'captura'
  | 'chamine'
  | 'janelaTelhado'
  | 'caminho'
  | 'relevo'
  | 'telhado'
  | 'chao'
  | 'hora'
  | 'luz'
  | 'clima'
  | 'cor'
  | 'paleta'
  | 'onde'
  | Grupo;
/** Só ajustam a cena: não mexem no mapa ao clicar nem trocam a vista. */
export const soAjusta = (f: Ferramenta) =>
  f === 'chao' ||
  f === 'hora' ||
  f === 'luz' ||
  f === 'clima' ||
  f === 'cor' ||
  f === 'paleta' ||
  f === 'onde';
/** Peças que se colocam no telhado, com o prédio inteiro na tela. */
export const noTeto = (f: Ferramenta) => f === 'chamine' || f === 'janelaTelhado';
/** Deixa o andar editável: com a planta ao lado ele já está, e a outra vista fica como está. */
export const isola = (): { isolar?: true } => (usar.getState().dupla ? {} : { isolar: true });
/** Estado da tela ao escolher uma ferramenta. */
export const usarFerramenta = (f: Ferramenta) => ({
  ferramenta: f,
  ...(f === 'selecionar'
    ? { modo: 'um' as const }
    : soAjusta(f)
      ? { objeto: null, escada: null, caminho: null }
      : noTeto(f) || f === 'telhado'
        ? {
            isolar: false,
            interior: false,
            inclinada: true,
            objeto: null,
            escada: null,
            caminho: null,
          }
        : { ...isola(), objeto: null, ...(f === 'relevo' ? { andar: 0 } : {}) }),
});
export type NomeVista = 'planta' | 'inclinada' | 'livre' | 'interior' | 'fora';
/** O que a câmera livre mostra. */
export type Conteudo = 'inclinada' | 'interior' | 'fora';
export const vistaAtual = (
  s: Pick<Estado, 'isolar' | 'interior' | 'inclinada' | 'livre'>,
): NomeVista =>
  s.livre && s.inclinada
    ? 'livre'
    : s.isolar
      ? s.inclinada
        ? 'inclinada'
        : 'planta'
      : s.interior
        ? 'interior'
        : 'fora';
/** Troca a vista. Lado a lado, a planta fica à esquerda e só a outra muda. */
export function mudarVista(v: NomeVista, mostra?: Conteudo) {
  const s = usar.getState(),
    livre = v === 'livre';
  if (livre) v = mostra ?? (s.isolar ? 'inclinada' : s.interior ? 'interior' : 'fora');
  const dupla = s.dupla && v !== 'planta',
    edita = v === 'planta' || v === 'inclinada';
  s.por({
    dupla,
    livre,
    deFora: false,
    inclinada: v !== 'planta',
    isolar: edita,
    interior: v === 'interior',
    ...(noTeto(s.ferramenta) || s.ferramenta === 'telhado'
      ? v === 'fora'
        ? {}
        : { ferramenta: 'selecionar' }
      : !edita && !dupla && !soAjusta(s.ferramenta)
        ? { ferramenta: 'selecionar' }
        : {}),
  });
}
export function alternarDupla() {
  const s = usar.getState();
  s.por(
    s.dupla
      ? {
          dupla: false,
          ...(soAjusta(s.ferramenta) ||
          s.isolar ||
          noTeto(s.ferramenta) ||
          s.ferramenta === 'telhado'
            ? {}
            : { ferramenta: 'selecionar' }),
        }
      : { dupla: true, inclinada: true },
  );
}
const VISTA = 'construtor-mapas:vista';
/** Preferências da tela, guardadas neste navegador. */
export const preferencias: { dupla: boolean; divisao: number } = (() => {
  try {
    const q = JSON.parse(localStorage.getItem(VISTA) ?? '{}');
    return {
      dupla: typeof q.dupla === 'boolean' ? q.dupla : innerWidth >= 1200,
      divisao: typeof q.divisao === 'number' ? Math.max(25, Math.min(75, q.divisao)) : 50,
    };
  } catch {
    return { dupla: false, divisao: 50 };
  }
})();
const CHAVE = 'construtor-mapas:projeto';
function inicial(): Projeto {
  return garantir(atualizar(lido()));
}
function lido(): Projeto {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t) return validar(JSON.parse(t));
  } catch (e) {
    console.warn('Projeto salvo ilegível; abrindo o exemplo.', e);
  }
  return exemplo();
}
export const exemplo = () => converter(torre(), 'realista');
const PENDENTE = 'construtor-mapas:pendente',
  lembra = (k: string) => {
    try {
      return !!localStorage.getItem(k);
    } catch {
      return false;
    }
  };
const P0 = inicial();
let pediu = false;
/** Marca se o mapa tem mudanças fora de um arquivo. Na primeira, pede ao navegador para não descartar os dados sozinho. */
export function marcarPendente(v: boolean) {
  if (usar.getState().pendente !== v) usar.setState({ pendente: v });
  try {
    if (v) localStorage.setItem(PENDENTE, '1');
    else localStorage.removeItem(PENDENTE);
  } catch {
    /* sem armazenamento, o aviso vale só para esta visita */
  }
  if (v && !pediu) {
    pediu = true;
    navigator.storage?.persist?.().catch(() => {});
  }
}

interface Estado {
  /** há mudanças que só existem neste navegador, ainda não baixadas em arquivo */ pendente: boolean;
  /** pássaros, nuvens e água se mexendo */ andando: boolean;
  /** o que está sendo aberto; vazio quando o mapa já apareceu */ carregando: string | null;
  /** aumenta a cada cômodo escolhido no mapa, para o painel reabrir */ escolha: number;
  /** o cômodo foi escolhido na vista do prédio inteiro: só então o painel dele aparece nela */ deFora: boolean;
  p: Projeto;
  antes: Projeto[];
  depois: Projeto[];
  ultimo: { tag: string; t: number };
  andar: number;
  /** planta e outra vista ao mesmo tempo */ dupla: boolean;
  /** largura da planta, em % */ divisao: number;
  inclinada: boolean;
  /** câmera com giro e ângulo livres; as outras vistas têm ângulo fixo */ livre: boolean;
  isolar: boolean;
  /** prédio inteiro aberto, para ver por dentro */ interior: boolean;
  /** metros entre os andares nessa vista */ afasta: number;
  /** andar mais alto mostrado nela; vazio mostra todos */ ate: string | null;
  /** mostra as escadas através dos pisos, nessa vista */ raioX: boolean;
  ferramenta: Ferramenta;
  ambiente: string | null;
  /** como será a próxima escada */ degraus: Omit<Escada, 'id' | 'pontos'>;
  escada: string | null;
  /** como será o próximo caminho */ trilha: Omit<Caminho, 'id' | 'pontos'>;
  /** o que a próxima ponte abre nas paredes */ passagem: Passagem;
  caminho: string | null;
  pincel: Pincel;
  /** altura do piso a aplicar, em metros */ nivel: number;
  /** como serão a próxima muralha e a próxima caverna */ muro: Muro;
  gruta: Gruta;
  aviso: string | null;
  /** como as peças são colocadas */ modo: 'um' | 'area' | 'linha';
  /** das peças em área, em % */ densidade: number;
  /** giro das vistas e ângulo da câmera, em graus */ rumo: number;
  queda: number;
  /** Objeto selecionado, peça escolhida em cada grupo e giro da próxima a colocar. */
  objeto: string | null;
  pecas: Record<Grupo, string>;
  /** tamanho da próxima peça sob medida, por tipo */ medidas: Record<string, Medida>;
  giro: number;
  /** mostra peças e materiais dos dois estilos */ todos: boolean;
  /** modelo da próxima porta, janela e parede baixa */ vao: {
    porta: Modelo;
    janela: Modelo;
    baixa: Modelo;
  };
  /** muda quando o catálogo de peças muda */ versao: number;
  /** Muda o projeto e guarda no histórico. Mudanças seguidas com a mesma `tag` (arrastar um controle) contam como uma. */
  mudar: (f: (p: Projeto) => Projeto, tag?: string) => void;
  desfazer: () => void;
  refazer: () => void;
  abrir: (p: Projeto) => void;
  por: (
    s: Partial<
      Pick<
        Estado,
        | 'andar'
        | 'andando'
        | 'carregando'
        | 'escolha'
        | 'deFora'
        | 'dupla'
        | 'divisao'
        | 'inclinada'
        | 'livre'
        | 'isolar'
        | 'interior'
        | 'afasta'
        | 'ate'
        | 'raioX'
        | 'ferramenta'
        | 'ambiente'
        | 'degraus'
        | 'escada'
        | 'trilha'
        | 'passagem'
        | 'caminho'
        | 'pincel'
        | 'nivel'
        | 'muro'
        | 'gruta'
        | 'aviso'
        | 'objeto'
        | 'pecas'
        | 'medidas'
        | 'giro'
        | 'todos'
        | 'vao'
        | 'modo'
        | 'densidade'
        | 'rumo'
        | 'queda'
      >
    >,
  ) => void;
}
const ajusta = (p: Projeto, s: Estado) => ({
  p,
  andar: Math.min(s.andar, p.andares.length - 1),
  ambiente: p.ambientes.some((a) => a.id === s.ambiente) ? s.ambiente : null,
  objeto: p.andares.some((a) => a.objetos.some((o) => o.id === s.objeto)) ? s.objeto : null,
  escada: p.andares.some((a) => a.escadas.some((o) => o.id === s.escada)) ? s.escada : null,
  caminho: p.caminhos?.some((c) => c.id === s.caminho) ? s.caminho : null,
});
export const usar = create<Estado>((set, get) => ({
  p: P0,
  andando: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  carregando: 'Carregando o mapa…',
  escolha: 0,
  deFora: false,
  pendente: lembra(PENDENTE),
  todos: false,
  vao: { porta: {}, janela: {}, baixa: {} },
  antes: [],
  depois: [],
  ultimo: { tag: '', t: 0 },
  andar: 0,
  ...preferencias,
  inclinada: preferencias.dupla,
  livre: false,
  isolar: true,
  interior: false,
  afasta: 3,
  ate: null,
  raioX: true,
  ferramenta: 'selecionar',
  ambiente: null,
  degraus: { largura: 1, cantos: 'patamar', corrimao: true },
  escada: null,
  trilha: { largura: 1.5, mat: estiloDe(P0) === 'realista' ? 'realista/terra' : 'terra' },
  passagem: 'porta',
  caminho: null,
  pincel: { altura: 3, tamanho: 4, encosta: 3, modo: 'altura' },
  nivel: 0.5,
  muro: MURO,
  gruta: GRUTA,
  aviso: null,
  objeto: null,
  pecas: padrao(estiloDe(P0)),
  medidas: {},
  giro: 0,
  versao: 0,
  modo: 'um',
  densidade: 50,
  rumo: 0,
  queda: 42,
  mudar: (f, tag = '') => {
    const s = get();
    let n = f(s.p);
    if (n === s.p) return;
    if (n.caminhos !== s.p.caminhos) n = abrirMuralhas(n);
    const junta = tag && tag === s.ultimo.tag && Date.now() - s.ultimo.t < 900;
    set({
      ...ajusta(n, s),
      antes: junta ? s.antes : [...s.antes.slice(-99), s.p],
      depois: [],
      ultimo: { tag, t: Date.now() },
    });
  },
  desfazer: () => {
    const s = get(),
      q = s.antes.at(-1);
    if (q)
      set({
        ...ajusta(q, s),
        antes: s.antes.slice(0, -1),
        depois: [s.p, ...s.depois],
        ultimo: { tag: '', t: 0 },
      });
  },
  refazer: () => {
    const s = get(),
      q = s.depois[0];
    if (q)
      set({
        ...ajusta(q, s),
        antes: [...s.antes, s.p],
        depois: s.depois.slice(1),
        ultimo: { tag: '', t: 0 },
      });
  },
  abrir: (q) => {
    const p = garantir(atualizar(q));
    const s = get();
    set({
      p,
      antes: [...s.antes, s.p],
      depois: [],
      andar: 0,
      ambiente: null,
      objeto: null,
      isolar: true,
      ...(estiloDe(p) === estiloDe(s.p)
        ? {}
        : {
            pecas: padrao(estiloDe(p)),
            trilha: { ...s.trilha, mat: mat('terreno', s.trilha.mat, estiloDe(p)) },
          }),
    });
    marcarPendente(false);
  },
  por: (s) => set(s),
}));
let espera = 0;
const gravar = () => {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(usar.getState().p));
  } catch {
    usar
      .getState()
      .por({ aviso: 'O navegador não conseguiu salvar automaticamente. Use “Salvar arquivo”.' });
  }
};
usar.subscribe((s, a) => {
  if (s.dupla !== a.dupla || s.divisao !== a.divisao)
    try {
      localStorage.setItem(VISTA, JSON.stringify({ dupla: s.dupla, divisao: s.divisao }));
    } catch {
      /* só não lembra da preferência */
    }
  if (s.p !== a.p) {
    if (!s.pendente) marcarPendente(true);
    clearTimeout(espera);
    espera = window.setTimeout(gravar, 400);
  }
});
addEventListener('pagehide', gravar);

/** No fundo do mar, já aparecem peixes. */
export const mudarOnde = (onde: Projeto['onde']) =>
  usar.getState().mudar((p) =>
    p.onde === onde
      ? p
      : {
          ...p,
          onde,
          vida: onde === 'mar' && !p.vida?.peixes ? { ...p.vida, peixes: 0.6 } : p.vida,
        },
  );
export const noAndar =
  (i: number, f: (a: Andar) => Andar) =>
  (p: Projeto): Projeto => {
    const a = f(p.andares[i]);
    return a === p.andares[i] ? p : { ...p, andares: p.andares.map((q, j) => (j === i ? a : q)) };
  };
export const mudaAmbiente =
  (id: string, d: Partial<Ambiente>) =>
  (p: Projeto): Projeto => ({
    ...p,
    ambientes: p.ambientes.map((a) => (a.id === id ? { ...a, ...d } : a)),
  });
export const mudaCaptura =
  (id: string, d: Partial<Captura>) =>
  (p: Projeto): Projeto => ({
    ...p,
    capturas: p.capturas.map((a) => (a.id === id ? { ...a, ...d } : a)),
  });

/** Contorno desenhado: na malha vira quadrados; com diagonais ou curvas vira uma forma livre. */
export function fecharContorno(pontos: Ponto[]) {
  if (pontos.length < 3) return;
  if (contornoReto(pontos)) {
    preencher(celulasContorno(pontos));
    return;
  }
  if (cruzado(pontos)) {
    usar.getState().por({ aviso: 'O contorno cruza com ele mesmo. Desenhe sem cruzar as linhas.' });
    return;
  }
  noAmbiente((a, amb) => ({
    ...a,
    formas: [...a.formas, { id: novoId(), pontos, fechada: true, amb, aberturas: [] }],
  }));
}
export const preencher = (cel: [number, number][]) => {
  if (cel.length) noAmbiente((a, id) => pintar(a, cel, id));
};
/** Desenha no ambiente escolhido; sem nenhum escolhido, cria um novo. */
function noAmbiente(f: (a: Andar, id: string) => Andar) {
  const s = usar.getState();
  let id = s.ambiente;
  if (id) {
    const k = id;
    s.mudar(noAndar(s.andar, (a) => f(a, k)));
    return;
  }
  id = novoId();
  const novo: Ambiente = {
    id,
    nome: `Ambiente ${s.p.ambientes.length + 1}`,
    piso: mat('piso', 'madeira', estiloDe(s.p)),
    parede: mat('parede', 'pedra', estiloDe(s.p)),
  };
  s.mudar((p) =>
    noAndar(s.andar, (a) => f(a, novo.id))({ ...p, ambientes: [...p.ambientes, novo] }),
  );
  usar.setState({ ambiente: id });
}
export function criarMuralha(traco: Ponto[]) {
  const s = usar.getState(),
    e = estiloDe(s.p),
    r = erguer(s.p, s.andar, traco, s.muro, {
      piso: mat('piso', 'pedra', e),
      parede: mat('parede', 'pedra', e),
    });
  if (!r) {
    s.por({
      aviso:
        'A curva é fechada demais para essa largura. Afaste os pontos ou use uma muralha mais fina.',
    });
    return;
  }
  s.mudar(() => r.p);
  usar.setState({ ambiente: r.amb });
}
export function removerMuralha(id: string) {
  usar.getState().mudar((p) => derrubar(p, id));
}
export function criarCaverna(ps: Ponto[][]) {
  const s = usar.getState(),
    real = estiloDe(s.p) === 'realista',
    r = escavar(s.p, s.andar, ps, s.ambiente, {
      piso: real ? 'realista/terra' : 'terra',
      parede: real ? 'realista/rocha' : 'rocha',
      ...(real && { tomPiso: '#8b7a68' }),
    });
  if (!r) return;
  s.mudar(() => r.p);
  usar.setState({ ambiente: r.amb });
}
export function criarAndar(copiar: boolean, altura?: number) {
  const s = usar.getState(),
    i = s.andar,
    a = s.p.andares[i],
    n = novoAndar(`${i + 1}º andar`, altura ?? a.altura);
  if (copiar) {
    n.celulas = { ...a.celulas };
    n.arestas = Object.fromEntries(
      Object.entries(a.arestas).filter(([, t]) => t !== 'porta' || i > 0),
    );
    n.modelos = Object.fromEntries(Object.entries(a.modelos ?? {}).filter(([k]) => k in n.arestas));
    n.formas = a.formas.map((f) => ({
      ...f,
      id: novoId(),
      aberturas: f.aberturas.filter((o) => o.tipo !== 'porta' || i > 0),
    }));
    n.objetos = a.objetos
      .filter((o) => def(o)?.grupo === 'estrutura')
      .map((o) => ({ ...o, id: novoId() }));
  }
  s.mudar((p) => ({ ...p, andares: [...p.andares.slice(0, i + 1), n, ...p.andares.slice(i + 1)] }));
  usar.setState({ andar: i + 1, ...isola() });
}
/** Cerca a abertura de escada do andar `i`; repetir tira a cerca. */
export function cercarAbertura(i: number) {
  const s = usar.getState(),
    n = cercarVao(s.p, i, s.vao.baixa);
  if (n === s.p) s.por({ aviso: 'Não há piso em volta dessa abertura.' });
  else s.mudar(() => n);
}
/** Pinta uma peça, ou todas as do mesmo tipo no projeto. */
export function pintarPeca(
  id: string,
  d: Pick<Partial<Objeto>, 'cor' | 'madeira'>,
  todas: boolean,
) {
  const s = usar.getState(),
    t = s.p.andares[s.andar].objetos.find((o) => o.id === id)?.tipo;
  s.mudar(
    (p) => ({
      ...p,
      andares: p.andares.map((a, i) =>
        (todas || i === s.andar) && a.objetos.some((o) => (todas ? o.tipo === t : o.id === id))
          ? {
              ...a,
              objetos: a.objetos.map((o) =>
                (todas ? o.tipo === t : o.id === id) ? { ...o, ...d } : o,
              ),
            }
          : a,
      ),
    }),
    'pinta' + id,
  );
}
/** Dá a mesma tonalidade a todas as portas, janelas ou paredes baixas do projeto. */
export function pintarVaos(f: 'porta' | 'janela' | 'baixa', d: Pick<Modelo, 'madeira' | 'pedra'>) {
  const com = (m?: Modelo) => limpo({ ...m, madeira: d.madeira, pedra: d.pedra });
  let n = 0;
  usar.getState().mudar((p) => ({
    ...p,
    andares: p.andares.map((a) => {
      const modelos = { ...a.modelos };
      for (const e of arestasDe(a))
        if (e.tipo === f) {
          const v = com(modelos[e.chave]);
          n++;
          if (v) modelos[e.chave] = v;
          else delete modelos[e.chave];
        }
      return {
        ...a,
        modelos,
        formas: a.formas.map((q) => ({
          ...q,
          ...(f === 'baixa' && q.baixa ? { baixa: com(q.baixa) ?? {} } : {}),
          aberturas: q.aberturas.map((o) => {
            if (o.tipo !== f) return o;
            n++;
            const { modelo: _, ...r } = o,
              v = com(o.modelo);
            return v ? { ...r, modelo: v } : r;
          }),
        })),
      };
    }),
  }));
  usar.getState().por({
    aviso: n
      ? `${n} ${n > 1 ? 'trechos pintados' : 'trecho pintado'} no mapa.`
      : 'Ainda não há nenhuma no mapa.',
  });
}
export function removerAndar(i: number) {
  const s = usar.getState(),
    id = s.p.andares[i].id;
  if (s.p.andares.length > 1)
    s.mudar((p) => ({
      ...p,
      andares: p.andares
        .filter((_, j) => j !== i)
        .map((a, j) =>
          !i && !j && p.andares[0].relevo ? { ...a, relevo: p.andares[0].relevo } : a,
        ),
      caminhos: p.caminhos?.filter((c) => c.de !== id && c.ate !== id),
      capturas: p.capturas.filter((c) => c.andar !== id),
    }));
}

export const mudaObjeto =
  (id: string, d: Partial<Objeto>) =>
  (a: Andar): Andar => ({
    ...a,
    objetos: a.objetos.map((o) => (o.id === id ? { ...o, ...d } : o)),
  });
export function girarObjeto(graus: number) {
  const s = usar.getState(),
    o = s.p.andares[s.andar].objetos.find((q) => q.id === s.objeto);
  if (o) s.mudar(noAndar(s.andar, (a) => transformar(a, o.id, { giro: norm(o.giro + graus) })));
  else s.por({ giro: norm(s.giro + graus) });
}
export function removerObjeto() {
  const s = usar.getState();
  if (s.caminho && !s.objeto && !s.escada) {
    s.mudar((p) => ({ ...p, caminhos: p.caminhos!.filter((c) => c.id !== s.caminho) }));
    return;
  }
  if (s.escada && !s.objeto) {
    s.mudar(
      noAndar(s.andar, (a) => ({ ...a, escadas: a.escadas.filter((e) => e.id !== s.escada) })),
    );
    return;
  }
  if (s.objeto)
    s.mudar(
      noAndar(s.andar, (a) => ({ ...a, objetos: a.objetos.filter((o) => o.id !== s.objeto) })),
    );
}
/** Duplica o objeto com o que está em cima dele, ao lado. */
export function duplicarObjeto() {
  const s = usar.getState(),
    an = s.p.andares[s.andar],
    o = an.objetos.find((q) => q.id === s.objeto);
  if (!o) return;
  const passo = def(o).grupo === 'pequeno' ? 0.2 : 1,
    novos = [o, ...emCima(an, o)].map((q) => ({
      ...q,
      id: novoId(),
      x: q.x + passo,
      y: q.y + (passo < 1 ? 0 : 1),
    }));
  s.mudar(noAndar(s.andar, (a) => ({ ...a, objetos: [...a.objetos, ...novos] })));
  s.por({ objeto: novos[0].id });
}
/** Troca o modelo de um objeto, ou de todos os iguais no projeto inteiro. */
export function trocarPeca(id: string, tipo: string, todas: boolean) {
  const s = usar.getState(),
    de = s.p.andares[s.andar].objetos.find((o) => o.id === id)?.tipo;
  if (de)
    s.mudar((p) => ({
      ...p,
      andares: p.andares.map((a, i) => ({
        ...a,
        objetos: a.objetos.map((o) =>
          (todas ? o.tipo === de : i === s.andar && o.id === id)
            ? { ...o, tipo, cor: undefined, madeira: undefined }
            : o,
        ),
      })),
    }));
}
/** Escolhe o estilo do mapa. Só muda o que já está desenhado se `trocar`. */
export function mudarEstilo(e: Estilo, trocar = false) {
  const s = usar.getState();
  s.mudar((p) => (trocar ? converter(p, e) : { ...p, estilo: e }));
  if (estiloDe(s.p) !== e)
    s.por({ pecas: padrao(e), trilha: { ...s.trilha, mat: mat('terreno', s.trilha.mat, e) } });
}
