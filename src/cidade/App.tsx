import { useEffect, useMemo, useState } from 'react';
import { Encaixe } from '../encaixe';
import { Icone, type NomeIcone } from '../icones';
import { Barra, Chegada, num, PainelCores, PainelTons, PainelVida, Partes } from '../partes';
import { comprimento } from '../regiao/modelo';
import type { Operacao } from './chao';
import {
  abrirArquivo,
  concluirVia,
  EXEMPLO,
  mudarOnde,
  fixarVielas,
  muda,
  nomeArquivo,
  novoBairro,
  porHora,
  salvar,
  sortear,
  tirar,
  tirarBairro,
  usar,
  vazia,
  vista,
  type Ferramenta,
} from './estado';
import type { Agua } from './gerador';
import type { Estrago } from './danos';
import {
  ALTA_MAX,
  atividade,
  caminhada,
  COR_BAIRRO,
  LADOS,
  LARGURA,
  nivel,
  NOME_BAIRRO,
  nomeBairro,
  nomeMarco,
  periodo,
  PERIODOS,
  relogio,
  construido,
  ritmoDe,
  traco,
  type Bairro,
  type Filtro,
  type Tinta,
  type Telhas,
  type Marco,
  type Ritmo,
  type TipoBairro,
  type TipoMarco,
  type TipoVia,
  type Via,
} from './modelo';
import { alturasDe } from './casario';
import {
  Ajustes,
  Avisos,
  Cabecalho,
  Giro,
  Rodape,
  usePainel,
  Vista,
  type Aba,
  type Painel,
  type Secao,
} from '../mapa/Moldura';
import {
  Arvores,
  BotoesDeFoto,
  Escala,
  Fila,
  Marca,
  Paleta,
  PainelLinha,
  quadrada,
  Tamanho,
  Tracado,
  useFotos,
} from '../mapa/controles';
import { useTeclas } from '../mapa/teclas';
import { PainelNevoa } from '../mapa/PainelNevoa';
import { ForcaDaFumaca, PainelVulcao } from '../mapa/PainelVulcao';
import { Tela } from './Tela';

const TERRENO: [Operacao, string, NomeIcone, string][] = [
  ['terra', 'Terra', 'relevo', 'Faz surgir terra na água.'],
  ['agua', 'Água', 'onda', 'Mar, lago ou porto. Tira o que houver em cima.'],
  ['subir', 'Subir', 'abre', 'Ergue aos poucos enquanto o botão está apertado.'],
  ['descer', 'Descer', 'desce', 'Abaixa aos poucos enquanto o botão está apertado.'],
  ['nivelar', 'Aplainar', 'nivel', 'Nivela tudo na altura de onde você começou.'],
  ['suavizar', 'Suavizar', 'baixa', 'Arredonda ladeiras ásperas.'],
  ['mata', 'Mata', 'arvore', 'Força menor deixa as árvores mais espaçadas.'],
  ['lavoura', 'Lavouras', 'hex', 'Campos arados em volta da cidade.'],
  [
    'vulcanica',
    'Terra vulcânica',
    'relevo',
    'Basalto e cinza. A mata pintada por cima fica queimada.',
  ],
  [
    'lava',
    'Lava',
    'fogo',
    'Rios e poças de lava, que brilham à noite. Tira casas e matas. O vulcão inteiro está em Lugares.',
  ],
  ['campo', 'Campo', 'apagar', 'Tira mata, lavouras, terra vulcânica e lava.'],
];
const VIAS: [TipoVia, string, NomeIcone, string][] = [
  ['avenida', 'Avenida', 'estrada', 'Larga, calçada e com lampiões.'],
  ['rua', 'Rua', 'estrada', 'Calçada; nos bairros pobres, de terra.'],
  ['viela', 'Viela', 'livre', 'Estreita. As que faltarem aparecem sozinhas.'],
  ['estrada', 'Estrada', 'estrada', 'De terra, para fora da cidade.'],
  [
    'ponte',
    'Ponte',
    'ponte',
    'Liga dois pontos por cima de vales, ruas ou água, no chão ou no alto. Clique em outra ponte, mesmo alta, para juntar.',
  ],
  ['rio', 'Rio', 'rio', 'Cava o leito. As ruas que o cruzam ganham pontes.'],
  [
    'muralha',
    'Muralha',
    'castelo',
    'Ganha torres sozinha e um portão em cada rua que a cruza. Volte ao começo para fechar.',
  ],
];
const LUGARES: [string, [TipoMarco, string, NomeIcone][]][] = [
  [
    'Poder',
    [
      ['castelo', 'Castelo', 'castelo'],
      ['palacio', 'Palácio', 'coluna'],
      ['quartel', 'Quartel', 'bandeira'],
    ],
  ],
  [
    'Vida na cidade',
    [
      ['mercado', 'Mercado', 'telhado'],
      ['taverna', 'Taverna', 'telhado'],
      ['guilda', 'Guilda', 'bandeira'],
      ['ferreiro', 'Ferreiro', 'chamine'],
      ['casa', 'Casa ou loja', 'porta'],
      ['arena', 'Arena', 'enq'],
      ['doca', 'Doca', 'onda'],
      ['moinho', 'Moinho', 'norte'],
      ['fonte', 'Fonte', 'rio'],
    ],
  ],
  [
    'Fé e saber',
    [
      ['templo', 'Templo', 'coluna'],
      ['biblioteca', 'Biblioteca', 'coluna'],
      ['torre', 'Torre de magia', 'chamine'],
      ['cemiterio', 'Cemitério', 'baixa'],
    ],
  ],
  ['Natureza', [['vulcao', 'Vulcão', 'fogo']]],
  ['Só o nome', [['area', 'Nome de área', 'texto']]],
];
const NOME_MARCO = Object.fromEntries(
    LUGARES.flatMap(([, l]) => l.map(([t, n]) => [t, n])),
  ) as Record<TipoMarco, string>,
  NOME_VIA = Object.fromEntries(VIAS.map(([t, n]) => [t, n])) as Record<TipoVia, string>,
  TIPOS = Object.keys(NOME_BAIRRO) as TipoBairro[],
  ehBairro = (o: Operacao) => o === 'bairro' || o === 'semBairro';
const ESTRAGOS: [Estrago, string, NomeIcone, string][] = [
  ['ruina', 'Ruínas', 'castelo', 'Derruba telhados e paredes e espalha entulho.'],
  ['incendio', 'Incêndio', 'fogo', 'Casas, árvores e chão em chamas, com fumaça.'],
  ['ambos', 'Ataque', 'pico', 'Ruína e fogo ao mesmo tempo.'],
  ['refazer', 'Reconstruir', 'refa', 'Apaga o fogo e devolve o que caiu.'],
];
const Telhado = ({ v, mudar }: { v?: Telhas; mudar: (v?: Telhas) => void }) => (
  <label className="campo">
    <span>Telhados</span>
    <select value={v ?? ''} onChange={(e) => mudar((e.target.value as Telhas) || undefined)}>
      <option value="">Como na cidade</option>
      <option value="comum">Comuns</option>
      <option value="oriental">Orientais</option>
    </select>
  </label>
);
const DURA = ['0h às 6h', '6h às 12h', '12h às 18h', '18h às 24h'];

/** Movimento de um bairro ou lugar ao longo do dia, com uma anotação para cada período. */
function Movimento({
  q,
  mudar,
}: {
  q: Bairro | Marco;
  mudar: (d: { ritmo?: Ritmo; avisos?: string[] }, tag?: string) => void;
}) {
  const hora = usar((s) => s.r.hora),
    r = ritmoDe(q),
    p = periodo(hora),
    v = atividade(r, hora),
    barras = useMemo(() => Array.from({ length: 48 }, (_, i) => atividade(r, i / 2 + 0.25)), [r]);
  return (
    <section>
      <h2>Movimento</h2>
      <p className="agora">
        <b>
          {relogio(hora)}: {nivel(v).toLowerCase()}
        </b>
        {q.avisos?.[p] && <span>{q.avisos[p]}</span>}
      </p>
      <svg
        className="dia"
        viewBox="0 0 240 46"
        role="img"
        aria-label={`Movimento ao longo do dia: ${PERIODOS.map((n, i) => `${n.toLowerCase()} ${nivel(r[i]).toLowerCase()}`).join(', ')}`}
        onPointerDown={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          porHora(((e.clientX - b.left) / b.width) * 23.99);
        }}
      >
        {barras.map((b, i) => (
          <rect key={i} x={i * 5 + 0.5} width={4} y={42 - b * 40} height={b * 40 + 1.5} rx={1} />
        ))}
        <line x1={hora * 10} x2={hora * 10} y1={0} y2={44} />
      </svg>
      {PERIODOS.map((n, i) => (
        <div key={n} className={i === p ? 'periodo atual' : 'periodo'}>
          <Barra
            rotulo={n}
            valor={r[i]}
            min={0}
            max={1}
            passo={0.05}
            texto={nivel(r[i])}
            mudar={(x) => {
              const z = [...r] as Ritmo;
              z[i] = x;
              mudar({ ritmo: z }, 'ritmo' + i);
            }}
          />
          <input
            aria-label={`Anotação da ${n.toLowerCase()}`}
            placeholder={`O que acontece das ${DURA[i]}`}
            value={q.avisos?.[i] ?? ''}
            onChange={(e) => {
              const z = [0, 1, 2, 3].map((k) => q.avisos?.[k] ?? '');
              z[i] = e.target.value;
              mudar({ avisos: z }, 'aviso' + i);
            }}
          />
        </div>
      ))}
      {q.ritmo && (
        <div className="linha">
          <button onClick={() => mudar({ ritmo: undefined })}>Voltar ao movimento comum</button>
        </div>
      )}
    </section>
  );
}
const Notas = ({
  v,
  mudar,
  tirar,
}: {
  v?: string;
  mudar: (t: string) => void;
  tirar: () => void;
}) => (
  <section>
    <h2>Anotações</h2>
    <textarea
      className="notas"
      aria-label="Anotações"
      placeholder="Só aparecem aqui, não na imagem"
      value={v ?? ''}
      onChange={(e) => mudar(e.target.value)}
    />
    <div className="linha">
      <button onClick={tirar}>Remover</button>
    </div>
  </section>
);
/** Tamanho do lugar; no vulcão, que já é terreno, só a fumaça muda. */
const Medida = ({ m }: { m: Marco }) =>
  m.tipo === 'vulcao' ? (
    <ForcaDaFumaca
      v={m.fumaca}
      por={(fumaca) => {
        muda.marco(m.id, { fumaca }, 'fumaca');
      }}
    />
  ) : (
    <Barra
      rotulo="Tamanho"
      valor={m.tamanho ?? 1}
      min={0.6}
      max={m.tipo === 'area' ? 3 : 1.8}
      passo={0.1}
      texto={`${num(m.tamanho ?? 1)}×`}
      mudar={(tamanho) => {
        muda.marco(m.id, { tamanho }, 'tam');
      }}
    />
  );
function DoMarco({ m }: { m: Marco }) {
  const s = usar(),
    area = !construido(m);
  return (
    <>
      <section>
        <h2>{NOME_MARCO[m.tipo]}</h2>
        <label className="campo">
          <span>Nome</span>
          <input
            aria-label="Nome do lugar"
            value={m.nome}
            onChange={(e) => muda.marco(m.id, { nome: e.target.value }, 'nome')}
          />
        </label>
        <div className="linha">
          <button
            onClick={() =>
              muda.marco(m.id, {
                nome: nomeMarco(
                  m.tipo,
                  s.r.marcos.map((q) => q.nome),
                ),
              })
            }
          >
            Sortear nome
          </button>
        </div>
        <label className="campo">
          <span>Tipo</span>
          <select
            value={m.tipo}
            onChange={(e) => muda.marco(m.id, { tipo: e.target.value as TipoMarco })}
          >
            {LUGARES.map(([g, l]) => (
              <optgroup key={g} label={g}>
                {l.map(([t, n]) => (
                  <option key={t} value={t} disabled={t === 'vulcao' && m.tipo !== t}>
                    {n}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <Medida m={m} />
        {!area && (
          <Barra
            rotulo="Giro"
            valor={m.giro ?? 0}
            min={0}
            max={355}
            passo={5}
            texto={`${m.giro ?? 0}°`}
            mudar={(giro) => muda.marco(m.id, { giro }, 'giro')}
          />
        )}
        {!area && <Telhado v={m.telhado} mudar={(telhado) => muda.marco(m.id, { telhado })} />}
      </section>
      {!area && (
        <section>
          <PainelTons
            curto
            unico
            t={m.tons}
            base={s.r.tons}
            por={(tons, junto) => muda.marco(m.id, { tons }, junto)}
          />
        </section>
      )}
      {!area && (
        <>
          <Movimento q={m} mudar={(d, t) => muda.marco(m.id, d, t)} />
          <Encaixe
            mapa={m.mapa}
            onde="na cidade"
            mudar={(mapa) => muda.marco(m.id, { mapa })}
            aviso={(aviso) => s.por({ aviso })}
          />
        </>
      )}
      <Notas
        v={m.notas}
        mudar={(notas) => muda.marco(m.id, { notas }, 'notas')}
        tirar={() => tirar(s.sel)}
      />
    </>
  );
}
function DoBairro({ b }: { b: Bairro }) {
  const s = usar();
  return (
    <>
      <section>
        <h2>Bairro</h2>
        <label className="campo">
          <span>Nome</span>
          <input
            aria-label="Nome do bairro"
            value={b.nome}
            onChange={(e) => muda.bairro(b.n, { nome: e.target.value }, 'nome')}
          />
        </label>
        <label className="campo">
          <span>Tipo</span>
          <select
            value={b.tipo}
            onChange={(e) => muda.bairro(b.n, { tipo: e.target.value as TipoBairro })}
          >
            {TIPOS.map((t) => (
              <option key={t} value={t}>
                {NOME_BAIRRO[t]}
              </option>
            ))}
          </select>
        </label>
        {b.tipo !== 'praca' && b.tipo !== 'jardim' && (
          <Telhado v={b.telhado} mudar={(telhado) => muda.bairro(b.n, { telhado })} />
        )}
        <div className="linha">
          <button
            onClick={() =>
              muda.bairro(b.n, {
                nome: nomeBairro(
                  b.tipo,
                  s.r.bairros.map((q) => q.nome),
                ),
              })
            }
          >
            Sortear nome
          </button>
          <button onClick={() => s.por({ f: 'pincel', op: 'bairro', bairro: b.n, sel: null })}>
            Pintar mais
          </button>
        </div>
      </section>
      {b.tipo !== 'praca' && b.tipo !== 'jardim' && (
        <section>
          <PainelTons
            curto
            t={b.tons}
            base={s.r.tons}
            por={(tons, junto) => muda.bairro(b.n, { tons }, junto)}
          />
        </section>
      )}
      <Movimento q={b} mudar={(d, t) => muda.bairro(b.n, d, t)} />
      <Notas
        v={b.notas}
        mudar={(notas) => muda.bairro(b.n, { notas }, 'notas')}
        tirar={() => tirarBairro(b.n)}
      />
    </>
  );
}
/** Altura das pontas de uma ponte livre: as duas juntas ou cada uma na sua. */
function Pontas({ l }: { l: Via }) {
  usar();
  const [a, b] = alturasDe(l),
    juntas = l.altaFim === undefined,
    ap = vista.motor?.apoio(l),
    m = (h: number, i: 0 | 1) => (ap?.pontas[i] ? 'Na outra ponte' : h ? `${num(h)} m` : 'No chão'),
    barra = (rotulo: string, valor: number, texto: string, mudar: (v: number) => void) => (
      <Barra
        rotulo={rotulo}
        valor={valor}
        min={0}
        max={ALTA_MAX}
        passo={0.5}
        texto={texto}
        mudar={mudar}
      />
    );
  return (
    <>
      {juntas ? (
        barra('Altura das pontas', a, a ? `${num(a)} m` : 'No chão', (v) =>
          muda.via(l.id, { alta: v || undefined }, 'alta'),
        )
      ) : (
        <>
          {barra('Altura do começo', a, m(a, 0), (v) =>
            muda.via(l.id, { alta: v || undefined }, 'alta'),
          )}
          {barra('Altura do fim', b, m(b, 1), (v) => muda.via(l.id, { altaFim: v }, 'altaFim'))}
        </>
      )}
      <label className="marca">
        <input
          type="checkbox"
          checked={!juntas}
          onChange={(e) => muda.via(l.id, { altaFim: e.target.checked ? a : undefined })}
        />
        Uma altura para cada ponta
      </label>
      {ap?.pontas.some(Boolean) && (
        <p className="nota">
          {ap.pontas[0] && ap.pontas[1]
            ? 'As duas pontas estão apoiadas em outras pontes.'
            : `O ${ap.pontas[0] ? 'começo' : 'fim'} está apoiado em outra ponte.`}
        </p>
      )}
      {ap && ap.rampa > 0.4 && (
        <p className="nota">Rampa íngreme. Afaste as pontas para subir com mais calma.</p>
      )}
    </>
  );
}
function DaVia({ l }: { l: Via }) {
  const { r, sel } = usar(),
    base = LARGURA[l.tipo],
    anda = caminhada(comprimento(traco(l)), r.passo);
  const mudarTipo = (tipo: TipoVia) => {
    muda.via(l.id, { tipo, largura: LARGURA[tipo], alta: undefined, altaFim: undefined });
  };
  return (
    <PainelLinha
      titulo={NOME_VIA[l.tipo]}
      rotulo="Nome da via"
      l={l}
      mudar={(d, tag) => {
        muda.via(l.id, d, tag);
      }}
      tirar={() => {
        tirar(sel);
      }}
      nota={l.tipo === 'rio' || l.tipo === 'muralha' ? anda.split(' · ')[0] : anda}
      extra={
        <label className="campo">
          <span>Tipo</span>
          <select
            value={l.tipo}
            onChange={(e) => {
              mudarTipo(e.target.value as TipoVia);
            }}
          >
            {VIAS.map(([t, n]) => (
              <option key={t} value={t}>
                {n}
              </option>
            ))}
          </select>
        </label>
      }
      largura={
        <>
          <Barra
            rotulo="Largura"
            valor={l.largura}
            min={+(base * 0.5).toFixed(1)}
            max={+(base * 3).toFixed(1)}
            passo={0.5}
            texto={`${num(l.largura)} m`}
            mudar={(largura) => {
              muda.via(l.id, { largura }, 'larg');
            }}
          />
          {l.tipo === 'ponte' && <Pontas l={l} />}
        </>
      }
    />
  );
}
function Horario() {
  const s = usar(),
    h = s.r.hora,
    [n, setN] = useState(0);
  useEffect(() => {
    if (s.erguendo) return;
    const t = setTimeout(() => setN(vista.motor?.nGente ?? 0), 120);
    return () => clearTimeout(t);
  }, [h, s.erguendo, s.r.bairros, s.r.marcos]);
  return (
    <>
      <div className="opcoes">
        {(
          [
            ['Madrugada', 3],
            ['Amanhecer', 6.5],
            ['Manhã', 9],
            ['Meio-dia', 12],
            ['Tarde', 15],
            ['Entardecer', 18],
            ['Noite', 21],
          ] as [string, number][]
        ).map(([t, v]) => (
          <button key={t} aria-pressed={h === v} onClick={() => porHora(v)}>
            {t}
          </button>
        ))}
      </div>
      <div className="controles largo">
        <Barra
          rotulo="Hora"
          valor={h}
          min={0}
          max={23.75}
          passo={0.25}
          texto={relogio(h)}
          mudar={porHora}
        />
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button aria-pressed={s.correndo} onClick={() => s.por({ correndo: !s.correndo })}>
          {s.correndo ? 'Parar o relógio' : 'Passar o dia'}
        </button>
        <button aria-pressed={s.calor} title="Tecla M" onClick={() => s.por({ calor: !s.calor })}>
          Mapa de movimento
        </button>
        <button aria-pressed={s.gente} onClick={() => s.por({ gente: !s.gente })}>
          Pessoas
        </button>
        <button
          aria-pressed={s.andando}
          disabled={!s.gente}
          onClick={() => s.por({ andando: !s.andando })}
        >
          Andando
        </button>
      </div>
      {s.calor && <Legenda />}
      <p className="dica">
        {n.toLocaleString('pt-BR')} pessoas nas ruas às {relogio(h)}. Selecione um bairro ou lugar
        para mudar o movimento de cada período.
      </p>
    </>
  );
}
const Legenda = () => (
  <div className="legenda" aria-hidden="true">
    <span>Deserto</span>
    <i />
    <span>Lotado</span>
  </div>
);
const PERIODO = ['madrugada', 'manha', 'tarde', 'noite'];
function Exportar() {
  const s = usar(),
    [px, setPx] = useState(4096),
    [nomes, setNomes] = useState(true),
    [grade, setGrade] = useState(true),
    [gente, setGente] = useState(true),
    [calor, setCalor] = useState(false),
    [ocupado, fotos] = useFotos((aviso) => {
      s.por({ aviso });
    }),
    temGrade = s.r.grade.tipo !== 'nenhuma';
  const foto = (final: string, inteiro: boolean, hora?: number) => ({
    nome: `${nomeArquivo()}-${final}`,
    tirar: () => {
      if (!vista.motor) throw new Error('O mapa ainda está carregando.');
      const o = { nomes, grade, gente, calor };
      return vista.motor.fotografar(inteiro ? px : 3840, inteiro, o, hora);
    },
  });
  return (
    <>
      <div className="controles">
        <Tamanho rotulo="Tamanho do mapa" v={px} por={setPx} texto={quadrada} />
        <Marca v={nomes} por={setNomes}>
          Nomes
        </Marca>
        <Marca v={gente} por={setGente}>
          Pessoas
        </Marca>
        <Marca v={calor} por={setCalor}>
          Mapa de movimento
        </Marca>
        {temGrade && (
          <Marca v={grade} por={setGrade}>
            Grade
          </Marca>
        )}
      </div>
      <BotoesDeFoto
        ocupado={ocupado}
        mapa={() => {
          fotos([foto('mapa', true)]);
        }}
        atual={() => {
          fotos([foto('vista', false)]);
        }}
        periodos={() => {
          fotos([3, 9, 15, 21].map((h) => foto(PERIODO[periodo(h)], true, h)));
        }}
      />
      <p className="dica">
        O mapa inteiro sai visto de cima, na hora escolhida ({relogio(s.r.hora)}).
        {temGrade && ` Cada casa da grade tem ${num((px * s.r.grade.m) / s.r.lado)} pixels.`}
      </p>
    </>
  );
}
const CORES: [Tinta, string][] = [
  ['grama', 'Grama'],
  ['arvores', 'Árvores'],
  ['pedra', 'Pedra'],
  ['terra', 'Terra'],
  ['agua', 'Água'],
  ['lavoura', 'Lavouras'],
];
const CoresDaCidade = () => (
  <PainelCores
    c={usar((s) => s.r.cores)}
    tintas={CORES}
    por={(cores, junto) => usar.getState().mudar((r) => ({ ...r, cores }), junto)}
  />
);
function Ambiente() {
  const s = usar(),
    g = s.r.grade,
    [q, setQ] = useState<'geral' | 'cores' | 'vida'>('geral'),
    partes = (
      <Partes
        l={[
          ['geral', 'Aparência'],
          ['cores', 'Cores'],
          ['vida', 'Vida e clima'],
        ]}
        v={q}
        por={setQ}
      />
    );
  if (q === 'cores')
    return (
      <>
        {partes}
        <CoresDaCidade />
        <PainelTons t={s.r.tons} por={(tons, junto) => s.mudar((r) => ({ ...r, tons }), junto)} />
        <p className="dica">Cada bairro e cada lugar pode ter cores próprias, no painel dele.</p>
      </>
    );
  if (q === 'vida')
    return (
      <>
        {partes}
        <PainelNevoa
          v={s.r.nevoa}
          onde={s.r.onde}
          por={(nevoa, junto) => {
            s.mudar((r) => ({ ...r, nevoa }), junto);
          }}
        />
        <PainelVida
          v={s.r.vida}
          andando={s.andando}
          animar={(andando) => s.por({ andando })}
          dica="Peixes ficam nos rios e no mar, e vagalumes na mata, mais fortes à noite. Tudo sai também nas imagens."
          por={(vida, junto) => s.mudar((r) => ({ ...r, vida }), junto)}
        />
      </>
    );
  return (
    <>
      {partes}
      <div className="juntas">
        <div className="opcoes" role="group" aria-label="Onde a cidade fica">
          {(
            [
              [undefined, 'Em terra'],
              ['ceu', 'Ilha no céu'],
              ['mar', 'Fundo do mar'],
            ] as const
          ).map(([v, n]) => (
            <button key={n} aria-pressed={s.r.onde === v} onClick={() => mudarOnde(v)}>
              {n}
            </button>
          ))}
        </div>
        <div className="opcoes" role="group" aria-label="Telhados da cidade">
          {(
            [
              [undefined, 'Telhados comuns'],
              ['oriental', 'Telhados orientais'],
            ] as const
          ).map(([v, n]) => (
            <button
              key={n}
              aria-pressed={s.r.telhado === v}
              onClick={() => muda.cidade({ telhado: v })}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="opcoes">
          {(
            [
              ['', 'Cores naturais'],
              ['pergaminho', 'Pergaminho'],
              ['pb', 'Preto e branco'],
            ] as [Filtro, string][]
          ).map(([v, n]) => (
            <button
              key={n}
              aria-pressed={s.r.filtro === v}
              onClick={() => muda.cidade({ filtro: v })}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="opcoes">
          {(
            [
              ['nenhuma', 'Sem grade'],
              ['quadrado', 'Quadrados'],
              ['hex', 'Hexágonos'],
            ] as [typeof g.tipo, string][]
          ).map(([v, n]) => (
            <button
              key={v}
              aria-pressed={g.tipo === v}
              onClick={() => muda.cidade({ grade: { ...g, tipo: v } })}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="controles">
        {g.tipo !== 'nenhuma' && (
          <Barra
            rotulo="Tamanho da casa"
            valor={g.m}
            min={5}
            max={200}
            passo={5}
            texto={`${g.m} m`}
            mudar={(m) => muda.cidade({ grade: { ...g, m } })}
          />
        )}
        <Barra
          rotulo="Passo a pé"
          valor={s.r.passo}
          min={30}
          max={200}
          passo={5}
          texto={`${s.r.passo} m/min`}
          mudar={(passo) => muda.cidade({ passo })}
        />
      </div>
      <p className="dica">
        O passo vale para a régua e para o tempo das ruas. A luz muda em Horário. Cada bairro e
        lugar pode ter telhados próprios.
        {s.r.onde === 'ceu' && ' Na ilha no céu, o que passa da beira some, e os rios caem dela.'}
      </p>
    </>
  );
}
function Pincel({ forca }: { forca?: boolean }) {
  const s = usar(),
    p = s.pincel,
    por = (d: Partial<typeof p>) => s.por({ pincel: { ...p, ...d } });
  return (
    <div className="controles">
      <Barra
        rotulo="Tamanho"
        valor={p.raio}
        min={8}
        max={250}
        passo={2}
        texto={`${p.raio * 2} m`}
        mudar={(raio) => por({ raio })}
      />
      {(forca ||
        ['subir', 'descer', 'suavizar', 'mata', 'lavoura', 'campo', 'vulcanica', 'lava'].includes(
          s.op,
        )) && (
        <Barra
          rotulo="Força"
          valor={p.forca}
          min={0.1}
          max={1}
          passo={0.05}
          texto={`${Math.round(p.forca * 100)}%`}
          mudar={(forca) => por({ forca })}
        />
      )}
    </div>
  );
}
function Bairros() {
  const s = usar();
  return (
    <>
      <div className="fila baixa">
        {s.r.bairros.map((b) => (
          <button
            key={b.n}
            title={NOME_BAIRRO[b.tipo]}
            aria-pressed={s.op === 'bairro' && s.bairro === b.n}
            onClick={() => s.por({ op: 'bairro', bairro: b.n })}
          >
            <i style={{ background: COR_BAIRRO[b.tipo] }} />
            <span>{b.nome}</span>
          </button>
        ))}
        <button aria-pressed={s.op === 'semBairro'} onClick={() => s.por({ op: 'semBairro' })}>
          <Icone n="apagar" t={24} />
          <span>Tirar bairro</span>
        </button>
      </div>
      <div className="opcoes novos">
        <span>Novo:</span>
        {TIPOS.map((t) => (
          <button key={t} onClick={() => novoBairro(t)}>
            <i style={{ background: COR_BAIRRO[t] }} />
            {NOME_BAIRRO[t]}
          </button>
        ))}
      </div>
      <Pincel />
      <p className="dica">
        As casas e as vielas aparecem sozinhas quando você solta o botão. Praças e jardins ficam
        abertos.
      </p>
    </>
  );
}
/** Barra de escala do mapa, na vista de cima. */
function Nova({ feito }: { feito: () => void }) {
  const [lado, setLado] = useState(1200),
    [agua, setAgua] = useState<Agua>('rio'),
    [muralha, setMuralha] = useState(true),
    vai = (f: () => void) => {
      feito();
      usar.setState({ aviso: 'Montando a cidade…' });
      setTimeout(() => {
        f();
        usar.setState({ aviso: '' });
      }, 40);
    };
  return (
    <section>
      <h2>Nova cidade</h2>
      <div className="grupo quebra">
        {LADOS.map(([k, n]) => (
          <button
            key={k}
            aria-pressed={lado === k}
            onClick={() => {
              setLado(k);
              setMuralha(k > 600);
            }}
          >
            {n}: {k >= 1000 ? `${num(k / 1000)} km` : `${k} m`}
          </button>
        ))}
      </div>
      <div className="grupo quebra">
        {(
          [
            ['nenhuma', 'Sem água'],
            ['rio', 'Com rio'],
            ['mar', 'No litoral'],
          ] as [Agua, string][]
        ).map(([v, n]) => (
          <button key={v} aria-pressed={agua === v} onClick={() => setAgua(v)}>
            {n}
          </button>
        ))}
      </div>
      <label className="marca">
        <input type="checkbox" checked={muralha} onChange={(e) => setMuralha(e.target.checked)} />
        Com muralha
      </label>
      <div className="linha">
        <button
          className="forte"
          onClick={() =>
            vai(() => sortear({ semente: Math.floor(Math.random() * 1e9), lado, agua, muralha }))
          }
        >
          Sortear cidade
        </button>
        <button onClick={() => vai(() => vazia(lado))}>Começar vazia</button>
      </div>
    </section>
  );
}

const motor = () => vista.motor;
const semAviso = () => {
  usar.setState({ aviso: '' });
};

const DoTerreno = () => {
  const { op, r, mudar } = usar();
  return (
    <>
      <Fila
        l={TERRENO}
        v={op}
        por={(v) => {
          usar.setState({ op: v });
        }}
      />
      {op === 'mata' && (
        <Arvores
          rotulo="Árvores da cidade"
          v={r.arvores}
          por={(arvores) => {
            mudar((q) => ({ ...q, arvores }));
          }}
        />
      )}
      <Pincel />
      <p className="dica">{TERRENO.find((t) => t[0] === op)?.[3]}</p>
    </>
  );
};
const semTraco = () => {
  usar.setState({ traco: [] });
};
const DasVias = () => {
  const { via, traco: pontos } = usar();
  return (
    <>
      <Fila
        l={VIAS}
        v={via}
        por={(v) => {
          usar.setState({ via: v, traco: [] });
        }}
      />
      <p className="dica">{VIAS.find((t) => t[0] === via)?.[3]}</p>
      <div className="opcoes" style={{ marginTop: 8 }}>
        {pontos.length > 1 ? (
          <Tracado concluir={concluirVia} cancelar={semTraco} />
        ) : (
          <button
            title="As vielas automáticas viram ruas comuns, que você pode mover, nomear e apagar"
            onClick={fixarVielas}
          >
            Fixar vielas automáticas
          </button>
        )}
      </div>
    </>
  );
};
const DosLugares = () => {
  const { marco, molde, r } = usar();
  return (
    <>
      <Paleta
        l={LUGARES}
        v={marco}
        por={(v) => {
          usar.setState({ marco: v, sel: null });
        }}
      />
      {marco === 'vulcao' && (
        <PainelVulcao
          v={molde}
          por={(v) => {
            usar.setState({ molde: v });
          }}
          raios={[0.08, 0.35]}
          alturas={[30, 150, 5]}
          largura={(d) => `${num(d * r.lado)} m`}
        />
      )}
    </>
  );
};
const DosDanos = () => {
  const { estrago, r } = usar();
  return (
    <>
      <Fila
        l={ESTRAGOS}
        v={estrago}
        por={(v) => {
          usar.setState({ estrago: v });
        }}
      />
      <Pincel forca />
      <p className="dica">{ESTRAGOS.find((t) => t[0] === estrago)?.[3]} As pessoas fogem dali.</p>
      {r.danos && (
        <div className="opcoes" style={{ marginTop: 8 }}>
          <button
            onClick={() => {
              muda.cidade({ danos: undefined });
            }}
          >
            Reconstruir tudo
          </button>
        </div>
      )}
    </>
  );
};
const SECOES: Partial<Record<string, Secao>> = {
  terreno: ['Terreno', 'Pinte com o botão esquerdo. [ e ] mudam o tamanho.', DoTerreno],
  bairro: ['Bairros', 'Escolha um bairro e pinte, ou crie um novo.', Bairros],
  via: ['Ruas, rios e muralhas', 'Clique ponto a ponto. Enter ou clique duplo conclui.', DasVias],
  marco: [
    'Lugares',
    'Clique no mapa para colocar. A frente vira para a rua mais próxima.',
    DosLugares,
  ],
  dano: ['Destruição', 'Arraste sobre a cidade. [ e ] mudam o tamanho.', DosDanos],
  hora: ['Horário', 'A luz e o movimento mudam juntos.', Horario],
  cena: ['Ambiente', 'Aparência, grade, passo e cores.', Ambiente],
  exportar: ['Exportar', 'Imagem para a mesa virtual ou para imprimir.', Exportar],
};
const RECADOS: Partial<Record<string, string>> = {
  regua: 'Clique ponto a ponto para medir a distância e o tempo a pé. Esc recomeça.',
  apagar: 'Clique em uma casa, lugar, rua, rio ou muralha para remover.',
};
type AbaId = Exclude<Ferramenta, 'pincel'> | 'terreno' | 'bairro';
/** Abas que são o pincel, com a primeira tinta de cada uma. */
const TINTAS: Partial<Record<AbaId, Operacao>> = { terreno: 'subir', bairro: 'bairro' };
const ABAS: readonly Aba<AbaId>[] = [
  ['selecionar', 'Selecionar', 'sel', 'Selecionar e mover (S)'],
  ['regua', 'Régua', 'regua', 'Medir distância e tempo a pé (R)'],
  ['apagar', 'Apagar', 'apagar', 'Remover casas, lugares e ruas (X)'],
  ['bairro', 'Bairros', 'cidade', 'Pintar onde a cidade cresce'],
  ['via', 'Ruas', 'estrada', 'Ruas, rios e muralhas'],
  ['marco', 'Lugares', 'bandeira', 'Castelo, mercado, tavernas…'],
  ['terreno', 'Terreno', 'relevo', 'Relevo, água, mata e lavouras'],
  ['dano', 'Destruição', 'fogo', 'Ruínas, incêndios e reconstrução'],
  ['hora', 'Horário', 'luz', 'Luz e movimento'],
  ['cena', 'Ambiente', 'cor', 'Aparência, grade e cores'],
  ['exportar', 'Exportar', 'mapa', 'Baixar a imagem'],
];
/** Ferramentas que não soltam o que está selecionado. */
const FICA: AbaId[] = ['selecionar', 'hora'];
const irPara = (p: Painel) => (id: AbaId) => {
  const op = TINTAS[id];
  usar.setState({
    f: op ? 'pincel' : (id as Ferramenta),
    ...(op && { op }),
    traco: [],
    ...(FICA.includes(id) ? {} : { sel: null }),
  });
  p.setRecolhida(false);
};

/** [ e ] mudam o tamanho do pincel. */
const mudarPincel = (k: number) => {
  const { f, pincel, por } = usar.getState();
  if (f !== 'pincel' && f !== 'dano') return;
  por({ pincel: { ...pincel, raio: Math.round(Math.max(8, Math.min(250, pincel.raio * k))) } });
};
const soltar = () => {
  usar.setState({ sel: null });
};
/** Ajustes do lugar, da via ou do bairro selecionado. */
function DaSelecao() {
  const { r, sel } = usar();
  if (!sel) return null;
  const m = sel.tipo === 'marco' && r.marcos.find((q) => q.id === sel.id),
    l = sel.tipo === 'via' && r.vias.find((q) => q.id === sel.id),
    b = sel.tipo === 'bairro' && r.bairros.find((q) => String(q.n) === sel.id);
  if (!m && !l && !b) return null;
  return (
    <Ajustes fechar={soltar}>
      {m && <DoMarco key={m.id} m={m} />}
      {b && <DoBairro key={b.n} b={b} />}
      {l && <DaVia key={l.id} l={l} />}
    </Ajustes>
  );
}
const Hora = ({ hora, ir }: { hora: number; ir: () => void }) => (
  <>
    <i className="risco" />
    <button
      className="hora"
      title="Mudar a hora"
      aria-label={`Horário: ${relogio(hora)}`}
      onClick={ir}
    >
      <Icone n={hora > 6 && hora < 18 ? 'luz' : 'lua'} t={18} />
      {relogio(hora)}
    </button>
  </>
);

export function App() {
  const s = usar(),
    p = usePainel(),
    ir = irPara(p);
  const pintando = ehBairro(s.op) ? 'bairro' : 'terreno',
    ativa: AbaId = s.f === 'pincel' ? pintando : s.f;
  useTeclas({
    estado: usar.getState,
    traca: 'via',
    salvar: () => void salvar(),
    concluir: concluirVia,
    apagar: () => {
      tirar(usar.getState().sel);
    },
    ir,
    fechar: () => {
      p.setMenu(false);
    },
    pincel: mudarPincel,
    outras: {
      m: () => {
        s.por({ calor: !usar.getState().calor });
      },
    },
  });
  return (
    <div className="app regiao cidade">
      <h1 className="oculto">Construtor de mapas: editor de cidades</h1>
      <Tela />
      <Cabecalho
        s={s}
        p={p}
        oque="a cidade"
        salvar={salvar}
        abrir={abrirArquivo}
        exemplo={() => {
          sortear(EXEMPLO);
        }}
        outros={['construcao', 'regiao', 'mundo']}
        teclas="Botão direito move. Roda aproxima. Shift + botão direito gira. S seleciona, R mede, X apaga, M mostra o movimento. Ctrl+Z desfaz."
        novo={
          <Nova
            feito={() => {
              p.setMenu(false);
            }}
          />
        }
        mudarNome={(nome) => {
          s.mudar((q) => ({ ...q, nome }), 'nome');
        }}
      >
        <Vista planta={s.planta} por={s.por}>
          <Hora
            hora={s.r.hora}
            ir={() => {
              ir('hora');
            }}
          />
        </Vista>
      </Cabecalho>
      <Giro rumo={s.rumo} motor={motor} por={s.por} />
      <DaSelecao />
      {!s.carregando && (
        <Chegada
          chave="envio-cidade"
          oque="cidade"
          atual={s.r.nome}
          pendente={s.pendente}
          salvar={() => void salvar()}
          abrir={(e) => void abrirArquivo(new File([e.dados], `${e.nome}.json`))}
        />
      )}
      <Avisos s={s} extra={s.erguendo && !s.carregando ? 'Erguendo casas…' : ''} some={semAviso} />
      <Escala planta={s.planta} motor={motor} unidade="m" menor={5} />
      <Rodape
        p={p}
        ativa={ativa}
        secao={SECOES[ativa]}
        recado={RECADOS[ativa]}
        abas={ABAS}
        ir={ir}
      />
    </div>
  );
}
