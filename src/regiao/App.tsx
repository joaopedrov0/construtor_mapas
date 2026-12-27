import { useEffect, useRef, useState, type ReactNode } from 'react';
import { baixar } from '../correio';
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
import { Icone, type NomeIcone } from '../icones';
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
          min={0.5}
          max={area ? 3 : 2.5}
          passo={0.1}
          texto={`${num(m.tamanho ?? 1)}×`}
          mudar={(tamanho) => muda.marco(m.id, { tamanho }, 'tam')}
        />
        {!area && m.tipo !== 'vortice' && (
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
      {!area && (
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
  const s = usar(),
    z = escala(s.r.lado),
    km = comprimento(tracado(l, z)),
    base = LARGURA[l.tipo] * z;
  return (
    <section>
      <h2>{NOME_LINHA[l.tipo]}</h2>
      <label className="campo">
        <span>Nome</span>
        <input
          aria-label="Nome da linha"
          value={l.nome ?? ''}
          placeholder="Sem nome"
          onChange={(e) => muda.linha(l.id, { nome: e.target.value }, 'nome')}
        />
      </label>
      <p className="nota">
        {l.tipo === 'rio'
          ? `${num(km)} km da nascente à foz`
          : l.tipo === 'rota'
            ? `${num(km)} km`
            : viagem(km, s.r.kmDia)}
      </p>
      <Barra
        rotulo={l.tipo === 'rio' ? 'Largura na foz' : 'Largura'}
        valor={l.largura / base}
        min={0.5}
        max={3}
        passo={0.1}
        texto={`${num(l.largura / base)}×`}
        mudar={(v) => muda.linha(l.id, { largura: +(v * base).toFixed(3) }, 'larg')}
      />
      <p className="nota">Arraste os pontos amarelos para mudar o trajeto.</p>
      <div className="linha">
        {l.tipo === 'rio' && (
          <button onClick={() => muda.linha(l.id, { pontos: [...l.pontos].reverse() })}>
            Inverter o curso
          </button>
        )}
        <button onClick={() => tirar(s.sel)}>Remover</button>
      </div>
    </section>
  );
}
function Exportar() {
  const s = usar(),
    [px, setPx] = useState(4096),
    [nomes, setNomes] = useState(true),
    [grade, setGrade] = useState(true),
    [ocupado, setOcupado] = useState(false);
  const tirarFoto = async (inteiro: boolean) => {
    setOcupado(true);
    s.por({ aviso: 'Gerando a imagem…' });
    await new Promise((ok) => setTimeout(ok, 60));
    try {
      const c = vista.motor!.fotografar(inteiro ? px : 3840, inteiro, { nomes, grade }),
        b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
      if (!b) throw new Error('O navegador não conseguiu gerar a imagem. Tente um tamanho menor.');
      baixar(b, `${nomeArquivo()}-${inteiro ? 'mapa' : 'vista'}-${c.width}x${c.height}.png`);
      s.por({ aviso: '' });
    } catch (e) {
      s.por({ aviso: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  };
  const cel = (px * s.r.grade.km) / s.r.lado;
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
        <label className="marca">
          <input type="checkbox" checked={nomes} onChange={(e) => setNomes(e.target.checked)} />
          Nomes dos lugares
        </label>
        {s.r.grade.tipo !== 'nenhuma' && (
          <label className="marca">
            <input type="checkbox" checked={grade} onChange={(e) => setGrade(e.target.checked)} />
            Grade
          </label>
        )}
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button className="forte" disabled={ocupado} onClick={() => tirarFoto(true)}>
          PNG do mapa inteiro
        </button>
        <button disabled={ocupado} onClick={() => tirarFoto(false)}>
          PNG da vista atual
        </button>
      </div>
      <p className="dica">
        O mapa inteiro sai visto de cima, sem margem.
        {s.r.grade.tipo !== 'nenhuma' && ` Cada casa da grade tem ${num(cel)} pixels de largura.`}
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
      const km = (2 * m.cam.dist * Math.tan((16 * Math.PI) / 180)) / m.altu,
        n = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].find((v) => v / km > 70) ?? 500;
      setE((a) => (a && a[0] === n && Math.abs(a[1] - n / km) < 0.5 ? a : [n, n / km]));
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
        {num(e[0])} km
        <i style={{ width: e[1] }} />
      </p>
    )
  );
}

export function App() {
  const s = usar(),
    { r, f } = s,
    [menu, setMenu] = useState(false),
    [lado, setLado] = useState(60),
    [recolhida, setRecolhida] = useState(false),
    arquivo = useRef<HTMLInputElement>(null),
    menuRef = useRef<HTMLDivElement>(null);
  const ir = (n: Ferramenta, d: Partial<Parameters<typeof s.por>[0]> = {}) => {
      s.por({ f: n, traco: [], ...(n === 'selecionar' ? {} : { sel: null }), ...d });
      setRecolhida(false);
    },
    reg = f === 'pincel' ? (ehClima(s.op) ? 'clima' : 'terreno') : f;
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
          else if (q.f === 'linha' && q.traco.length) q.por({ traco: q.traco.slice(0, -1) });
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
      } else if (k === 'enter' && q.f === 'linha') {
        e.preventDefault();
        concluirLinha();
      } else if (k === 'delete' || k === 'backspace') {
        if (q.traco.length) q.por({ traco: q.traco.slice(0, -1) });
        else tirar(q.sel);
      } else if (k === 's') ir('selecionar');
      else if (k === 'r') ir('regua');
      else if (k === 'x') ir('apagar');
      else if ((k === '[' || k === ']') && q.f === 'pincel') {
        const z = escala(q.r.lado);
        q.por({
          pincel: {
            ...q.pincel,
            raio: Math.max(0.5 * z, Math.min(20 * z, q.pincel.raio * (k === ']' ? 1.2 : 1 / 1.2))),
          },
        });
      }
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);
  const comMenu = (g: () => void) => () => {
      setMenu(false);
      g();
    },
    m = s.sel?.tipo === 'marco' ? r.marcos.find((q) => q.id === s.sel!.id) : null,
    l = s.sel?.tipo === 'linha' ? r.linhas.find((q) => q.id === s.sel!.id) : null,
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
          <Pincel />
          <p className="dica">{TERRENO.find((t) => t[0] === s.op)?.[3]}</p>
        </>,
      ],
      clima: [
        'Climas',
        'O que cobre o chão. As bordas se misturam sozinhas.',
        <>
          <div className="fila">
            {CLIMA.map(([o, n, c]) => (
              <button key={o} aria-pressed={s.op === o} onClick={() => s.por({ op: o })}>
                <i style={{ background: c }} />
                <span>{n}</span>
              </button>
            ))}
          </div>
          {s.op === 'floresta' && (
            <div
              className="opcoes"
              role="group"
              aria-label="Árvores das florestas"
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
                  aria-pressed={s.r.arvores === v}
                  onClick={() => s.mudar((r) => ({ ...r, arvores: v }))}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
          <Pincel />
          <p className="dica">
            {s.op === 'planicie'
              ? 'Volta ao campo aberto e tira florestas e lagos.'
              : s.op === 'lago'
                ? 'A água fica na altura de onde você começou.'
                : s.op === 'floresta'
                  ? 'O tipo de árvore vale para todas as florestas do mapa. Elas desviam de rios, estradas e lugares. Força menor deixa a mata mais aberta.'
                  : 'Um clima toma o lugar do outro; a floresta fica por cima de todos.'}
          </p>
        </>,
      ],
      linha: [
        'Rios e estradas',
        'Clique ponto a ponto. Enter ou clique duplo conclui.',
        <>
          <div className="fila">
            {LINHAS.map(([o, n, i]) => (
              <button
                key={o}
                aria-pressed={s.linha === o}
                onClick={() => s.por({ linha: o, traco: [] })}
              >
                <Icone n={i} t={26} />
                <span>{n}</span>
              </button>
            ))}
          </div>
          <p className="dica">{LINHAS.find((t) => t[0] === s.linha)?.[3]}</p>
          {s.traco.length > 1 && (
            <div className="opcoes" style={{ marginTop: 8 }}>
              <button className="forte" onClick={concluirLinha}>
                Concluir
              </button>
              <button onClick={() => s.por({ traco: [] })}>Cancelar</button>
            </div>
          )}
        </>,
      ],
      marco: [
        'Lugares',
        'Clique no mapa para colocar. O nome é sorteado e pode ser trocado.',
        <div className="paleta">
          {LUGARES.map(([g, q]) => (
            <div key={g}>
              <h3>{g}</h3>
              <div className="fila">
                {q.map(([t, n, i]) => (
                  <button
                    key={t}
                    aria-pressed={s.marco === t}
                    style={{ height: 72 }}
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
      cena: ['Ambiente', 'Luz, neve e cores do mapa todo.', <Cena />],
      grade: ['Grade', 'Casas para contar distância e viagem.', <Grade />],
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
    <div className="app regiao">
      <h1 className="oculto">Construtor de mapas: editor de regiões</h1>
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
              aria-label="Nome da região"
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
                <button onClick={comMenu(abrirExemplo)}>Exemplo</button>
              </div>
              <section>
                <h2>Nova região</h2>
                <div className="grupo quebra">
                  {LADOS.map(([k, n]) => (
                    <button key={k} aria-pressed={lado === k} onClick={() => setLado(k)}>
                      {n}: {num(k)} km
                    </button>
                  ))}
                </div>
                <div className="linha">
                  <button onClick={comMenu(() => nova(lado, 'terra'))}>Começar com terra</button>
                  <button onClick={comMenu(() => nova(lado, 'mar'))}>Começar com mar</button>
                </div>
              </section>
              <section>
                <h2>Outros mapas</h2>
                <p className="nota">
                  <a href="./index.html">Editor de construções</a>: casas, castelos e cavernas por
                  dentro.
                  <br />
                  <a href="./cidade.html">Editor de cidades</a>: bairros, ruas e movimento.
                  <br />
                  <a href="./mundo.html">Editor de mundo</a>: continentes, países e mares.
                </p>
              </section>
              <section>
                <h2>Mouse e teclado</h2>
                <p className="nota">
                  Botão direito move. Roda aproxima. Shift + botão direito gira. S seleciona, R
                  mede, X apaga. Ctrl+Z desfaz.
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
                  : 'Baixa a região em um arquivo (Ctrl+S)'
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
            onClick={() => {
              girar(-vista.motor!.cam.rumo);
            }}
          >
            <span className="bussola" style={{ transform: `rotate(${s.rumo}deg)` }}>
              <Icone n="norte" />
            </span>
          </button>
        </div>
      </div>
      {(m || l) && (
        <aside className="placa" aria-label="Ajustes">
          <button
            className="ic fecha"
            aria-label="Fechar ajustes"
            title="Fechar"
            onClick={() => s.por({ sel: null })}
          >
            <Icone n="fecha" t={16} />
          </button>
          {m ? <DoMarco key={m.id} m={m} /> : <DaLinha key={l!.id} l={l!} />}
        </aside>
      )}
      {!s.carregando && (
        <Chegada
          chave="envio-regiao"
          oque="região"
          atual={r.nome}
          pendente={s.pendente}
          salvar={salvar}
          abrir={(e) => abrirArquivo(new File([e.dados], `${e.nome}.json`))}
        />
      )}
      {s.aviso && (
        <p className="placa aviso" role="status">
          {s.aviso}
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
            <p className="dica">Clique ponto a ponto para medir. Esc recomeça.</p>
          </div>
        )}
        {f === 'apagar' && (
          <div className="placa bandeja curta">
            <p className="dica">Clique em um lugar, rio ou estrada para remover.</p>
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
          {aba('regua', 'Régua', 'regua', 'Medir distância e viagem (R)', () => ir('regua'))}
          {aba('apagar', 'Apagar', 'apagar', 'Remover lugares e linhas (X)', () => ir('apagar'))}
          <i className="risco" />
          {aba('terreno', 'Terreno', 'pico', 'Terra, mar e relevo', () =>
            ir('pincel', { op: 'montanhas' }),
          )}
          {aba('clima', 'Climas', 'arvore', 'Florestas, desertos, lagos', () =>
            ir('pincel', { op: 'floresta' }),
          )}
          {aba('linha', 'Rios e vias', 'rio', 'Rios, estradas, trilhas e rotas', () => ir('linha'))}
          {aba('marco', 'Lugares', 'bandeira', 'Cidades, castelos, ruínas e nomes', () =>
            ir('marco'),
          )}
          {aba('cena', 'Ambiente', 'luz', 'Sol, neve e cores', () => ir('cena'))}
          {aba('grade', 'Grade', 'hex', 'Hexágonos, quadrados e viagem', () => ir('grade'))}
          {aba('exportar', 'Exportar', 'mapa', 'Baixar a imagem', () => ir('exportar'))}
        </nav>
      </footer>
    </div>
  );
}
