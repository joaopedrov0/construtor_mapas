import { vidaDe, type Vida } from './vida';
import { ondeDe, type Onde } from './ilha';
import { coresDe, type Cores } from './cores';
import { alturaRelevo, nivelDaCasa, obras } from './relevo';
/** Modelo do projeto. Só dados e funções puras: nada aqui conhece React nem three.js. */

/** Lado do quadrado, em metros. Toda medida horizontal do projeto é contada em quadrados. */
export const QUADRADO = 1.5;
/** Alturas de andares e cômodos são contadas nesta unidade, em metros. */
export const UNIDADE = 0.5;

export type TipoAresta = 'parede' | 'porta' | 'janela' | 'aberto' | 'baixa';
/** Id de um material: "pedra" (desenhado) ou "realista/lajes" (foto, em `conjuntos/Realista`). */
export type MatPiso = string;
export type MatParede = string;
export type MatTerreno = string;

/** Formato do telhado. `angulo` em graus; `cruza` vira a cumeeira para o lado curto. */
export interface Cobertura {
  forma: 'reto' | 'duas' | 'quatro' | 'cone' | 'oriental';
  angulo?: number;
  cruza?: boolean;
  /** quanto o telhado passa da parede, em metros; vazio é BEIRAL */ beiral?: number;
}
export interface Ambiente {
  id: string;
  nome: string;
  piso: MatPiso;
  parede: MatParede;
  /** tonalidades (#rrggbb); vazio é a original */ tomPiso?: string;
  tomParede?: string;
  /** varanda, terraço ou pátio: não tem telhado */ aberto?: boolean;
  /** só se for diferente do resto do prédio */ cobertura?: Cobertura;
  /** do piso ao teto, em metros; vazio usa a do andar */ altura?: number;
  /** parte de uma muralha: id do ambiente das galerias dela (o passeio tem o mesmo) */ muralha?: string;
  /** paredes de rocha, com a encosta do lado de fora */ caverna?: true;
}
/** `pontos`: caminho do pé ao topo, em quadrados. Com `caracol` (1 = horário, -1 = anti-horário), são o centro e o primeiro degrau.
 *  `ate`: "andar" vai ao andar de cima, um número sobe esses metros; vazio decide sozinho pelo desnível no fim do caminho. */
export interface Escada {
  id: string;
  pontos: Ponto[];
  largura: number;
  cantos?: 'patamar' | 'curva';
  caracol?: 1 | -1;
  corrimao?: boolean;
  madeira?: boolean;
  ate?: 'andar' | number;
  /** maciça até o chão, sem vão embaixo */ fechada?: boolean;
  /** tonalidade da pedra ou da madeira */ cor?: string;
}
/** Abertura em uma parede livre: `s` é a distância do centro dela ao começo da linha, em quadrados. */
export interface Abertura {
  s: number;
  tipo: 'porta' | 'janela' | 'aberto';
  modelo?: Modelo;
  /** aberta por um caminho que passa pela muralha */ auto?: true;
}
/** Variação de porta, janela ou parede baixa; vazio é a comum (na parede baixa, a mureta). `giro` (0 a 3): bit 0 troca a dobradiça de lado, bit 1 troca o sentido em que abre. */
export interface Modelo {
  tipo?: 'dupla' | 'grade' | 'seteira' | 'madeira' | 'ferro' | 'ameia';
  aberta?: boolean;
  giro?: number;
  /** tonalidades (#rrggbb) */ madeira?: string;
  pedra?: string;
}
/** Linha fora da malha. Fechada e com ambiente, é um cômodo de contorno livre (diagonal ou círculo); aberta, é uma divisória. */
export interface Forma {
  id: string;
  pontos: Ponto[];
  fechada: boolean;
  amb?: string;
  aberturas: Abertura[];
  /** contorno inteiro de parede baixa */ baixa?: Modelo;
  nivel?: number;
}
/** Posição do centro em quadrados (pode ser quebrada) e giro em graus. */
export type Medida = [number, number];
export interface Objeto {
  id: string;
  tipo: string;
  x: number;
  y: number;
  giro: number;
  escala: number;
  /** comprimento e largura, em metros, nas peças feitas sob medida */ medida?: Medida;
  /** cor do tecido, ou da peça */ cor?: string;
  /** cor da madeira */ madeira?: string;
}
export interface Andar {
  id: string;
  nome: string;
  /** Altura do piso ao teto, em metros. */
  altura: number;
  /** "x,y" -> id do ambiente */
  celulas: Record<string, string>;
  /** Exceções às paredes automáticas. Chave: "h,x,y" (borda de cima do quadrado) ou "v,x,y" (borda da esquerda). */
  arestas: Record<string, TipoAresta>;
  /** Variação das portas e janelas da malha, pela mesma chave. */
  modelos?: Record<string, Modelo>;
  /** Altura do piso de cada quadrado acima do piso do andar, em metros. Só os diferentes de zero. */
  niveis?: Record<string, number>;
  /** Relevo do lado de fora, só no térreo: "i,j" em meios quadrados -> metros. */
  relevo?: Record<string, number>;
  /** O que segura a construção onde o terreno é mais baixo que ela; vazio são colunas de pedra. */
  sustento?: 'pedra' | 'madeira' | 'muro' | 'aplainar';
  /** Tonalidade dessa estrutura. */
  tomSustento?: string;
  /** O mesmo, só para algumas casas: quadrado ou contorno livre do térreo -> estrutura. */
  sustentos?: Record<string, NonNullable<Andar['sustento']>>;
  /** Só em memória: este andar é a parte de uma casa, com as alturas contadas do piso dela (`casas.ts`). */
  casa?: { de: Andar; y: number; fora?: boolean };
  escadas: Escada[];
  formas: Forma[];
  objetos: Objeto[];
}
export interface Captura {
  id: string;
  nome: string;
  /** Id do andar, ou "externo" para o prédio inteiro visto de fora. */
  andar: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pxPorQuadrado: number;
  grade: boolean;
  /** Os andares de cima, que não aparecem na foto, ainda fazem sombra no terreno. */
  sombraOcultos: boolean;
  /** Hora do dia só desta captura; sem valor, usa a do projeto. */
  periodo?: Periodo;
  /** Pinta a luz na imagem do .uvtt, em vez de deixar a mesa virtual iluminar. */
  luzNoUvtt?: boolean;
}
export type Periodo = 'dia' | 'tarde' | 'noite';
/** `claridade`: quanto se enxerga sem luz nenhuma à tarde e à noite; `forca`: brilho de velas e lareiras. Ambos em %. */
export interface Sol {
  ligado: boolean;
  azimute: number;
  elevacao: number;
  periodo: Periodo;
  claridade: number;
  forca: number;
}
export const SOL: Sol = {
  ligado: true,
  azimute: 135,
  elevacao: 45,
  periodo: 'dia',
  claridade: 35,
  forca: 100,
};
/** Caminho ou rio no terreno. `mat` é um material de terreno, "agua", "ponte_madeira" ou "ponte_pedra". Medidas em quadrados. */
export interface Caminho {
  id: string;
  pontos: Ponto[];
  largura: number;
  mat: string;
  /** sem arredondar as curvas */ reto?: boolean;
  /** lago redondo ou oval: `pontos` é só o centro, `largura` vai de oeste a leste e este valor, de norte a sul */ redondo?: number;
  /** só nas pontes: id do andar onde cada ponta chega; vazio é o térreo */ de?: string;
  ate?: string;
  /** tonalidade do chão, da água ou da ponte */ cor?: string;
}
/** Peça em cima do telhado; `x` e `y` em quadrados. A altura vem do telhado que estiver ali. */
export interface NoTelhado {
  id: string;
  tipo: 'chamine' | 'janela';
  x: number;
  y: number;
}
export type FiltroCor = 'quente' | 'frio' | 'sombrio' | 'encantado' | 'sepia' | 'pb' | 'antigo';
/** Ambientação do mapa. Quantidades de 0 a 1; vazio é desligado. */
export interface Efeitos {
  /** névoa fora das construções */ nevoa?: number;
  chuva?: number;
  /** altura das folhas, em terreno de grama */ grama?: number;
  filtro?: FiltroCor;
  /** força do filtro; vazio é inteira */ forca?: number;
  grao?: number;
  /** bordas escuras */ vinheta?: number;
}
export interface Projeto {
  versao: 1;
  nome: string;
  terreno: MatTerreno;
  /** tonalidade do chão em volta; vazio é a original */ tomTerreno?: string;
  sol: Sol;
  /** Estilo escolhido para o mapa. Projetos antigos não têm: são estilizados. */
  estilo?: 'realista' | 'estilizado';
  telhado?: string;
  /** tonalidade das telhas */ tomTelhado?: string;
  /** formato do telhado; vazio é laje reta, como nos projetos antigos */ cobertura?: Cobertura;
  noTelhado?: NoTelhado[];
  caminhos?: Caminho[];
  /** linhas de altura no terreno, a cada 1,5 m */ curvas?: boolean;
  /** opacidade das copas nos mapas de um andar, de 0 a 1; vazio é opaca */ copas?: number;
  efeitos?: Efeitos;
  /** cores do cenário em volta; a do chão é `tomTerreno`, e a de um caminho ou lago pintado à parte vale mais */ cores?: Cores;
  /** pássaros, neve, nuvens… */ vida?: Vida;
  /** vazio é em terra */ onde?: Onde;
  ambientes: Ambiente[];
  andares: Andar[];
  capturas: Captura[];
}

export interface Ret {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Ponto {
  x: number;
  y: number;
}
export interface Aresta {
  chave: string;
  o: 'h' | 'v';
  x: number;
  y: number;
  a?: string;
  b?: string;
  tipo: Exclude<TipoAresta, 'aberto'>;
  modelo?: Modelo;
}

export const novoId = () => Math.random().toString(36).slice(2, 9);
export const chave = (x: number, y: number) => `${x},${y}`;
export const lerChave = (k: string): [number, number] => {
  const i = k.indexOf(',');
  return [+k.slice(0, i), +k.slice(i + 1)];
};
export const DIRECOES: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** Escada reta de dois quadrados, como as de versões antigas. dir: 0 = norte, 1 = leste, 2 = sul, 3 = oeste. */
export function escadaReta(id: string, x: number, y: number, dir: number): Escada {
  const [dx, dy] = DIRECOES[dir],
    c = { x: x + 0.5, y: y + 0.5 };
  return {
    id,
    pontos: [
      { x: c.x - dx * 0.5, y: c.y - dy * 0.5 },
      { x: c.x + dx * 1.5, y: c.y + dy * 1.5 },
    ],
    largura: 0.84,
    ate: 'andar',
  };
}
/** Altura do piso em um ponto, contando o nível da casa no terreno. Sobra sempre um pé-direito de 2 m. */
export function nivelEm(an: Andar, x: number, y: number): number {
  const k = chave(Math.floor(x), Math.floor(y));
  let n = an.niveis?.[k] ?? 0,
    fora = !(k in an.celulas);
  for (let i = an.formas.length - 1; i >= 0; i--) {
    const f = an.formas[i];
    if (f.amb && dentro(f.pontos, x, y)) {
      n = Math.max(n, f.nivel ?? 0);
      fora = false;
      break;
    }
  }
  if (fora && an.relevo) return alturaRelevo(an, x, y);
  n = Math.max(0, Math.min(n, an.altura - 2));
  return an.casa || !obras(an) ? n : n + nivelDaCasa(an, x, y);
}
/** Quanto sobra acima do piso para uma coluna: até o teto, ou a altura do andar quando está do lado de fora. */
export const peDireito = (p: Projeto, i: number, x: number, y: number) => {
  const an = p.andares[i],
    a = ambienteEm(an, x, y);
  return a === undefined ? an.altura : tetos(p, i)(a) - nivelEm(an, x, y) + nivelDaCasa(an, x, y);
};
const alturas = new WeakMap<Andar, { ambs: Ambiente[]; cima?: Andar; m: Map<string, number> }>();
/** Altura do teto de cada cômodo do andar, em metros. Embaixo de outro andar, vale sempre a altura do andar. */
export function tetos(p: Projeto, i: number): (amb?: string) => number {
  const an = p.andares[i],
    cima: Andar | undefined = p.andares[i + 1];
  let g = alturas.get(an);
  if (!g || g.ambs !== p.ambientes || g.cima !== cima) {
    const m = new Map<string, number>(),
      proprias = p.ambientes.filter((a) => a.altura !== undefined && a.altura !== an.altura);
    if (proprias.length) {
      const alto = new Map<string, number>(),
        tapado = new Set<string>(),
        ve = (a: string, x: number, y: number, n: number) => {
          alto.set(a, Math.max(alto.get(a) ?? 0, n));
          if (cima && ambienteEm(cima, x, y) !== undefined) tapado.add(a);
        };
      for (const k in an.celulas) {
        const [x, y] = lerChave(k);
        ve(an.celulas[k], x + 0.5, y + 0.5, an.niveis?.[k] ?? 0);
      }
      for (const f of an.formas)
        if (f.amb)
          for (let j = 0; j < f.pontos.length; j++) {
            const c = f.pontos.reduce(
                (s, q) => ({ x: s.x + q.x / f.pontos.length, y: s.y + q.y / f.pontos.length }),
                { x: 0, y: 0 },
              ),
              q = f.pontos[j];
            ve(f.amb, c.x, c.y, f.nivel ?? 0);
            ve(f.amb, q.x + (c.x - q.x) * 0.1, q.y + (c.y - q.y) * 0.1, f.nivel ?? 0);
          }
      for (const a of proprias)
        if (alto.has(a.id) && !tapado.has(a.id))
          m.set(a.id, Math.max(2 + alto.get(a.id)!, a.altura!));
    }
    alturas.set(an, (g = { ambs: p.ambientes, cima, m }));
  }
  const { m } = g;
  return (amb) => (amb !== undefined ? m.get(amb) : undefined) ?? an.altura;
}
/** Tem telhado por cima? Varandas e pátios não têm. */
export const coberto = (p: Projeto, an: Andar, x: number, y: number) => {
  const a = ambienteEm(an, x, y);
  return a !== undefined && !p.ambientes.find((q) => q.id === a)?.aberto;
};
/** Muda a altura do piso. Repetir a mesma altura na mesma área devolve ao nível do andar. */
export function nivelar(an: Andar, cel: [number, number][], formas: string[], n: number): Andar {
  const ks = cel.map(([x, y]) => chave(x, y)).filter((k) => k in an.celulas),
    fs = an.formas.filter((f) => f.amb && formas.includes(f.id));
  if (!ks.length && !fs.length) return an;
  if (ks.every((k) => (an.niveis?.[k] ?? 0) === n) && fs.every((f) => (f.nivel ?? 0) === n)) {
    if (!n) return an;
    n = 0;
  }
  const niveis = { ...an.niveis };
  for (const k of ks)
    if (n) niveis[k] = n;
    else delete niveis[k];
  return {
    ...an,
    niveis,
    formas: fs.length
      ? an.formas.map((f) => (fs.includes(f) ? { ...f, nivel: Math.max(0, n) } : f))
      : an.formas,
  };
}

export function novoAndar(nome: string, altura = 3): Andar {
  return {
    id: novoId(),
    nome,
    altura,
    celulas: {},
    arestas: {},
    escadas: [],
    formas: [],
    objetos: [],
  };
}
export function novoProjeto(): Projeto {
  return {
    versao: 1,
    nome: 'Construção sem nome',
    estilo: 'realista',
    terreno: 'realista/grama',
    telhado: 'realista/ardosia',
    cobertura: { forma: 'quatro' },
    sol: { ...SOL },
    ambientes: [],
    andares: [novoAndar('Térreo')],
    capturas: [],
  };
}

/** Altura do piso de um andar: a soma das alturas dos que estão embaixo. */
export function base(p: Projeto, indice: number) {
  let s = 0;
  for (let i = 0; i < indice; i++) s += p.andares[i].altura;
  return s;
}

/** Os dois quadrados vizinhos de uma aresta: [antes, depois]. */
export function vizinhos(o: 'h' | 'v', x: number, y: number): [string, string] {
  return o === 'h' ? [chave(x, y - 1), chave(x, y)] : [chave(x - 1, y), chave(x, y)];
}
const bordas = (x: number, y: number): ['h' | 'v', number, number][] => [
  ['h', x, y],
  ['h', x, y + 1],
  ['v', x, y],
  ['v', x + 1, y],
];

/** Paredes do andar: toda fronteira entre ambientes diferentes (ou com o lado de fora), mais as exceções manuais. */
export function arestasDe(an: Andar): Aresta[] {
  const r: Aresta[] = [];
  const vistas = new Set<string>();
  const ver = (o: 'h' | 'v', x: number, y: number) => {
    const k = `${o},${x},${y}`;
    if (vistas.has(k)) return;
    vistas.add(k);
    const [ka, kb] = vizinhos(o, x, y);
    const a = an.celulas[ka],
      b = an.celulas[kb];
    const tipo = an.arestas[k] ?? (a !== b ? 'parede' : undefined);
    if (tipo && tipo !== 'aberto')
      r.push({
        chave: k,
        o,
        x,
        y,
        a,
        b,
        tipo,
        ...(tipo !== 'parede' && an.modelos?.[k] ? { modelo: an.modelos[k] } : {}),
      });
  };
  for (const k in an.celulas) {
    const [x, y] = lerChave(k);
    for (const [o, bx, by] of bordas(x, y)) ver(o, bx, by);
  }
  for (const k in an.arestas) {
    const [o, x, y] = k.split(',');
    ver(o as 'h' | 'v', +x, +y);
  }
  return r;
}

/** Preenche (ou apaga, com `amb` indefinido) quadrados e descarta exceções de paredes que deixaram de existir. */
export function pintar(an: Andar, cel: [number, number][], amb: string | undefined): Andar {
  const celulas = { ...an.celulas },
    mudou: [number, number][] = [];
  for (const [x, y] of cel) {
    const k = chave(x, y);
    if (celulas[k] === amb) continue;
    if (amb) celulas[k] = amb;
    else delete celulas[k];
    mudou.push([x, y]);
  }
  if (!mudou.length) return an;
  const arestas = { ...an.arestas },
    sai: string[] = [];
  for (const [x, y] of mudou)
    for (const [o, bx, by] of bordas(x, y)) {
      const k = `${o},${bx},${by}`;
      if (arestas[k]) {
        const [a, b] = vizinhos(o, bx, by);
        if (celulas[a] === celulas[b]) {
          delete arestas[k];
          sai.push(k);
        }
      }
    }
  const niveis =
    an.niveis && !amb
      ? Object.fromEntries(Object.entries(an.niveis).filter(([k]) => k in celulas))
      : an.niveis;
  return { ...an, celulas, arestas, ...(niveis ? { niveis } : {}), ...semModelo(an, sai) };
}

const semModelo = (an: Andar, ks: string[]) => {
  if (!an.modelos || !ks.some((k) => k in an.modelos!)) return {};
  const modelos = { ...an.modelos };
  for (const k of ks) delete modelos[k];
  return { modelos };
};
/** Tira do modelo o que é padrão; `undefined` é a porta ou janela comum, fechada. */
export function limpo(m?: Modelo): Modelo | undefined {
  const r: Modelo = {};
  if (m?.tipo) r.tipo = m.tipo;
  if (m?.aberta) {
    r.aberta = true;
    if (m.giro && m.tipo !== 'grade') r.giro = m.giro;
  }
  if (m?.madeira) r.madeira = m.madeira;
  if (m?.pedra) r.pedra = m.pedra;
  return Object.keys(r).length ? r : undefined;
}
export const igual = (a?: Modelo, b?: Modelo) => {
  const x = limpo(a),
    y = limpo(b);
  return (
    x?.tipo === y?.tipo &&
    !x?.aberta === !y?.aberta &&
    (x?.giro ?? 0) === (y?.giro ?? 0) &&
    x?.madeira === y?.madeira &&
    x?.pedra === y?.pedra
  );
};
/** Portas ou janelas duplas vizinhas, na mesma parede, formam uma só: primeira -> segunda. */
export function portoes(as: Aresta[]): Map<Aresta, Aresta> {
  const r = new Map<Aresta, Aresta>(),
    l = as
      .filter((e) => (e.tipo === 'porta' || e.tipo === 'janela') && e.modelo?.tipo === 'dupla')
      .sort((a, b) =>
        a.o === 'h'
          ? b.o === 'h'
            ? a.y - b.y || a.x - b.x
            : -1
          : b.o === 'h'
            ? 1
            : a.x - b.x || a.y - b.y,
      );
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1],
      b = l[i];
    if (
      a.tipo === b.tipo &&
      a.o === b.o &&
      a.a === b.a &&
      a.b === b.b &&
      (a.o === 'h' ? a.y === b.y && b.x === a.x + 1 : a.x === b.x && b.y === a.y + 1) &&
      igual(a.modelo, b.modelo)
    ) {
      r.set(a, b);
      i++;
    }
  }
  return r;
}
/** Aplica uma ferramenta de parede. Usar de novo a mesma ferramenta, com o mesmo modelo, desfaz. */
export function mudarAresta(an: Andar, k: string, f: TipoAresta, m?: Modelo): Andar {
  const [o, x, y] = k.split(',');
  const [ka, kb] = vizinhos(o as 'h' | 'v', +x, +y);
  const auto = an.celulas[ka] !== an.celulas[kb];
  const atual = an.arestas[k] ?? (auto ? 'parede' : undefined);
  const arestas = { ...an.arestas };
  const por = (t?: TipoAresta) => {
    if (!t || (auto && t === 'parede')) delete arestas[k];
    else arestas[k] = t;
  };
  if (f === 'parede') {
    if (atual === 'parede' && !auto) por(undefined);
    else por('parede');
  } else if (f === 'aberto') {
    if (!atual) return an;
    if (atual === 'aberto') por('parede');
    else por(auto ? 'aberto' : undefined);
  } else if (f === 'baixa') {
    if (atual === f && igual(an.modelos?.[k], m)) por(auto ? 'parede' : undefined);
    else {
      arestas[k] = f;
      const n = limpo(m),
        modelos = { ...an.modelos };
      if (n) modelos[k] = n;
      else delete modelos[k];
      return { ...an, arestas, modelos };
    }
  } else {
    if (!atual) return an;
    if (atual !== f || !igual(an.modelos?.[k], m)) {
      // mexer em uma folha de um portão muda o portão inteiro
      const ks = [k],
        n = limpo(m);
      if (atual === f && n?.tipo === 'dupla')
        for (const [a, b] of portoes(arestasDe(an)))
          if (a.chave === k) ks.push(b.chave);
          else if (b.chave === k) ks.push(a.chave);
      arestas[k] = f;
      const modelos = { ...an.modelos };
      for (const q of ks)
        if (n) modelos[q] = n;
        else delete modelos[q];
      return { ...an, arestas, modelos };
    }
    por('parede');
  }
  return { ...an, arestas, ...semModelo(an, [k]) };
}

/** Põe parede baixa em toda a volta externa de um ambiente. Repetir devolve as paredes. */
export function cercar(an: Andar, amb: string, m?: Modelo): Andar {
  const ks = arestasDe(an).filter(
      (e) =>
        (e.a === amb) !== (e.b === amb) &&
        (!e.a || !e.b) &&
        (e.tipo === 'parede' || e.tipo === 'baixa'),
    ),
    fs = an.formas.filter((f) => f.amb === amb),
    n = limpo(m),
    pronto =
      ks.every((e) => e.tipo === 'baixa' && igual(e.modelo, n)) &&
      fs.every((f) => f.baixa && igual(f.baixa, n));
  if (!ks.length && !fs.length) return an;
  const arestas = { ...an.arestas },
    modelos = { ...an.modelos };
  for (const { chave: k } of ks) {
    delete modelos[k];
    if (pronto) delete arestas[k];
    else {
      arestas[k] = 'baixa';
      if (n) modelos[k] = n;
    }
  }
  return {
    ...an,
    arestas,
    modelos,
    formas: an.formas.map((f) => {
      if (!fs.includes(f)) return f;
      const { baixa: _, ...r } = f;
      return pronto ? r : { ...r, baixa: n ?? {} };
    }),
  };
}

export function celulasRet(r: Ret): [number, number][] {
  const c: [number, number][] = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) c.push([x, y]);
  return c;
}
export function retDe(a: Ponto, b: Ponto): Ret {
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y);
  return { x, y, w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}

/** Quadrados cujo centro fica dentro do contorno (pontos nos cruzamentos da malha). */
export function celulasContorno(p: Ponto[]): [number, number][] {
  if (p.length < 3) return [];
  const xs = p.map((q) => q.x),
    ys = p.map((q) => q.y),
    c: [number, number][] = [];
  for (let y = Math.min(...ys); y < Math.max(...ys); y++)
    for (let x = Math.min(...xs); x < Math.max(...xs); x++) {
      const cx = x + 0.5,
        cy = y + 0.5;
      let d = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++)
        if (
          p[i].y > cy !== p[j].y > cy &&
          cx < ((p[j].x - p[i].x) * (cy - p[i].y)) / (p[j].y - p[i].y) + p[i].x
        )
          d = !d;
      if (d) c.push([x, y]);
    }
  return c;
}

/** Quadrados na linha entre dois pontos, para o pincel não falhar em movimentos rápidos. */
export function linha(a: Ponto, b: Ponto): [number, number][] {
  const n = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), 1),
    r: [number, number][] = [];
  for (let i = 0; i <= n; i++)
    r.push([Math.round(a.x + ((b.x - a.x) * i) / n), Math.round(a.y + ((b.y - a.y) * i) / n)]);
  return r;
}

export function dentro(p: Ponto[], x: number, y: number) {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i].y > y !== p[j].y > y &&
      x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x
    )
      d = !d;
  return d;
}
/** Ambiente da forma mais recente que cobre o ponto. */
export function dentroDeForma(an: Andar, x: number, y: number): string | undefined {
  for (let i = an.formas.length - 1; i >= 0; i--) {
    const f = an.formas[i];
    if (f.amb && dentro(f.pontos, x, y)) return f.amb;
  }
}
/** Ambiente em um ponto qualquer: as formas livres ficam por cima da malha. */
export const ambienteEm = (an: Andar, x: number, y: number): string | undefined =>
  dentroDeForma(an, x, y) ?? an.celulas[chave(Math.floor(x), Math.floor(y))];
export function circulo(c: Ponto, r: number): Ponto[] {
  const n = Math.min(128, Math.max(24, Math.round((2 * Math.PI * r) / 0.3 / 4) * 4));
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    return { x: +(c.x + r * Math.cos(a)).toFixed(4), y: +(c.y + r * Math.sin(a)).toFixed(4) };
  });
}
/** O contorno passa por cima dele mesmo? */
export function cruzado(p: Ponto[]) {
  const v = (a: Ponto, b: Ponto, c: Ponto) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
    n = p.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (!i && j === n - 1) continue;
      const a = p[i],
        b = p[i + 1],
        c = p[j],
        d = p[(j + 1) % n];
      if (v(a, b, c) * v(a, b, d) < 0 && v(c, d, a) * v(c, d, b) < 0) return true;
    }
  return false;
}
/** Apaga piso, objetos e formas livres. Um clique (área de um quadrado) também pega a forma que estiver embaixo. */
export function apagarArea(an: Andar, r: Ret, clique?: Ponto): Andar {
  const tem = (p: Ponto) => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h,
    formas = an.formas.filter(
      (f) => !f.pontos.every(tem) && !(clique && f.fechada && dentro(f.pontos, clique.x, clique.y)),
    ),
    objetos = an.objetos.filter((o) => !tem(o));
  const escadas = an.escadas.filter((e) => !e.pontos.every(tem));
  const n = pintar({ ...an, formas, objetos, escadas }, celulasRet(r), undefined);
  if (
    n.celulas === an.celulas &&
    formas.length === an.formas.length &&
    objetos.length === an.objetos.length &&
    escadas.length === an.escadas.length
  )
    return an;
  return n;
}
/** Só linhas da malha? Então o contorno vira quadrados comuns. */
export const contornoReto = (p: Ponto[]) =>
  p.every((a, i) => {
    const b = p[(i + 1) % p.length];
    return Number.isInteger(a.x) && Number.isInteger(a.y) && (a.x === b.x || a.y === b.y);
  });

/** Região ocupada pelos andares, em quadrados. */
export function limites(ans: Andar[]): Ret | null {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const an of ans)
    for (const k in an.celulas) {
      const [x, y] = lerChave(k);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + 1);
      y1 = Math.max(y1, y + 1);
    }
  for (const an of ans)
    for (const f of an.formas)
      for (const q of f.pontos) {
        x0 = Math.min(x0, Math.floor(q.x));
        y0 = Math.min(y0, Math.floor(q.y));
        x1 = Math.max(x1, Math.ceil(q.x));
        y1 = Math.max(y1, Math.ceil(q.y));
      }
  return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function validar(d: unknown): Projeto {
  const p = d as Projeto;
  if (
    !p ||
    p.versao !== 1 ||
    !Array.isArray(p.andares) ||
    !p.andares.length ||
    !Array.isArray(p.ambientes) ||
    !Array.isArray(p.capturas) ||
    !p.sol
  )
    throw new Error('Este arquivo não é um projeto do Construtor.');
  for (const a of p.andares)
    if (typeof a.altura !== 'number' || !a.celulas || !a.arestas || !Array.isArray(a.escadas))
      throw new Error(`O andar "${a?.nome ?? '?'}" está incompleto.`);
  // projetos salvos antes das formas livres e dos objetos
  const {
      pecas: _,
      cores: tintas,
      vida: efeitosDaVida,
      onde: lugar,
      ...so
    } = p as Projeto & { pecas?: unknown },
    cores = coresDe(tintas),
    vida = vidaDe(efeitosDaVida),
    onde = ondeDe(lugar); // as peças embutidas vão para a biblioteca
  return {
    ...so,
    ...(cores && { cores }),
    ...(vida && { vida }),
    ...(onde && { onde }),
    sol: { ...SOL, ...p.sol },
    andares: p.andares.map((a) => ({
      ...a,
      formas: a.formas ?? [],
      objetos: a.objetos ?? [],
      escadas: (a.escadas as (Escada | { id: string; x: number; y: number; dir: number })[]).map(
        (e) => ('pontos' in e ? e : escadaReta(e.id, e.x, e.y, e.dir)),
      ),
    })),
  };
}
