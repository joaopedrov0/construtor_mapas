import { useRef, useState } from 'react';
import { guardarItem, lerItem, type Envio } from '../correio';
import type { NomeIcone } from '../icones';
import { Barra, num, PainelCores } from '../partes';
import { CONJUNTOS_MUNDO, type Tinta } from '../cores';
import { comprimento } from '../regiao/modelo';
import { guardar as guardarTerreno, type Copia as Relevo } from '../regiao/terreno';
import {
  ALTU,
  LARG,
  MUDOS,
  nomePais,
  SOLTOS,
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
import { Decalque } from './Decalque';
import { Desenho, Letreiro, Nome } from './DoLugar';
import { FORMATOS } from './formato';
import { mudarFormato } from './fundo';
import { diametro } from './globo';
import { pedaco, TAMANHOS } from './recorte';
import { TONS } from './simbolos';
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
import { H, type Operacao } from './papel';
import {
  Ajustes,
  Avisos,
  BotaoIcone,
  Cabecalho,
  Rodape,
  usePainel,
  type Aba,
  type Painel,
  type Secao,
} from '../mapa/Moldura';
import {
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
  ['devastada', 'Devastada', '#7d7268'],
  ['vulcanica', 'Vulcânica', '#5b2f26'],
  ['cor', 'Cor própria', 'cor'],
];
const LINHAS: [TipoLinha, string, NomeIcone, string][] = [
  ['rio', 'Rio', 'rio', 'Comece na nascente: ele alarga até a foz.'],
  ['estrada', 'Estrada', 'estrada', 'As pontas encostam nas cidades.'],
  ['rota', 'Rota marítima', 'onda', 'Pontilhado sobre o mar.'],
  ['muralha', 'Muralha', 'parede', 'Uma grande barreira entre dois pontos.'],
  ['serra', 'Serra', 'pico', 'Montanhas em fila, seguindo a linha.'],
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
      ['torre', 'Torre', 'muralha'],
      ['templo', 'Templo', 'coluna'],
      ['acampamento', 'Tendas', 'telhado'],
    ],
  ],
  [
    'Natureza',
    [
      ['montanha', 'Montanha', 'pico'],
      ['nevada', 'Pico nevado', 'pico'],
      ['vulcao', 'Vulcão', 'fogo'],
      ['colina', 'Colina', 'relevo'],
      ['arvore', 'Árvore', 'arvore'],
      ['pinho', 'Pinheiro', 'arvore'],
      ['selva', 'Árvore de selva', 'arvore'],
      ['galho', 'Árvore morta', 'arvore'],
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
    ['Pouca terra', 0.24],
    ['Média terra', 0.36],
    ['Muita terra', 0.5],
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
    en = MUDOS.includes(m.tipo),
    grupo = LUGARES.find(([, l]) => l.some((q) => q[0] === m.tipo))!;
  return (
    <>
      <section>
        <h2>{NOME_MARCO[m.tipo]}</h2>
        {!en && (
          <>
            <Nome m={m} />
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
            min={0.3}
            max={tx ? 5 : 6}
            passo={0.1}
            texto={`${num(m.tamanho ?? 1)}×`}
            mudar={(tamanho) => muda.marco(m.id, { tamanho }, 'tam')}
          />
        )}
        <Desenho m={m} />
        {!en && m.tipo !== 'regiao' && <Letreiro m={m} />}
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
  const { r, sel } = usar(),
    u = comprimento(vista.motor?.caminho(l) ?? l.pontos);
  const semViagem = ['rio', 'muralha', 'serra'].includes(l.tipo),
    meio = l.tipo === 'rota' ? 'mar' : 'terra';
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
      nota={semViagem ? `${num((u * r.km) / LARG, 0)} km` : viagem(u, r, meio)}
      largura={
        <Vezes
          v={l.largura}
          base={BASE[l.tipo]}
          casas={2}
          por={(largura) => {
            muda.linha(l.id, { largura }, 'larg');
          }}
        />
      }
      botoes={
        l.tipo === 'rio' && (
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
const tamanhoPlano = (v: number) => `${String(v)} × ${String(Math.round((v * ALTU) / LARG))}`;
const tamanhoGlobo = (v: number) => quadrada(v / 2);
function Exportar() {
  const s = usar(),
    [px, setPx] = useState(4096),
    [nomes, setNomes] = useState(true),
    [quadros, setQuadros] = useState(false),
    [ocupado, fotos] = useFotos((aviso) => {
      s.por({ aviso });
    });
  const { globo } = s,
    { grade, km, marcos } = s.r;
  const foto = () => {
    const m = vista.motor;
    if (!m) return;
    const plano = () => m.fotografar(px, { nomes, regioes: quadros });
    fotos([
      {
        nome: nomeArquivo() + (globo ? '-globo' : ''),
        tirar: globo ? () => m.fotografarGlobo(px / 2) : plano,
      },
    ]);
  };
  const casas =
    grade.tipo !== 'nenhuma' &&
    `Cada casa da grade tem ${num((px * grade.km) / km)} pixels de largura.`;
  const dica = globo
    ? 'Sai o globo inteiro, virado como está agora, com fundo transparente.'
    : casas;
  return (
    <>
      <div className="controles">
        <Tamanho rotulo="Tamanho" v={px} por={setPx} texto={globo ? tamanhoGlobo : tamanhoPlano} />
        {!globo && (
          <Marca v={nomes} por={setNomes}>
            Nomes dos lugares
          </Marca>
        )}
        {!globo && marcos.some((q) => q.tipo === 'regiao') && (
          <Marca v={quadros} por={setQuadros}>
            Quadros das regiões
          </Marca>
        )}
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button className="forte" disabled={ocupado} onClick={foto}>
          Baixar PNG
        </button>
      </div>
      {dica && <p className="dica">{dica}</p>}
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
/** As cores que o estilo usa quando ninguém escolhe outra. */
const naturais = (e: Estilo) => {
  const { papel, mata, luz, mar, areia } = TONS[e];
  return { grama: papel, arvores: mata, pedra: luz, agua: mar, areia };
};
const Urbano = ({ r }: { r: Mundo }) => (
  <>
    <Barra
      rotulo="Tamanho das cidades"
      valor={r.urbano ?? 1}
      min={0.5}
      max={2.5}
      passo={0.1}
      texto={`${num(r.urbano ?? 1)}×`}
      mudar={(urbano) => {
        muda.mundo({ urbano });
      }}
    />
    <p className="dica">
      Neste estilo, navios e monstros não aparecem, e o desenho de cada lugar vira mancha urbana.
    </p>
  </>
);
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
            ['pintado', 'Pintado'],
            ['satelite', 'Satélite'],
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
      {r.estilo === 'satelite' && <Urbano r={r} />}
      {r.estilo === 'tinta' ? (
        <p className="dica">“Só tinta” é preto e branco. As cores valem nos outros estilos.</p>
      ) : (
        <PainelCores
          c={r.cores}
          tintas={CORES}
          conjuntos={CONJUNTOS_MUNDO}
          natural={naturais(r.estilo)}
          brilha={false}
          por={(cores, junto) => s.mudar((q) => ({ ...q, cores }), junto)}
        />
      )}
    </>
  );
}
/** Proporção do papel. Trocar corta ou aumenta em cima e embaixo. */
function Formato() {
  usar((s) => s.antes);
  return (
    <div className="opcoes" role="group" aria-label="Formato do papel">
      {FORMATOS.map(([n, h]) => (
        <button
          key={n}
          aria-pressed={H === h}
          onClick={() => {
            mudarFormato(h);
          }}
        >
          {n}
        </button>
      ))}
    </div>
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
      <Formato />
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
        A barra de escala pode ser arrastada pelo mapa. Mudar a largura não mexe no desenho: só muda
        quanto ele mede. Como globo, este mundo tem {num(diametro(r.km), 0)} km de diâmetro; a Terra
        tem 12.742.
      </p>
    </>
  );
}
const semAviso = () => {
  usar.setState({ aviso: '' });
};

const comTinta = (op: Operacao) => {
  usar.setState({ op });
};
const DaTerra = () => {
  const op = usar((s) => s.op);
  return (
    <>
      <Fila l={TERRA} v={op} por={comTinta} />
      <Pincel forca={op === 'montanhas' || op === 'colinas'} />
      <p className="dica">{TERRA.find((t) => t[0] === op)?.[3]}</p>
    </>
  );
};
const CorPropria = () => (
  <div className="controles">
    <label className="campo">
      <span>Cor da terra</span>
      <input
        type="color"
        aria-label="Cor da terra"
        value={usar((s) => s.tinta)}
        onChange={(e) => {
          usar.setState({ tinta: e.target.value, op: 'cor' });
        }}
      />
    </label>
    <div className="linha">
      <button
        aria-pressed={usar((s) => s.op === 'semCor')}
        onClick={() => {
          comTinta('semCor');
        }}
      >
        Tirar cor
      </button>
    </div>
  </div>
);
const DoClima = () => {
  const op = usar((s) => s.op);
  return (
    <>
      <Fila l={CLIMA} v={op === 'semCor' ? 'cor' : op} por={comTinta} justa />
      {(op === 'cor' || op === 'semCor') && <CorPropria />}
      <Pincel />
      <p className="dica">
        {op === 'limpar'
          ? 'Volta ao campo aberto: tira climas, árvores e montanhas.'
          : 'As árvores desviam de montanhas, rios e cidades.'}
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
  const { marco, tam } = usar();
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
      {SOLTOS.includes(marco) && (
        <div className="controles">
          <Barra
            rotulo="Tamanho ao colocar"
            valor={tam}
            min={0.3}
            max={6}
            passo={0.1}
            texto={`${num(tam)}×`}
            mudar={(v) => {
              usar.setState({ tam: v });
            }}
          />
        </div>
      )}
    </>
  );
};
const SECOES: Partial<Record<string, Secao>> = {
  terra: ['Terra e relevo', 'Pinte com o botão esquerdo. [ e ] mudam o tamanho.', DaTerra],
  clima: ['Climas', 'O que cobre a terra.', DoClima],
  paises: ['Países', 'Territórios, fronteiras e cores.', Paises],
  linha: ['Rios e vias', 'Clique ponto a ponto. Enter ou clique duplo conclui.', DasLinhas],
  marco: ['Lugares e nomes', 'Clique no mapa para colocar.', DosLugares],
  cena: ['Aparência', 'O mesmo mapa, com outra tinta e outro papel.', Aparencia],
  grade: ['Medidas', 'Formato do papel, grade e viagem.', Medidas],
  fundo: ['Decalque', 'Um mapa seu por baixo, para desenhar por cima.', Decalque],
  exportar: ['Exportar', 'Imagem para a mesa virtual ou para imprimir.', Exportar],
};
const RECADOS: Partial<Record<string, string>> = {
  globo: 'Arraste para girar, roda aproxima. Clique duplo volta ao mapa plano naquele ponto.',
  regua: 'Clique ponto a ponto para medir. Esc recomeça.',
  apagar: 'Clique em um lugar, nome, rio ou via para remover.',
};
type AbaId = Exclude<Ferramenta, 'pincel' | 'balde'> | 'terra' | 'clima' | 'paises';
/** Abas que são o pincel, com a primeira tinta de cada uma. */
const TINTAS: Partial<Record<AbaId, Operacao>> = {
  terra: 'terra',
  clima: 'floresta',
  paises: 'pais',
};
const ABAS: readonly Aba<AbaId>[] = [
  ['selecionar', 'Selecionar', 'sel', 'Selecionar e mover (S)'],
  ['regua', 'Régua', 'regua', 'Medir distância e viagem (R)'],
  ['apagar', 'Apagar', 'apagar', 'Remover lugares e linhas (X)'],
  ['terra', 'Terra', 'pico', 'Continentes, mares e serras'],
  ['clima', 'Climas', 'arvore', 'Florestas, desertos, neve'],
  ['paises', 'Países', 'bandeira', 'Territórios e fronteiras'],
  ['linha', 'Rios e vias', 'rio', 'Rios, estradas, rotas e muralhas'],
  ['marco', 'Lugares', 'cidade', 'Cidades, nomes e enfeites'],
  ['fundo', 'Decalque', 'copia', 'Desenhar por cima de uma imagem'],
  ['cena', 'Aparência', 'cor', 'Papel, tinta e cores'],
  ['grade', 'Medidas', 'hex', 'Formato, grade e viagem'],
  ['exportar', 'Exportar', 'mapa', 'Baixar a imagem'],
];
/** Ferramentas que não soltam o que está selecionado. */
const FICA: AbaId[] = ['selecionar'];
/** Ferramentas que servem também com o globo aberto. */
const NO_GLOBO: AbaId[] = ['selecionar', 'cena', 'grade', 'exportar'];
const irPara = (p: Painel) => (id: AbaId) => {
  const op = TINTAS[id];
  usar.setState({
    f: op ? 'pincel' : (id as Ferramenta),
    ...(op && { op }),
    traco: [],
    globo: usar.getState().globo && NO_GLOBO.includes(id),
    ...(FICA.includes(id) ? {} : { sel: null }),
  });
  p.setRecolhida(false);
};

function abaAtiva(f: Ferramenta, op: Operacao): AbaId {
  if (f === 'balde') return 'paises';
  if (f !== 'pincel') return f;
  if (op === 'pais' || op === 'semPais') return 'paises';
  return op === 'semCor' || CLIMA.some((c) => c[0] === op) ? 'clima' : 'terra';
}
/** [ e ] mudam o tamanho do pincel. */
const mudarPincel = (k: number) => {
  const { f, pincel, por } = usar.getState();
  if (f !== 'pincel') return;
  por({ pincel: { ...pincel, raio: Math.max(6, Math.min(220, pincel.raio * k)) } });
};
/** Uma escolha entre botões, dentro do menu. */
const Niveis = ({ l, v, por }: { l: [string, number][]; v: number; por: (v: number) => void }) => (
  <div className="grupo quebra">
    {l.map(([n, k]) => (
      <button
        key={n}
        aria-pressed={v === k}
        onClick={() => {
          por(k);
        }}
      >
        {n}
      </button>
    ))}
  </div>
);
function Novo({ p }: { p: Painel }) {
  const [terra, setTerra] = useState(0.36),
    [blocos, setBlocos] = useState(2),
    [paises, setPaises] = useState(8);
  const criar = () => {
    usar.setState({ carregando: 'Criando o mundo…' });
    setTimeout(() => {
      usar.setState({ carregando: '' });
      sortear({ semente: Math.floor(Math.random() * 1e6), terra, blocos, paises });
    }, 60);
  };
  return (
    <section>
      <h2>Criar mundo</h2>
      <Niveis l={NIVEIS} v={terra} por={setTerra} />
      <Niveis l={BLOCOS} v={blocos} por={setBlocos} />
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
        <button className="forte" onClick={p.comMenu(criar)}>
          Sortear mundo
        </button>
        <button onClick={p.comMenu(vazio)}>Papel vazio</button>
      </div>
    </section>
  );
}
const soltar = () => {
  usar.setState({ sel: null });
};
/** Ajustes do lugar ou da linha selecionada. */
function DaSelecao() {
  const { r, sel, globo } = usar();
  if (!sel || globo) return null;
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
const aproximar = (k: number) => () => {
  const m = vista.motor;
  m?.zoom(k, m.larg / 2, m.altu / 2);
};
const Camera = ({ globo }: { globo: boolean }) => (
  <div className="trilho">
    <div className="placa coluna" role="group" aria-label="Câmera">
      <BotaoIcone
        nome="Enquadrar"
        dica="Enquadrar tudo"
        icone="enq"
        onClick={() => vista.motor?.enquadrar()}
      />
      <BotaoIcone nome="Aproximar" icone="mais" onClick={aproximar(0.75)} />
      <BotaoIcone nome="Afastar" icone="menos" onClick={aproximar(1 / 0.75)} />
    </div>
    <div className="placa coluna">
      <BotaoIcone
        nome="Ver como globo"
        dica="Ver como globo (G)"
        icone="globo"
        aria-pressed={globo}
        onClick={trocarGlobo}
      />
    </div>
  </div>
);

export function App() {
  const s = usar(),
    p = usePainel(),
    ir = irPara(p),
    ativa = abaAtiva(s.f, s.op);
  const noGlobo = s.globo && !SECOES[ativa];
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
    outras: { g: trocarGlobo },
  });
  return (
    <div className="app regiao">
      <h1 className="oculto">Construtor de mapas: editor de mundo</h1>
      <Tela />
      <Cabecalho
        s={s}
        p={p}
        oque="o mundo"
        salvar={salvar}
        abrir={abrirArquivo}

        outros={['regiao', 'cidade', 'construcao']}
        teclas="Botão direito move. Roda aproxima. S seleciona, R mede, X apaga, G mostra o globo. Ctrl+Z desfaz."
        novo={<Novo p={p} />}
        mudarNome={(nome) => {
          muda.mundo({ nome });
        }}
      >
        <span />
      </Cabecalho>
      <Camera globo={s.globo} />
      <DaSelecao />
      <Avisos s={s} some={semAviso} />
      <Rodape
        p={p}
        ativa={ativa}
        secao={SECOES[ativa]}
        recado={RECADOS[noGlobo ? 'globo' : ativa]}
        abas={ABAS}
        ir={ir}
      />
    </div>
  );
}
