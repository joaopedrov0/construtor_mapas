import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { baixar } from '../correio';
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
  ['campo', 'Campo', 'apagar', 'Tira mata e lavouras.'],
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
function DoMarco({ m }: { m: Marco }) {
  const s = usar(),
    area = m.tipo === 'area';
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
                  <option key={t} value={t}>
                    {n}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <Barra
          rotulo="Tamanho"
          valor={m.tamanho ?? 1}
          min={0.6}
          max={area ? 3 : 1.8}
          passo={0.1}
          texto={`${num(m.tamanho ?? 1)}×`}
          mudar={(tamanho) => muda.marco(m.id, { tamanho }, 'tam')}
        />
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
  const s = usar(),
    base = LARGURA[l.tipo];
  return (
    <section>
      <h2>{NOME_VIA[l.tipo]}</h2>
      <label className="campo">
        <span>Nome</span>
        <input
          aria-label="Nome da via"
          value={l.nome ?? ''}
          placeholder="Sem nome"
          onChange={(e) => muda.via(l.id, { nome: e.target.value }, 'nome')}
        />
      </label>
      <label className="campo">
        <span>Tipo</span>
        <select
          value={l.tipo}
          onChange={(e) =>
            muda.via(l.id, {
              tipo: e.target.value as TipoVia,
              largura: LARGURA[e.target.value as TipoVia],
              alta: undefined,
              altaFim: undefined,
            })
          }
        >
          {VIAS.map(([t, n]) => (
            <option key={t} value={t}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <p className="nota">
        {l.tipo === 'rio' || l.tipo === 'muralha'
          ? caminhada(comprimento(traco(l)), s.r.passo).split(' · ')[0]
          : caminhada(comprimento(traco(l)), s.r.passo)}
      </p>
      <Barra
        rotulo="Largura"
        valor={l.largura}
        min={+(base * 0.5).toFixed(1)}
        max={+(base * 3).toFixed(1)}
        passo={0.5}
        texto={`${num(l.largura)} m`}
        mudar={(largura) => muda.via(l.id, { largura }, 'larg')}
      />
      {l.tipo === 'ponte' && <Pontas l={l} />}
      <p className="nota">Arraste os pontos amarelos para mudar o trajeto.</p>
      <div className="linha">
        <button onClick={() => tirar(s.sel)}>Remover</button>
      </div>
    </section>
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
function Exportar() {
  const s = usar(),
    [px, setPx] = useState(4096),
    [nomes, setNomes] = useState(true),
    [grade, setGrade] = useState(true),
    [gente, setGente] = useState(true),
    [calor, setCalor] = useState(false),
    [ocupado, setOcupado] = useState(false);
  const foto = async (inteiro: boolean, horas?: number[]) => {
    setOcupado(true);
    try {
      for (const [i, h] of (horas ?? [undefined]).entries()) {
        s.por({
          aviso: horas ? `Gerando imagem ${i + 1} de ${horas.length}…` : 'Gerando a imagem…',
        });
        await new Promise((ok) => setTimeout(ok, 60));
        const c = vista.motor!.fotografar(
            inteiro ? px : 3840,
            inteiro,
            { nomes, grade, gente, calor },
            h,
          ),
          b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
        if (!b)
          throw new Error('O navegador não conseguiu gerar a imagem. Tente um tamanho menor.');
        baixar(
          b,
          `${nomeArquivo()}-${h === undefined ? (inteiro ? 'mapa' : 'vista') : ['madrugada', 'manha', 'tarde', 'noite'][periodo(h)]}-${c.width}x${c.height}.png`,
        );
      }
      s.por({ aviso: '' });
    } catch (e) {
      s.por({ aviso: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  };
  const marca = (t: string, v: boolean, f: (v: boolean) => void) => (
    <label className="marca">
      <input type="checkbox" checked={v} onChange={(e) => f(e.target.checked)} />
      {t}
    </label>
  );
  return (
    <>
      <div className="controles">
        <label className="campo">
          <span>Tamanho do mapa</span>
          <select value={px} onChange={(e) => setPx(+e.target.value)}>
            {[2048, 4096, 8192].map((v) => (
              <option key={v} value={v}>
                {v} × {v}
              </option>
            ))}
          </select>
        </label>
        {marca('Nomes', nomes, setNomes)}
        {marca('Pessoas', gente, setGente)}
        {marca('Mapa de movimento', calor, setCalor)}
        {s.r.grade.tipo !== 'nenhuma' && marca('Grade', grade, setGrade)}
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button className="forte" disabled={ocupado} onClick={() => foto(true)}>
          PNG do mapa inteiro
        </button>
        <button disabled={ocupado} onClick={() => foto(false)}>
          PNG da vista atual
        </button>
        <button disabled={ocupado} onClick={() => foto(true, [3, 9, 15, 21])}>
          Um PNG por período
        </button>
      </div>
      <p className="dica">
        O mapa inteiro sai visto de cima, na hora escolhida ({relogio(s.r.hora)}).
        {s.r.grade.tipo !== 'nenhuma' &&
          ` Cada casa da grade tem ${num((px * s.r.grade.m) / s.r.lado)} pixels.`}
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
      {(forca || ['subir', 'descer', 'suavizar', 'mata', 'lavoura', 'campo'].includes(s.op)) && (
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
function Escala() {
  const [e, setE] = useState<[number, number] | null>(null),
    planta = usar((s) => s.planta);
  useEffect(() => {
    const m = vista.motor;
    if (!m || !planta) {
      setE(null);
      return;
    }
    const f = () => {
      const k = (2 * m.cam.dist * Math.tan((16 * Math.PI) / 180)) / m.altu,
        n = [5, 10, 20, 50, 100, 200, 500].find((v) => v / k > 70) ?? 500;
      setE((a) => (a && a[0] === n && Math.abs(a[1] - n / k) < 0.5 ? a : [n, n / k]));
    };
    m.aoDesenhar = f;
    f();
    return () => {
      m.aoDesenhar = null;
    };
  }, [planta]);
  return (
    e && (
      <p className="placa escala">
        {e[0]} m<i style={{ width: e[1] }} />
      </p>
    )
  );
}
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

export function App() {
  const s = usar(),
    { r, f } = s,
    [menu, setMenu] = useState(false),
    [recolhida, setRecolhida] = useState(false),
    arquivo = useRef<HTMLInputElement>(null),
    menuRef = useRef<HTMLDivElement>(null);
  const ir = (n: Ferramenta, d: Partial<Parameters<typeof s.por>[0]> = {}) => {
      s.por({
        f: n,
        traco: [],
        ...(n === 'selecionar' || n === 'hora' ? {} : { sel: null }),
        ...d,
      });
      setRecolhida(false);
    },
    reg = f === 'pincel' ? (ehBairro(s.op) ? 'bairro' : 'terreno') : f;
  useEffect(() => {
    if (!s.aviso || s.aviso.endsWith('…')) return;
    const t = setTimeout(() => s.por({ aviso: '' }), 6000);
    return () => clearTimeout(t);
  }, [s.aviso]);
  useEffect(() => {
    if (!menu) return;
    const fora = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    addEventListener('pointerdown', fora);
    return () => removeEventListener('pointerdown', fora);
  }, [menu]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const q = usar.getState(),
        k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === 's') {
          e.preventDefault();
          salvar();
          return;
        }
      }
      if (
        (e.target as HTMLElement).closest?.(
          'input:not([type=range]):not([type=checkbox]), textarea, select',
        )
      )
        return;
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z') {
          e.preventDefault();
          if (e.shiftKey) q.refazer();
          else if (q.f === 'via' && q.traco.length) q.por({ traco: q.traco.slice(0, -1) });
          else q.desfazer();
        } else if (k === 'y') {
          e.preventDefault();
          q.refazer();
        }
        return;
      }
      if (k === 'escape') {
        if (q.traco.length) q.por({ traco: [] });
        else if (q.sel) q.por({ sel: null });
        else q.por({ f: 'selecionar' });
        setMenu(false);
      } else if (k === 'enter' && q.f === 'via') {
        e.preventDefault();
        concluirVia();
      } else if (k === 'delete' || k === 'backspace') {
        if (q.traco.length) q.por({ traco: q.traco.slice(0, -1) });
        else tirar(q.sel);
      } else if (k === 's') ir('selecionar');
      else if (k === 'r') ir('regua');
      else if (k === 'x') ir('apagar');
      else if (k === 'm') q.por({ calor: !q.calor });
      else if ((k === '[' || k === ']') && (q.f === 'pincel' || q.f === 'dano'))
        q.por({
          pincel: {
            ...q.pincel,
            raio: Math.round(
              Math.max(8, Math.min(250, q.pincel.raio * (k === ']' ? 1.2 : 1 / 1.2))),
            ),
          },
        });
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);
  const comMenu = (g: () => void) => () => {
      setMenu(false);
      g();
    },
    m = s.sel?.tipo === 'marco' ? r.marcos.find((q) => q.id === s.sel!.id) : null,
    l = s.sel?.tipo === 'via' ? r.vias.find((q) => q.id === s.sel!.id) : null,
    bs = s.sel?.tipo === 'bairro' ? r.bairros.find((q) => String(q.n) === s.sel!.id) : null,
    girar = (g: number) => {
      vista.motor?.girar(g);
      s.por({ rumo: vista.motor!.cam.rumo });
    };
  const bandeja: Partial<Record<string, [string, string, ReactNode]>> = {
      terreno: [
        'Terreno',
        'Pinte com o botão esquerdo. [ e ] mudam o tamanho.',
        <>
          <div className="fila">
            {TERRENO.map(([o, n, i]) => (
              <button key={o} aria-pressed={s.op === o} onClick={() => s.por({ op: o })}>
                <Icone n={i} t={26} />
                <span>{n}</span>
              </button>
            ))}
          </div>
          {s.op === 'mata' && (
            <div
              className="opcoes"
              role="group"
              aria-label="Árvores da cidade"
              style={{ marginTop: 8 }}
            >
              {(
                [
                  [undefined, 'Árvores misturadas'],
                  ['copa', 'Só copas redondas'],
                  ['pinheiro', 'Só pinheiros'],
                ] as const
              ).map(([v, n]) => (
                <button
                  key={n}
                  aria-pressed={r.arvores === v}
                  onClick={() => s.mudar((q) => ({ ...q, arvores: v }))}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
          <Pincel />
          <p className="dica">{TERRENO.find((t) => t[0] === s.op)?.[3]}</p>
        </>,
      ],
      bairro: ['Bairros', 'Escolha um bairro e pinte, ou crie um novo.', <Bairros />],
      via: [
        'Ruas, rios e muralhas',
        'Clique ponto a ponto. Enter ou clique duplo conclui.',
        <>
          <div className="fila">
            {VIAS.map(([o, n, i]) => (
              <button
                key={o}
                aria-pressed={s.via === o}
                onClick={() => s.por({ via: o, traco: [] })}
              >
                <Icone n={i} t={26} />
                <span>{n}</span>
              </button>
            ))}
          </div>
          <p className="dica">{VIAS.find((t) => t[0] === s.via)?.[3]}</p>
          <div className="opcoes" style={{ marginTop: 8 }}>
            {s.traco.length > 1 ? (
              <>
                <button className="forte" onClick={concluirVia}>
                  Concluir
                </button>
                <button onClick={() => s.por({ traco: [] })}>Cancelar</button>
              </>
            ) : (
              <button
                title="As vielas automáticas viram ruas comuns, que você pode mover, nomear e apagar"
                onClick={fixarVielas}
              >
                Fixar vielas automáticas
              </button>
            )}
          </div>
        </>,
      ],
      marco: [
        'Lugares',
        'Clique no mapa para colocar. A frente vira para a rua mais próxima.',
        <div className="paleta">
          {LUGARES.map(([g, q]) => (
            <div key={g}>
              <h3>{g}</h3>
              <div className="fila">
                {q.map(([t, n, i]) => (
                  <button
                    key={t}
                    aria-pressed={s.marco === t}
                    onClick={() => s.por({ marco: t, sel: null })}
                  >
                    <Icone n={i} t={26} />
                    <span>{n}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>,
      ],
      dano: [
        'Destruição',
        'Arraste sobre a cidade. [ e ] mudam o tamanho.',
        <>
          <div className="fila">
            {ESTRAGOS.map(([o, n, i]) => (
              <button key={o} aria-pressed={s.estrago === o} onClick={() => s.por({ estrago: o })}>
                <Icone n={i} t={26} />
                <span>{n}</span>
              </button>
            ))}
          </div>
          <Pincel forca />
          <p className="dica">
            {ESTRAGOS.find((t) => t[0] === s.estrago)?.[3]} As pessoas fogem dali.
          </p>
          {r.danos && (
            <div className="opcoes" style={{ marginTop: 8 }}>
              <button onClick={() => muda.cidade({ danos: undefined })}>Reconstruir tudo</button>
            </div>
          )}
        </>,
      ],
      hora: ['Horário', 'A luz e o movimento mudam juntos.', <Horario />],
      cena: ['Ambiente', 'Aparência, grade, passo e cores.', <Ambiente />],
      exportar: ['Exportar', 'Imagem para a mesa virtual ou para imprimir.', <Exportar />],
    },
    b = bandeja[reg],
    aba = (id: string, n: string, i: NomeIcone, t: string, vai: () => void) => (
      <button
        key={id}
        aria-pressed={reg === id}
        title={t}
        onClick={() => (reg === id && !recolhida ? ir('selecionar') : vai())}
      >
        <Icone n={i} t={22} />
        <span>{n}</span>
      </button>
    );
  return (
    <div className="app regiao cidade">
      <h1 className="oculto">Construtor de mapas: editor de cidades</h1>
      <Tela />
      <header>
        <div className="lado" ref={menuRef}>
          <div className="placa">
            <button
              className="ic"
              aria-label="Menu do mapa"
              title="Menu do mapa"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icone n="menu" />
            </button>
            <input
              className="nome"
              aria-label="Nome da cidade"
              value={r.nome}
              onChange={(e) => s.mudar((q) => ({ ...q, nome: e.target.value }), 'nome')}
            />
          </div>
          {menu && (
            <div className="placa menu">
              <div className="acoes">
                <button onClick={comMenu(() => arquivo.current?.click())}>Abrir</button>
                <button title="Ctrl+S" onClick={comMenu(salvar)}>
                  Salvar arquivo
                </button>
                <button onClick={comMenu(() => sortear(EXEMPLO))}>Exemplo</button>
              </div>
              <Nova feito={() => setMenu(false)} />
              <section>
                <h2>Outros mapas</h2>
                <p className="nota">
                  <a href="./index.html">Editor de construções</a>: casas, castelos e cavernas por
                  dentro.
                  <br />
                  <a href="./regiao.html">Editor de regiões</a>: relevo, climas, rios e estradas.
                  <br />
                  <a href="./mundo.html">Editor de mundo</a>: continentes, países e mares.
                </p>
              </section>
              <section>
                <h2>Mouse e teclado</h2>
                <p className="nota">
                  Botão direito move. Roda aproxima. Shift + botão direito gira. S seleciona, R
                  mede, X apaga, M mostra o movimento. Ctrl+Z desfaz.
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
            abrirArquivo(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="placa" role="group" aria-label="Vista">
          <button aria-pressed={s.planta} onClick={() => s.por({ planta: true })}>
            De cima
          </button>
          <button aria-pressed={!s.planta} onClick={() => s.por({ planta: false })}>
            Inclinada
          </button>
          <i className="risco" />
          <button
            className="hora"
            title="Mudar a hora"
            aria-label={`Horário: ${relogio(r.hora)}`}
            onClick={() => ir('hora')}
          >
            <Icone n={r.hora > 6 && r.hora < 18 ? 'luz' : 'lua'} t={18} />
            {relogio(r.hora)}
          </button>
        </div>
        <div className="lado fim">
          <div className="placa">
            <button
              className="ic"
              aria-label="Desfazer"
              title="Desfazer (Ctrl+Z)"
              disabled={!s.antes.length}
              onClick={s.desfazer}
            >
              <Icone n="desf" />
            </button>
            <button
              className="ic"
              aria-label="Refazer"
              title="Refazer (Ctrl+Y)"
              disabled={!s.depois.length}
              onClick={s.refazer}
            >
              <Icone n="refa" />
            </button>
            <i className="risco" />
            <button
              title={
                s.pendente
                  ? 'Há mudanças guardadas só neste navegador. Baixe o arquivo para não perder o mapa (Ctrl+S)'
                  : 'Baixa a cidade em um arquivo (Ctrl+S)'
              }
              onClick={salvar}
            >
              Salvar{s.pendente && <i className="pendente" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <div className="trilho">
        <div className="placa coluna" role="group" aria-label="Câmera">
          <button
            className="ic"
            aria-label="Enquadrar"
            title="Enquadrar tudo"
            onClick={() => vista.motor?.enquadrar()}
          >
            <Icone n="enq" />
          </button>
          <button
            className="ic"
            aria-label="Girar para a esquerda"
            title="Girar para a esquerda"
            onClick={() => girar(-45)}
          >
            <Icone n="giraE" />
          </button>
          <button
            className="ic"
            aria-label="Girar para a direita"
            title="Girar para a direita"
            onClick={() => girar(45)}
          >
            <Icone n="gira" />
          </button>
          <button
            className="ic"
            aria-label="Voltar ao norte"
            title="Voltar ao norte"
            onClick={() => girar(-vista.motor!.cam.rumo)}
          >
            <span className="bussola" style={{ transform: `rotate(${s.rumo}deg)` }}>
              <Icone n="norte" />
            </span>
          </button>
        </div>
      </div>
      {(m || l || bs) && (
        <aside className="placa" aria-label="Ajustes">
          <button
            className="ic fecha"
            aria-label="Fechar ajustes"
            title="Fechar"
            onClick={() => s.por({ sel: null })}
          >
            <Icone n="fecha" t={16} />
          </button>
          {m ? (
            <DoMarco key={m.id} m={m} />
          ) : bs ? (
            <DoBairro key={bs.n} b={bs} />
          ) : (
            <DaVia key={l!.id} l={l!} />
          )}
        </aside>
      )}
      {!s.carregando && (
        <Chegada
          chave="envio-cidade"
          oque="cidade"
          atual={r.nome}
          pendente={s.pendente}
          salvar={salvar}
          abrir={(e) => abrirArquivo(new File([e.dados], `${e.nome}.json`))}
        />
      )}
      {(s.aviso || (s.erguendo && !s.carregando)) && (
        <p className="placa aviso" role="status">
          {s.aviso || 'Erguendo casas…'}
        </p>
      )}
      {s.carregando && (
        <div className="carregando" role="status">
          <div className="placa">
            <i className="roda" />
            <p>{s.carregando}</p>
          </div>
        </div>
      )}
      <Escala />
      <footer>
        {f === 'regua' && (
          <div className="placa bandeja curta">
            <p className="dica">
              Clique ponto a ponto para medir a distância e o tempo a pé. Esc recomeça.
            </p>
          </div>
        )}
        {f === 'apagar' && (
          <div className="placa bandeja curta">
            <p className="dica">Clique em uma casa, lugar, rua, rio ou muralha para remover.</p>
          </div>
        )}
        {b && (
          <div
            className={recolhida ? 'placa bandeja curta' : 'placa bandeja'}
            role="region"
            aria-label={b[0]}
          >
            <div className="regra">
              <b>{b[0]}</b>
              <span>{b[1]}</span>
              <button
                className="ic"
                aria-label={recolhida ? 'Abrir bandeja' : 'Recolher bandeja'}
                aria-expanded={!recolhida}
                onClick={() => setRecolhida(!recolhida)}
              >
                <Icone n={recolhida ? 'abre' : 'desce'} t={18} />
              </button>
            </div>
            {!recolhida && b[2]}
          </div>
        )}
        <nav className="placa" aria-label="Ferramentas">
          {aba('selecionar', 'Selecionar', 'sel', 'Selecionar e mover (S)', () => ir('selecionar'))}
          {aba('regua', 'Régua', 'regua', 'Medir distância e tempo a pé (R)', () => ir('regua'))}
          {aba('apagar', 'Apagar', 'apagar', 'Remover casas, lugares e ruas (X)', () =>
            ir('apagar'),
          )}
          <i className="risco" />
          {aba('bairro', 'Bairros', 'cidade', 'Pintar onde a cidade cresce', () =>
            ir('pincel', { op: 'bairro' }),
          )}
          {aba('via', 'Ruas', 'estrada', 'Ruas, rios e muralhas', () => ir('via'))}
          {aba('marco', 'Lugares', 'bandeira', 'Castelo, mercado, tavernas…', () => ir('marco'))}
          {aba('terreno', 'Terreno', 'relevo', 'Relevo, água, mata e lavouras', () =>
            ir('pincel', { op: 'subir' }),
          )}
          {aba('dano', 'Destruição', 'fogo', 'Ruínas, incêndios e reconstrução', () => ir('dano'))}
          {aba('hora', 'Horário', 'luz', 'Luz e movimento', () => ir('hora'))}
          {aba('cena', 'Ambiente', 'cor', 'Aparência, grade e cores', () => ir('cena'))}
          {aba('exportar', 'Exportar', 'mapa', 'Baixar a imagem', () => ir('exportar'))}
        </nav>
      </footer>
    </div>
  );
}
