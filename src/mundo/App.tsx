import { useEffect, useRef, useState, type ReactNode } from 'react';
import { baixar, guardarItem, lerItem, type Envio } from '../correio';
import { Icone, type NomeIcone } from '../icones';
import { Barra, num, PainelCores } from '../partes';
import { CONJUNTOS_MUNDO, NATURAL_MUNDO, type Tinta } from '../cores';
import { comprimento } from '../regiao/modelo';
import { guardar as guardarTerreno, type Copia as Relevo } from '../regiao/terreno';
import {
  ENFEITE,
  LARG,
  nomePais,
  sortearNome,
  TEXTO,
  viagem,
  type Estilo,
  type Linha,
  type Marco,
  type Mundo,
  type TipoLinha,
  type TipoMarco,
} from './modelo';
import { diametro } from './globo';
import { pedaco, TAMANHOS } from './recorte';
import {
  abrirArquivo,
  BASE,
  concluirLinha,
  criarRegiao,
  muda,
  nomeArquivo,
  nomearPais,
  novoPais,
  salvar,
  sortear,
  tirar,
  tirarPais,
  usar,
  vazio,
  vista,
  type Ferramenta,
} from './estado';
import type { Operacao } from './papel';
import { Tela } from './Tela';

const TERRA: [Operacao, string, NomeIcone, string][] = [
  ['terra', 'Terra', 'contorno', 'Faz surgir terra, com costa recortada.'],
  ['mar', 'Mar', 'onda', 'Abre mares, baías e canais. Apaga o que havia em cima.'],
  ['montanhas', 'Montanhas', 'pico', 'Espalha picos. Força menor deixa a serra mais rala.'],
  ['colinas', 'Colinas', 'relevo', 'Morros baixos, bons para a beira das serras.'],
];
const CLIMA: [Operacao, string, string][] = [
  ['limpar', 'Campo', '#e6dcae'],
  ['floresta', 'Floresta', '#6f8a4c'],
  ['selva', 'Selva', '#3f7a44'],
  ['estepe', 'Estepe', '#cdbb77'],
  ['deserto', 'Deserto', '#d9ab5f'],
  ['pantano', 'Pântano', '#7f8a5a'],
  ['neve', 'Neve', '#f4f6f4'],
];
const LINHAS: [TipoLinha, string, NomeIcone, string][] = [
  ['rio', 'Rio', 'rio', 'Comece na nascente: ele alarga até a foz.'],
  ['estrada', 'Estrada', 'estrada', 'As pontas encostam nas cidades.'],
  ['rota', 'Rota marítima', 'onda', 'Pontilhado sobre o mar.'],
  ['muralha', 'Muralha', 'parede', 'Uma grande barreira entre dois pontos.'],
];
const LUGARES: [string, [TipoMarco, string, NomeIcone][]][] = [
  [
    'Povoados',
    [
      ['capital', 'Capital', 'castelo'],
      ['cidade', 'Cidade', 'cidade'],
      ['vila', 'Vila', 'telhado'],
      ['porto', 'Porto', 'onda'],
    ],
  ],
  [
    'Marcos',
    [
      ['fortaleza', 'Fortaleza', 'castelo'],
      ['ruina', 'Ruína', 'coluna'],
      ['maravilha', 'Maravilha', 'luz'],
    ],
  ],
  [
    'Nomes',
    [
      ['nome', 'Terra', 'texto'],
      ['mar', 'Mar', 'texto'],
      ['titulo', 'Título', 'bandeira'],
    ],
  ],
  ['Mapa regional', [['regiao', 'Região', 'contorno']]],
  [
    'Enfeites',
    [
      ['rosa', 'Rosa dos ventos', 'norte'],
      ['navio', 'Navio', 'ponte'],
      ['serpente', 'Serpente', 'rio'],
    ],
  ],
];
const NOME_MARCO = Object.fromEntries(
    LUGARES.flatMap(([g, l]) =>
      l.map(([t, n]) => [t, g === 'Nomes' && t !== 'titulo' ? `Nome de ${n.toLowerCase()}` : n]),
    ),
  ) as Record<TipoMarco, string>,
  NOME_LINHA = Object.fromEntries(LINHAS.map(([t, n]) => [t, n])) as Record<TipoLinha, string>;
const NIVEIS: [string, number][] = [
    ['Pouca', 0.24],
    ['Média', 0.36],
    ['Muita', 0.5],
  ],
  BLOCOS: [string, number][] = [
    ['Um continente', 1],
    ['Alguns', 2],
    ['Arquipélago', 4],
  ];

const trocarGlobo = () => {
  const s = usar.getState();
  s.por({
    globo: !s.globo,
    traco: [],
    sel: null,
    ...(['cena', 'grade', 'exportar'].includes(s.f) ? {} : { f: 'selecionar' as const }),
  });
};
/** Região guardada em um lugar do mundo. */
function MapaDoLugar({ m }: { m: Marco }) {
  const arq = useRef<HTMLInputElement>(null),
    s = usar(),
    por = (texto: string) => {
      try {
        const d = JSON.parse(texto);
        if (d?.tipo !== 'regiao' || !d.terreno) throw 0;
        muda.marco(m.id, { mapa: { nome: String(d.nome || 'Região sem nome'), dados: texto } });
      } catch {
        s.por({ aviso: 'Este arquivo não é uma região do Construtor.' });
      }
    };
  const doEditor = async () => {
    try {
      const v = await lerItem<{ r: object; c: Relevo }>('aberta');
      if (!v) {
        s.por({ aviso: 'Não há região aberta no outro editor deste navegador.' });
        return;
      }
      por(JSON.stringify({ ...v.r, terreno: await guardarTerreno(v.c) }));
    } catch (e) {
      s.por({ aviso: (e as Error).message });
    }
  };
  const abrir = async () => {
    const w = window.open('about:blank', '_blank');
    try {
      await guardarItem('envio-regiao', {
        nome: m.mapa!.nome,
        dados: m.mapa!.dados,
      } satisfies Envio);
      if (w) w.location.href = new URL('./regiao.html?trazer', location.href).href;
      else s.por({ aviso: 'O navegador bloqueou a nova aba.' });
    } catch (e) {
      w?.close();
      s.por({ aviso: (e as Error).message });
    }
  };
  return (
    <section>
      <h2>Mapa regional</h2>
      {m.mapa ? (
        <>
          <p className="nota">{m.mapa.nome}</p>
          <div className="linha">
            <button className="forte" onClick={abrir}>
              Abrir região
            </button>
            <button onClick={() => muda.marco(m.id, { mapa: undefined })}>Desligar</button>
          </div>
        </>
      ) : (
        <p className="nota">
          Crie o mapa regional do quadrado amarelo, já com a costa, as serras e os lugares daqui. Ou
          ligue um que você já tem.
        </p>
      )}
      <label className="campo">
        <span>Pedaço</span>
        <select
          aria-label="Tamanho do pedaço"
          value={m.lado ?? pedaco(s.r)}
          onChange={(e) => muda.marco(m.id, { lado: +e.target.value })}
        >
          {TAMANHOS.map((v) => (
            <option key={v} value={v}>
              {v} × {v} km
            </option>
          ))}
        </select>
      </label>
      <div className="linha">
        {m.mapa ? (
          <button
            title="Troca a região guardada por uma nova, feita do mapa. Ctrl+Z volta atrás."
            onClick={() => criarRegiao(m.id)}
          >
            Refazer do mundo
          </button>
        ) : (
          <button className="forte" onClick={() => criarRegiao(m.id)}>
            Criar região daqui
          </button>
        )}
      </div>
      <div className="linha">
        <button onClick={() => arq.current?.click()}>
          {m.mapa ? 'Trocar arquivo' : 'Escolher arquivo'}
        </button>
        <button title="Usa a região que está aberta agora no outro editor" onClick={doEditor}>
          {m.mapa ? 'Atualizar do editor' : 'Usar a do editor'}
        </button>
      </div>
      <input
        ref={arq}
        type="file"
        accept=".json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) por(await f.text());
        }}
      />
    </section>
  );
}
function DoMarco({ m }: { m: Marco }) {
  const s = usar(),
    tx = TEXTO.includes(m.tipo),
    en = ENFEITE.includes(m.tipo),
    grupo = LUGARES.find(([, l]) => l.some((q) => q[0] === m.tipo))!;
  return (
    <>
      <section>
        <h2>{NOME_MARCO[m.tipo]}</h2>
        {!en && (
          <>
            <label className="campo">
              <span>Nome</span>
              <input
                aria-label="Nome do lugar"
                value={m.nome}
                onChange={(e) => muda.marco(m.id, { nome: e.target.value }, 'nome')}
              />
            </label>
            {m.tipo !== 'titulo' && (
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
            )}
          </>
        )}
        {!tx && !en && (
          <label className="campo">
            <span>Tipo</span>
            <select
              value={m.tipo}
              onChange={(e) => muda.marco(m.id, { tipo: e.target.value as TipoMarco })}
            >
              {LUGARES.slice(0, 2).map(([g, l]) => (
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
        )}
        {m.tipo !== 'regiao' && (
          <Barra
            rotulo="Tamanho"
            valor={m.tamanho ?? 1}
            min={0.5}
            max={tx ? 3.5 : 2.5}
            passo={0.1}
            texto={`${num(m.tamanho ?? 1)}×`}
            mudar={(tamanho) => muda.marco(m.id, { tamanho }, 'tam')}
          />
        )}
        {tx && m.tipo !== 'titulo' && m.tipo !== 'regiao' && (
          <>
            <Barra
              rotulo="Curva"
              valor={m.arco ?? 0}
              min={-1}
              max={1}
              passo={0.05}
              texto={`${Math.round((m.arco ?? 0) * 100)}%`}
              mudar={(arco) => muda.marco(m.id, { arco }, 'arco')}
            />
            <Barra
              rotulo="Giro"
              valor={m.giro ?? 0}
              min={-90}
              max={90}
              passo={5}
              texto={`${m.giro ?? 0}°`}
              mudar={(giro) => muda.marco(m.id, { giro }, 'giro')}
            />
          </>
        )}
        {(en || tx) && (
          <div className="linha">
            <button onClick={() => tirar(s.sel)}>Remover</button>
          </div>
        )}
      </section>
      {!en && m.tipo !== 'titulo' && m.tipo !== 'mar' && <MapaDoLugar m={m} />}
      {grupo && !tx && !en && (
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
      )}
    </>
  );
}
function DaLinha({ l }: { l: Linha }) {
  const s = usar(),
    u = comprimento(vista.motor?.caminho(l) ?? l.pontos);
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
        {l.tipo === 'rio' || l.tipo === 'muralha'
          ? `${num((u * s.r.km) / LARG, 0)} km`
          : viagem(u, s.r, l.tipo === 'rota' ? 'mar' : 'terra')}
      </p>
      <Barra
        rotulo="Largura"
        valor={l.largura / BASE[l.tipo]}
        min={0.5}
        max={3}
        passo={0.1}
        texto={`${num(l.largura / BASE[l.tipo])}×`}
        mudar={(v) => muda.linha(l.id, { largura: +(v * BASE[l.tipo]).toFixed(2) }, 'larg')}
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
function Pincel({ forca = true }: { forca?: boolean }) {
  const s = usar(),
    p = s.pincel,
    por = (d: Partial<typeof p>) => s.por({ pincel: { ...p, ...d } });
  return (
    <div className="controles">
      <Barra
        rotulo="Tamanho"
        valor={p.raio}
        min={6}
        max={220}
        passo={2}
        texto={`${num((p.raio * 2 * s.r.km) / LARG, 0)} km`}
        mudar={(raio) => por({ raio })}
      />
      {forca && (
        <Barra
          rotulo="Força"
          valor={p.forca}
          min={0.1}
          max={1}
          passo={0.05}
          texto={`${Math.round(p.forca * 100)}%`}
          mudar={(v) => por({ forca: v })}
        />
      )}
    </div>
  );
}
function Paises() {
  const s = usar(),
    p = s.r.paises.find((q) => q.n === s.pais),
    modo = s.f === 'balde' ? 'balde' : s.op === 'semPais' ? 'semPais' : 'pais',
    ir = (m: string) => s.por(m === 'balde' ? { f: 'balde' } : { f: 'pincel', op: m as Operacao });
  return (
    <>
      <div className="opcoes">
        {s.r.paises.map((q) => (
          <button
            key={q.n}
            aria-pressed={q.n === s.pais}
            onClick={() =>
              s.por({ pais: q.n, ...(s.op === 'semPais' ? { op: 'pais' as const } : {}) })
            }
            style={{ display: 'flex', alignItems: 'center', gap: 7 }}
          >
            <i style={{ width: 14, height: 14, borderRadius: 4, background: q.cor }} />
            {q.nome || 'Sem nome'}
          </button>
        ))}
        <button onClick={novoPais}>Novo país</button>
      </div>
      {p && (
        <div className="controles">
          <label className="campo">
            <span>Nome</span>
            <input
              aria-label="Nome do país"
              value={p.nome}
              onChange={(e) => muda.pais(p.n, { nome: e.target.value }, 'nomep')}
            />
          </label>
          <label className="campo">
            <span>Cor</span>
            <input
              type="color"
              aria-label="Cor do país"
              value={p.cor}
              onChange={(e) => muda.pais(p.n, { cor: e.target.value }, 'corp')}
            />
          </label>
        </div>
      )}
      {p && (
        <div className="opcoes" style={{ marginTop: 6 }}>
          <button
            onClick={() =>
              muda.pais(p.n, {
                nome: nomePais(
                  Math.random,
                  s.r.paises.map((q) => q.nome),
                ),
              })
            }
          >
            Sortear nome
          </button>
          <button onClick={() => nomearPais(p.n)}>Escrever nome no mapa</button>
          <button onClick={() => tirarPais(p.n)}>Remover país</button>
        </div>
      )}
      <div className="opcoes">
        {[
          ['pais', 'Pintar território'],
          ['balde', 'Preencher área'],
          ['semPais', 'Tirar do país'],
        ].map(([m, n]) => (
          <button key={m} aria-pressed={modo === m} onClick={() => ir(m)}>
            {n}
          </button>
        ))}
      </div>
      {s.f !== 'balde' && <Pincel forca={false} />}
      <p className="dica">
        {modo === 'balde'
          ? 'Clique em uma ilha, continente ou território para passá-lo inteiro a este país.'
          : modo === 'semPais'
            ? 'Volta a ser terra sem dono.'
            : 'Só pinta sobre a terra. As fronteiras aparecem sozinhas.'}
      </p>
    </>
  );
}
function Exportar() {
  const s = usar(),
    [px, setPx] = useState(4096),
    [nomes, setNomes] = useState(true),
    [quadros, setQuadros] = useState(false),
    temQuadro = s.r.marcos.some((q) => q.tipo === 'regiao'),
    [ocupado, setOcupado] = useState(false),
    foto = async () => {
      setOcupado(true);
      s.por({ aviso: 'Gerando a imagem…' });
      await new Promise((ok) => setTimeout(ok, 60));
      try {
        const c = s.globo
            ? vista.motor!.fotografarGlobo(px / 2)
            : vista.motor!.fotografar(px, { nomes, regioes: quadros }),
          b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
        if (!b)
          throw new Error('O navegador não conseguiu gerar a imagem. Tente um tamanho menor.');
        baixar(b, `${nomeArquivo()}${s.globo ? '-globo' : ''}-${c.width}x${c.height}.png`);
        s.por({ aviso: '' });
      } catch (e) {
        s.por({ aviso: (e as Error).message });
      } finally {
        setOcupado(false);
      }
    };
  return (
    <>
      <div className="controles">
        <label className="campo">
          <span>Tamanho</span>
          <select aria-label="Tamanho" value={px} onChange={(e) => setPx(+e.target.value)}>
            {[2048, 4096, 8192].map((v) => (
              <option key={v} value={v}>
                {s.globo ? `${v / 2} × ${v / 2}` : `${v} × ${Math.round((v * 2) / 3)}`}
              </option>
            ))}
          </select>
        </label>
        {!s.globo && (
          <>
            <label className="marca">
              <input type="checkbox" checked={nomes} onChange={(e) => setNomes(e.target.checked)} />
              Nomes dos lugares
            </label>
            {temQuadro && (
              <label className="marca">
                <input
                  type="checkbox"
                  checked={quadros}
                  onChange={(e) => setQuadros(e.target.checked)}
                />
                Quadros das regiões
              </label>
            )}
          </>
        )}
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button className="forte" disabled={ocupado} onClick={foto}>
          Baixar PNG
        </button>
      </div>
      {s.globo ? (
        <p className="dica">Sai o globo inteiro, virado como está agora, com fundo transparente.</p>
      ) : (
        s.r.grade.tipo !== 'nenhuma' && (
          <p className="dica">
            Cada casa da grade tem {num((px * s.r.grade.km) / s.r.km)} pixels de largura.
          </p>
        )
      )}
    </>
  );
}
const CORES: [Tinta, string][] = [
  ['grama', 'Terra firme'],
  ['arvores', 'Florestas'],
  ['pedra', 'Montanhas'],
  ['agua', 'Mar e rios'],
  ['areia', 'Desertos'],
];
function Aparencia() {
  const s = usar(),
    r = s.r;
  return (
    <>
      <div className="opcoes">
        {(
          [
            ['pergaminho', 'Pergaminho'],
            ['atlas', 'Atlas colorido'],
            ['tinta', 'Só tinta'],
          ] as [Estilo, string][]
        ).map(([v, n]) => (
          <button key={v} aria-pressed={r.estilo === v} onClick={() => muda.mundo({ estilo: v })}>
            {n}
          </button>
        ))}
      </div>
      <div className="opcoes">
        <label className="marca">
          <input
            type="checkbox"
            checked={r.moldura}
            onChange={(e) => muda.mundo({ moldura: e.target.checked })}
          />
          Moldura
        </label>
        <label className="marca">
          <input
            type="checkbox"
            checked={r.escala}
            onChange={(e) => muda.mundo({ escala: e.target.checked })}
          />
          Barra de escala
        </label>
      </div>
      {r.estilo === 'tinta' ? (
        <p className="dica">“Só tinta” é preto e branco. As cores valem nos outros dois.</p>
      ) : (
        <PainelCores
          c={r.cores}
          tintas={CORES}
          conjuntos={CONJUNTOS_MUNDO}
          natural={NATURAL_MUNDO}
          brilha={false}
          por={(cores, junto) => s.mudar((q) => ({ ...q, cores }), junto)}
        />
      )}
    </>
  );
}
function Medidas() {
  const s = usar(),
    r = s.r,
    g = r.grade,
    por = (d: Partial<Mundo['grade']>) => muda.mundo({ grade: { ...g, ...d } });
  return (
    <>
      <div className="opcoes">
        {(
          [
            ['nenhuma', 'Sem grade'],
            ['hex', 'Hexágonos'],
            ['quadrado', 'Quadrados'],
          ] as [typeof g.tipo, string][]
        ).map(([v, n]) => (
          <button key={v} aria-pressed={g.tipo === v} onClick={() => por({ tipo: v })}>
            {n}
          </button>
        ))}
      </div>
      <div className="controles">
        <Barra
          rotulo="Largura do mundo"
          valor={r.km}
          min={500}
          max={40000}
          passo={500}
          texto={`${num(r.km)} km`}
          mudar={(km) => muda.mundo({ km })}
        />
        {g.tipo !== 'nenhuma' && (
          <Barra
            rotulo="Tamanho da casa"
            valor={g.km}
            min={50}
            max={1000}
            passo={25}
            texto={`${num(g.km)} km`}
            mudar={(km) => por({ km })}
          />
        )}
        <Barra
          rotulo="Por dia, em terra"
          valor={r.kmDia}
          min={5}
          max={120}
          passo={5}
          texto={`${r.kmDia} km`}
          mudar={(kmDia) => muda.mundo({ kmDia })}
        />
        <Barra
          rotulo="Por dia, no mar"
          valor={r.kmMar}
          min={20}
          max={400}
          passo={10}
          texto={`${r.kmMar} km`}
          mudar={(kmMar) => muda.mundo({ kmMar })}
        />
      </div>
      <p className="dica">
        Mudar a largura não mexe no desenho: só muda quanto ele mede. Como globo, este mundo tem{' '}
        {num(diametro(r.km), 0)} km de diâmetro; a Terra tem 12.742.
      </p>
    </>
  );
}
export function App() {
  const s = usar(),
    { r, f } = s,
    [menu, setMenu] = useState(false),
    [terra, setTerra] = useState(0.36),
    [blocos, setBlocos] = useState(2),
    [paises, setPaises] = useState(8),
    [recolhida, setRecolhida] = useState(false),
    arquivo = useRef<HTMLInputElement>(null),
    menuRef = useRef<HTMLDivElement>(null);
  const ir = (n: Ferramenta, d: Partial<Parameters<typeof s.por>[0]> = {}) => {
      s.por({
        f: n,
        traco: [],
        globo: usar.getState().globo && ['selecionar', 'cena', 'grade', 'exportar'].includes(n),
        ...(n === 'selecionar' ? {} : { sel: null }),
        ...d,
      });
      setRecolhida(false);
    },
    reg =
      f === 'balde' || (f === 'pincel' && (s.op === 'pais' || s.op === 'semPais'))
        ? 'paises'
        : f === 'pincel'
          ? CLIMA.some((c) => c[0] === s.op)
            ? 'clima'
            : 'terra'
          : f;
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
        k = e.key.toLowerCase(),
        ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && k === 's') {
        e.preventDefault();
        salvar();
        return;
      }
      if (
        (e.target as HTMLElement).closest?.(
          'input:not([type=range]):not([type=checkbox]), textarea, select',
        )
      )
        return;
      if (ctrl) {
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
      else if (k === 'g') trocarGlobo();
      else if (k === 'r') ir('regua');
      else if (k === 'x') ir('apagar');
      else if ((k === '[' || k === ']') && q.f === 'pincel')
        q.por({
          pincel: {
            ...q.pincel,
            raio: Math.max(6, Math.min(220, q.pincel.raio * (k === ']' ? 1.2 : 1 / 1.2))),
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
    criar = async () => {
      s.por({ carregando: 'Criando o mundo…' });
      await new Promise((ok) => setTimeout(ok, 60));
      usar.setState({ carregando: '' });
      sortear({ semente: Math.floor(Math.random() * 1e6), terra, blocos, paises });
    },
    m = s.sel?.tipo === 'marco' ? r.marcos.find((q) => q.id === s.sel!.id) : null,
    l = s.sel?.tipo === 'linha' ? r.linhas.find((q) => q.id === s.sel!.id) : null,
    meio = (k: number) => vista.motor?.zoom(k, vista.motor.larg / 2, vista.motor.altu / 2);
  const b = (
      {
        terra: [
          'Terra e relevo',
          'Pinte com o botão esquerdo. [ e ] mudam o tamanho.',
          <>
            <div className="fila">
              {TERRA.map(([o, n, i]) => (
                <button key={o} aria-pressed={s.op === o} onClick={() => s.por({ op: o })}>
                  <Icone n={i} t={26} />
                  <span>{n}</span>
                </button>
              ))}
            </div>
            <Pincel forca={s.op === 'montanhas' || s.op === 'colinas'} />
            <p className="dica">{TERRA.find((t) => t[0] === s.op)?.[3]}</p>
          </>,
        ],
        clima: [
          'Climas',
          'O que cobre a terra.',
          <>
            <div className="fila">
              {CLIMA.map(([o, n, c]) => (
                <button key={o} aria-pressed={s.op === o} onClick={() => s.por({ op: o })}>
                  <i style={{ background: c }} />
                  <span>{n}</span>
                </button>
              ))}
            </div>
            <Pincel />
            <p className="dica">
              {s.op === 'limpar'
                ? 'Volta ao campo aberto: tira climas, árvores e montanhas.'
                : 'As árvores desviam de montanhas, rios e cidades.'}
            </p>
          </>,
        ],
        paises: ['Países', 'Territórios, fronteiras e cores.', <Paises />],
        linha: [
          'Rios e vias',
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
          'Lugares e nomes',
          'Clique no mapa para colocar.',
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
        cena: ['Aparência', 'O mesmo mapa, com outra tinta e outro papel.', <Aparencia />],
        grade: ['Medidas', 'Tamanho do mundo, grade e viagem.', <Medidas />],
        exportar: ['Exportar', 'Imagem para a mesa virtual ou para imprimir.', <Exportar />],
      } as Partial<Record<string, [string, string, ReactNode]>>
    )[reg],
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
      <h1 className="oculto">Construtor de mapas: editor de mundo</h1>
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
              aria-label="Nome do mundo"
              value={r.nome}
              onChange={(e) => muda.mundo({ nome: e.target.value })}
            />
          </div>
          {menu && (
            <div className="placa menu">
              <div className="acoes">
                <button onClick={comMenu(() => arquivo.current?.click())}>Abrir</button>
                <button title="Ctrl+S" onClick={comMenu(salvar)}>
                  Salvar arquivo
                </button>
              </div>
              <section>
                <h2>Criar mundo</h2>
                <div className="grupo quebra">
                  {NIVEIS.map(([n, v]) => (
                    <button key={n} aria-pressed={terra === v} onClick={() => setTerra(v)}>
                      {n} terra
                    </button>
                  ))}
                </div>
                <div className="grupo quebra">
                  {BLOCOS.map(([n, v]) => (
                    <button key={n} aria-pressed={blocos === v} onClick={() => setBlocos(v)}>
                      {n}
                    </button>
                  ))}
                </div>
                <Barra
                  rotulo="Países"
                  valor={paises}
                  min={0}
                  max={16}
                  passo={1}
                  texto={String(paises)}
                  mudar={setPaises}
                />
                <div className="linha">
                  <button className="forte" onClick={comMenu(criar)}>
                    Sortear mundo
                  </button>
                  <button onClick={comMenu(vazio)}>Papel vazio</button>
                </div>
              </section>
              <section>
                <h2>Outros mapas</h2>
                <p className="nota">
                  <a href="./regiao.html">Editor de regiões</a>: um pedaço do mundo, em 3D.
                  <br />
                  <a href="./cidade.html">Editor de cidades</a>: bairros, ruas e movimento.
                  <br />
                  <a href="./index.html">Editor de construções</a>: casas, castelos e cavernas por
                  dentro.
                </p>
              </section>
              <section>
                <h2>Mouse e teclado</h2>
                <p className="nota">
                  Botão direito move. Roda aproxima. S seleciona, R mede, X apaga, G mostra o globo.
                  Ctrl+Z desfaz.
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
        <span />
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
                  : 'Baixa o mundo em um arquivo (Ctrl+S)'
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
            aria-label="Aproximar"
            title="Aproximar"
            onClick={() => meio(0.75)}
          >
            <Icone n="mais" />
          </button>
          <button
            className="ic"
            aria-label="Afastar"
            title="Afastar"
            onClick={() => meio(1 / 0.75)}
          >
            <Icone n="menos" />
          </button>
        </div>
        <div className="placa coluna">
          <button
            className="ic"
            aria-label="Ver como globo"
            title="Ver como globo (G)"
            aria-pressed={s.globo}
            onClick={trocarGlobo}
          >
            <Icone n="globo" />
          </button>
        </div>
      </div>
      {(m || l) && !s.globo && (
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
      <footer>
        {s.globo && !b && (
          <div className="placa bandeja curta">
            <p className="dica">
              Arraste para girar, roda aproxima. Clique duplo volta ao mapa plano naquele ponto.
            </p>
          </div>
        )}
        {f === 'regua' && (
          <div className="placa bandeja curta">
            <p className="dica">Clique ponto a ponto para medir. Esc recomeça.</p>
          </div>
        )}
        {f === 'apagar' && (
          <div className="placa bandeja curta">
            <p className="dica">Clique em um lugar, nome, rio ou via para remover.</p>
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
          {aba('terra', 'Terra', 'pico', 'Continentes, mares e serras', () =>
            ir('pincel', { op: 'terra' }),
          )}
          {aba('clima', 'Climas', 'arvore', 'Florestas, desertos, neve', () =>
            ir('pincel', { op: 'floresta' }),
          )}
          {aba('paises', 'Países', 'bandeira', 'Territórios e fronteiras', () =>
            ir('pincel', { op: 'pais' }),
          )}
          {aba('linha', 'Rios e vias', 'rio', 'Rios, estradas, rotas e muralhas', () =>
            ir('linha'),
          )}
          {aba('marco', 'Lugares', 'cidade', 'Cidades, nomes e enfeites', () => ir('marco'))}
          {aba('cena', 'Aparência', 'cor', 'Papel, tinta e cores', () => ir('cena'))}
          {aba('grade', 'Medidas', 'hex', 'Tamanho, grade e viagem', () => ir('grade'))}
          {aba('exportar', 'Exportar', 'mapa', 'Baixar a imagem', () => ir('exportar'))}
        </nav>
      </footer>
    </div>
  );
}
