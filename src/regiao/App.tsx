import { useState } from 'react';
import { Encaixe } from '../encaixe';
import {
  Barra,
  Chegada,
  num,
  PainelCores,
  PainelTons,
  PainelOnde,
  PainelVida,
  Partes,
} from '../partes';
import type { Tinta } from '../cores';
import type { NomeIcone } from '../icones';
import {
  CENA,
  comprimento,
  escala,
  LADOS,
  LARGURA,
  sortearNome,
  tracado,
  viagem,
  type Filtro,
  type Linha,
  type Marco,
  type Telhas,
  type TipoGrade,
  type TipoLinha,
  type TipoMarco,
} from './modelo';
import {
  abrirArquivo,
  abrirExemplo,
  concluirLinha,
  muda,
  nomeArquivo,
  nova,
  salvar,
  terreno,
  tirar,
  usar,
  vista,
  type Ferramenta,
} from './estado';
import type { Operacao } from './terreno';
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
  Vezes,
} from '../mapa/controles';
import { useTeclas } from '../mapa/teclas';
import { PainelNevoa } from '../mapa/PainelNevoa';
import { ForcaDaFumaca, PainelVulcao } from '../mapa/PainelVulcao';
import { Tela } from './Tela';

const TERRENO: [Operacao, string, NomeIcone, string][] = [
  ['terra', 'Terra', 'relevo', 'Faz surgir terra no mar, com costa recortada.'],
  ['mar', 'Mar', 'onda', 'Afunda a terra e abre baías e estreitos.'],
  ['colinas', 'Colinas', 'relevo', 'Ondula o terreno, sem mexer nas serras.'],
  [
    'montanhas',
    'Montanhas',
    'pico',
    'Levanta cordilheiras. Repassar não empilha: solte e pinte de novo para subir mais.',
  ],
  ['planalto', 'Aplainar', 'nivel', 'Nivela tudo na altura de onde você começou.'],
  ['subir', 'Subir', 'abre', 'Ergue aos poucos enquanto o botão está apertado.'],
  ['descer', 'Descer', 'desce', 'Abaixa aos poucos enquanto o botão está apertado.'],
  ['suavizar', 'Suavizar', 'baixa', 'Arredonda relevos ásperos.'],
];
const CLIMA: [Operacao, string, string][] = [
  ['planicie', 'Planície', '#7c8a45'],
  ['floresta', 'Floresta', '#38502a'],
  ['lavoura', 'Lavouras', '#c4ac5c'],
  ['estepe', 'Estepe', '#b2a060'],
  ['deserto', 'Deserto', '#d6b882'],
  ['pantano', 'Pântano', '#545a36'],
  ['neve', 'Neve', '#e6ecf2'],
  ['rocha', 'Rocha', '#847a6c'],
  ['vulcanica', 'Terra vulcânica', '#4a4240'],
  ['lava', 'Lava', '#e2541c'],
  ['lago', 'Lago', '#3c7284'],
];
const LINHAS: [TipoLinha, string, NomeIcone, string][] = [
  ['rio', 'Rio', 'rio', 'Comece na nascente: ele alarga até a foz.'],
  ['estrada', 'Estrada', 'estrada', 'As pontas encostam em cidades e em outras estradas.'],
  ['trilha', 'Trilha', 'livre', 'Caminho estreito, tracejado.'],
  ['rota', 'Rota marítima', 'onda', 'Tracejado claro sobre a água.'],
];
const LUGARES: [string, [TipoMarco, string, NomeIcone][]][] = [
  [
    'Povoados',
    [
      ['capital', 'Capital', 'castelo'],
      ['cidade', 'Cidade', 'cidade'],
      ['vila', 'Vila', 'telhado'],
      ['porto', 'Porto', 'onda'],
      ['acampamento', 'Acampamento', 'contorno'],
    ],
  ],
  [
    'Construções',
    [
      ['castelo', 'Castelo', 'castelo'],
      ['torre', 'Torre', 'chamine'],
      ['templo', 'Templo', 'coluna'],
      ['farol', 'Farol', 'luz'],
      ['mina', 'Mina', 'vao'],
    ],
  ],
  [
    'Perigos e mistérios',
    [
      ['ruina', 'Ruína', 'baixa'],
      ['caverna', 'Caverna', 'vao'],
      ['covil', 'Covil', 'pico'],
      ['pedras', 'Círculo de pedras', 'coluna'],
      ['vortice', 'Vórtice', 'gira'],
    ],
  ],
  ['Natureza', [['vulcao', 'Vulcão', 'fogo']]],
  ['Só o nome', [['area', 'Nome de área', 'texto']]],
];
const NOME_MARCO = Object.fromEntries(
    LUGARES.flatMap(([, l]) => l.map(([t, n]) => [t, n])),
  ) as Record<TipoMarco, string>,
  NOME_LINHA = Object.fromEntries(LINHAS.map(([t, n]) => [t, n])) as Record<TipoLinha, string>;
const COM_TELHADO: TipoMarco[] = [
  'capital',
  'cidade',
  'vila',
  'porto',
  'castelo',
  'torre',
  'templo',
  'farol',
  'mina',
];
const POVOADO: TipoMarco[] = ['capital', 'cidade', 'vila', 'porto'];
const ehClima = (o: Operacao) => CLIMA.some((c) => c[0] === o);
const HORAS: [string, number, number][] = [
  ['Amanhecer', 90, 14],
  ['Manhã', 115, 38],
  ['Meio-dia', 180, 64],
  ['Tarde', 315, 38],
  ['Entardecer', 270, 13],
];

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
                nome: sortearNome(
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
        {m.tipo === 'vulcao' ? (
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
            min={0.5}
            max={area ? 3 : 2.5}
            passo={0.1}
            texto={`${num(m.tamanho ?? 1)}×`}
            mudar={(tamanho) => muda.marco(m.id, { tamanho }, 'tam')}
          />
        )}
        {!['area', 'vortice', 'vulcao'].includes(m.tipo) && (
          <Barra
            rotulo="Giro"
            valor={m.giro ?? 0}
            min={0}
            max={345}
            passo={15}
            texto={`${m.giro ?? 0}°`}
            mudar={(giro) => muda.marco(m.id, { giro }, 'giro')}
          />
        )}
        {m.tipo === 'vortice' && (
          <label className="campo">
            <span>Cor</span>
            <input
              type="color"
              aria-label="Cor do vórtice"
              value={m.cor ?? '#8a5cf0'}
              onChange={(e) => muda.marco(m.id, { cor: e.target.value }, 'cor')}
            />
          </label>
        )}
        {COM_TELHADO.includes(m.tipo) && (
          <label className="campo">
            <span>Telhados</span>
            <select
              value={m.telhado ?? ''}
              onChange={(e) =>
                muda.marco(m.id, { telhado: (e.target.value as Telhas) || undefined })
              }
            >
              <option value="">Como na região</option>
              <option value="comum">Comuns</option>
              <option value="oriental">Orientais</option>
            </select>
          </label>
        )}
      </section>
      {COM_TELHADO.includes(m.tipo) && (
        <section>
          <PainelTons
            curto
            t={m.tons}
            base={s.r.tons}
            por={(tons, junto) => muda.marco(m.id, { tons }, junto)}
          />
        </section>
      )}
      {!area && m.tipo !== 'vulcao' && (
        <Encaixe
          mapa={m.mapa}
          onde="na região"
          mudar={(mapa) => muda.marco(m.id, { mapa })}
          aviso={(aviso) => s.por({ aviso })}
          cidade={{
            criar: POVOADO.includes(m.tipo)
              ? async () => (await import('../cidade/ligacao')).criarCidade(s.r, terreno, m)
              : undefined,
            doEditor: async () => (await import('../cidade/ligacao')).cidadeAberta(),
          }}
        />
      )}
      <section>
        <h2>Anotações</h2>
        <textarea
          className="notas"
          aria-label="Anotações do lugar"
          placeholder="Só aparecem aqui, não na imagem"
          value={m.notas ?? ''}
          onChange={(e) => muda.marco(m.id, { notas: e.target.value }, 'notas')}
        />
        <div className="linha">
          <button onClick={() => tirar(s.sel)}>Remover</button>
        </div>
      </section>
    </>
  );
}
function DaLinha({ l }: { l: Linha }) {
  const { r, sel } = usar(),
    z = escala(r.lado),
    km = comprimento(tracado(l, z)),
    rio = l.tipo === 'rio';
  const nota = {
    rio: `${num(km)} km da nascente à foz`,
    rota: `${num(km)} km`,
    estrada: viagem(km, r.kmDia),
    trilha: viagem(km, r.kmDia),
  };
  return (
    <PainelLinha
      titulo={NOME_LINHA[l.tipo]}
      l={l}
      mudar={(d, tag) => {
        muda.linha(l.id, d, tag);
      }}
      tirar={() => {
        tirar(sel);
      }}
      nota={nota[l.tipo]}
      largura={
        <Vezes
          rotulo={rio ? 'Largura na foz' : 'Largura'}
          v={l.largura}
          base={LARGURA[l.tipo] * z}
          casas={3}
          por={(largura) => {
            muda.linha(l.id, { largura }, 'larg');
          }}
        />
      }
      botoes={
        rio && (
          <button
            onClick={() => {
              muda.linha(l.id, { pontos: [...l.pontos].reverse() });
            }}
          >
            Inverter o curso
          </button>
        )
      }
    />
  );
}
function Exportar() {
  const s = usar(),
    [px, setPx] = useState(4096),
    [nomes, setNomes] = useState(true),
    [grade, setGrade] = useState(true),
    [ocupado, fotos] = useFotos((aviso) => {
      s.por({ aviso });
    }),
    temGrade = s.r.grade.tipo !== 'nenhuma',
    cel = (px * s.r.grade.km) / s.r.lado;
  const foto = (inteiro: boolean) => () => {
    const m = vista.motor;
    if (!m) return;
    const tirar = () => m.fotografar(inteiro ? px : 3840, inteiro, { nomes, grade });
    fotos([{ nome: `${nomeArquivo()}-${inteiro ? 'mapa' : 'vista'}`, tirar }]);
  };
  return (
    <>
      <div className="controles">
        <Tamanho rotulo="Tamanho do mapa" v={px} por={setPx} texto={quadrada} />
        <Marca v={nomes} por={setNomes}>
          Nomes dos lugares
        </Marca>
        {temGrade && (
          <Marca v={grade} por={setGrade}>
            Grade
          </Marca>
        )}
      </div>
      <BotoesDeFoto ocupado={ocupado} mapa={foto(true)} atual={foto(false)} />
      <p className="dica">
        O mapa inteiro sai visto de cima, sem margem.
        {temGrade && ` Cada casa da grade tem ${num(cel)} pixels de largura.`}
      </p>
    </>
  );
}
const CORES: [Tinta, string][] = [
  ['grama', 'Campos'],
  ['arvores', 'Florestas'],
  ['pedra', 'Rochas'],
  ['terra', 'Estradas e solo'],
  ['agua', 'Água'],
  ['areia', 'Areia'],
  ['lavoura', 'Lavouras'],
];
function Cena() {
  const s = usar(),
    c = s.r.cena,
    [q, setQ] = useState<'luz' | 'aspecto' | 'cores' | 'vida'>('luz'),
    partes = (
      <Partes
        l={[
          ['luz', 'Luz e relevo'],
          ['aspecto', 'Aparência'],
          ['cores', 'Cores'],
          ['vida', 'Vida e clima'],
        ]}
        v={q}
        por={setQ}
      />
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
          dica="Peixes ficam no mar e nos lagos, e vagalumes nas florestas, mais fortes à noite. O vórtice está em Lugares. Tudo sai também nas imagens."
          por={muda.vida}
        />
      </>
    );
  if (q === 'cores')
    return (
      <>
        {partes}
        <PainelCores c={s.r.cores} tintas={CORES} por={muda.cores} />
        <PainelTons t={s.r.tons} por={(tons, junto) => s.mudar((r) => ({ ...r, tons }), junto)} />
      </>
    );
  if (q === 'aspecto')
    return (
      <>
        {partes}
        <div className="juntas">
          <PainelOnde rotulo="Onde a região fica" v={s.r.onde} por={muda.onde} />
          <div className="opcoes" role="group" aria-label="Telhados da região">
            {(
              [
                [undefined, 'Telhados comuns'],
                ['oriental', 'Telhados orientais'],
              ] as const
            ).map(([v, n]) => (
              <button key={n} aria-pressed={s.r.telhado === v} onClick={() => muda.telhado(v)}>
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
                aria-pressed={c.filtro === v}
                onClick={() => muda.cena({ filtro: v })}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <p className="dica">
          Cada povoado ou construção pode ter telhados próprios.
          {s.r.onde === 'ceu' &&
            ' Na ilha no céu, o que passa da beira some, e o mar e os rios caem dela.'}
          {s.r.onde === 'mar' && ' No fundo do mar, as florestas viram algas e corais.'}
        </p>
      </>
    );
  return (
    <>
      {partes}
      <div className="opcoes">
        {HORAS.map(([n, a, e]) => (
          <button
            key={n}
            aria-pressed={!c.noite && c.azimute === a && c.elevacao === e}
            onClick={() => muda.cena({ azimute: a, elevacao: e, noite: undefined })}
          >
            {n}
          </button>
        ))}
        <button
          aria-pressed={!!c.noite}
          onClick={() => muda.cena({ noite: true, azimute: 315, elevacao: 42 })}
        >
          Noite
        </button>
      </div>
      <div className="controles">
        <Barra
          rotulo={c.noite ? 'Direção da lua' : 'Direção do sol'}
          valor={c.azimute}
          min={0}
          max={345}
          passo={15}
          texto={`${c.azimute}°`}
          mudar={(azimute) => muda.cena({ azimute })}
        />
        <Barra
          rotulo={c.noite ? 'Altura da lua' : 'Altura do sol'}
          valor={c.elevacao}
          min={8}
          max={80}
          passo={1}
          texto={`${c.elevacao}°`}
          mudar={(elevacao) => muda.cena({ elevacao })}
        />
        <Barra
          rotulo="Neve acima de"
          valor={c.neve || 5200}
          min={400}
          max={5200}
          passo={100}
          texto={c.neve ? `${num(c.neve)} m` : 'sem neve'}
          mudar={(v) => muda.cena({ neve: v > 5100 ? 0 : v })}
        />
        <Barra
          rotulo="Exagero do relevo"
          valor={c.exagero}
          min={0.6}
          max={3}
          passo={0.1}
          texto={`${num(c.exagero)}×`}
          mudar={(exagero) => muda.cena({ exagero })}
        />
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button className="fraco" onClick={() => muda.cena({ ...CENA, noite: undefined })}>
          Voltar ao normal
        </button>
      </div>
    </>
  );
}
function Grade() {
  const s = usar(),
    g = s.r.grade,
    por = (d: Partial<typeof g>) =>
      s.mudar((r) => ({ ...r, grade: { ...r.grade, ...d } }), 'grade');
  return (
    <>
      <div className="opcoes">
        {(
          [
            ['hex', 'Hexágonos'],
            ['quadrado', 'Quadrados'],
            ['nenhuma', 'Sem grade'],
          ] as [TipoGrade, string][]
        ).map(([v, n]) => (
          <button key={v} aria-pressed={g.tipo === v} onClick={() => por({ tipo: v })}>
            {n}
          </button>
        ))}
      </div>
      <div className="controles">
        {g.tipo !== 'nenhuma' && (
          <Barra
            rotulo="Tamanho da casa"
            valor={g.km}
            min={1}
            max={s.r.lado > 600 ? 500 : s.r.lado > 120 ? 100 : 20}
            passo={s.r.lado > 600 ? 5 : s.r.lado > 120 ? 1 : 0.5}
            texto={`${num(g.km)} km`}
            mudar={(km) => por({ km })}
          />
        )}
        <Barra
          rotulo="Viagem por dia"
          valor={s.r.kmDia}
          min={5}
          max={120}
          passo={5}
          texto={`${s.r.kmDia} km`}
          mudar={(kmDia) => s.mudar((r) => ({ ...r, kmDia }), 'dia')}
        />
      </div>
      <p className="dica">
        A viagem por dia vale para a régua e para as estradas. A pé costuma ser 30 km; a cavalo, uns
        50.
      </p>
    </>
  );
}
function Pincel() {
  const s = usar(),
    p = s.pincel,
    por = (d: Partial<typeof p>) => s.por({ pincel: { ...p, ...d } }),
    z = escala(s.r.lado),
    alt = s.op === 'montanhas' || s.op === 'colinas';
  return (
    <div className="controles">
      <Barra
        rotulo="Tamanho"
        valor={p.raio}
        min={0.5 * z}
        max={20 * z}
        passo={0.25 * z}
        texto={`${num(p.raio * 2)} km`}
        mudar={(raio) => por({ raio })}
      />
      {alt && (
        <Barra
          rotulo="Altura dos picos"
          valor={p.altura}
          min={600}
          max={5000}
          passo={100}
          texto={`${num(p.altura)} m`}
          mudar={(altura) => por({ altura })}
        />
      )}
      {!['terra', 'mar', 'planalto'].includes(s.op) && (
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

/** Barra de escala do mapa, na vista de cima. */

const motor = () => vista.motor;
const semAviso = () => {
  usar.setState({ aviso: '' });
};

const naTerra = (op: Operacao) => {
  usar.setState({ op });
};
const DoTerreno = () => {
  const op = usar((s) => s.op);
  return (
    <>
      <Fila l={TERRENO} v={op} por={naTerra} />
      <Pincel />
      <p className="dica">{TERRENO.find((t) => t[0] === op)?.[3]}</p>
    </>
  );
};
const DICA_CLIMA: Partial<Record<Operacao, string>> = {
  planicie: 'Volta ao campo aberto e tira florestas e lagos.',
  lago: 'A água fica na altura de onde você começou.',
  vulcanica: 'Basalto e cinza. A floresta pintada por cima fica rala e queimada.',
  lava: 'Rios e poças de lava, que brilham à noite. O vulcão inteiro está em Lugares.',
  floresta:
    'O tipo de árvore vale para todas as florestas do mapa. Elas desviam de rios, estradas e lugares. Força menor deixa a mata mais aberta.',
};
const DoClima = () => {
  const { op, r, mudar } = usar();
  return (
    <>
      <Fila l={CLIMA} v={op} por={naTerra} />
      {op === 'floresta' && (
        <Arvores
          rotulo="Árvores das florestas"
          v={r.arvores}
          por={(arvores) => {
            mudar((q) => ({ ...q, arvores }));
          }}
        />
      )}
      <Pincel />
      <p className="dica">
        {DICA_CLIMA[op] ?? 'Um clima toma o lugar do outro; a floresta fica por cima de todos.'}
      </p>
    </>
  );
};
const semTraco = () => {
  usar.setState({ traco: [] });
};
const DasLinhas = () => {
  const { linha, traco } = usar();
  return (
    <>
      <Fila
        l={LINHAS}
        v={linha}
        por={(v) => {
          usar.setState({ linha: v, traco: [] });
        }}
      />
      <p className="dica">{LINHAS.find((t) => t[0] === linha)?.[3]}</p>
      {traco.length > 1 && (
        <div className="opcoes" style={{ marginTop: 8 }}>
          <Tracado concluir={concluirLinha} cancelar={semTraco} />
        </div>
      )}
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
        alto
      />
      {marco === 'vulcao' && (
        <PainelVulcao
          v={molde}
          por={(v) => {
            usar.setState({ molde: v });
          }}
          raios={[0.03, 0.25]}
          alturas={[500, 4500, 100]}
          largura={(d) => `${num(d * r.lado)} km`}
        />
      )}
    </>
  );
};
const SECOES: Partial<Record<string, Secao>> = {
  terreno: ['Terreno', 'Pinte com o botão esquerdo. [ e ] mudam o tamanho.', DoTerreno],
  clima: ['Climas', 'O que cobre o chão. As bordas se misturam sozinhas.', DoClima],
  linha: ['Rios e estradas', 'Clique ponto a ponto. Enter ou clique duplo conclui.', DasLinhas],
  marco: [
    'Lugares',
    'Clique no mapa para colocar. O nome é sorteado e pode ser trocado.',
    DosLugares,
  ],
  cena: ['Ambiente', 'Luz, neve e cores do mapa todo.', Cena],
  grade: ['Grade', 'Casas para contar distância e viagem.', Grade],
  exportar: ['Exportar', 'Imagem para a mesa virtual ou para imprimir.', Exportar],
};
const RECADOS: Partial<Record<string, string>> = {
  regua: 'Clique ponto a ponto para medir. Esc recomeça.',
  apagar: 'Clique em um lugar, rio ou estrada para remover.',
};
type AbaId = Exclude<Ferramenta, 'pincel'> | 'terreno' | 'clima';
/** Abas que são o pincel, com a primeira tinta de cada uma. */
const TINTAS: Partial<Record<AbaId, Operacao>> = { terreno: 'montanhas', clima: 'floresta' };
const ABAS: readonly Aba<AbaId>[] = [
  ['selecionar', 'Selecionar', 'sel', 'Selecionar e mover (S)'],
  ['regua', 'Régua', 'regua', 'Medir distância e viagem (R)'],
  ['apagar', 'Apagar', 'apagar', 'Remover lugares e linhas (X)'],
  ['terreno', 'Terreno', 'pico', 'Terra, mar e relevo'],
  ['clima', 'Climas', 'arvore', 'Florestas, desertos, lagos'],
  ['linha', 'Rios e vias', 'rio', 'Rios, estradas, trilhas e rotas'],
  ['marco', 'Lugares', 'bandeira', 'Cidades, castelos, ruínas e nomes'],
  ['cena', 'Ambiente', 'luz', 'Sol, neve e cores'],
  ['grade', 'Grade', 'hex', 'Hexágonos, quadrados e viagem'],
  ['exportar', 'Exportar', 'mapa', 'Baixar a imagem'],
];
/** Ferramentas que não soltam o que está selecionado. */
const FICA: AbaId[] = ['selecionar'];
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
  const { f, r, pincel, por } = usar.getState(),
    z = escala(r.lado);
  if (f !== 'pincel') return;
  por({ pincel: { ...pincel, raio: Math.max(0.5 * z, Math.min(20 * z, pincel.raio * k)) } });
};
function Nova({ p }: { p: Painel }) {
  const [lado, setLado] = useState(60);
  return (
    <section>
      <h2>Nova região</h2>
      <div className="grupo quebra">
        {LADOS.map(([k, n]) => (
          <button
            key={k}
            aria-pressed={lado === k}
            onClick={() => {
              setLado(k);
            }}
          >
            {n}: {num(k)} km
          </button>
        ))}
      </div>
      <div className="linha">
        <button
          onClick={p.comMenu(() => {
            nova(lado, 'terra');
          })}
        >
          Começar com terra
        </button>
        <button
          onClick={p.comMenu(() => {
            nova(lado, 'mar');
          })}
        >
          Começar com mar
        </button>
      </div>
    </section>
  );
}
const soltar = () => {
  usar.setState({ sel: null });
};
/** Ajustes do lugar ou da linha selecionada. */
function DaSelecao() {
  const { r, sel } = usar();
  if (!sel) return null;
  const m = sel.tipo === 'marco' && r.marcos.find((q) => q.id === sel.id),
    l = sel.tipo === 'linha' && r.linhas.find((q) => q.id === sel.id);
  if (!m && !l) return null;
  return (
    <Ajustes fechar={soltar}>
      {m && <DoMarco key={m.id} m={m} />}
      {l && <DaLinha key={l.id} l={l} />}
    </Ajustes>
  );
}

export function App() {
  const s = usar(),
    p = usePainel(),
    { f, op } = s;
  const ir = irPara(p);
  const pintando = ehClima(op) ? 'clima' : 'terreno',
    ativa: AbaId = f === 'pincel' ? pintando : f;
  useTeclas({
    estado: usar.getState,
    traca: 'linha',
    salvar: () => void salvar(),
    concluir: concluirLinha,
    apagar: () => {
      tirar(usar.getState().sel);
    },
    ir,
    fechar: () => {
      p.setMenu(false);
    },
    pincel: mudarPincel,
  });
  return (
    <div className="app regiao">
      <h1 className="oculto">Construtor de mapas: editor de regiões</h1>
      <Tela />
      <Cabecalho
        s={s}
        p={p}
        oque="a região"
        salvar={salvar}
        abrir={abrirArquivo}
        exemplo={abrirExemplo}
        outros={['construcao', 'cidade', 'mundo']}
        teclas="Botão direito move. Roda aproxima. Shift + botão direito gira. S seleciona, R mede, X apaga. Ctrl+Z desfaz."
        novo={<Nova p={p} />}
        mudarNome={(nome) => {
          s.mudar((q) => ({ ...q, nome }), 'nome');
        }}
      >
        <Vista planta={s.planta} por={s.por} />
      </Cabecalho>
      <Giro rumo={s.rumo} motor={motor} por={s.por} />
      <DaSelecao />
      {!s.carregando && (
        <Chegada
          chave="envio-regiao"
          oque="região"
          atual={s.r.nome}
          pendente={s.pendente}
          salvar={() => void salvar()}
          abrir={(e) => void abrirArquivo(new File([e.dados], `${e.nome}.json`))}
        />
      )}
      <Avisos s={s} some={semAviso} />
      <Escala planta={s.planta} motor={motor} unidade="km" menor={0.5} />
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
