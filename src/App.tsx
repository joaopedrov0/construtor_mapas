import { guardarItem } from './correio';
import { limpas, type Tinta } from './cores';
import { Chegada, PainelCores, PainelOnde, PainelVida } from './partes';
import { ambientesDaCasa, mudarSustento } from './casas';
import { obras, vincular } from './relevo';
import { useEffect, useRef, useState } from 'react';
import { CATALOGO, type Def, type Estilo, type Grupo } from './catalogo';
import { converter, ESTILOS, estiloDe, materiais, misturados, padrao, telhadoDe } from './estilos';
import type { Ajustes } from './glb';
import { Achar, simples, type Achado } from './Achar';
import { lugar, OUTROS } from './grupos';
import { MADEIRAS, pintavel, TECIDOS, PEDRAS, tonsDe } from './pintura';
import { SUSTENTOS } from './sustento';
import {
  ajustar,
  andamento,
  apagar,
  chegando,
  escalarConjunto,
  importada,
  importar,
  receber,
} from './pecas';
import {
  pintarVaos,
  cercarAbertura,
  criarAndar,
  pintarPeca,
  exemplo,
  mudarEstilo,
  duplicarObjeto,
  girarObjeto,
  mudaAmbiente,
  mudaObjeto,
  removerMuralha,
  removerObjeto,
  trocarPeca,
  mudaCaptura,
  noAndar,
  removerAndar,
  usar,
  type Ferramenta,
  type Conteudo,
  type NomeVista,
  alternarDupla,
  isola,
  mudarVista,
  usarFerramenta,
  vistaAtual,
  mudarOnde,
} from './estado';
import {
  exportarPng,
  exportarUvtt,
  exportarVista,
  salvarConjunto,
  salvarProjeto,
} from './exportar';
import { baixarVarios } from './salvar';
import {
  cercar,
  limites,
  novoId,
  novoProjeto,
  QUADRADO,
  UNIDADE,
  validar,
  type Ambiente,
  type Caminho,
  type Captura,
  type Cobertura,
  type Escada,
  type Medida,
  type Modelo,
  type Efeitos,
  type Periodo,
  type Projeto,
} from './modelo';
import { Motor } from './motor';
import { atravessa, AVISO_PAREDE, ingreme, lance, precisa, vaos } from './escadas';
import { medidaDe, redimensionar, transformar } from './objetos';
import { ALTURA_MAX, ALTURA_MIN, type Pincel } from './relevo';
import { ehPonte, PONTES } from './pontes';
import { FILTROS, temGrama } from './efeitos';
import { abrirPontas, type Passagem } from './passagens';
import { perfil, RAMPA_MAX } from './caminhos';
import { chaminesQueFaltam } from './noTelhado';
import { ANGULO, beiralMax, beiralPadrao, coberturaDe } from './telhados';
import {
  aoDesenhar,
  enquadrar,
  girarVistas,
  inclinarVistas,
  voltarGiro,
  motor,
  planta,
  Tela,
} from './Tela';
import { Icone, type NomeIcone } from './icones';
import { miniatura } from './texturas';

/** Uma ferramenta, ou uma variação dela, na bandeja. */
interface Opcao {
  nome: string;
  icone: NomeIcone;
  id: Ferramenta;
  dica: string;
  /** o que muda além da ferramenta */ mais?: (s: Tela0) => Partial<Tela0>;
  /** separa as variações da mesma ferramenta */ ativo?: (s: Tela0) => boolean;
}
type Tela0 = ReturnType<typeof usar.getState>;
/** `opcoes` são ferramentas; sem elas, o tipo mostra as peças que `lugar()` manda para ele. */
interface Tipo {
  nome: string;
  opcoes?: Opcao[];
}
interface Cat {
  nome: string;
  icone: NomeIcone;
  regra: string;
  tipos: Tipo[];
}
const FORMATOS: [string, Partial<Pincel>][] = [
  ['Morro', { altura: 3, tamanho: 4, encosta: 4 }],
  ['Platô', { altura: 3, tamanho: 6, encosta: 0.5 }],
  ['Vala', { altura: -3, tamanho: 3, encosta: 1 }],
  ['Aplainar', { altura: 0, tamanho: 4, encosta: 1.5 }],
];
const BAIXAS: [Modelo['tipo'], string, NomeIcone][] = [
  [undefined, 'Mureta', 'parede'],
  ['ameia', 'Ameias', 'parede'],
  ['madeira', 'Cerca', 'baixa'],
  ['ferro', 'Grade', 'baixa'],
];
const novaTrilha = (n: (t: Tela0['trilha']) => Partial<Tela0['trilha']>) => (s: Tela0) => ({
  caminho: null,
  trilha: { ...s.trilha, cor: undefined, redondo: undefined, ...n(s.trilha) },
});
const comum = (t: Tela0['trilha']) => t.mat !== 'agua' && !ehPonte(t),
  TRACAR =
    'Clique nos pontos por onde ele passa. Enter ou um segundo clique no último ponto termina. Alt solta. Para ajustar um pronto, use Selecionar.',
  PONTE =
    'Clique em uma ponta e depois na outra. Ao encostar em uma construção ela termina sozinha; em terreno aberto, aperte Enter. Para ligar andares, troque de andar entre os dois cliques, ou clique em uma ponte de outro andar, contornada em azul.';
/** Barra de baixo. Cada categoria tem uma regra só, e cada coisa mora em um lugar só. */
const CATEGORIAS: Cat[] = [
  {
    nome: 'Construção',
    icone: 'parede',
    regra: 'O que foi erguido e fica preso ao lugar',
    tipos: [
      {
        nome: 'Cômodos',
        opcoes: [
          {
            icone: 'sala',
            id: 'retangulo',
            nome: 'Retângulo',
            dica: 'Arraste para preencher. As paredes nascem no contorno.',
          },
          {
            icone: 'contorno',
            id: 'contorno',
            nome: 'Contorno',
            dica: 'Clique nos cantos, em qualquer direção: diagonais funcionam. Feche no primeiro ponto ou aperte Enter. Esc cancela.',
          },
          {
            icone: 'circulo',
            id: 'circulo',
            nome: 'Círculo',
            dica: 'Arraste do centro para fora.',
          },
          { icone: 'pincel', id: 'pincel', nome: 'Pincel', dica: 'Pinte quadrado por quadrado.' },
          {
            icone: 'nivel',
            id: 'nivel',
            nome: 'Altura do piso',
            dica: 'Arraste a área que vai ficar mais alta. Repita na mesma área para voltar ao normal.',
          },
        ],
      },
      {
        nome: 'Paredes',
        opcoes: [
          {
            icone: 'parede',
            id: 'parede',
            nome: 'Parede',
            dica: 'Clique em uma linha da malha para pôr ou tirar uma divisória, ou arraste para fazer várias.',
          },
          {
            icone: 'livre',
            id: 'livre',
            nome: 'Parede livre',
            dica: 'Clique nos pontos da parede, em qualquer ângulo. Clique de novo no último ponto ou aperte Enter para terminar. Alt encaixa em meio quadrado.',
          },
        ],
      },
      {
        nome: 'Muralhas',
        opcoes: [
          {
            icone: 'muralha',
            id: 'muralha',
            nome: 'Muralha',
            dica: 'Clique nos pontos por onde ela passa. Enter, um segundo clique no último ponto ou fechar no primeiro termina. Ela abre sozinha onde passa um caminho.',
          },
        ],
      },
      {
        nome: 'Cercas e muretas',
        opcoes: BAIXAS.map(([tipo, nome, icone]) => ({
          icone,
          id: 'baixa' as const,
          nome,
          dica: 'Clique em uma parede ou em uma linha da malha; clique de novo para desfazer. Arraste para fazer uma linha inteira, também do lado de fora.',
          mais: (s: Tela0) => ({ vao: { ...s.vao, baixa: { ...s.vao.baixa, tipo } } }),
          ativo: (s: Tela0) => s.vao.baixa.tipo === tipo,
        })),
      },
      {
        nome: 'Portas e janelas',
        opcoes: [
          {
            icone: 'porta',
            id: 'porta',
            nome: 'Porta',
            dica: 'Clique em uma parede. Clique de novo para desfazer. Escolha o modelo no painel; G muda o lado que abre.',
          },
          {
            icone: 'janela',
            id: 'janela',
            nome: 'Janela',
            dica: 'Clique em uma parede. Clique de novo para desfazer.',
          },
          {
            icone: 'vao',
            id: 'aberto',
            nome: 'Vão',
            dica: 'Remove um trecho de parede e deixa a passagem livre.',
          },
        ],
      },
      {
        nome: 'Escadas',
        opcoes: [
          {
            icone: 'escada',
            id: 'escada',
            nome: 'Escada',
            dica: 'Clique no pé, em cada curva e no topo. Enter ou um segundo clique no último ponto termina. Para ajustar uma pronta, use Selecionar.',
            mais: (s) => ({ escada: null, degraus: { ...s.degraus, caracol: undefined } }),
            ativo: (s) => !s.degraus.caracol,
          },
          {
            icone: 'gira',
            id: 'escada',
            nome: 'Caracol',
            dica: 'Clique no centro e depois onde começa o primeiro degrau. G inverte o giro.',
            mais: (s) => ({
              escada: null,
              degraus: { ...s.degraus, caracol: s.degraus.caracol ?? 1 },
            }),
            ativo: (s) => !!s.degraus.caracol,
          },
        ],
      },
      { nome: 'Colunas' },
      {
        nome: 'Telhado',
        opcoes: [
          {
            icone: 'telhado',
            id: 'telhado',
            nome: 'Formato',
            dica: 'Escolha o formato e as telhas no painel. Clique em um cômodo para dar a ele um telhado próprio, ou deixá-lo sem telhado.',
          },
          {
            icone: 'chamine',
            id: 'chamine',
            nome: 'Chaminé',
            dica: 'Clique no telhado para pôr uma chaminé. Clique nela para tirar. Alt solta da malha.',
          },
          {
            icone: 'janela',
            id: 'janelaTelhado',
            nome: 'Janela de telhado',
            dica: 'Clique em um telhado inclinado, perto da borda. A janela se vira sozinha para o lado da descida. Clique nela para tirar.',
          },
        ],
      },
      {
        nome: 'Caminhos e pontes',
        opcoes: [
          {
            icone: 'rio',
            id: 'caminho',
            nome: 'Caminho',
            dica: TRACAR + ' Perto de outro caminho, o ponto se liga a ele.',
            mais: novaTrilha((t) =>
              comum(t)
                ? { cor: t.cor }
                : {
                    largura: 1.5,
                    mat: estiloDe(usar.getState().p) === 'realista' ? 'realista/terra' : 'terra',
                  },
            ),
            ativo: (s) => comum(s.trilha),
          },
          ...PONTES.map(([mat, nome]): Opcao => ({
            icone: 'ponte',
            id: 'caminho',
            nome,
            dica: PONTE,
            mais: novaTrilha((t) => ({
              mat,
              largura: t.mat === 'agua' ? 1.5 : t.largura,
              cor: t.mat === mat ? t.cor : undefined,
            })),
            ativo: (s) => s.trilha.mat === mat,
          })),
        ],
      },
      { nome: 'Pátio' },
    ],
  },
  {
    nome: 'Mobília',
    icone: 'movel',
    regra: 'O que dá para mudar de lugar',
    tipos: [
      'Mesas',
      'Assentos',
      'Camas',
      'Armários e baús',
      'Luz e fogo',
      'Tapetes',
      'Enfeites',
      'Comida e louça',
      'Livros',
      'Aventura',
      OUTROS,
    ].map((nome) => ({ nome })),
  },
  {
    nome: 'Natureza',
    icone: 'arvore',
    regra: 'O que existiria ali sem ninguém',
    tipos: [
      {
        nome: 'Chão',
        opcoes: [
          {
            icone: 'relevo',
            id: 'chao',
            nome: 'Chão',
            dica: 'O terreno em volta das construções.',
          },
        ],
      },
      {
        nome: 'Relevo',
        opcoes: [
          ...FORMATOS.map(([nome, d]): Opcao => ({
            icone: nome === 'Vala' ? 'rio' : nome === 'Aplainar' ? 'nivel' : 'relevo',
            id: 'relevo',
            nome,
            dica: 'Arraste para levar o terreno até a altura escolhida. A construção fica no nível do ponto mais alto embaixo dela.',
            mais: (s) => ({ pincel: { ...s.pincel, ...d, modo: 'altura' } }),
            ativo: (s) =>
              s.pincel.modo !== 'suavizar' &&
              Object.entries(d).every(([k, v]) => s.pincel[k as keyof Pincel] === v),
          })),
          {
            icone: 'pincel',
            id: 'relevo',
            nome: 'Suavizar',
            dica: 'Arraste sobre quinas e encostas para amaciar.',
            mais: (s) => ({ pincel: { ...s.pincel, modo: 'suavizar' } }),
            ativo: (s) => s.pincel.modo === 'suavizar',
          },
        ],
      },
      {
        nome: 'Cavernas',
        opcoes: [
          {
            icone: 'caverna',
            id: 'caverna',
            nome: 'Salão',
            dica: 'Arraste para escavar. Encostado em outro pedaço de caverna, os dois se juntam.',
            mais: (s) => ({ gruta: { ...s.gruta, modo: 'salao' } }),
            ativo: (s) => s.gruta.modo === 'salao',
          },
          {
            icone: 'rio',
            id: 'caverna',
            nome: 'Túnel',
            dica: 'Clique nos pontos por onde ele passa. Enter ou um segundo clique no último ponto termina. Comece e acabe dentro dos salões que ele liga.',
            mais: (s) => ({ gruta: { ...s.gruta, modo: 'tunel' } }),
            ativo: (s) => s.gruta.modo === 'tunel',
          },
        ],
      },
      {
        nome: 'Água',
        opcoes: [
          {
            icone: 'rio',
            id: 'caminho',
            nome: 'Rio',
            dica: TRACAR,
            mais: novaTrilha((t) => ({
              mat: 'agua',
              largura: t.mat === 'agua' && t.largura < 6 ? t.largura : 3,
              cor: t.mat === 'agua' ? t.cor : undefined,
            })),
            ativo: (s) => s.trilha.mat === 'agua' && !s.trilha.redondo && s.trilha.largura < 6,
          },
          {
            icone: 'circulo',
            id: 'caminho',
            nome: 'Lago redondo',
            dica: 'Arraste do centro até a margem. Para um lago oval, mude as medidas no painel.',
            mais: novaTrilha((t) => ({
              mat: 'agua',
              largura: t.redondo ? t.largura : 8,
              redondo: t.redondo ?? 8,
              cor: t.mat === 'agua' ? t.cor : undefined,
            })),
            ativo: (s) => !!s.trilha.redondo,
          },
          {
            icone: 'livre',
            id: 'caminho',
            nome: 'Lago traçado',
            dica: 'Clique em dois ou mais pontos no meio do lago e aperte Enter. A largura fica no painel.',
            mais: novaTrilha((t) => ({
              mat: 'agua',
              largura: t.mat === 'agua' && t.largura >= 6 ? t.largura : 8,
              cor: t.mat === 'agua' ? t.cor : undefined,
            })),
            ativo: (s) => s.trilha.mat === 'agua' && !s.trilha.redondo && s.trilha.largura >= 6,
          },
        ],
      },
      { nome: 'Árvores' },
      { nome: 'Plantas' },
      { nome: 'Pedras e madeira' },
      { nome: OUTROS },
    ],
  },
  {
    nome: 'Ambiente',
    icone: 'luz',
    regra: 'A luz, o clima e as cores da cena',
    tipos: (
      [
        ['Hora do dia', 'hora', 'luz'],
        ['Luz', 'luz', 'ajustes'],
        ['Vida e clima', 'clima', 'rio'],
        ['Onde fica', 'onde', 'globo'],
        ['Cores', 'paleta', 'cor'],
        ['Filtro da imagem', 'cor', 'mapa'],
      ] as [string, Ferramenta, NomeIcone][]
    ).map(([nome, id, icone]) => ({ nome, opcoes: [{ nome, id, icone, dica: '' }] })),
  },
  {
    nome: 'Exportar',
    icone: 'mapa',
    regra: 'As áreas que viram imagem para a mesa',
    tipos: [
      {
        nome: 'Mapas',
        opcoes: [
          {
            icone: 'mapa',
            id: 'captura',
            nome: 'Marcar área',
            dica: 'Arraste a área que vai virar mapa. Ela fica salva na lista ao lado.',
          },
        ],
      },
    ],
  },
];
const ACOES: Opcao[] = [
  { icone: 'sel', id: 'selecionar', nome: 'Selecionar', dica: '' },
  {
    icone: 'apagar',
    id: 'apagar',
    nome: 'Apagar',
    dica: 'Arraste para apagar tudo da área, ou clique em um objeto para apagar só ele.',
  },
];
/** Cada tecla volta à ferramenta como ela foi usada por último. */
const TECLAS: Partial<Record<Ferramenta, string>> = {
  selecionar: 's',
  apagar: 'x',
  retangulo: 'r',
  contorno: 'c',
  circulo: 'i',
  pincel: 'p',
  nivel: 'n',
  parede: 'w',
  livre: 'l',
  baixa: 'b',
  escada: 'e',
  porta: 'd',
  janela: 'j',
  aberto: 'v',
  movel: 'm',
  pequeno: 'o',
  estrutura: 'k',
  jardim: 'a',
  caminho: 't',
  relevo: 'q',
  telhado: 'y',
  chamine: 'h',
  janelaTelhado: 'u',
  captura: 'f',
};
const ehPeca = (f: Ferramenta): f is Grupo =>
  f === 'movel' || f === 'pequeno' || f === 'estrutura' || f === 'jardim';
/** Categoria e tipo da ferramenta em uso. Sai do estado, então atalhos, busca e bandeja sempre concordam. */
function ondeEstou(s: Tela0): { cat: Cat; tipo: Tipo } | null {
  const f = s.ferramenta;
  if (ehPeca(f)) {
    const d = CATALOGO[s.pecas[f]],
      l = lugar(d ?? { nome: '', grupo: f }),
      cat = CATEGORIAS.find((c) => c.nome === l.cat)!;
    return { cat, tipo: cat.tipos.find((t) => t.nome === l.tipo)! };
  }
  let reserva: { cat: Cat; tipo: Tipo } | null = null;
  for (const cat of CATEGORIAS)
    for (const tipo of cat.tipos)
      for (const o of tipo.opcoes ?? [])
        if (o.id === f) {
          if (!o.ativo || o.ativo(s)) return { cat, tipo };
          reserva ??= { cat, tipo };
        }
  return reserva;
}
/** Peças do estilo do mapa, por categoria e tipo. */
function pecasPorTipo(s: Tela0) {
  const m = new Map<string, [string, Def][]>();
  for (const [t, d] of Object.entries(CATALOGO))
    if (!d.ausente && (s.todos || !d.estilo || d.estilo === estiloDe(s.p))) {
      const l = lugar(d),
        k = `${l.cat}/${l.tipo}`;
      m.set(k, [...(m.get(k) ?? []), [t, d]]);
    }
  for (const l of m.values()) l.sort((a, b) => ordem(a[1]) - ordem(b[1]));
  return m;
}
const PERIODOS: [Periodo, string, NomeIcone][] = [
  ['dia', 'Dia', 'luz'],
  ['tarde', 'Entardecer', 'tarde'],
  ['noite', 'Noite', 'lua'],
];

function Amostras<T extends string>({
  rotulo,
  prefixo,
  itens,
  valor,
  mudar,
}: {
  rotulo: string;
  prefixo: string;
  itens: [T, string][];
  valor: T;
  mudar: (v: T) => void;
}) {
  return (
    <fieldset className="amostras">
      <legend>{rotulo}</legend>
      {itens.map(([v, n]) => (
        <button key={v} type="button" aria-pressed={v === valor} title={n} onClick={() => mudar(v)}>
          <img src={miniatura(`${prefixo}:${v}`)} alt="" />
          <span>{n}</span>
        </button>
      ))}
    </fieldset>
  );
}
/** Miniaturas já desenhadas, com a peça que gerou cada uma. */
const minis = new Map<string, { d: Def; url: string }>();
function miniaturas() {
  const faltam = Object.keys(CATALOGO).filter(
    (t) => !CATALOGO[t].ausente && minis.get(t)?.d !== CATALOGO[t],
  );
  if (faltam.length) {
    const m = Motor.catalogo(faltam);
    for (const t of faltam) minis.set(t, { d: CATALOGO[t], url: m[t] });
  }
  return minis;
}
const usos = (p: Projeto, t: string) =>
  p.andares.reduce((n, a) => n + a.objetos.filter((o) => o.tipo === t).length, 0);
/** Importa os arquivos e já deixa a última peça pronta para colocar. */
async function trazer(fs: File[]) {
  const s = usar.getState();
  s.por({ aviso: 'Importando…' });
  const { tipos, erros } = await importar(fs),
    t = tipos.at(-1);
  if (t) {
    const g = CATALOGO[t].grupo,
      q = usar.getState();
    q.por({ ferramenta: g, ...isola(), objeto: null, pecas: { ...q.pecas, [g]: t } });
  }
  s.por({
    aviso: [
      tipos.length
        ? `${tipos.length} ${tipos.length > 1 ? 'peças prontas' : 'peça pronta'}. Confira o tamanho no painel.`
        : '',
      ...erros,
    ]
      .filter(Boolean)
      .join(' '),
  });
}
const ordem = (d: Def) => (d.estilo === 'realista' ? 1 : d.estilo ? 2 : 0),
  nomeEstilo = (e?: Estilo) => ESTILOS.find((q) => q[0] === e)?.[1];
function Paleta({
  cat,
  tipo,
  busca,
  setBusca,
  ajustar,
}: {
  cat: Cat;
  tipo: Tipo;
  busca: string;
  setBusca: (t: string) => void;
  ajustar: () => void;
}) {
  const s = usar(),
    m = miniaturas(),
    arq = useRef<HTMLInputElement>(null),
    por = pecasPorTipo(s),
    grupo = s.ferramenta as Grupo,
    [conjunto, setConjunto] = useState(''),
    [toda, setToda] = useState(false);
  const lista = cat.tipos
      .filter((t) => !t.opcoes)
      .map((t) => [t.nome, por.get(`${cat.nome}/${t.nome}`) ?? []] as const),
    meus = [
      ...new Set(
        lista
          .flatMap((q) => q[1])
          .filter(([t]) => importada(t)?.propria)
          .map(([, d]) => d.conjunto ?? '')
          .filter(Boolean),
      ),
    ],
    so = meus.includes(conjunto) ? conjunto : '';
  const acha = simples(busca.trim()),
    vistos = lista
      .filter(([c]) => acha || so || c === tipo.nome)
      .map(
        ([c, l]) =>
          [
            c,
            l.filter(
              ([, d]) =>
                (!so || d.conjunto === so) &&
                (!acha || simples(`${d.nome} ${c} ${d.conjunto ?? ''}`).includes(acha)),
            ),
          ] as const,
      )
      .filter(([, l]) => l.length);
  return (
    <>
      <div className="topo">
        <label className="busca">
          <Icone n="busca" t={16} />
          <input
            type="search"
            aria-label="Buscar peça"
            placeholder="Buscar"
            title={`Procura em toda a categoria ${cat.nome}`}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
        <div className="abas" role="group" aria-label="Como colocar">
          {(
            [
              ['um', 'Uma a uma'],
              ['area', 'Área'],
              ['linha', 'Linha'],
            ] as const
          ).map(([v, n]) => (
            <button
              key={v}
              aria-pressed={s.modo === v}
              title={
                {
                  um: 'Um clique coloca uma peça',
                  area: 'Arraste uma área para espalhar a peça nela',
                  linha: 'Clique nos pontos e aperte Enter: as peças ficam encostadas',
                }[v]
              }
              onClick={() => s.por({ modo: v })}
            >
              {n}
            </button>
          ))}
        </div>
        <Medidas
          tipo={s.pecas[grupo]}
          medida={s.medidas[s.pecas[grupo]]}
          mudar={(m) => {
            s.por({ medidas: { ...s.medidas, [s.pecas[grupo]]: m } });
          }}
        />
        {s.modo !== 'um' && (s.modo === 'area' || CATALOGO[s.pecas[grupo]]?.varia) && (
          <label className="campo">
            <span>Densidade</span>
            <input
              type="range"
              aria-label="Densidade"
              min={0}
              max={100}
              step={5}
              value={s.densidade}
              onChange={(e) => s.por({ densidade: +e.target.value })}
            />
            <output>{s.densidade}%</output>
          </label>
        )}
        <span className="nota">
          {
            {
              um: 'G gira · Esc termina',
              area: 'Arraste a área',
              linha: 'Clique nos pontos · Enter termina',
            }[s.modo]
          }
        </span>
        <span className="espaco" />
        {importada(s.pecas[grupo]) && (
          <button title="Tamanho, frente e luz da peça escolhida" onClick={ajustar}>
            Ajustar peça
          </button>
        )}
        <button onClick={() => arq.current?.click()}>Importar peças (.glb)</button>
        <button aria-expanded={toda} onClick={() => setToda(!toda)}>
          {toda ? 'Mostrar menos' : 'Ver todas'}
        </button>
      </div>
      {meus.length > 0 && (
        <div className="filtros" role="group" aria-label="Conjunto">
          {['', ...meus].map((c) => (
            <button key={c} aria-pressed={so === c} onClick={() => setConjunto(c)}>
              {c || 'Todos os conjuntos'}
            </button>
          ))}
        </div>
      )}
      <div
        className={toda ? 'paleta toda' : 'paleta'}
        role="group"
        aria-label={tipo.nome}
        onWheel={(e) => {
          if (!toda && !e.shiftKey) e.currentTarget.scrollLeft += e.deltaY;
        }}
      >
        {vistos.map(([c, l]) => (
          <div key={c}>
            {(acha || so) && <h3>{c}</h3>}
            <div className="fila">
              {l.map(([t, d]) => (
                <button
                  key={t}
                  aria-pressed={s.pecas[grupo] === t}
                  title={[d.nome, d.conjunto, s.todos && nomeEstilo(d.estilo)]
                    .filter(Boolean)
                    .join(' · ')}
                  onClick={() =>
                    s.por({ ferramenta: d.grupo, pecas: { ...s.pecas, [d.grupo]: t } })
                  }
                >
                  <img src={m.get(t)!.url} alt="" />
                  <span>{d.nome}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {chegando() && (
          <p className="nota" role="status">
            Carregando peças…
          </p>
        )}
        {!vistos.length && !chegando() && (
          <p className="nota">
            Nenhuma peça com esse nome em {cat.nome}. Ctrl+K procura no editor inteiro.
          </p>
        )}
      </div>
      <input
        ref={arq}
        type="file"
        data-testid="glb"
        accept=".glb,.json"
        multiple
        hidden
        onChange={(e) => {
          const f = [...(e.target.files ?? [])];
          e.target.value = '';
          if (f.length) trazer(f);
        }}
      />
    </>
  );
}
/** Tamanho, posição e função de uma peça importada. Vale para todas as cópias dela. */
function AjustesPeca({ tipo }: { tipo: string }) {
  const s = usar(),
    q = importada(tipo),
    d = CATALOGO[tipo];
  if (!q || !d) return null;
  const a = q.ajustes,
    muda = (n: Partial<Ajustes>) =>
      ajustar(tipo, n).catch((e) => s.por({ aviso: String(e.message ?? e) })),
    cm = (v: number) => Math.round(v * 100),
    escala = (de: number, para: number) => {
      const k = para / de;
      muda({ escala: a.escala * k, apoio: a.apoio * k });
    },
    n = usos(s.p, tipo);
  return (
    <section>
      <h2>Ajustes da peça</h2>
      <Texto rotulo="Nome" valor={a.nome} mudar={(nome) => muda({ nome })} />
      <Texto rotulo="Conjunto" valor={a.conjunto} mudar={(conjunto) => muda({ conjunto })} />
      <label className="campo">
        <span>Tipo</span>
        <select
          value={a.grupo}
          onChange={(e) => {
            const g = e.target.value as Grupo;
            muda({ grupo: g });
            s.por({ ferramenta: g, pecas: { ...s.pecas, [g]: tipo } });
          }}
        >
          <option value="movel">Móvel</option>
          <option value="pequeno">Objeto pequeno</option>
          <option value="estrutura">Coluna</option>
          <option value="jardim">Natureza ou pátio</option>
        </select>
      </label>
      <label className="campo">
        <span>Estilo</span>
        <select
          value={a.estilo ?? ''}
          onChange={(e) => muda({ estilo: (e.target.value || undefined) as Estilo | undefined })}
        >
          <option value="">Combina com todos</option>
          {ESTILOS.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="dupla">
        <Numero
          rotulo="Largura"
          valor={cm(d.larg)}
          min={1}
          max={3000}
          un="cm"
          mudar={(v) => escala(cm(d.larg), v)}
        />
        <Numero
          rotulo="Altura"
          valor={cm(d.alt)}
          min={1}
          max={3000}
          un="cm"
          mudar={(v) => escala(cm(d.alt), v)}
        />
      </div>
      <div className="linha">
        <button
          title="Aumenta ou diminui todas as peças do conjunto na mesma proporção desta"
          onClick={() =>
            escalarConjunto(tipo).then((k) =>
              s.por({
                aviso: k
                  ? `${k} ${k > 1 ? 'peças acompanharam' : 'peça acompanhou'} esta escala.`
                  : 'O conjunto já está nesta escala.',
              }),
            )
          }
        >
          Usar esta escala no conjunto
        </button>
      </div>
      <div className="linha">
        <button onClick={() => muda({ giro: (a.giro + 1) % 4 })}>Virar a frente</button>
        <button onClick={() => muda({ tomba: (a.tomba + 1) % 4 })}>Tombar</button>
      </div>
      {a.grupo === 'movel' && (
        <Numero
          rotulo="Apoio para objetos"
          valor={cm(a.apoio)}
          min={0}
          max={3000}
          un="cm"
          mudar={(v) => muda({ apoio: v / 100 })}
        />
      )}
      <Numero
        rotulo="Alcance da luz"
        valor={a.luz}
        min={0}
        max={20}
        passo={0.5}
        un="q"
        mudar={(luz) => muda({ luz })}
      />
      {a.luz > 0 && (
        <label className="campo">
          <span>Cor da luz</span>
          <input type="color" value={a.corLuz} onChange={(e) => muda({ corLuz: e.target.value })} />
        </label>
      )}
      <p className="nota">
        {cm(d.larg)} × {cm(d.prof)} × {cm(d.alt)} cm · {q.triangulos.toLocaleString('pt-BR')}{' '}
        triângulos{q.triangulos > 50000 && '. Pesada: muitas cópias podem deixar o editor lento'}
      </p>
      {q.propria ? (
        <div className="linha">
          <button onClick={() => salvarConjunto(a.conjunto)}>Salvar conjunto</button>
          <button
            disabled={n > 0}
            title={n ? `Usada ${n} vez(es) neste projeto` : ''}
            onClick={() => {
              s.por({ pecas: { ...s.pecas, [a.grupo]: padrao(estiloDe(s.p))[a.grupo] } });
              apagar(tipo);
            }}
          >
            Excluir peça
          </button>
        </div>
      ) : (
        <p className="nota">
          Peça de um conjunto pronto: estes ajustes valem até recarregar a página.
        </p>
      )}
    </section>
  );
}
/** Texto que só aplica ao sair ou apertar Enter. */
function Texto({
  rotulo,
  valor,
  mudar,
}: {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
}) {
  const [t, setT] = useState(valor);
  useEffect(() => setT(valor), [valor]);
  const fim = () => {
    const v = t.trim();
    if (v && v !== valor) mudar(v);
    else setT(valor);
  };
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <input
        value={t}
        onChange={(e) => setT(e.target.value)}
        onBlur={fim}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </label>
  );
}
function Trocar({ id, tipo }: { id: string; tipo: string }) {
  const s = usar(),
    [todas, setTodas] = useState(false),
    n = usos(s.p, tipo),
    g = CATALOGO[tipo].grupo;
  return (
    <>
      <label className="campo">
        <span>Trocar por</span>
        <select value="" onChange={(e) => trocarPeca(id, e.target.value, todas)}>
          <option value="">Escolha…</option>
          {Object.entries(CATALOGO)
            .filter(
              ([t, d]) =>
                !d.ausente &&
                t !== tipo &&
                (d.grupo === g || CATALOGO[tipo].ausente) &&
                (s.todos || !d.estilo || d.estilo === estiloDe(s.p)),
            )
            .sort((a, b) => +!a[1].conjunto - +!b[1].conjunto)
            .map(([t, d]) => (
              <option key={t} value={t}>
                {d.nome}
                {d.conjunto ? ` (${d.conjunto})` : ''}
              </option>
            ))}
        </select>
      </label>
      {n > 1 && (
        <label className="marca">
          <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />
          Trocar as {n} iguais do projeto
        </label>
      )}
    </>
  );
}
/** Uma linha de tons prontos, a cor original e qualquer outra. */
function Tons({
  rotulo,
  tons,
  valor,
  original,
  mudar,
}: {
  rotulo: string;
  tons: [string, string][];
  valor?: string;
  original?: string;
  mudar: (v?: string) => void;
}) {
  const espera = useRef(0),
    cor = valor ?? original ?? '#888888';
  return (
    <fieldset className="tons">
      <legend>{rotulo}</legend>
      <button
        type="button"
        aria-pressed={!valor}
        aria-label={`${rotulo}: original`}
        title="Original"
        onClick={() => mudar()}
      >
        <Icone n="desf" t={16} />
      </button>
      {tons.map(([c, t]) => (
        <button
          key={c}
          type="button"
          aria-pressed={valor === c}
          aria-label={`${rotulo}: ${t}`}
          title={t}
          style={{ background: c }}
          onClick={() => mudar(c)}
        />
      ))}
      <label title="Outra cor" style={{ background: cor }}>
        <Icone n="cor" t={16} />
        <input
          type="color"
          aria-label={`${rotulo}: outra cor`}
          value={cor}
          onChange={(e) => {
            const v = e.target.value;
            clearTimeout(espera.current);
            espera.current = window.setTimeout(() => mudar(v), 120);
          }}
        />
      </label>
    </fieldset>
  );
}
/** Tonalidade da madeira e da pedra de portas, janelas e paredes baixas. */
function TonsDoVao({ f }: { f: 'porta' | 'janela' | 'baixa' }) {
  const s = usar(),
    m = s.vao[f],
    por = (d: Modelo) => s.por({ vao: { ...s.vao, [f]: { ...m, ...d } } }),
    real = estiloDe(s.p) === 'realista',
    madeira = f === 'baixa' ? m.tipo === 'madeira' : m.tipo !== 'grade' && m.tipo !== 'seteira',
    pedra = f === 'baixa' ? !m.tipo || m.tipo === 'ameia' : real,
    nome = { porta: 'portas', janela: 'janelas', baixa: 'paredes baixas' }[f];
  if (!madeira && !pedra) return null;
  return (
    <>
      {madeira && (
        <Tons
          rotulo="Tom da madeira"
          tons={MADEIRAS}
          valor={m.madeira}
          mudar={(madeira) => por({ madeira })}
        />
      )}
      {pedra && (
        <Tons
          rotulo={f === 'baixa' ? 'Tom da pedra de cima' : 'Tom da moldura'}
          tons={PEDRAS}
          valor={m.pedra}
          mudar={(pedra) => por({ pedra })}
        />
      )}
      <div className="linha">
        <button onClick={() => pintarVaos(f, m)}>Pintar todas as {nome} do mapa</button>
      </div>
    </>
  );
}
/** Cor da madeira e do tecido, com tons prontos ou qualquer cor. */
function Acabamento({ o }: { o: { id: string; tipo: string; cor?: string; madeira?: string } }) {
  const s = usar(),
    q = pintavel(o.tipo),
    n = usos(s.p, o.tipo),
    [todas, setTodas] = useState(false);
  if (!q.madeira && !q.cor) return null;
  const linha = (
    rotulo: string,
    campo: 'cor' | 'madeira',
    tons: [string, string][],
    original?: string,
  ) => {
    return (
      <Tons
        rotulo={rotulo}
        tons={tons}
        valor={o[campo]}
        original={original}
        mudar={(v) => pintarPeca(o.id, { [campo]: v }, todas)}
      />
    );
  };
  return (
    <>
      {q.madeira && linha('Madeira', 'madeira', MADEIRAS)}
      {q.cor && linha(q.cor === 'tecido' ? 'Tecido' : 'Cor', 'cor', TECIDOS, CATALOGO[o.tipo].cor)}
      {n > 1 && (
        <label className="marca">
          <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />
          Pintar as {n} iguais do projeto
        </label>
      )}
    </>
  );
}
/** Comprimento e largura, ou o diâmetro, de uma peça sob medida. */
function Medidas({
  tipo,
  medida,
  mudar,
}: {
  tipo: string;
  medida?: Medida;
  mudar: (m: Medida) => void;
}) {
  const d = CATALOGO[tipo];
  if (!(tipo in CATALOGO) || !d.medidas) return null;
  const [l, p] = medidaDe(d, medida),
    [[l0, l1], [p0, p1]] = d.medidas;
  return (
    <>
      <Numero
        rotulo={d.redonda ? 'Diâmetro' : 'Comprimento'}
        valor={l}
        min={l0}
        max={l1}
        passo={0.05}
        un="m"
        mudar={(v) => {
          mudar([v, d.redonda ? v : p]);
        }}
      />
      {!d.redonda && (
        <Numero
          rotulo="Largura"
          valor={p}
          min={p0}
          max={p1}
          passo={0.05}
          un="m"
          mudar={(v) => {
            mudar([l, v]);
          }}
        />
      )}
    </>
  );
}
function Selecionado() {
  const s = usar(),
    o = s.p.andares[s.andar].objetos.find((q) => q.id === s.objeto),
    d = o && CATALOGO[o.tipo];
  if (!o || !d) return null;
  const muda = (n: Parameters<typeof mudaObjeto>[1], tag?: string) =>
    s.mudar(noAndar(s.andar, mudaObjeto(o.id, n)), tag);
  return (
    <section>
      <h2>{d.nome}</h2>
      {d.estilo && d.estilo !== estiloDe(s.p) && (
        <p className="nota">
          Esta peça é do estilo {nomeEstilo(d.estilo)?.toLowerCase()}, diferente do mapa.
        </p>
      )}
      <Numero
        rotulo="Giro"
        valor={o.giro}
        min={0}
        max={359}
        un="°"
        mudar={(giro) => s.mudar(noAndar(s.andar, (a) => transformar(a, o.id, { giro })))}
      />
      <Medidas
        tipo={o.tipo}
        medida={o.medida}
        mudar={(m) => {
          s.mudar(noAndar(s.andar, (a) => redimensionar(a, o.id, m)));
        }}
      />
      {!d.medidas && (
        <Numero
          rotulo="Tamanho"
          valor={Math.round(o.escala * 100)}
          min={25}
          max={400}
          passo={5}
          un="%"
          mudar={(v) => muda({ escala: v / 100 })}
        />
      )}
      <Acabamento key={'ac' + o.id} o={o} />
      <Trocar key={o.tipo} id={o.id} tipo={o.tipo} />
      <div className="linha">
        <button onClick={() => girarObjeto(90)}>Girar</button>
        <button onClick={duplicarObjeto}>Duplicar</button>
        <button onClick={removerObjeto}>Remover</button>
      </div>
    </section>
  );
}
/** Campo numérico que só aplica valores válidos, ao sair ou apertar Enter. */
function Numero({
  rotulo,
  valor,
  min,
  max,
  passo = 1,
  un,
  mudar,
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo?: number;
  un?: string;
  mudar: (v: number) => void;
}) {
  const [t, setT] = useState(String(valor));
  useEffect(() => setT(String(valor)), [valor]);
  const fim = () => {
    const v = parseFloat(t.replace(',', '.'));
    if (Number.isFinite(v)) {
      const c = Math.min(max, Math.max(min, Math.round(v / passo) * passo));
      const r = +c.toFixed(2);
      setT(String(r));
      if (r !== valor) mudar(r);
    } else setT(String(valor));
  };
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <span className="num">
        <input
          type="number"
          aria-label={rotulo}
          value={t}
          min={min}
          max={max}
          step={passo}
          onChange={(e) => setT(e.target.value)}
          onBlur={fim}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        {un && <i>{un}</i>}
      </span>
    </label>
  );
}

const VAOS: Record<'porta' | 'janela' | 'baixa', [Modelo['tipo'], string][]> = {
  porta: [
    [undefined, 'Simples'],
    ['dupla', 'Dupla'],
    ['grade', 'Grade'],
  ],
  janela: [
    [undefined, 'Com vidro'],
    ['dupla', 'Dupla'],
    ['seteira', 'Seteira'],
    ['grade', 'Com grade'],
  ],
  baixa: BAIXAS.map(([v, n]) => [v, n]),
};
const virarPorta = () => {
  const s = usar.getState(),
    m = s.vao.porta;
  if (m.aberta && m.tipo !== 'grade')
    s.por({
      vao: { ...s.vao, porta: { ...m, giro: ((m.giro ?? 0) + (m.tipo === 'dupla' ? 2 : 1)) % 4 } },
    });
};
/** Variação da próxima porta ou janela. Clicar em uma que já existe aplica a variação escolhida. */
function ModeloDoVao({ f }: { f: 'porta' | 'janela' }) {
  const s = usar(),
    m = s.vao[f],
    por = (d: Modelo) => s.por({ vao: { ...s.vao, [f]: { ...m, ...d } } });
  return (
    <section>
      <h2>{f === 'porta' ? 'Modelo da porta' : 'Modelo da janela'}</h2>
      <div className="grupo troca" role="group" aria-label="Modelo">
        {VAOS[f].map(([v, n]) => (
          <button key={n} aria-pressed={m.tipo === v} onClick={() => por({ tipo: v, giro: 0 })}>
            {n}
          </button>
        ))}
      </div>
      {f === 'porta' && (
        <label className="marca">
          <input
            type="checkbox"
            checked={!!m.aberta}
            onChange={(e) => por({ aberta: e.target.checked })}
          />
          {m.tipo === 'grade' ? 'Erguida' : 'Aberta'}
        </label>
      )}
      {f === 'porta' && m.aberta && m.tipo !== 'grade' && (
        <div className="linha">
          <button onClick={virarPorta}>Mudar o lado que abre (G)</button>
        </div>
      )}
      <TonsDoVao f={f} />
      <p className="nota">
        {f === 'janela'
          ? 'Duas janelas duplas lado a lado viram uma só, larga. Clique em uma janela pronta para trocar o modelo dela.'
          : m.tipo === 'dupla'
            ? 'Duas portas duplas lado a lado viram um portão de dois quadrados.'
            : m.tipo === 'grade'
              ? 'Mesmo abaixada, a grade deixa passar luz e visão.'
              : m.aberta
                ? 'Aberta, ela deixa passar luz e visão.'
                : 'Clique em uma porta pronta para trocar o modelo dela.'}
      </p>
    </section>
  );
}
function CercaOuMureta() {
  const s = usar(),
    m = s.vao.baixa,
    amb = s.p.ambientes.find((a) => a.id === s.ambiente),
    vao = vaos(s.p, s.andar).cel.size > 0;
  return (
    <section>
      <h2>{BAIXAS.find((q) => q[0] === m.tipo)![1]}</h2>
      <TonsDoVao f="baixa" />
      <div className="linha">
        <button
          disabled={!amb}
          onClick={() => s.mudar(noAndar(s.andar, (a) => cercar(a, amb!.id, m)))}
        >
          {amb ? `Cercar ${amb.nome}` : 'Cercar o ambiente'}
        </button>
        {vao && <button onClick={() => cercarAbertura(s.andar)}>Cercar a escada</button>}
      </div>
      <p className="nota">
        {amb
          ? 'Troca todas as paredes externas do ambiente. Repita para desfazer.'
          : 'Escolha um ambiente abaixo para cercar a volta toda.'}{' '}
        Paredes baixas deixam passar luz e visão.
      </p>
    </section>
  );
}
/** Ambientes do projeto. Mostra só o que serve à ferramenta: "paredes" esconde os pisos, "escolher" é só a lista. */
function Ambientes({ mostra }: { mostra: 'tudo' | 'paredes' | 'escolher' }) {
  const s = usar(),
    { p } = s,
    estilo = estiloDe(p),
    an = p.andares[s.andar],
    amb = p.ambientes.find((a) => a.id === s.ambiente),
    [aba, setAba] = useState<'piso' | 'parede' | 'telhado' | 'geral'>('piso'),
    desenhando = ['retangulo', 'pincel', 'contorno', 'circulo'].includes(s.ferramenta),
    ver = mostra === 'tudo' ? aba : mostra === 'paredes' ? 'parede' : null;
  return (
    <section>
      <h2>{mostra === 'paredes' ? 'Material das paredes' : 'Ambientes'}</h2>
      <div className="chips">
        {p.ambientes.map((a) => (
          <button
            key={a.id}
            aria-pressed={a.id === s.ambiente}
            onClick={() => s.por({ ambiente: a.id === s.ambiente ? null : a.id })}
          >
            <img
              src={miniatura(mostra === 'tudo' ? 'piso:' + a.piso : 'parede:' + a.parede)}
              alt=""
            />
            {a.nome}
          </button>
        ))}
        {mostra === 'tudo' && (
          <button
            aria-pressed={!s.ambiente && desenhando}
            onClick={() =>
              s.por({
                ambiente: null,
                ...isola(),
                ferramenta: desenhando ? s.ferramenta : 'retangulo',
              })
            }
          >
            + Novo
          </button>
        )}
      </div>
      {!amb ? (
        <p className="nota">
          {mostra === 'tudo'
            ? 'Selecione um ambiente para escolher piso e paredes, ou desenhe um novo.'
            : mostra === 'paredes'
              ? 'Cada ambiente tem as suas paredes. Escolha um para trocar o material.'
              : 'Escolha o ambiente.'}
        </p>
      ) : (
        <>
          {mostra === 'tudo' && (
            <div className="grupo troca" role="group" aria-label="O que ajustar">
              {(
                [
                  ['piso', 'Piso'],
                  ['parede', 'Paredes'],
                  ['telhado', 'Telhado'],
                  ['geral', 'Geral'],
                ] as const
              ).map(([v, n]) => (
                <button key={v} aria-pressed={aba === v} onClick={() => setAba(v)}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {ver === 'piso' && (
            <>
              <Amostras
                rotulo="Piso"
                prefixo="piso"
                itens={materiais('piso', estilo, s.todos, amb.piso)}
                valor={amb.piso}
                mudar={(v) => s.mudar(mudaAmbiente(amb.id, { piso: v, tomPiso: undefined }))}
              />
              <Tons
                rotulo="Tom do piso"
                tons={tonsDe('piso', amb.piso)}
                valor={amb.tomPiso}
                mudar={(v) => s.mudar(mudaAmbiente(amb.id, { tomPiso: v }), 'tomPiso' + amb.id)}
              />
            </>
          )}
          {ver === 'parede' && (
            <>
              <Amostras
                rotulo="Paredes"
                prefixo="parede"
                itens={materiais('parede', estilo, s.todos, amb.parede)}
                valor={amb.parede}
                mudar={(v) => s.mudar(mudaAmbiente(amb.id, { parede: v, tomParede: undefined }))}
              />
              <Tons
                rotulo="Tom das paredes"
                tons={tonsDe('parede', amb.parede)}
                valor={amb.tomParede}
                mudar={(v) => s.mudar(mudaAmbiente(amb.id, { tomParede: v }), 'tomParede' + amb.id)}
              />
            </>
          )}
          {ver === 'telhado' && (
            <>
              <TelhadoDoComodo amb={amb} />
              {!amb.aberto && !amb.cobertura && <p className="nota">Segue o telhado do prédio.</p>}
              <div className="linha">
                <button onClick={() => s.por(usarFerramenta('telhado'))}>Telhado do prédio</button>
              </div>
            </>
          )}
          {ver === 'geral' && (
            <>
              <label className="campo">
                <span>Nome</span>
                <input
                  value={amb.nome}
                  onChange={(e) =>
                    s.mudar(mudaAmbiente(amb.id, { nome: e.target.value }), 'amb' + amb.id)
                  }
                />
              </label>
              <label className="marca">
                <input
                  type="checkbox"
                  checked={amb.altura !== undefined}
                  onChange={(e) =>
                    s.mudar(
                      mudaAmbiente(amb.id, {
                        altura: e.target.checked ? an.altura + 2 * UNIDADE : undefined,
                      }),
                    )
                  }
                />
                Altura própria, diferente do andar
              </label>
              {amb.altura !== undefined && (
                <>
                  <Numero
                    rotulo="Altura do cômodo"
                    valor={amb.altura}
                    min={2}
                    max={30}
                    passo={UNIDADE}
                    un="m"
                    mudar={(altura) => s.mudar(mudaAmbiente(amb.id, { altura }))}
                  />
                  <p className="nota">
                    {unidades(amb.altura)} O andar tem {unidades(an.altura, false)}. Embaixo de
                    outro andar, vale a altura do andar.
                  </p>
                </>
              )}
              {amb.muralha && (
                <div className="linha">
                  <button onClick={() => removerMuralha(amb.muralha!)}>
                    Remover a muralha inteira
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
/** "3 m = 6 unidades" */
const unidades = (m: number, frase = true) => {
  const n = (m / UNIDADE).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return frase
    ? `Cada unidade de altura tem ${UNIDADE.toLocaleString('pt-BR')} m; aqui são ${n}.`
    : n;
};
/** O que segura a construção em terreno irregular. */
function Sustentacao() {
  const s = usar(),
    an = s.p.andares[0],
    [casa, setCasa] = useState(-1);
  vincular(s.p.andares);
  const o = obras(an),
    n = o && casa < o.casas.length ? casa : -1,
    usados = new Set(o?.casas.map((c) => c.sustento)),
    v =
      n >= 0
        ? o!.casas[n].sustento
        : o?.casas.length
          ? usados.size === 1
            ? [...usados][0]
            : null
          : (an.sustento ?? 'pedra');
  const nome = (i: number) =>
      ambientesDaCasa(an, i, o!)
        .map((a) => s.p.ambientes.find((q) => q.id === a)?.nome)
        .filter(Boolean)
        .slice(0, 2)
        .join(', ') || 'sem térreo',
    alto = (y: number) => `${y.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
  return (
    <section>
      <h2>Embaixo da construção</h2>
      {o && o.casas.length > 1 && (
        <label className="campo">
          <span>Casa</span>
          <select aria-label="Casa" value={n} onChange={(e) => setCasa(+e.target.value)}>
            <option value={-1}>Todas</option>
            {o.casas.map((c, i) => (
              <option key={i} value={i}>{`${i + 1}: ${nome(i)} · a ${alto(c.y)}`}</option>
            ))}
          </select>
        </label>
      )}
      <div className="grupo troca quebra" role="group" aria-label="Embaixo da construção">
        {SUSTENTOS.map(([k, t]) => (
          <button
            key={k}
            aria-pressed={v === k}
            onClick={() => s.mudar(noAndar(0, (a) => mudarSustento(a, n < 0 ? null : n, k)))}
          >
            {t}
          </button>
        ))}
      </div>
      {v !== 'aplainar' && (
        <Tons
          rotulo="Tom da estrutura"
          tons={v === 'madeira' ? MADEIRAS : PEDRAS}
          valor={an.tomSustento}
          mudar={(c) =>
            s.mudar(
              noAndar(0, (a) => ({ ...a, tomSustento: c })),
              'tomSustento',
            )
          }
        />
      )}
      <p className="nota">
        {v === 'aplainar'
          ? 'O terreno fica plano junto da casa, na altura média dele.'
          : 'Cada casa fica no nível do ponto mais alto do terreno embaixo dela, e a estrutura preenche o que sobra.'}
      </p>
    </section>
  );
}
function DaMuralha() {
  const s = usar(),
    m = s.muro,
    por = (d: Partial<typeof m>) => s.por({ muro: { ...m, ...d } }),
    h = Array.from(
      { length: m.andares },
      (_, k) => (s.p.andares[s.andar + k] ?? s.p.andares[s.andar]).altura,
    ).reduce((a, b) => a + b, 0);
  return (
    <section>
      <h2>Muralha</h2>
      <Numero
        rotulo="Largura"
        valor={m.largura}
        min={1}
        max={6}
        passo={1}
        un="quadrados"
        mudar={(largura) => por({ largura })}
      />
      <Numero
        rotulo="Andares ocos"
        valor={m.andares}
        min={1}
        max={4}
        passo={1}
        un=""
        mudar={(andares) => por({ andares })}
      />
      <label className="marca">
        <input
          type="checkbox"
          checked={m.torres}
          onChange={(e) => por({ torres: e.target.checked })}
        />
        Torres nas pontas e nas curvas
      </label>
      <p className="nota">
        O passeio com ameias fica a {h.toLocaleString('pt-BR')} m do chão, no andar de cima. Os
        andares que faltarem são criados.
      </p>
    </section>
  );
}
function DaCaverna() {
  const s = usar(),
    g = s.gruta;
  return (
    <section>
      <h2>Caverna</h2>
      {g.modo === 'tunel' && (
        <Numero
          rotulo="Largura"
          valor={g.largura}
          min={1}
          max={8}
          passo={0.5}
          un="quadrados"
          mudar={(largura) => s.por({ gruta: { ...g, largura } })}
        />
      )}
      <label className="campo">
        <span>Irregular</span>
        <input
          type="range"
          aria-label="Paredes irregulares"
          min={0}
          max={100}
          step={10}
          value={Math.round(g.rugas * 100)}
          onChange={(e) => s.por({ gruta: { ...g, rugas: +e.target.value / 100 } })}
        />
        <output>{Math.round(g.rugas * 100)}%</output>
      </label>
      <p className="nota">
        Para ligar a caverna a um cômodo ou ao lado de fora, use Construção › Portas e janelas ›
        Vão.
      </p>
    </section>
  );
}
function AlturaDoPiso() {
  const s = usar(),
    max = s.p.andares[s.andar].altura - 2;
  return (
    <section>
      <h2>Altura do piso</h2>
      <Numero
        rotulo="Acima do andar"
        valor={Math.round(s.nivel * 100)}
        min={0}
        max={Math.max(0, Math.round(max * 100))}
        passo={25}
        un="cm"
        mudar={(v) => s.por({ nivel: v / 100 })}
      />
      <p className="nota">
        Uma unidade de altura são {UNIDADE * 100} cm; meia, 25 cm. Para um corredor mais baixo que a
        sala, levante a sala. Uma escada traçada até o piso alto para sozinha na altura dele.
      </p>
    </section>
  );
}
/** Opções da próxima escada, ou da que está selecionada. */
function Degraus() {
  const s = usar(),
    an = s.p.andares[s.andar],
    e = an.escadas.find((q) => q.id === s.escada),
    d = e ?? s.degraus,
    por = (n: Partial<Escada>) =>
      e
        ? s.mudar(
            noAndar(s.andar, (a) => ({
              ...a,
              escadas: a.escadas.map((q) => (q.id === e.id ? { ...q, ...n } : q)),
            })),
          )
        : s.por({ degraus: { ...s.degraus, ...n } }),
    l = e && lance(e, an),
    bate = e && atravessa(e, an, s.p.andares[s.andar + 1]),
    m = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const forma = d.caracol ? 'caracol' : (d.cantos ?? 'patamar'),
    ate = d.ate === undefined ? 'auto' : typeof d.ate === 'number' ? 'altura' : 'andar';
  return (
    <section>
      <h2>{e ? 'Escada selecionada' : 'Próxima escada'}</h2>
      <div className="grupo troca" role="group" aria-label="Forma da escada">
        {(
          [
            ['patamar', 'Patamar'],
            ['curva', 'Curva'],
            ['caracol', 'Caracol'],
          ] as const
        ).map(([v, n]) => (
          <button
            key={v}
            aria-pressed={forma === v}
            disabled={!!e && (v === 'caracol') !== !!e.caracol}
            onClick={() =>
              por(v === 'caracol' ? { caracol: d.caracol ?? 1 } : { caracol: undefined, cantos: v })
            }
          >
            {n}
          </button>
        ))}
      </div>
      {d.caracol ? (
        <div className="linha">
          <button onClick={() => por({ caracol: d.caracol === 1 ? -1 : 1 })}>
            Inverter o giro (G)
          </button>
        </div>
      ) : (
        <Numero
          rotulo="Largura"
          valor={d.largura}
          min={0.5}
          max={6}
          passo={0.25}
          un="q"
          mudar={(largura) => por({ largura })}
        />
      )}
      <label className="campo">
        <span>Sobe até</span>
        <select
          value={ate}
          onChange={(x) =>
            por({
              ate: x.target.value === 'auto' ? undefined : x.target.value === 'andar' ? 'andar' : 1,
            })
          }
        >
          <option value="auto">Automático</option>
          <option value="andar">Andar de cima</option>
          <option value="altura">Altura escolhida</option>
        </select>
      </label>
      {typeof d.ate === 'number' && (
        <Numero
          rotulo="Altura"
          valor={d.ate}
          min={0.1}
          max={an.altura}
          passo={0.05}
          un="m"
          mudar={(v) => por({ ate: v })}
        />
      )}
      <label className="marca">
        <input
          type="checkbox"
          checked={!!d.corrimao}
          onChange={(x) => por({ corrimao: x.target.checked })}
        />
        Corrimão
      </label>
      <label className="marca">
        <input
          type="checkbox"
          checked={!!d.madeira}
          onChange={(x) => por({ madeira: x.target.checked, cor: undefined })}
        />
        De madeira
      </label>
      <label className="marca">
        <input
          type="checkbox"
          checked={!!d.fechada}
          onChange={(x) => por({ fechada: x.target.checked || undefined })}
        />
        Fechada embaixo
      </label>
      <Tons
        rotulo={d.madeira ? 'Tom da madeira' : 'Tom da pedra'}
        tons={d.madeira ? MADEIRAS : PEDRAS}
        valor={d.cor}
        mudar={(cor) => por({ cor })}
      />
      {l && (
        <p className="nota">
          Sobe {m(l.topo - l.base)} m em {l.degraus.length} degraus de {Math.round(l.espelho * 100)}{' '}
          cm.
          {ingreme(l) &&
            !d.caracol &&
            ` Está íngreme: um caminho de ${m(precisa(l))} quadrados fica confortável.`}
        </p>
      )}
      {bate && (
        <p className="alerta" role="alert">
          {AVISO_PAREDE[bate]}
        </p>
      )}
      {e && l?.chega && s.andar + 1 < s.p.andares.length && (
        <div className="linha">
          <button onClick={() => cercarAbertura(s.andar + 1)}>Cercar a abertura de cima</button>
        </div>
      )}
      {e ? (
        <div className="linha">
          <button onClick={() => s.por({ ...usarFerramenta('escada'), escada: null })}>
            Traçar outra
          </button>
          <button onClick={removerObjeto}>Remover</button>
        </div>
      ) : (
        <p className="nota">
          {d.caracol
            ? 'Clique no centro e depois onde começa o primeiro degrau.'
            : 'O tamanho dos degraus se ajusta ao caminho. Automático para no piso mais alto que encontrar no fim, ou segue até o andar de cima.'}
        </p>
      )}
    </section>
  );
}
function Relevo() {
  const s = usar(),
    q = s.pincel,
    por = (n: Partial<Pincel>) => s.por({ pincel: { ...q, ...n } }),
    liso = q.modo === 'suavizar';
  return (
    <section>
      <h2>Relevo</h2>
      {!liso && (
        <Numero
          rotulo="Altura"
          valor={q.altura}
          min={ALTURA_MIN}
          max={ALTURA_MAX}
          passo={0.5}
          un="m"
          mudar={(altura) => por({ altura })}
        />
      )}
      <Numero
        rotulo="Tamanho"
        valor={q.tamanho}
        min={0.5}
        max={40}
        passo={0.5}
        un="q"
        mudar={(tamanho) => por({ tamanho })}
      />
      <Numero
        rotulo="Encosta"
        valor={q.encosta}
        min={0.5}
        max={20}
        passo={0.5}
        un="q"
        mudar={(encosta) => por({ encosta })}
      />
      <p className="nota">
        {liso
          ? 'Arraste sobre quinas e encostas para amaciar.'
          : 'Encosta curta vira barranco de rocha; longa vira ladeira.'}
      </p>
      <label className="marca">
        <input
          type="checkbox"
          checked={!!s.p.curvas}
          onChange={(e) => s.mudar((p) => ({ ...p, curvas: e.target.checked || undefined }))}
        />
        Linhas de altura no mapa, a cada 1,5 m
      </label>
      {s.p.andares[0].relevo && (
        <button onClick={() => s.mudar(noAndar(0, (a) => ({ ...a, relevo: undefined })))}>
          Tirar todo o relevo
        </button>
      )}
    </section>
  );
}
/** Um efeito em porcentagem; em zero ele sai do projeto. */
function Efeito({
  n,
  k,
  min = 0,
  padrao: v0 = 0,
}: {
  n: string;
  k: 'nevoa' | 'chuva' | 'grama' | 'grao' | 'vinheta' | 'forca';
  min?: number;
  padrao?: number;
}) {
  const v = Math.round((usar().p.efeitos?.[k] ?? v0) * 100);
  return (
    <label className="campo">
      <span>{n}</span>
      <input
        type="range"
        aria-label={n}
        min={min}
        max={100}
        step={5}
        value={v}
        onChange={(x) => porEfeito({ [k]: +x.target.value / 100 }, 'ef' + k)}
      />
      <output>{v}%</output>
    </label>
  );
}
const porEfeito = (n: Partial<Efeitos>, junto?: string) =>
  usar.getState().mudar((q) => {
    const v = Object.fromEntries(
      Object.entries({ ...q.efeitos, ...n }).filter(([, x]) => x),
    ) as Efeitos;
    return { ...q, efeitos: Object.keys(v).length ? v : undefined };
  }, junto);
const CORES_VOLTA: [Tinta, string][] = [
  ['grama', 'Chão em volta'],
  ['arvores', 'Árvores e plantas'],
  ['pedra', 'Rochas e calçamento'],
  ['terra', 'Caminhos de terra'],
  ['agua', 'Rios e lagos'],
];
/** Luz, clima e cores: fica na bandeja, para ver a cena inteira enquanto ajusta. */
function DaCena({ f }: { f: 'hora' | 'luz' | 'clima' | 'cor' | 'paleta' | 'onde' }) {
  const s = usar(),
    { p } = s,
    { sol } = p,
    e = p.efeitos ?? {},
    an = p.andares[s.andar],
    por = (n: Partial<Projeto['sol']>, tag?: string) =>
      s.mudar((q) => ({ ...q, sol: { ...q.sol, ...n } }), tag),
    astro = sol.periodo === 'noite' ? 'da lua' : 'do sol';
  const barra = (
      n: string,
      k: 'forca' | 'claridade' | 'elevacao' | 'azimute',
      min: number,
      max: number,
      passo: number,
      un: string,
    ) => (
      <label className="campo">
        <span>{n}</span>
        <input
          type="range"
          aria-label={n}
          min={min}
          max={max}
          step={passo}
          value={sol[k]}
          onChange={(x) => por({ [k]: +x.target.value }, k)}
        />
        <output>
          {sol[k]}
          {un}
        </output>
      </label>
    ),
    limpar = p.efeitos && (
      <button onClick={() => s.mudar((q) => ({ ...q, efeitos: undefined }))}>
        Tirar todos os efeitos
      </button>
    );
  if (f === 'hora')
    return (
      <>
        <div className="fila" role="group" aria-label="Hora do dia">
          {PERIODOS.map(([v, n, i]) => (
            <button key={v} aria-pressed={sol.periodo === v} onClick={() => por({ periodo: v })}>
              <Icone n={i} t={26} />
              <span>{n}</span>
            </button>
          ))}
        </div>
        <p className="dica">
          Muda o céu, as sombras e as luzes. Cada mapa exportado também pode ter a hora dele.
        </p>
      </>
    );
  if (f === 'luz')
    return (
      <>
        <div className="controles">
          {barra('Força das luzes', 'forca', 0, 200, 5, '%')}
          {sol.periodo !== 'dia' && barra('Claridade no escuro', 'claridade', 0, 100, 5, '%')}
          {barra(`Altura ${astro}`, 'elevacao', 10, 85, 1, '°')}
          {barra(`Direção ${astro}`, 'azimute', 0, 355, 5, '°')}
          <label className="marca">
            <input
              type="checkbox"
              checked={sol.ligado}
              onChange={(x) => por({ ligado: x.target.checked })}
            />
            {sol.periodo === 'noite' ? 'Luar' : 'Sol'} com sombra e luz pelas janelas
          </label>
        </div>
        <p className="dica">
          Uma parede de {an.altura.toLocaleString('pt-BR')} m faz sombra de{' '}
          {(an.altura / Math.tan((sol.elevacao * Math.PI) / 180) / QUADRADO).toLocaleString(
            'pt-BR',
            { maximumFractionDigits: 1 },
          )}{' '}
          quadrados.
        </p>
      </>
    );
  if (f === 'paleta')
    return (
      <>
        <PainelCores
          c={{ ...p.cores, grama: p.tomTerreno }}
          tintas={CORES_VOLTA}
          espera={120}
          por={(c, junto) => {
            const { grama, ...cores } = c ?? {};
            s.mudar((q) => ({ ...q, tomTerreno: grama, cores: limpas(cores) }), junto);
          }}
        />
        <p className="dica">
          Pinta o que está em volta da construção. Pisos, paredes e telhados continuam com os tons
          deles, e um caminho ou lago pintado à parte mantém a cor.
        </p>
      </>
    );
  if (f === 'clima')
    return (
      <>
        <div className="controles">
          <Efeito n="Chuva" k="chuva" />
          <Efeito n="Névoa em volta" k="nevoa" />
          {limpar}
        </div>
        <PainelVida
          v={p.vida}
          andando={s.andando}
          animar={(andando) => s.por({ andando })}
          dica="Saem também nas imagens. Nos mapas de um andar, chuva, neve e folhas não caem em cômodos cobertos, os pássaros não aparecem e as nuvens só fazem sombra. Peixes ficam em rios e lagos; vagalumes, perto das plantas."
          por={(vida, junto) => s.mudar((q) => ({ ...q, vida }), junto)}
        />
      </>
    );
  if (f === 'onde')
    return (
      <>
        <PainelOnde rotulo="Onde a construção fica" v={p.onde} por={mudarOnde} />
        <p className="dica">
          {p.onde === 'ceu'
            ? 'A ilha cresce com a construção e com o que estiver em volta. Rios que passam da beira caem dela.'
            : p.onde === 'mar'
              ? 'Árvores e arbustos viram algas e corais, e a grama vira areia. A quantidade de peixes está em Vida e clima.'
              : 'Muda tudo em volta, sem mexer na construção.'}
        </p>
      </>
    );
  return (
    <>
      <div className="opcoes" role="group" aria-label="Filtro de cor">
        <button
          aria-pressed={!e.filtro}
          onClick={() => porEfeito({ filtro: undefined, forca: undefined })}
        >
          Nenhum
        </button>
        {FILTROS.map(([v, n]) => (
          <button key={v} aria-pressed={e.filtro === v} onClick={() => porEfeito({ filtro: v })}>
            {n}
          </button>
        ))}
      </div>
      <div className="controles">
        {e.filtro && <Efeito n="Força do filtro" k="forca" min={5} padrao={1} />}
        <Efeito n="Granulado" k="grao" />
        <Efeito n="Bordas escuras" k="vinheta" />
        {limpar}
      </div>
    </>
  );
}
/** O terreno em volta: as amostras ficam na bandeja, o tom e a grama no painel. */
function Chao() {
  const s = usar(),
    { p } = s;
  return (
    <>
      <div className="paleta" role="group" aria-label="Terreno">
        <div className="fila">
          {materiais('terreno', estiloDe(p), s.todos, p.terreno).map(([v, n]) => (
            <button
              key={v}
              aria-pressed={v === p.terreno}
              title={n}
              onClick={() => s.mudar((q) => ({ ...q, terreno: v, tomTerreno: undefined }))}
            >
              <img src={miniatura('terreno:' + v)} alt="" />
              <span>{n}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="dica">
        Vale para todo o terreno em volta. Caminhos, rios e lagos ficam por cima.
      </p>
    </>
  );
}
/** O que a próxima ponte abre nas paredes; em uma pronta, abre agora. */
function Passagens({ c }: { c?: Caminho }) {
  const s = usar(),
    abre = (v: Passagem) => {
      const { madeira, pedra } = s.vao.porta,
        n = abrirPontas(s.p, c!, v, { madeira, pedra });
      if (n === s.p) s.por({ aviso: 'As pontas já têm passagem, ou não encostam em uma parede.' });
      else s.mudar(() => n);
    };
  return c ? (
    <div className="linha">
      <button title="Põe uma porta na parede onde cada ponta encosta" onClick={() => abre('porta')}>
        Porta nas pontas
      </button>
      <button title="Tira a parede onde cada ponta encosta" onClick={() => abre('aberto')}>
        Vão nas pontas
      </button>
    </div>
  ) : (
    <>
      <span className="nota">Nas paredes onde ela encosta</span>
      <div className="grupo troca" role="group" aria-label="Passagem nas pontas">
        {(
          [
            ['porta', 'Porta'],
            ['aberto', 'Vão livre'],
            ['nada', 'Nada'],
          ] as [Passagem, string][]
        ).map(([v, n]) => (
          <button key={v} aria-pressed={s.passagem === v} onClick={() => s.por({ passagem: v })}>
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
/** Andar em que cada ponta da ponte chega. */
function PontasDaPonte({ c, por }: { c: Caminho; por: (n: Partial<Caminho>) => void }) {
  const { p } = usar(),
    f = perfil(c, p.andares[0]),
    n = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
    h = Math.abs(f.B(1) - f.B(0)),
    soltas = (
      [
        [0, f.de],
        [1, f.ate],
      ] as const
    )
      .filter(([i]) => f.solta[i])
      .map(([, a]) => p.andares[a].nome);
  return (
    <>
      {(
        [
          ['Começa em', 'de', f.de],
          ['Termina em', 'ate', f.ate],
        ] as const
      ).map(([r, k, v]) => (
        <label key={k} className="campo">
          <span>{r}</span>
          <select
            value={p.andares[v].id}
            onChange={(e) =>
              por({ [k]: e.target.value === p.andares[0].id ? undefined : e.target.value })
            }
          >
            {p.andares.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </label>
      ))}
      {h > 0.05 && (
        <p className="nota">
          Sobe {n(h)} m em {n(f.L / QUADRADO)} quadrados.
          {f.rampa > RAMPA_MAX &&
            ` Está íngreme: com ${n(Math.ceil((h / RAMPA_MAX / QUADRADO) * 2) / 2)} quadrados fica confortável.`}
        </p>
      )}
      {soltas.length > 0 && (
        <p className="nota">Uma ponta não encosta em nenhum piso: {soltas.join(', ')}.</p>
      )}
    </>
  );
}
/** Espera a tela ser desenhada, para o aviso aparecer antes do trabalho pesado. */
const quadro = () =>
  new Promise<void>((r) => {
    const t = setTimeout(r, 200);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(t);
        r();
      }),
    );
  });
/** Aviso no meio da tela enquanto o mapa abre. */
function Carregando({ texto }: { texto: string }) {
  const [, volta] = useState(0);
  useEffect(() => {
    const t = setInterval(() => volta((v) => v + 1), 120);
    return () => clearInterval(t);
  }, []);
  const { feitas, total } = andamento;
  return (
    <div className="carregando" role="status">
      <div className="placa">
        <i className="roda" />
        <p>{texto}</p>
        {total > 0 && feitas < total && (
          <>
            <progress value={feitas} max={total} aria-label="Peças do mapa" />
            <small>
              {feitas} de {total} modelos
            </small>
          </>
        )}
      </div>
    </div>
  );
}
/** Opções do próximo caminho, ou do que está selecionado. */
function Trilha() {
  const s = usar(),
    c = s.p.caminhos?.find((q) => q.id === s.caminho),
    d = c ?? s.trilha,
    por = (n: Partial<Caminho>) =>
      c
        ? s.mudar((p) => ({
            ...p,
            caminhos: p.caminhos!.map((q) => (q.id === c.id ? { ...q, ...n } : q)),
          }))
        : s.por({ trilha: { ...s.trilha, ...n } }),
    agua = d.mat === 'agua',
    seca = estiloDe(s.p) === 'realista' ? 'realista/terra' : 'terra',
    itens = materiais('terreno', estiloDe(s.p), s.todos, d.mat).filter(
      ([v]) => v !== 'vazio' && v !== 'agua',
    ),
    atual = ehPonte(d) || agua ? d.mat : '';
  return (
    <section>
      <h2>
        {ehPonte(d)
          ? c
            ? 'Ponte selecionada'
            : 'Próxima ponte'
          : agua
            ? c
              ? 'Água selecionada'
              : 'Próximo rio ou lago'
            : c
              ? 'Caminho selecionado'
              : 'Próximo caminho'}
      </h2>
      {c && !c.redondo && s.ferramenta === 'selecionar' && (
        <div className="grupo troca quebra" role="group" aria-label="Tipo">
          {([['', 'Caminho'], ['agua', 'Rio ou lago'], ...PONTES] as [string, string][]).map(
            ([v, n]) => (
              <button
                key={n}
                aria-pressed={atual === v}
                onClick={() => {
                  if (v !== atual) por({ cor: undefined, mat: v || seca });
                }}
              >
                {n}
              </button>
            ),
          )}
        </div>
      )}
      <Numero
        rotulo="Largura"
        valor={d.largura}
        min={d.redondo ? 1 : 0.25}
        max={d.redondo ? 60 : 20}
        passo={d.redondo ? 0.5 : 0.25}
        un="q"
        mudar={(largura) => por({ largura })}
      />
      {d.redondo ? (
        <Numero
          rotulo="Comprimento"
          valor={d.redondo}
          min={1}
          max={60}
          passo={0.5}
          un="q"
          mudar={(redondo) => por({ redondo })}
        />
      ) : (
        <label className="marca">
          <input
            type="checkbox"
            checked={!!d.reto}
            onChange={(e) => por({ reto: e.target.checked || undefined })}
          />
          Cantos retos, sem curvas
        </label>
      )}
      {ehPonte(d) && (
        <Tons
          rotulo={d.mat === 'ponte_pedra' ? 'Tom da pedra' : 'Tom da madeira'}
          tons={d.mat === 'ponte_pedra' ? PEDRAS : MADEIRAS}
          valor={d.cor}
          mudar={(cor) => por({ cor })}
        />
      )}
      {ehPonte(d) && <Passagens c={c} />}
      {c && ehPonte(c) && s.p.andares.length > 1 && <PontasDaPonte c={c} por={por} />}
      {!ehPonte(d) && !agua && (
        <Amostras
          rotulo="Material"
          prefixo="terreno"
          itens={itens}
          valor={d.mat}
          mudar={(mat) => por({ mat, cor: undefined })}
        />
      )}
      {!ehPonte(d) && (
        <Tons
          rotulo={d.mat === 'agua' ? 'Tom da água' : 'Tom do caminho'}
          tons={tonsDe('terreno', d.mat)}
          valor={d.cor}
          mudar={(cor) => por({ cor })}
        />
      )}
      {c ? (
        <div className="linha">
          <button
            onClick={() =>
              s.por({
                caminho: null,
                ferramenta: 'caminho',
                ...(c.redondo
                  ? { trilha: { largura: c.largura, redondo: c.redondo, mat: c.mat, cor: c.cor } }
                  : s.trilha.redondo
                    ? {
                        trilha: {
                          ...s.trilha,
                          redondo: undefined,
                          largura: c.largura,
                          mat: c.mat,
                          cor: c.cor,
                        },
                      }
                    : {}),
              })
            }
          >
            Traçar outro
          </button>
          <button onClick={removerObjeto}>Remover</button>
        </div>
      ) : (
        !ehPonte(d) &&
        !agua && <p className="nota">Com bastante largura e dois pontos, vira um pátio.</p>
      )}
    </section>
  );
}
const FORMAS: [Cobertura['forma'], string][] = [
  ['reto', 'Reto'],
  ['duas', 'Duas águas'],
  ['quatro', 'Quatro águas'],
  ['cone', 'Pontudo'],
  ['oriental', 'Oriental'],
];
function Formato({ c, mudar }: { c: Cobertura; mudar: (c: Cobertura) => void }) {
  return (
    <>
      <div className="grupo troca quebra" role="group" aria-label="Formato do telhado">
        {FORMAS.map(([v, n]) => (
          <button
            key={v}
            aria-pressed={c.forma === v}
            onClick={() => mudar({ forma: v, beiral: c.beiral })}
          >
            {n}
          </button>
        ))}
      </div>
      {c.forma !== 'reto' && (
        <Numero
          rotulo="Inclinação"
          valor={c.angulo ?? ANGULO[c.forma]}
          min={10}
          max={75}
          un="°"
          mudar={(angulo) => mudar({ ...c, angulo })}
        />
      )}
      {c.forma !== 'reto' && (
        <Numero
          rotulo="Beiral"
          valor={Math.round(Math.min(c.beiral ?? beiralPadrao(c), beiralMax(c)) * 100)}
          min={5}
          max={Math.round(beiralMax(c) * 100)}
          passo={5}
          un="cm"
          mudar={(v) => mudar({ ...c, beiral: v / 100 })}
        />
      )}
      {c.forma === 'oriental' && (
        <p className="nota">Entre um andar e outro também aparece uma aba, como em um pagode.</p>
      )}
      {c.forma === 'duas' && (
        <div className="linha">
          <button onClick={() => mudar({ ...c, cruza: !c.cruza || undefined })}>
            Virar a cumeeira
          </button>
        </div>
      )}
    </>
  );
}
/** Telhado de um cômodo: se tem, e se é diferente do resto do prédio. */
function TelhadoDoComodo({ amb }: { amb: Ambiente }) {
  const s = usar(),
    { p } = s;
  return (
    <>
      <label className="marca">
        <input
          type="checkbox"
          checked={!!amb.aberto}
          onChange={(e) => s.mudar(mudaAmbiente(amb.id, { aberto: e.target.checked || undefined }))}
        />
        Sem telhado (varanda, terraço)
      </label>
      {!amb.aberto && (
        <>
          <label className="marca">
            <input
              type="checkbox"
              checked={!!amb.cobertura}
              onChange={(e) =>
                s.mudar(
                  mudaAmbiente(amb.id, {
                    cobertura: e.target.checked ? { ...coberturaDe(p, amb.id) } : undefined,
                  }),
                )
              }
            />
            Telhado diferente do prédio
          </label>
          {amb.cobertura && (
            <Formato
              c={amb.cobertura}
              mudar={(cobertura) => s.mudar(mudaAmbiente(amb.id, { cobertura }))}
            />
          )}
        </>
      )}
    </>
  );
}
/** Opções de quem está olhando o prédio inteiro. */
function VistaDoPredio({
  ocupado,
  fazer,
}: {
  ocupado: boolean;
  fazer: (n: string, f: () => Promise<void>) => void;
}) {
  const s = usar(),
    as = s.p.andares;
  if (s.isolar && !s.livre) return null;
  return (
    <section>
      <h2>{s.livre ? 'Câmera livre' : s.interior ? 'Vista do interior' : 'Vista de fora'}</h2>
      {s.livre && (
        <>
          <div className="grupo troca quebra" role="group" aria-label="O que mostrar">
            {(
              [
                ['inclinada', 'Este andar'],
                ['interior', 'Interior'],
                ['fora', 'Por fora'],
              ] as [Conteudo, string][]
            ).map(([v, n]) => (
              <button
                key={v}
                aria-pressed={v === (s.isolar ? 'inclinada' : s.interior ? 'interior' : 'fora')}
                onClick={() => mudarVista('livre', v)}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="nota">
            Arraste com o botão direito para girar e mudar o ângulo. Com Shift, ou com o botão do
            meio, a vista se move.
          </p>
        </>
      )}
      {s.interior && (
        <label className="marca">
          <input
            type="checkbox"
            checked={s.raioX}
            onChange={(e) => s.por({ raioX: e.target.checked })}
          />
          Mostrar escadas através dos pisos
        </label>
      )}
      {s.interior && as.length > 1 && (
        <>
          <label className="campo">
            <span>Mostrar até</span>
            <select
              value={s.ate && as.some((a) => a.id === s.ate) ? s.ate : ''}
              onChange={(e) => {
                s.por({ ate: e.target.value || null });
                enquadrar();
              }}
            >
              <option value="">Todos os andares</option>
              {as.slice(0, -1).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Separar andares</span>
            <input
              type="range"
              aria-label="Separar andares"
              min={0}
              max={20}
              step={0.5}
              value={s.afasta}
              onChange={(e) => {
                s.por({ afasta: +e.target.value });
                enquadrar();
              }}
            />
            <output>{s.afasta.toLocaleString('pt-BR')} m</output>
          </label>
        </>
      )}
      {!s.livre && (
        <label className="marca">
          <input
            type="checkbox"
            checked={!s.inclinada}
            onChange={(e) => {
              s.por({ inclinada: !e.target.checked });
            }}
          />
          Ver de cima
        </label>
      )}
      <div className="linha">
        <button
          disabled={ocupado}
          onClick={() => fazer('Gerando a imagem…', () => exportarVista(motor!, s.p))}
        >
          Salvar esta vista em PNG
        </button>
      </div>
    </section>
  );
}
/** Estilo do mapa: decide quais peças e materiais aparecem, para não misturar sem querer. */
function EstiloDoMapa() {
  const s = usar(),
    e = estiloDe(s.p),
    n = misturados(s.p),
    pode = n > 0 && misturados(converter(s.p, e)) < n;
  return (
    <section>
      <h2>Estilo do mapa</h2>
      <div className="grupo troca" role="group" aria-label="Estilo do mapa">
        {ESTILOS.map(([v, t]) => (
          <button key={v} aria-pressed={e === v} onClick={() => mudarEstilo(v)}>
            {t}
          </button>
        ))}
      </div>
      <label className="marca">
        <input
          type="checkbox"
          checked={s.todos}
          onChange={(x) => s.por({ todos: x.target.checked })}
        />
        Mostrar também o outro estilo
      </label>
      {n > 0 && (
        <>
          <p className="nota">
            {n} {n > 1 ? 'itens do mapa são' : 'item do mapa é'} de outro estilo
            {pode ? '' : ', sem equivalente neste'}.
          </p>
          {pode && (
            <div className="linha">
              <button
                onClick={() => {
                  mudarEstilo(e, true);
                  const r = misturados(usar.getState().p);
                  s.por({
                    aviso: r
                      ? `${n - r} trocados. ${r} sem equivalente ficaram como estavam.`
                      : 'Mapa convertido.',
                  });
                }}
              >
                Converter para {nomeEstilo(e)?.toLowerCase()}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Ações ao lado do objeto selecionado, acompanhando a cena. */
function Balao({
  abrir,
  painel,
}: {
  abrir: () => void;
  /** muda quando o painel ao lado abre ou fecha */ painel: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    s = usar(),
    an = s.p.andares[s.andar],
    o = an.objetos.find((q) => q.id === s.objeto),
    d = o && CATALOGO[o.tipo],
    mostra = !!o && !!d && s.ferramenta === 'selecionar' && (s.isolar || s.dupla);
  useEffect(() => {
    if (!mostra) return;
    const segue = () => {
      const el = ref.current,
        q = usar.getState(),
        m = q.isolar ? motor : planta,
        a = q.p.andares[q.andar],
        k = a?.objetos.find((z) => z.id === q.objeto);
      if (!el || !m?.p || !k) return;
      const t = m.naTela(a, k),
        b = m.tela.getBoundingClientRect(),
        painel = m === motor ? document.querySelector('aside')?.getBoundingClientRect().left : 0,
        w = el.offsetWidth / 2,
        h = el.offsetHeight,
        y = t.y - h - 16;
      el.style.visibility =
        t.x < b.left || t.x > b.right || t.y < b.top || t.y > b.bottom || m.movendo ? 'hidden' : '';
      el.style.transform = `translate(${Math.round(Math.max(b.left + w + 8, Math.min((painel || b.right - (m === motor ? 70 : 8)) - w - 14, t.x)) - w)}px, ${Math.round(Math.max(84, y))}px)`;
    };
    segue();
    return aoDesenhar(segue);
  }, [mostra, s.objeto, s.isolar, s.dupla, painel]);
  if (!mostra) return null;
  return (
    <div ref={ref} className="placa balao" role="group" aria-label={`Ações: ${d.nome}`}>
      <b>{d.nome}</b>
      <button aria-label="Girar 90 graus" title="Girar (G)" onClick={() => girarObjeto(90)}>
        <Icone n="gira" />
      </button>
      {(pintavel(o.tipo).cor || pintavel(o.tipo).madeira) && (
        <button aria-label="Cor da peça" title="Madeira, tecido e cor" onClick={abrir}>
          <Icone n="cor" />
        </button>
      )}
      <button aria-label="Duplicar peça" title="Duplicar (Ctrl+D)" onClick={duplicarObjeto}>
        <Icone n="copia" />
      </button>
      <button aria-label="Remover peça" title="Remover (Delete)" onClick={removerObjeto}>
        <Icone n="lixo" />
      </button>
      <button aria-label="Mais ajustes" title="Tamanho, giro exato e troca de peça" onClick={abrir}>
        <Icone n="ajustes" />
      </button>
    </div>
  );
}
const VISTAS: [NomeVista, string, string][] = [
  ['planta', 'Planta', 'O andar visto de cima'],
  ['inclinada', 'Inclinada', 'O andar em 3D, em ângulo fixo'],
  ['livre', 'Livre', 'Câmera com giro e ângulo livres'],
  ['interior', 'Interior', 'Todos os andares, sem telhado e sem as paredes da frente'],
  ['fora', 'Por fora', 'O prédio inteiro, com telhado'],
];

export function App() {
  const s = usar(),
    { p } = s,
    estilo = estiloDe(p),
    an = p.andares[s.andar],
    amb = p.ambientes.find((a) => a.id === s.ambiente),
    arquivo = useRef<HTMLInputElement>(null),
    [ocupado, setOcupado] = useState(''),
    [painel, setPainel] = useState<'andar' | 'novo' | 'peca' | 'objeto' | null>(null),
    [menu, setMenu] = useState(false),
    [fechado, setFechado] = useState(''),
    [alturaNova, setAlturaNova] = useState<number | undefined>(),
    [acha, setAcha] = useState(false),
    menuRef = useRef<HTMLDivElement>(null),
    [busca, setBusca] = useState(''),
    [recolhida, setRecolhida] = useState(false),
    usada = useRef<Record<string, string>>({});
  const f = s.ferramenta,
    onde = ondeEstou(s),
    cat = onde?.cat,
    tipo = onde?.tipo,
    edita = s.isolar || s.dupla,
    desenhando = f === 'retangulo' || f === 'pincel' || f === 'contorno' || f === 'circulo',
    grupo = ehPeca(f) ? f : null,
    opcao =
      [...(tipo?.opcoes ?? []), ...ACOES].find((o) => o.id === f && (!o.ativo || o.ativo(s))) ??
      tipo?.opcoes?.[0],
    vista = vistaAtual(s);
  if (cat && tipo) {
    usada.current[cat.nome] = tipo.nome;
    usada.current[`${cat.nome}/${tipo.nome}`] = grupo ? s.pecas[grupo] : (opcao?.nome ?? '');
  }
  useEffect(() => setPainel(null), [f, s.objeto, s.escada, s.caminho, s.ambiente]);
  useEffect(() => {
    if (painel !== 'novo') setAlturaNova(undefined);
  }, [painel]);
  useEffect(() => {
    if (!menu) return;
    const sai = (e: Event) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !menuRef.current?.contains(e.target as Node)
      )
        setMenu(false);
    };
    addEventListener('pointerdown', sai);
    addEventListener('keydown', sai);
    return () => {
      removeEventListener('pointerdown', sai);
      removeEventListener('keydown', sai);
    };
  }, [menu]);
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(),
        q = usar.getState();
      if ((e.ctrlKey || e.metaKey) && k === 's') {
        e.preventDefault();
        salvarProjeto(q.p);
        return;
      }
      if ((e.target as HTMLElement).closest?.('input:not([type=checkbox]),select,textarea')) return;
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z') {
          e.preventDefault();
          e.shiftKey ? q.refazer() : q.desfazer();
        } else if (k === 'y') {
          e.preventDefault();
          q.refazer();
        } else if (k === 'k') {
          e.preventDefault();
          setAcha(true);
        } else if (k === 'd') {
          e.preventDefault();
          duplicarObjeto();
        }
        return;
      }
      if (e.altKey) return;
      if (k === '/') {
        e.preventDefault();
        setAcha(true);
        return;
      }
      const f = (Object.keys(TECLAS) as Ferramenta[]).find((i) => TECLAS[i] === k);
      if (f) {
        setBusca('');
        q.por(usarFerramenta(f));
      } else if (k === 'g') {
        if (q.ferramenta === 'porta') virarPorta();
        else if (q.ferramenta === 'escada') {
          if (q.degraus.caracol && !q.escada)
            q.por({ degraus: { ...q.degraus, caracol: q.degraus.caracol === 1 ? -1 : 1 } });
        } else girarObjeto(e.shiftKey ? 15 : 90);
      } else if (k === 'delete' || k === 'backspace') removerObjeto();
      else if (k === 'pageup') {
        e.preventDefault();
        q.por({ andar: Math.min(q.andar + 1, q.p.andares.length - 1) });
      } else if (k === 'pagedown') {
        e.preventDefault();
        q.por({ andar: Math.max(q.andar - 1, 0) });
      }
    };
    addEventListener('keydown', t);
    return () => removeEventListener('keydown', t);
  }, []);
  useEffect(() => {
    const sobre = (e: DragEvent) => {
        if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
      },
      solta = (e: DragEvent) => {
        const fs = [...(e.dataTransfer?.files ?? [])];
        if (!fs.length) return;
        e.preventDefault();
        const pecas = fs.filter((f) => /\.glb$|\.conjunto\.json$/i.test(f.name));
        pecas.length
          ? trazer(pecas)
          : usar.getState().por({ aviso: 'Solte arquivos .glb para importar peças.' });
      };
    addEventListener('dragover', sobre);
    addEventListener('drop', solta);
    return () => {
      removeEventListener('dragover', sobre);
      removeEventListener('drop', solta);
    };
  }, []);
  useEffect(() => {
    if (!s.aviso) return;
    const t = setTimeout(() => usar.getState().por({ aviso: null }), 6000);
    return () => clearTimeout(t);
  }, [s.aviso]);
  const fazer = async (nome: string, f: () => Promise<void>) => {
    setOcupado(nome);
    await new Promise((r) => setTimeout(r, 30));
    try {
      await f();
    } catch (e) {
      s.por({ aviso: e instanceof Error ? e.message : String(e) });
    } finally {
      setOcupado('');
    }
  };
  const abrir = async (f?: File) => {
    if (!f) return;
    s.por({ carregando: 'Abrindo o mapa…' });
    await quadro();
    try {
      const d = JSON.parse(await f.text()),
        q = validar(d);
      await receber(d.pecas);
      s.abrir(q);
      enquadrar();
    } catch (e) {
      s.por({
        carregando: null,
        aviso: e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : (e as Error).message,
      });
    }
  };
  const jogar = () => {
    const w = window.open('./mesa.html?trazer');
    guardarItem('mesa:nova', { nome: p.nome, dados: JSON.stringify(p) }).catch(() =>
      s.por({ aviso: 'O navegador não conseguiu passar o mapa. Salve o arquivo e abra na mesa.' }),
    );
    if (!w) s.por({ aviso: 'O navegador bloqueou a nova aba. Permita e tente de novo.' });
  };
  const externa = () => {
    const l = limites(p.andares);
    if (!l) {
      s.por({ aviso: 'Desenhe alguma coisa antes de capturar o prédio por fora.' });
      return;
    }
    s.mudar((q) => ({
      ...q,
      capturas: [
        ...q.capturas,
        {
          id: novoId(),
          nome: 'Vista de fora',
          andar: 'externo',
          x: l.x - 6,
          y: l.y - 6,
          w: l.w + 12,
          h: l.h + 12,
          pxPorQuadrado: 140,
          grade: false,
          sombraOcultos: true,
        },
      ],
    }));
  };

  const aplicar = (o: Opcao) => {
    setFechado('');
    s.por({ ...usarFerramenta(o.id), ...o.mais?.(usar.getState()) });
  };
  /** Abre um tipo como ele foi usado por último: a mesma ferramenta ou a mesma peça. */
  const abrirTipo = (c: Cat, t: Tipo) => {
    setBusca('');
    const antes = usada.current[`${c.nome}/${t.nome}`];
    if (t.opcoes) return aplicar(t.opcoes.find((o) => o.nome === antes) ?? t.opcoes[0]);
    const l = pecasPorTipo(s).get(`${c.nome}/${t.nome}`) ?? [],
      q = l.find(([k]) => k === antes) ?? l[0];
    if (q) {
      setFechado('');
      s.por({ ...usarFerramenta(q[1].grupo), pecas: { ...s.pecas, [q[1].grupo]: q[0] } });
    }
  };
  const comPecas = cat && pecasPorTipo(s),
    tipos =
      cat?.tipos.filter((t) => t.opcoes || t === tipo || comPecas!.has(`${cat.nome}/${t.nome}`)) ??
      [];
  const abre = (q: 'novo' | 'andar') => {
      setFechado('');
      setPainel(painel === q ? null : q);
    },
    vai =
      (t: Ferramenta, mais = {}) =>
      () => {
        setFechado('');
        s.por({ ...usarFerramenta(t), ...mais });
      };
  /** Tudo que a busca encontra: ferramentas, modelos, ajustes e peças. */
  const achados = (): Achado[] => {
    const m = miniaturas(),
      vao = (t: 'porta' | 'janela' | 'baixa', n: string): Achado[] =>
        VAOS[t].map(([v, k]) => ({
          nome: `${n}${k.toLowerCase()}`.replace(/^./, (c) => c.toUpperCase()),
          onde: t === 'baixa' ? 'Construção › Cercas e muretas' : 'Construção › Portas e janelas',
          icone: t,
          tambem: t === 'baixa' ? 'parede baixa muro varanda guarda-corpo cerca' : t,
          fazer: vai(t, { vao: { ...s.vao, [t]: { tipo: v } } }),
        }));
    const a = (
      nome: string,
      onde: string,
      icone: NomeIcone,
      tambem: string,
      fazer: () => void,
    ): Achado => ({ nome, onde, icone, tambem, fazer });
    return [
      ...ACOES.map((o) => ({
        nome: o.nome,
        onde: 'Ação',
        icone: o.icone,
        tambem: o.dica,
        fazer: vai(o.id),
      })),
      ...CATEGORIAS.flatMap((c) =>
        c.tipos.flatMap((t) =>
          (t.opcoes ?? [])
            .filter((o) => o.id !== 'baixa')
            .map((o) => ({
              nome: o.nome,
              onde: `${c.nome} › ${t.nome}`,
              icone: o.icone,
              tambem: o.dica,
              fazer: () => {
                setBusca('');
                aplicar(o);
              },
            })),
        ),
      ),
      ...vao('porta', 'Porta '),
      ...vao('janela', 'Janela '),
      ...vao('baixa', ''),
      a(
        'Chuva e névoa',
        'Ambiente › Vida e clima',
        'rio',
        'efeitos tempestade molhado poça tempo neblina bruma',
        vai('clima'),
      ),
      a(
        'Pássaros, peixes, vagalumes, nuvens, neve e folhas',
        'Ambiente › Vida e clima',
        'arvore',
        'animais trovão raio nevando outono vento efeitos',
        vai('clima'),
      ),
      a(
        'Ilha no céu ou fundo do mar',
        'Ambiente › Onde fica',
        'globo',
        'flutuante voadora nuvens submerso embaixo da água subaquático',
        vai('onde'),
      ),
      a(
        'Filtros de cor',
        'Ambiente › Filtro da imagem',
        'mapa',
        'efeitos granulado vinheta bordas sépia preto branco pergaminho mapa antigo quente frio sombrio',
        vai('cor'),
      ),
      a(
        'Cores do cenário: outono, neve, lava…',
        'Ambiente › Cores',
        'cor',
        'paleta tema deserto pântano encantada árvores água brilho lago brilhante pintar tudo',
        vai('paleta'),
      ),
      a(
        'Sol, lua e sombras',
        'Ambiente › Luz',
        'luz',
        'sombra claridade escuro força direção altura',
        vai('luz'),
      ),
      a(
        'Dia, entardecer ou noite',
        'Ambiente › Hora do dia',
        'lua',
        'hora período escuro',
        vai('hora'),
      ),
      a('Novo andar', 'Andares', 'mais', 'criar piso copiar pavimento', () => {
        setFechado('');
        setPainel('novo');
      }),
      a('Nome e altura do andar', 'Andares', 'lapis', 'editar remover pavimento', () => {
        setFechado('');
        setPainel('andar');
      }),
      a(
        'Espalhar árvores em uma área',
        'Natureza › Árvores',
        'arvore',
        'floresta florestar mata densidade bosque',
        vai('jardim', { modo: 'area', pecas: { ...s.pecas, jardim: padrao(estilo).jardim } }),
      ),
      a(
        'Cerca viva em linha',
        'Natureza › Plantas',
        'arvore',
        'sebe fileira conectada arbustos',
        vai('jardim', {
          modo: 'linha',
          pecas: {
            ...s.pecas,
            jardim:
              estilo === 'realista' && 'glb:Realista/sebe.glb' in CATALOGO
                ? 'glb:Realista/sebe.glb'
                : 'arbusto',
          },
        }),
      ),
      a(
        'Copas transparentes',
        'Natureza › Árvores',
        'arvore',
        'ver embaixo das árvores opacidade',
        vai('jardim', { pecas: { ...s.pecas, jardim: padrao(estilo).jardim } }),
      ),
      a(
        'Colunas e estacas embaixo da construção',
        'Natureza › Relevo',
        'coluna',
        'sustentação pilar fundação palafita morro',
        vai('relevo'),
      ),
      a('Linhas de altura', 'Natureza › Relevo', 'relevo', 'curvas de nível', vai('relevo')),
      a(
        'Grama, neve, areia em volta',
        'Natureza › Chão',
        'relevo',
        'terreno material grama alta',
        vai('chao'),
      ),
      a('Tom do chão', 'Natureza › Chão', 'cor', 'cor tonalidade grama terra pintar', vai('chao')),
      a(
        'Tom do piso e das paredes',
        'Construção › Cômodos',
        'cor',
        'cor tonalidade pedra madeira pintar',
        vai('retangulo'),
      ),
      a(
        'Tom de portas e janelas',
        'Construção › Portas e janelas',
        'cor',
        'cor tonalidade madeira moldura pintar',
        vai('porta'),
      ),
      a(
        'Tom das telhas',
        'Construção › Telhado',
        'cor',
        'cor tonalidade telhado pintar',
        vai('telhado'),
      ),
      a(
        'Exportar para Roll20, Owlbear ou PNG',
        'Exportar',
        'mapa',
        'uvtt imagem foto salvar grade captura',
        vai('captura'),
      ),
      a('Estilo realista ou estilizado', 'Menu', 'menu', 'converter aparência', () =>
        setMenu(true),
      ),
      a('Voltar o giro da câmera', 'Câmera', 'norte', 'norte resetar rotação ângulo', voltarGiro),
      a('Câmera livre', 'Vista', 'dupla', 'girar ângulo inclinar 3d órbita rotação', () =>
        mudarVista('livre'),
      ),
      a('Planta e vista ao mesmo tempo', 'Vista', 'dupla', 'lado a lado dividir', alternarDupla),
      ...Object.entries(CATALOGO)
        .filter(([, d]) => !d.ausente && (s.todos || !d.estilo || d.estilo === estilo))
        .map(([t, d]) => ({
          nome: d.nome,
          onde: `${lugar(d).cat} › ${lugar(d).tipo}`,
          icone: 'movel' as const,
          tambem: d.conjunto,
          img: m.get(t)?.url,
          fazer: vai(d.grupo, { pecas: { ...s.pecas, [d.grupo]: t } }),
        })),
    ];
  };
  const comMenu = (g: () => void) => () => {
    setMenu(false);
    g();
  };
  const doTelhado = (
    <section key="tel">
      <h2>Telhado do prédio</h2>
      <Formato c={coberturaDe(p)} mudar={(cobertura) => s.mudar((q) => ({ ...q, cobertura }))} />
      <Amostras
        rotulo="Telhas"
        prefixo="telhado"
        itens={materiais('telhado', estilo, s.todos, telhadoDe(p))}
        valor={telhadoDe(p)}
        mudar={(v) => s.mudar((q) => ({ ...q, telhado: v, tomTelhado: undefined }))}
      />
      <Tons
        rotulo="Tom das telhas"
        tons={tonsDe('telhado', telhadoDe(p))}
        valor={p.tomTelhado}
        mudar={(v) => s.mudar((q) => ({ ...q, tomTelhado: v }), 'tomTelhado')}
      />
      {p.ambientes.length > 0 && (
        <>
          <h3>De um cômodo</h3>
          <label className="campo">
            <span>Cômodo</span>
            <select
              aria-label="Cômodo"
              value={amb?.id ?? ''}
              onChange={(e) => s.por({ ambiente: e.target.value || null })}
            >
              <option value="">Escolha ou clique nele</option>
              {p.ambientes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </label>
          {amb && <TelhadoDoComodo amb={amb} />}
        </>
      )}
      <div className="linha">
        <button
          onClick={() => {
            const l = chaminesQueFaltam(s.p);
            if (l.length) s.mudar((q) => ({ ...q, noTelhado: [...(q.noTelhado ?? []), ...l] }));
            else s.por({ aviso: 'Não há lareira nem fogão sem chaminé.' });
          }}
        >
          Pôr chaminés sobre lareiras e fogões
        </button>
      </div>
    </section>
  );
  const conteudo =
    painel === 'novo' ? (
      <section>
        <h2>Novo andar</h2>
        <Numero
          rotulo="Altura"
          valor={alturaNova ?? an.altura}
          min={2}
          max={30}
          passo={UNIDADE}
          un="m"
          mudar={setAlturaNova}
        />
        <p className="nota">
          {unidades(alturaNova ?? an.altura)} Ele entra logo acima de {an.nome}.
        </p>
        <div className="linha">
          <button
            onClick={() => {
              criarAndar(false, alturaNova);
              setPainel(null);
            }}
          >
            Andar vazio acima
          </button>
          <button
            title={`Repete o piso e as paredes de ${an.nome}`}
            onClick={() => {
              criarAndar(true, alturaNova);
              setPainel(null);
            }}
          >
            Copiar para cima
          </button>
        </div>
      </section>
    ) : painel === 'andar' ? (
      [
        <section key="an">
          <h2>Editar {an.nome}</h2>
          <label className="campo">
            <span>Nome</span>
            <input
              value={an.nome}
              onChange={(e) =>
                s.mudar(
                  noAndar(s.andar, (a) => ({ ...a, nome: e.target.value })),
                  'andar' + an.id,
                )
              }
            />
          </label>
          <Numero
            rotulo="Altura"
            valor={an.altura}
            min={2}
            max={30}
            passo={UNIDADE}
            un="m"
            mudar={(v) => s.mudar(noAndar(s.andar, (a) => ({ ...a, altura: v })))}
          />
          <p className="nota">
            {unidades(an.altura)} Um cômodo pode ter altura própria: selecione o piso dele e abra
            “Geral”.
          </p>
          {p.andares.length > 1 && (
            <button className="fraco" onClick={() => removerAndar(s.andar)}>
              Remover {an.nome}
            </button>
          )}
        </section>,
        !s.andar && an.relevo ? <Sustentacao key="su" /> : null,
      ]
    ) : (
      [
        f === 'porta' || f === 'janela' ? <ModeloDoVao key="vao" f={f} /> : null,
        f === 'baixa' ? <CercaOuMureta key="bx" /> : null,
        f === 'nivel' ? <AlturaDoPiso key="ni" /> : null,
        f === 'muralha' ? <DaMuralha key="mu" /> : null,
        f === 'caverna' ? <DaCaverna key="ca" /> : null,
        f === 'escada' || (f === 'selecionar' && s.escada && !s.objeto && edita) ? (
          <Degraus key="es" />
        ) : null,
        f === 'relevo' ? <Relevo key="re" /> : null,
        f === 'relevo' && p.andares[0].relevo ? <Sustentacao key="su" /> : null,
        f === 'caminho' || (f === 'selecionar' && s.caminho && !s.objeto && edita) ? (
          <Trilha key="tr" />
        ) : null,
        f === 'chao' && p.terreno !== 'vazio' ? (
          <section key="te">
            <h2>Chão em volta</h2>
            {
              <Tons
                rotulo="Tom do chão"
                tons={tonsDe('terreno', p.terreno)}
                valor={p.tomTerreno}
                mudar={(v) => s.mudar((q) => ({ ...q, tomTerreno: v }), 'tomTerreno')}
              />
            }
            {temGrama(p) && <Efeito n="Altura da grama" k="grama" />}
          </section>
        ) : null,
        tipo?.nome === 'Árvores' ? (
          <section key="ja">
            <h2>Árvores</h2>
            <label className="campo">
              <span>Copas das árvores</span>
              <input
                type="range"
                aria-label="Copas das árvores"
                min={0}
                max={100}
                step={5}
                value={Math.round((p.copas ?? 1) * 100)}
                onChange={(e) =>
                  s.mudar(
                    (q) => ({
                      ...q,
                      copas: +e.target.value === 100 ? undefined : +e.target.value / 100,
                    }),
                    'copas',
                  )
                }
              />
              <output>{Math.round((p.copas ?? 1) * 100)}%</output>
            </label>
            <p className="nota">Vale para as vistas e os mapas de um andar.</p>
          </section>
        ) : null,
        grupo && (painel === 'peca' || importada(s.pecas[grupo])?.propria) ? (
          <AjustesPeca key={'aj' + s.pecas[grupo]} tipo={s.pecas[grupo]} />
        ) : null,
        f === 'selecionar' && s.objeto && edita && painel === 'objeto' ? (
          <Selecionado key="se" />
        ) : null,
        desenhando ||
        (f === 'selecionar' &&
          amb &&
          !s.objeto &&
          !s.escada &&
          !s.caminho &&
          (edita || s.deFora)) ? (
          <Ambientes key="amb" mostra="tudo" />
        ) : f === 'parede' || f === 'livre' || (amb && (f === 'muralha' || f === 'caverna')) ? (
          <Ambientes key="amb" mostra="paredes" />
        ) : f === 'baixa' ? (
          <Ambientes key="amb" mostra="paredes" />
        ) : null,
        tipo?.nome === 'Telhado' ? doTelhado : null,
        f === 'captura' ? (
          <section key="cap">
            <h2>Mapas para exportar</h2>
            {p.capturas.map((c) => (
              <Cap key={c.id} c={c} ocupado={!!ocupado} fazer={fazer} />
            ))}
            {!p.capturas.length && (
              <p className="nota">
                Nenhuma área marcada ainda. Arraste uma no mapa, ou use “Prédio por fora”.
              </p>
            )}
            {p.capturas.length > 1 && (
              <button
                className="forte cheio"
                disabled={!!ocupado}
                onClick={() =>
                  fazer('Exportando todas as capturas…', async () => {
                    await baixarVarios(async () => {
                      for (const c of usar.getState().p.capturas) {
                        await exportarPng(motor!, p, c);
                        await new Promise((r) => setTimeout(r, 250));
                      }
                    });
                  })
                }
              >
                Exportar todas em PNG
              </button>
            )}
          </section>
        ) : null,
        !s.isolar || s.livre ? <VistaDoPredio key="vi" ocupado={!!ocupado} fazer={fazer} /> : null,
      ].filter((q) => q !== null)
    );
  const chavePainel = [
      painel,
      f,
      s.objeto,
      s.escada,
      s.caminho,
      s.ambiente,
      s.escolha,
      vista,
    ].join(),
    aberto = (!Array.isArray(conteudo) || conteudo.length > 0) && fechado !== chavePainel;

  return (
    <div className="app">
      <h1 className="oculto">Construtor de mapas</h1>
      <Tela />
      {s.carregando ? (
        <Carregando texto={s.carregando} />
      ) : (
        chegando() && (
          <p className="chegando" role="status">
            Carregando peças…
          </p>
        )
      )}
      <header>
        <div className="lado" ref={menuRef}>
          <div className="placa">
            <button
              className="ic"
              aria-label="Menu do projeto"
              title="Menu do projeto"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icone n="menu" />
            </button>
            <input
              className="nome"
              aria-label="Nome do projeto"
              value={p.nome}
              onChange={(e) => s.mudar((q) => ({ ...q, nome: e.target.value }), 'nome')}
            />
            <button
              className="lembra"
              aria-label="Buscar no editor"
              aria-keyshortcuts="Control+K"
              title="Buscar ferramentas, peças e ajustes (Ctrl+K)"
              aria-expanded={acha}
              onClick={() => setAcha(true)}
            >
              <Icone n="busca" t={18} />
              <span>Buscar</span>
              <kbd>Ctrl K</kbd>
            </button>
          </div>
          {menu && (
            <div className="placa menu">
              <div className="acoes">
                <button
                  onClick={comMenu(() => {
                    s.abrir(novoProjeto());
                    enquadrar();
                  })}
                >
                  Novo
                </button>
                <button
                  onClick={comMenu(async () => {
                    s.por({ carregando: 'Abrindo o exemplo…' });
                    await quadro();
                    s.abrir(exemplo());
                    enquadrar();
                  })}
                >
                  Exemplo
                </button>
                <button onClick={comMenu(() => arquivo.current?.click())}>Abrir</button>
                <button title="Ctrl+S" onClick={comMenu(() => salvarProjeto(p))}>
                  Salvar arquivo
                </button>
                <button
                  title="Abre esta construção na mesa de jogo, com fichas e névoa"
                  onClick={comMenu(jogar)}
                >
                  Jogar nesta construção
                </button>
                <a className="botao" href="./index.html">
                  Menu inicial
                </a>
              </div>
              <EstiloDoMapa />
              <section>
                <h2>Outros mapas</h2>
                <p className="nota">
                  <a href="./cidade.html">Editor de cidades</a>: bairros, ruas, muralhas e
                  movimento.
                  <br />
                  <a href="./regiao.html">Editor de regiões</a>: relevo, climas, rios, estradas e
                  lugares.
                  <br />
                  <a href="./mundo.html">Editor de mundo</a>: continentes, países e mares.
                  <br />
                  <a href="./mesa.html">Mesa de jogo</a>: fichas, portas e névoa nas suas
                  construções.
                </p>
              </section>
              <section>
                <h2>Mouse e teclado</h2>
                <p className="nota">
                  Botão direito move. Roda aproxima. Shift + botão direito gira as vistas. Na vista
                  Livre é o contrário: o botão direito gira e muda o ângulo, e com Shift move.
                  Ctrl+K busca ferramentas e peças. PageUp e PageDown trocam de andar. Ctrl+Z
                  desfaz.
                </p>
              </section>
              <section>
                <h2>Sobre</h2>
                <p className="nota">
                  Código aberto, licença MIT:{' '}
                  <a
                    href="https://github.com/joaopedrov0/construtor_mapas"
                    target="_blank"
                    rel="noreferrer"
                  >
                    ver no GitHub
                  </a>
                  . Modelos e texturas CC0 da{' '}
                  <a href="https://polyhaven.com" target="_blank" rel="noreferrer">
                    Poly Haven
                  </a>{' '}
                  e do{' '}
                  <a href="https://kaylousberg.com" target="_blank" rel="noreferrer">
                    KayKit, de Kay Lousberg
                  </a>
                  .
                </p>
              </section>
            </div>
          )}
        </div>
        <input
          ref={arquivo}
          type="file"
          accept=".json"
          hidden
          onChange={(e) => {
            abrir(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="placa" role="group" aria-label="Vista">
          {VISTAS.map(([v, n, t]) => (
            <button
              key={v}
              title={t}
              aria-pressed={vista === v || (v === 'planta' && s.dupla)}
              onClick={() => mudarVista(v)}
            >
              {n}
            </button>
          ))}
          <i className="risco" />
          <button
            aria-pressed={s.dupla}
            title="Planta e outra vista ao mesmo tempo"
            onClick={alternarDupla}
          >
            <Icone n="dupla" t={18} />
            Lado a lado
          </button>
        </div>
        <div className="lado fim">
          <div className="placa">
            <button
              className="ic"
              aria-label="Desfazer"
              title="Desfazer (Ctrl+Z)"
              onClick={s.desfazer}
              disabled={!s.antes.length}
            >
              <Icone n="desf" />
            </button>
            <button
              className="ic"
              aria-label="Refazer"
              title="Refazer (Ctrl+Y)"
              onClick={s.refazer}
              disabled={!s.depois.length}
            >
              <Icone n="refa" />
            </button>
            <i className="risco" />
            <button
              title={
                s.pendente
                  ? 'Há mudanças guardadas só neste navegador. Baixe o arquivo para não perder o mapa (Ctrl+S)'
                  : 'Baixa o projeto em um arquivo (Ctrl+S)'
              }
              onClick={() => salvarProjeto(p)}
            >
              Salvar{s.pendente && <i className="pendente" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <Chegada
        chave="envio"
        oque="construção da região"
        atual={p.nome}
        pendente={s.pendente}
        salvar={() => salvarProjeto(p)}
        abrir={(e) => abrir(new File([e.dados], `${e.nome}.json`))}
      />
      {acha && <Achar itens={achados()} fechar={() => setAcha(false)} />}
      <div className="trilho">
        <div className="placa coluna" role="group" aria-label="Andares">
          {p.andares
            .map((a, i) => (
              <button
                key={a.id}
                className="ic"
                aria-label={a.nome}
                title={`${a.nome} · ${a.altura.toLocaleString('pt-BR')} m`}
                aria-pressed={i === s.andar}
                onClick={() => s.por({ andar: i })}
              >
                {i ? `${i}º` : 'T'}
              </button>
            ))
            .reverse()}
          <i className="risco deitado" />
          <button
            className="ic"
            aria-label="Novo andar"
            title="Novo andar"
            aria-pressed={painel === 'novo'}
            onClick={() => abre('novo')}
          >
            <Icone n="mais" />
          </button>
          <button
            className="ic"
            aria-label="Editar andar"
            title={`Nome e altura de ${an.nome}`}
            aria-pressed={painel === 'andar'}
            onClick={() => abre('andar')}
          >
            <Icone n="lapis" />
          </button>
        </div>
        <div className="placa coluna" role="group" aria-label="Câmera">
          <button className="ic" aria-label="Enquadrar" title="Enquadrar tudo" onClick={enquadrar}>
            <Icone n="enq" />
          </button>
          <button
            className="ic"
            aria-label="Girar para a esquerda"
            title="Girar para a esquerda"
            onClick={() => girarVistas(-Math.PI / 4 / 0.008)}
          >
            <Icone n="giraE" />
          </button>
          <button
            className="ic"
            aria-label="Girar para a direita"
            title="Girar para a direita"
            onClick={() => girarVistas(Math.PI / 4 / 0.008)}
          >
            <Icone n="gira" />
          </button>
          {s.livre && (
            <>
              <button
                className="ic"
                aria-label="Ver mais de cima"
                title="Ver mais de cima"
                onClick={() => inclinarVistas(-8)}
              >
                <Icone n="deCima" />
              </button>
              <button
                className="ic"
                aria-label="Ver mais de lado"
                title="Ver mais de lado"
                onClick={() => inclinarVistas(8)}
              >
                <Icone n="deLado" />
              </button>
            </>
          )}
          <button
            className="ic"
            aria-label="Voltar o giro"
            title="Voltar o giro e o ângulo ao normal. A seta aponta para o norte"
            disabled={!s.rumo && s.queda === 42}
            onClick={voltarGiro}
          >
            <span
              className="bussola"
              style={{ transform: `rotate(${s.rumo + (s.inclinada ? 36 : 0)}deg)` }}
            >
              <Icone n="norte" />
            </span>
          </button>
        </div>
      </div>
      {aberto && (
        <aside className="placa" aria-label="Ajustes">
          <button
            className="ic fecha"
            aria-label="Fechar ajustes"
            title="Fechar"
            onClick={() => {
              if (painel) setPainel(null);
              else setFechado(chavePainel);
            }}
          >
            <Icone n="fecha" t={16} />
          </button>
          {conteudo}
        </aside>
      )}
      <Balao
        painel={chavePainel + aberto}
        abrir={() => {
          setFechado('');
          setPainel(painel === 'objeto' ? null : 'objeto');
        }}
      />
      {(s.aviso || ocupado) && (
        <p className="placa aviso" role="status">
          {ocupado || s.aviso}
        </p>
      )}
      <footer>
        {f === 'apagar' && (
          <div className="placa bandeja curta">
            <p className="dica">{opcao!.dica}</p>
          </div>
        )}
        {cat && tipo && (
          <div
            className={recolhida ? 'placa bandeja curta' : 'placa bandeja'}
            role="region"
            aria-label={cat.nome}
          >
            <div className="regra">
              <b>{cat.nome}</b>
              <span>
                {recolhida
                  ? [
                      tipos.length > 1 && tipo.nome,
                      grupo
                        ? CATALOGO[s.pecas[grupo]]?.nome
                        : opcao?.nome !== tipo.nome && opcao?.nome,
                    ]
                      .filter(Boolean)
                      .join(' › ')
                  : cat.regra}
              </span>
              <button
                className="ic"
                aria-label={recolhida ? 'Abrir bandeja' : 'Recolher bandeja'}
                title={recolhida ? 'Mostrar as opções' : 'Recolher, para ver mais do mapa'}
                aria-expanded={!recolhida}
                onClick={() => setRecolhida(!recolhida)}
              >
                <Icone n={recolhida ? 'abre' : 'desce'} t={18} />
              </button>
            </div>
            {!recolhida && (
              <>
                {tipos.length > 1 && (
                  <div className="tipos" role="group" aria-label="Tipos">
                    {tipos.map((t) => (
                      <button
                        key={t.nome}
                        aria-pressed={t === tipo && !busca.trim()}
                        onClick={() => abrirTipo(cat, t)}
                      >
                        {t.nome}
                      </button>
                    ))}
                  </div>
                )}
                {grupo ? (
                  <Paleta
                    key={cat.nome}
                    cat={cat}
                    tipo={tipo}
                    busca={busca}
                    setBusca={setBusca}
                    ajustar={() => {
                      setFechado('');
                      setPainel(painel === 'peca' ? null : 'peca');
                    }}
                  />
                ) : f === 'chao' ? (
                  <Chao />
                ) : f === 'hora' ||
                  f === 'luz' ||
                  f === 'clima' ||
                  f === 'cor' ||
                  f === 'paleta' ||
                  f === 'onde' ? (
                  <DaCena f={f} />
                ) : (
                  <>
                    <div className="fila">
                      {tipo.opcoes!.map((o) => {
                        const on = o.id === f && (!o.ativo || o.ativo(s)),
                          t = TECLAS[o.id];
                        return (
                          <button key={o.nome} aria-pressed={on} onClick={() => aplicar(o)}>
                            <Icone n={o.icone} t={26} />
                            <span>{o.nome}</span>
                            {t && (!o.ativo || o.ativo(s)) && <kbd>{t.toUpperCase()}</kbd>}
                          </button>
                        );
                      })}
                      {f === 'captura' && (
                        <button onClick={externa}>
                          <Icone n="telhado" t={26} />
                          <span>Prédio por fora</span>
                        </button>
                      )}
                    </div>
                    <p className="dica">
                      {opcao!.dica}
                      {desenhando && (
                        <b>{amb ? `Ampliando: ${amb.nome}` : 'Vai criar um ambiente novo'}</b>
                      )}
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        )}
        <nav className="placa" aria-label="Ferramentas">
          {ACOES.map((o) => (
            <button
              key={o.id}
              aria-pressed={f === o.id}
              title={`${o.nome} (${TECLAS[o.id]!.toUpperCase()})`}
              onClick={() => s.por(usarFerramenta(o.id))}
            >
              <Icone n={o.icone} t={22} />
              <span>{o.nome}</span>
            </button>
          ))}
          <i className="risco" />
          {CATEGORIAS.map((c) => (
            <button
              key={c.nome}
              aria-pressed={c === cat}
              title={c.regra}
              onClick={() => {
                setRecolhida(false);
                if (c !== cat)
                  abrirTipo(c, c.tipos.find((t) => t.nome === usada.current[c.nome]) ?? c.tipos[0]);
                else if (!recolhida) s.por(usarFerramenta('selecionar'));
              }}
            >
              <Icone n={c.icone} t={22} />
              <span>{c.nome}</span>
            </button>
          ))}
        </nav>
      </footer>
    </div>
  );
}

function Cap({
  c,
  ocupado,
  fazer,
}: {
  c: Captura;
  ocupado: boolean;
  fazer: (n: string, f: () => Promise<void>) => void;
}) {
  const s = usar(),
    muda = (d: Partial<Captura>, tag?: string) => s.mudar(mudaCaptura(c.id, d), tag),
    onde =
      c.andar === 'externo' ? 'Prédio inteiro' : s.p.andares.find((a) => a.id === c.andar)?.nome;
  return (
    <details className="cap">
      <summary>
        <b>{c.nome}</b>
        <small>
          {onde} · {c.w} × {c.h}
        </small>
      </summary>
      <label className="campo">
        <span>Nome</span>
        <input value={c.nome} onChange={(e) => muda({ nome: e.target.value }, 'cap' + c.id)} />
      </label>
      <div className="dupla">
        <Numero rotulo="Coluna" valor={c.x} min={-500} max={500} mudar={(x) => muda({ x })} />
        <Numero rotulo="Linha" valor={c.y} min={-500} max={500} mudar={(y) => muda({ y })} />
        <Numero rotulo="Largura" valor={c.w} min={1} max={200} mudar={(w) => muda({ w })} />
        <Numero rotulo="Altura" valor={c.h} min={1} max={200} mudar={(h) => muda({ h })} />
      </div>
      <Numero
        rotulo="Pixels por quadrado"
        valor={c.pxPorQuadrado}
        min={20}
        max={400}
        mudar={(v) => muda({ pxPorQuadrado: v })}
      />
      <label className="marca">
        <input
          type="checkbox"
          checked={c.grade}
          onChange={(e) => muda({ grade: e.target.checked })}
        />
        Desenhar a grade no PNG
      </label>
      {c.andar !== 'externo' && (
        <label className="marca">
          <input
            type="checkbox"
            checked={c.sombraOcultos}
            onChange={(e) => muda({ sombraOcultos: e.target.checked })}
          />
          Andares de cima fazem sombra no terreno
        </label>
      )}
      <label className="campo">
        <span>Hora do dia</span>
        <select
          value={c.periodo ?? ''}
          onChange={(e) => muda({ periodo: (e.target.value || undefined) as Periodo | undefined })}
        >
          <option value="">Igual à tela</option>
          {PERIODOS.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="marca">
        <input
          type="checkbox"
          checked={!!c.luzNoUvtt}
          onChange={(e) => muda({ luzNoUvtt: e.target.checked })}
        />
        Pintar a luz também na imagem do .uvtt
      </label>
      <p className="nota">
        Imagem de {c.w * c.pxPorQuadrado} × {c.h * c.pxPorQuadrado} px
      </p>
      <div className="linha">
        <button
          className="forte"
          disabled={ocupado}
          onClick={() => fazer('Gerando a imagem…', () => exportarPng(motor!, s.p, c))}
        >
          PNG
        </button>
        <button
          className="forte"
          disabled={ocupado}
          title="Imagem com paredes, portas e janelas, para Roll20, Owlbear e outras mesas"
          onClick={() => fazer('Gerando o .uvtt…', () => exportarUvtt(motor!, s.p, c))}
        >
          UVTT
        </button>
        <button
          className="fraco"
          onClick={() =>
            s.mudar((q) => ({ ...q, capturas: q.capturas.filter((k) => k.id !== c.id) }))
          }
        >
          Remover
        </button>
      </div>
    </details>
  );
}
