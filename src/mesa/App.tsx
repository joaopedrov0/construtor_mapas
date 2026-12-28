/** Mesa de jogo em um computador só: o mestre nesta janela e, se quiser, os jogadores em outra. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { lerItem, tirarItem, type Envio } from '../correio';
import { baixarOuAvisar } from '../salvar';
import { converter } from '../estilos';
import { torre } from '../exemplo';
import { Icone } from '../icones';
import { base, validar, type Periodo } from '../modelo';
import { Barra } from '../partes';
import { doProjeto, receber } from '../pecas';
import {
  abrirMesa,
  avisar,
  copiarFicha,
  desfazer,
  encerrarCombate,
  esquecer,
  iniciarCombate,
  LADOS,
  lerAtual,
  lerMesa,
  LUZES,
  mudarFicha,
  mudarHora,
  mudarIni,
  mudarLuz,
  ordemVista,
  paraGuardar,
  passarVez,
  porNaMesa,
  porNaOrdem,
  revelar,
  TAMANHOS,
  tirarDaOrdem,
  tirarFicha,
  trocarPelaAnterior,
  usar,
  type Claridade,
  type Ficha,
  type Guardada,
  type Lado,
} from './estado';
import { ativas, CONDICOES, por as porCondicao, tipoDe, tirar as tirarCondicao } from './condicoes';
import { iniciais } from './fichas';
import { caida } from './turnos';
import { aproximar, centrar, enquadrar, motor, Tela } from './Tela';

const m = (q: number) => (q * 1.5).toLocaleString('pt-BR') + ' m',
  por = usar.setState;
async function abrirArquivo(f?: File) {
  if (!f) return;
  try {
    const d = JSON.parse(await f.text()) as { formato?: string; pecas?: unknown };
    await receber(d.pecas);
    if (d.formato === 'mesa') abrirMesa(lerMesa(d as unknown as Guardada));
    else await porNaMesa(validar(d));
  } catch (e) {
    avisar(e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : (e as Error).message);
  }
}
function salvar() {
  const k = usar.getState().mesa;
  if (!k) return;
  const pecas = doProjeto(k.p);
  void baixarOuAvisar(
    new Blob([JSON.stringify({ ...paraGuardar(k), ...(pecas.length ? { pecas } : {}) })], {
      type: 'application/json',
    }),
    `${
      k.p.nome
        .replace(/[^\p{L}\p{N} _-]/gu, '')
        .trim()
        .replace(/ +/g, '_') || 'Mesa'
    }.mesa.json`,
    avisar,
  );
}
/** Recorta o meio da imagem em um quadrado pequeno: ela vai junto no arquivo da mesa. */
async function foto(f: File): Promise<string> {
  const i = await createImageBitmap(f),
    l = Math.min(i.width, i.height),
    c = document.createElement('canvas');
  c.width = c.height = 224;
  c.getContext('2d')!.drawImage(i, (i.width - l) / 2, (i.height - l) / 2, l, l, 0, 0, 224, 224);
  return c.toDataURL('image/webp', 0.86);
}
const Arquivo = ({
  nome,
  aceita,
  forte,
  usa,
}: {
  nome: string;
  aceita: string;
  forte?: boolean;
  usa: (f?: File) => void;
}) => (
  <label className={'arquivo' + (forte ? ' forte' : '')}>
    {nome}
    <input
      className="oculto"
      type="file"
      accept={aceita}
      onChange={(e) => {
        usa(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  </label>
);
function Numero({
  rotulo,
  valor,
  mudar,
  min = 0,
}: {
  rotulo: string;
  valor: number | undefined;
  mudar: (v: number) => void;
  min?: number;
}) {
  const [t, setT] = useState(String(valor ?? ''));
  useEffect(() => setT(String(valor ?? '')), [valor]);
  const fim = () => {
    const v = parseInt(t);
    if (isFinite(v) && v >= min) {
      if (v !== valor) mudar(Math.min(9999, v));
    } else setT(String(valor ?? ''));
  };
  return (
    <input
      aria-label={rotulo}
      inputMode={min < 0 ? 'text' : 'numeric'}
      value={t}
      onChange={(e) => setT(e.target.value.replace(min < 0 ? /(?!^-)\D/g : /\D/g, ''))}
      onBlur={fim}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
function Nome({ f }: { f: Ficha }) {
  const [t, setT] = useState(f.nome);
  useEffect(() => setT(f.nome), [f.id, f.nome]);
  const fim = () => {
    const v = t.trim().slice(0, 60);
    if (v && v !== f.nome) mudarFicha(f.id, { nome: v });
    else setT(f.nome);
  };
  return (
    <label className="campo">
      <span>Nome</span>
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

const Sinal = ({ nome, t = 18 }: { nome: string; t?: number }) => (
  <svg
    className="sinal"
    width={t}
    height={t}
    viewBox="0 0 24 24"
    style={{ color: tipoDe(nome).cor }}
    aria-hidden="true"
  >
    <path d={tipoDe(nome).icone} />
  </svg>
);
const rodadas = (n: number) => `${n} ${n === 1 ? 'rodada' : 'rodadas'}`;
function Condicoes({ f }: { f: Ficha }) {
  const c = usar((s) => s.mesa!.combate),
    l = ativas(f, c),
    [outra, setOutra] = useState<string | null>(null),
    por1 = (nome: string, n?: number) =>
      mudarFicha(f.id, {
        condicoes: porCondicao(
          {
            ...f,
            condicoes: f.condicoes?.filter(
              (q) => q.nome === nome || l.some((a) => a.nome === q.nome),
            ),
          },
          nome,
          n,
          c,
        ),
      }),
    fim = () => {
      const v = outra?.trim().slice(0, 40);
      if (v) por1(v);
      setOutra(null);
    };
  return (
    <section>
      <h3 style={{ marginTop: 0 }}>Condições</h3>
      {!!l.length && (
        <ul className="condicoes">
          {l.map((q) => (
            <li key={q.nome}>
              <Sinal nome={q.nome} />
              <span className="txt" title={q.nome}>
                {q.nome}
              </span>
              {c && (
                <select
                  aria-label={`Duração de ${q.nome}`}
                  title="Conta as vezes que a ficha ainda joga com a condição"
                  value={q.restam ?? 0}
                  onChange={(e) => por1(q.nome, +e.target.value || undefined)}
                >
                  <option value={0}>Até tirar</option>
                  {[
                    ...new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, ...(q.restam ? [q.restam] : [])]),
                  ].map((n) => (
                    <option key={n} value={n}>
                      {rodadas(n)}
                    </option>
                  ))}
                </select>
              )}
              <button
                className="ic"
                aria-label={`Tirar ${q.nome}`}
                title="Tirar"
                onClick={() => mudarFicha(f.id, { condicoes: tirarCondicao(f, q.nome) })}
              >
                <Icone n="fecha" t={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {outra === null ? (
        <select
          className="cheio"
          aria-label="Pôr condição"
          value=""
          onChange={(e) => {
            if (e.target.value === 'outra') setOutra('');
            else por1(e.target.value);
          }}
        >
          <option value="" disabled>
            Pôr condição…
          </option>
          {Object.keys(CONDICOES)
            .filter((n) => !l.some((q) => q.nome === n))
            .map((n) => (
              <option key={n}>{n}</option>
            ))}
          <option value="outra">Outra…</option>
        </select>
      ) : (
        <input
          className="cheio"
          autoFocus
          aria-label="Nome da condição"
          placeholder="Nome da condição"
          maxLength={40}
          value={outra}
          onChange={(e) => setOutra(e.target.value)}
          onBlur={fim}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') setOutra(null);
          }}
        />
      )}
    </section>
  );
}
function PainelFicha({ f }: { f: Ficha }) {
  const p = usar((s) => s.mesa!.p),
    muda = (d: Partial<Ficha>) => mudarFicha(f.id, d),
    vida = (d: number) => muda({ vida: Math.max(0, Math.min(f.vidaMax!, (f.vida ?? 0) + d)) });
  return (
    <>
      <section>
        <h2>{LADOS[f.lado].nome}</h2>
        <Nome f={f} />
        <label className="campo">
          <span>Tipo</span>
          <select value={f.lado} onChange={(e) => muda({ lado: e.target.value as Lado })}>
            {Object.entries(LADOS).map(([k, l]) => (
              <option key={k} value={k}>
                {l.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Tamanho</span>
          <select
            value={f.tam}
            onChange={(e) => {
              const tam = +e.target.value,
                d = tam % 2 === f.tam % 2 ? 0 : tam % 2 ? -0.5 : 0.5;
              muda({ tam, x: f.x + d, y: f.y + d, alto: undefined });
            }}
          >
            {TAMANHOS.map(([n, t]) => (
              <option key={n} value={n}>
                {t} ({n} × {n})
              </option>
            ))}
          </select>
        </label>
        {p.andares.length > 1 && (
          <label className="campo">
            <span>Andar</span>
            <select
              value={f.andar}
              onChange={(e) => {
                muda({ andar: e.target.value, alto: undefined });
                por({ andar: p.andares.findIndex((a) => a.id === e.target.value) });
              }}
            >
              {p.andares.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="cor-foto">
          <input
            type="color"
            aria-label="Cor da ficha"
            title="Cor da ficha"
            value={f.cor}
            onChange={(e) => muda({ cor: e.target.value })}
          />
          <Arquivo
            nome={f.img ? 'Trocar imagem' : 'Pôr imagem'}
            aceita="image/*"
            usa={async (a) => {
              if (a)
                try {
                  muda({ img: await foto(a) });
                } catch {
                  avisar('Não deu para ler essa imagem.');
                }
            }}
          />
          {f.img && <button onClick={() => muda({ img: undefined })}>Tirar</button>}
        </div>
      </section>
      <section>
        <h3 style={{ marginTop: 0 }}>Vida</h3>
        {f.vidaMax ? (
          <div className="vida">
            <button aria-label="Tirar 1 de vida" onClick={() => vida(-1)}>
              −1
            </button>
            <Numero
              rotulo="Vida atual"
              valor={f.vida}
              mudar={(v) => muda({ vida: Math.min(v, f.vidaMax!) })}
            />
            <span>de</span>
            <Numero
              rotulo="Vida máxima"
              valor={f.vidaMax}
              mudar={(v) =>
                muda(
                  v
                    ? { vidaMax: v, vida: Math.min(f.vida ?? v, v) }
                    : { vidaMax: undefined, vida: undefined },
                )
              }
            />
            <button aria-label="Somar 1 de vida" onClick={() => vida(1)}>
              +1
            </button>
          </div>
        ) : (
          <button className="cheio" onClick={() => muda({ vida: 10, vidaMax: 10 })}>
            Marcar pontos de vida
          </button>
        )}
      </section>
      <Condicoes f={f} />
      <section>
        {f.lado === 'jogador' && (
          <>
            <Barra
              rotulo="Enxerga até"
              valor={f.visao}
              min={0}
              max={40}
              passo={1}
              texto={m(f.visao)}
              mudar={(v) => muda({ visao: v })}
            />
            <Barra
              rotulo="Vê no escuro"
              valor={f.escuro ?? 0}
              min={0}
              max={24}
              passo={1}
              texto={f.escuro ? m(f.escuro) : 'Não'}
              mudar={(v) => muda({ escuro: v || undefined })}
            />
          </>
        )}
        <label className="campo">
          <span>Luz que carrega</span>
          <select value={f.luz ?? 0} onChange={(e) => muda({ luz: +e.target.value || undefined })}>
            {LUZES.map(([q, n]) => (
              <option key={q} value={q}>
                {n}
                {q ? ` (${m(q)})` : ''}
              </option>
            ))}
          </select>
        </label>
        <Barra
          rotulo="Deslocamento"
          valor={f.passo}
          min={0}
          max={24}
          passo={1}
          texto={f.passo ? m(f.passo) : 'Livre'}
          mudar={(v) => muda({ passo: v })}
        />
        <Barra
          rotulo="Bônus de iniciativa"
          valor={f.bonus ?? 0}
          min={-5}
          max={15}
          passo={1}
          texto={`${(f.bonus ?? 0) < 0 ? '−' : '+'}${Math.abs(f.bonus ?? 0)}`}
          mudar={(v) => muda({ bonus: v || undefined })}
        />
        {f.lado !== 'jogador' && (
          <label className="marca">
            <input
              type="checkbox"
              checked={!!f.oculta}
              onChange={(e) => muda({ oculta: e.target.checked || undefined })}
            />
            <span>Escondida dos jogadores</span>
          </label>
        )}
        <div className="linha">
          <button onClick={() => copiarFicha(f.id)}>Duplicar</button>
          <button onClick={() => tirarFicha(f.id)}>Excluir</button>
        </div>
      </section>
    </>
  );
}
const HORAS: [Periodo, string][] = [
    ['dia', 'Dia'],
    ['tarde', 'Tarde'],
    ['noite', 'Noite'],
  ],
  CLARIDADES: [Claridade, string][] = [
    ['mapa', 'Do mapa'],
    ['claro', 'Tudo claro'],
    ['escuro', 'Só a das fichas'],
  ];
function PainelLuz() {
  const k = usar((s) => s.mesa!);
  return (
    <section>
      <h2>Luz</h2>
      <label className="campo">
        <span>Horário</span>
        <select value={k.p.sol.periodo} onChange={(e) => mudarHora(e.target.value as Periodo)}>
          {HORAS.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        <span>De onde vem</span>
        <select value={k.luz ?? 'mapa'} onChange={(e) => mudarLuz(e.target.value as Claridade)}>
          {CLARIDADES.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <p className="nota">
        {k.luz === 'claro'
          ? 'Os personagens enxergam em todo lugar, sem precisar de luz.'
          : k.luz === 'escuro'
            ? 'As luzes do mapa não contam: só se vê com tocha, vela ou visão no escuro.'
            : 'Os personagens só enxergam onde há luz: velas e tochas do mapa, janelas de dia, ou a que carregam.'}
      </p>
    </section>
  );
}
const irPara = (f: Ficha) => {
  por({
    sel: f.id,
    andar: Math.max(
      0,
      usar.getState().mesa!.p.andares.findIndex((a) => a.id === f.andar),
    ),
  });
  requestAnimationFrame(() => centrar(f));
};
const Bola = ({ f }: { f: Ficha }) => (
  <i
    className="bola"
    style={
      {
        '--cor': f.cor,
        backgroundImage: f.img ? `url(${f.img})` : undefined,
      } as React.CSSProperties
    }
  >
    {!f.img && iniciais(f.nome)}
  </i>
);
/** Ordem de turnos, no alto do mapa. Na vista dos jogadores, só quem eles veem. */
function Faixa({ jogadores, comanda }: { jogadores: boolean; comanda: boolean }) {
  const k = usar((s) => s.mesa!),
    nevoa = usar((s) => s.nevoa),
    c = k.combate!,
    ordem = useMemo(() => (jogadores ? ordemVista(k, nevoa) : c.ordem), [k, nevoa, jogadores]),
    lista = useRef<HTMLOListElement>(null),
    vez = k.fichas.find((f) => f.id === c.vez),
    mostra = !!vez && ordem.some((o) => o.id === vez.id);
  useEffect(() => {
    const l = lista.current,
      a = l?.querySelector<HTMLElement>('[aria-current]');
    if (l && a) l.scrollLeft = a.offsetLeft - l.clientWidth / 2 + a.offsetWidth / 2;
  }, [c.vez, ordem.length]);
  return (
    <div className="placa faixa" role="group" aria-label="Ordem de turnos">
      <b className="rodada">Rodada {c.rodada}</b>
      <ol ref={lista}>
        {ordem.map((o) => {
          const f = k.fichas.find((q) => q.id === o.id)!,
            agora = f.id === c.vez,
            dentro = (
              <>
                <Bola f={f} />
                {agora && (
                  <span>
                    {f.nome}
                    {comanda && !!f.passo && (
                      <small>
                        andou {m(c.andou)} de {m(f.passo)}
                      </small>
                    )}
                  </span>
                )}
              </>
            );
          return (
            <li
              key={f.id}
              aria-current={agora || undefined}
              className={caida(f) ? 'caida' : undefined}
            >
              {comanda ? (
                <button
                  title={f.nome + (caida(f) ? ' (sem vida: perde a vez)' : '')}
                  aria-label={f.nome}
                  onClick={() => irPara(f)}
                >
                  {dentro}
                </button>
              ) : (
                <div title={f.nome}>{dentro}</div>
              )}
            </li>
          );
        })}
      </ol>
      {comanda && (
        <>
          <button
            className="ic"
            aria-label="Voltar a vez"
            title="Voltar a vez"
            onClick={() => passarVez(-1)}
          >
            <Icone n="desf" />
          </button>
          <button
            className="forte"
            title={`Próxima vez (N)${mostra ? '' : ' · a ficha da vez não aparece para os jogadores'}`}
            onClick={() => passarVez(1)}
          >
            Próxima vez
          </button>
        </>
      )}
    </div>
  );
}
function PainelCombate() {
  const k = usar((s) => s.mesa!),
    c = k.combate;
  if (!c)
    return k.fichas.length ? (
      <section>
        <h2>Combate</h2>
        <button className="cheio" onClick={iniciarCombate}>
          Rolar iniciativa e começar
        </button>
        <p className="nota">
          Rola um d20 com o bônus de cada ficha. Se os jogadores rolarem os próprios dados, troque
          os números depois.
        </p>
      </section>
    ) : null;
  const fora = k.fichas.filter((f) => !c.ordem.some((o) => o.id === f.id));
  return (
    <section>
      <h2>Combate: rodada {c.rodada}</h2>
      <ol className="iniciativa">
        {c.ordem.map((o) => {
          const f = k.fichas.find((q) => q.id === o.id)!;
          return (
            <li
              key={f.id}
              aria-current={f.id === c.vez || undefined}
              className={caida(f) ? 'caida' : undefined}
            >
              <Numero
                rotulo={`Iniciativa de ${f.nome}`}
                valor={o.ini}
                min={-99}
                mudar={(v) => mudarIni(f.id, v)}
              />
              <button className="quem" title={f.nome} onClick={() => irPara(f)}>
                <Bola f={f} />
                <span className="txt">{f.nome}</span>
                <span
                  className="sinais"
                  title={ativas(f, c)
                    .map((q) => q.nome)
                    .join(', ')}
                >
                  {ativas(f, c)
                    .slice(0, 3)
                    .map((q) => (
                      <Sinal key={q.nome} nome={q.nome} t={16} />
                    ))}
                </span>
                {f.vidaMax ? (
                  <small>
                    {f.vida}/{f.vidaMax}
                  </small>
                ) : null}
              </button>
              <button
                className="ic"
                aria-label={`Tirar ${f.nome} do combate`}
                title="Tirar do combate"
                onClick={() => tirarDaOrdem(f.id)}
              >
                <Icone n="fecha" t={14} />
              </button>
            </li>
          );
        })}
      </ol>
      {!!fora.length && (
        <>
          <h3>Fora do combate</h3>
          <ul className="iniciativa">
            {fora.map((f) => (
              <li key={f.id}>
                <button className="quem" title={f.nome} onClick={() => irPara(f)}>
                  <Bola f={f} />
                  <span className="txt">{f.nome}</span>
                </button>
                <button
                  aria-label={`Pôr ${f.nome} no combate`}
                  title="Rola a iniciativa e entra na ordem"
                  onClick={() => porNaOrdem(f.id)}
                >
                  Entrar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="linha">
        <button onClick={encerrarCombate}>Encerrar combate</button>
      </div>
    </section>
  );
}
function ListaFichas() {
  const s = usar(),
    k = s.mesa!;
  if (!k.fichas.length)
    return (
      <section>
        <h2>Fichas</h2>
        <p className="nota">
          Escolha Personagem, Inimigo ou Neutro na barra de baixo e clique no mapa. A névoa se abre
          com o que os personagens enxergam.
        </p>
      </section>
    );
  return (
    <section>
      <h2>Fichas</h2>
      <ul className="lista-fichas">
        {(['jogador', 'neutro', 'inimigo'] as Lado[])
          .flatMap((l) => k.fichas.filter((f) => f.lado === l))
          .map((f) => {
            const i = k.p.andares.findIndex((a) => a.id === f.andar);
            return (
              <li key={f.id}>
                <button onClick={() => irPara(f)}>
                  <Bola f={f} />
                  <span className="txt">{f.nome}</span>
                  <small>
                    {f.vidaMax ? `${f.vida}/${f.vidaMax} · ` : ''}
                    {i ? `${i}º` : 'T'}
                  </small>
                </button>
              </li>
            );
          })}
      </ul>
    </section>
  );
}

export function App() {
  const s = usar(),
    k = s.mesa,
    [menu, setMenu] = useState(false),
    ref = useRef<HTMLDivElement>(null),
    [lendo, setLendo] = useState(true);
  useEffect(() => {
    void (async () => {
      if (s.espelho) return setLendo(false);
      const velha = await lerAtual().catch(() => null);
      if (velha) abrirMesa(velha);
      // a construção mandada pelo editor pode chegar um instante depois desta página
      if (new URLSearchParams(location.search).has('trazer')) {
        for (let i = 0; i < 40; i++) {
          const e = await lerItem<Envio>('mesa:nova').catch(() => undefined);
          if (e) {
            await tirarItem('mesa:nova');
            try {
              await porNaMesa(validar(JSON.parse(e.dados)));
            } catch (x) {
              avisar((x as Error).message);
            }
            break;
          }
          await new Promise((r) => setTimeout(r, 200));
        }
        history.replaceState(null, '', location.pathname);
      }
      setLendo(false);
    })();
  }, []);
  useEffect(() => {
    if (!s.aviso) return;
    const t = setTimeout(() => por({ aviso: null }), 5000);
    return () => clearTimeout(t);
  }, [s.aviso]);
  useEffect(() => {
    if (!menu) return;
    const sai = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)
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
  const f = k?.fichas.find((q) => q.id === s.sel),
    menuDepois = (g: () => void) => () => {
      setMenu(false);
      g();
    },
    girar = (d: number) => {
      motor?.girar((d * Math.PI) / 4 / 0.008);
    };
  const espera = s.carregando ?? (lendo ? 'Abrindo a mesa…' : null),
    carregando = espera && (
      <div className="carregando" role="status">
        <div className="placa">
          <i className="roda" />
          <p>{espera}</p>
        </div>
      </div>
    );
  if (s.espelho)
    return (
      <div className="app mesa espelho">
        <Tela />
        {k?.combate && <Faixa jogadores comanda={false} />}
        {!k && (
          <div className="vazia">
            <div className="placa">
              <h1>Tela dos jogadores</h1>
              <p className="nota">
                Abra a mesa do mestre em outra janela deste navegador. O mapa aparece aqui sozinho.
              </p>
            </div>
          </div>
        )}
        {carregando}
      </div>
    );
  return (
    <div className="app mesa">
      <Tela />
      {k ? (
        <>
          <header>
            <div className="lado" ref={ref}>
              <div className="placa">
                <button
                  className="ic"
                  aria-label="Menu da mesa"
                  title="Menu da mesa"
                  aria-expanded={menu}
                  onClick={() => setMenu(!menu)}
                >
                  <Icone n="menu" />
                </button>
                <b style={{ padding: '0 12px 0 4px', whiteSpace: 'nowrap' }}>{k.p.nome}</b>
              </div>
              {menu && (
                <div className="placa menu">
                  <div className="acoes">
                    <Arquivo
                      nome="Abrir construção ou mesa"
                      aceita=".json"
                      usa={(a) => {
                        setMenu(false);
                        void abrirArquivo(a);
                      }}
                    />
                    <button onClick={menuDepois(salvar)}>Salvar mesa em arquivo</button>
                    <button
                      onClick={menuDepois(
                        () => void trocarPelaAnterior().catch((e) => avisar((e as Error).message)),
                      )}
                    >
                      Voltar à mesa anterior
                    </button>
                  </div>
                  <section>
                    <h2>Névoa</h2>
                    <div className="linha">
                      <button onClick={menuDepois(revelar)}>Revelar este andar</button>
                      <button onClick={menuDepois(esquecer)}>Esquecer o que foi visto</button>
                    </div>
                  </section>
                  <section>
                    <h2>Mouse e teclado</h2>
                    <p className="nota">
                      Arraste uma ficha para andar; com Alt, ela passa por tudo. Solte sobre uma
                      escada para trocar de andar. Clique em uma porta para abrir ou fechar. Setas
                      andam um quadrado, Delete exclui a ficha, N passa a vez no combate, Ctrl+Z
                      desfaz. Arraste o mapa para mover, roda aproxima, Shift + botão direito gira.
                    </p>
                  </section>
                  <section>
                    <h2>Editores</h2>
                    <p className="nota">
                      <a href="./index.html">Menu inicial</a>
                      <br />
                      <a href="./construcao.html">Editor de construções</a>
                      <br />
                      <a href="./cidade.html">Editor de cidades</a>
                      <br />
                      <a href="./regiao.html">Editor de regiões</a>
                      <br />
                      <a href="./mundo.html">Editor de mundo</a>
                    </p>
                  </section>
                </div>
              )}
            </div>
            <div className="placa" role="group" aria-label="Vista">
              <button aria-pressed={!s.inclinada} onClick={() => por({ inclinada: false })}>
                De cima
              </button>
              <button aria-pressed={s.inclinada} onClick={() => por({ inclinada: true })}>
                Inclinada
              </button>
              <i className="risco" />
              <button
                aria-pressed={s.papel === 'mestre'}
                title="Você vê o mapa todo; a parte escura é a que os jogadores não veem"
                onClick={() => por({ papel: 'mestre' })}
              >
                Mestre
              </button>
              <button
                aria-pressed={s.papel === 'jogadores'}
                title="Mostra só o que os personagens veem"
                onClick={() => por({ papel: 'jogadores', sel: null })}
              >
                Jogadores
              </button>
            </div>
            <div className="lado fim">
              <div className="placa">
                <button
                  className="ic"
                  aria-label="Desfazer"
                  title="Desfazer (Ctrl+Z)"
                  disabled={!s.antes.length}
                  onClick={desfazer}
                >
                  <Icone n="desf" />
                </button>
                <i className="risco" />
                <button
                  title="Abre outra janela só com o que os personagens veem, para a TV ou o segundo monitor"
                  onClick={() => {
                    if (
                      !window.open(
                        './mesa.html?jogadores',
                        'mesa-jogadores',
                        'popup,width=1280,height=760',
                      )
                    )
                      avisar('O navegador bloqueou a nova janela. Permita e tente de novo.');
                  }}
                >
                  <Icone n="telaDupla" t={18} />
                  Tela dos jogadores
                </button>
              </div>
            </div>
          </header>
          {k.combate && <Faixa jogadores={s.papel === 'jogadores'} comanda />}
          <div className="trilho">
            <div className="placa coluna" role="group" aria-label="Andares">
              {k.p.andares
                .map((a, i) => (
                  <button
                    key={a.id}
                    className="ic"
                    aria-label={a.nome}
                    title={`${a.nome} · ${base(k.p, i).toLocaleString('pt-BR')} m acima do térreo`}
                    aria-pressed={i === s.andar}
                    onClick={() => por({ andar: i })}
                  >
                    {i ? `${i}º` : 'T'}
                  </button>
                ))
                .reverse()}
            </div>
            <div className="placa coluna" role="group" aria-label="Câmera">
              <button
                className="ic"
                aria-label="Enquadrar"
                title="Enquadrar tudo"
                onClick={enquadrar}
              >
                <Icone n="enq" />
              </button>
              <button
                className="ic"
                aria-label="Aproximar"
                title="Aproximar"
                onClick={() => aproximar(0.8)}
              >
                <Icone n="mais" />
              </button>
              <button
                className="ic"
                aria-label="Afastar"
                title="Afastar"
                onClick={() => aproximar(1.25)}
              >
                <Icone n="menos" />
              </button>
              <button
                className="ic"
                aria-label="Girar para a esquerda"
                title="Girar para a esquerda"
                onClick={() => girar(-1)}
              >
                <Icone n="giraE" />
              </button>
              <button
                className="ic"
                aria-label="Girar para a direita"
                title="Girar para a direita"
                onClick={() => girar(1)}
              >
                <Icone n="gira" />
              </button>
            </div>
          </div>
          {s.papel === 'mestre' && (
            <aside className="placa" aria-label={f ? 'Ficha' : 'Fichas'}>
              {f ? (
                <>
                  <button
                    className="ic fecha"
                    aria-label="Voltar à lista"
                    title="Voltar à lista"
                    onClick={() => por({ sel: null })}
                  >
                    <Icone n="fecha" t={16} />
                  </button>
                  <PainelFicha key={f.id} f={f} />
                </>
              ) : (
                <>
                  <PainelCombate />
                  {!k.combate && <ListaFichas />}
                  <PainelLuz />
                </>
              )}
            </aside>
          )}
          <footer>
            {s.por && (
              <div className="placa bandeja curta">
                <p className="dica">Clique no mapa para pôr a ficha. Esc cancela.</p>
              </div>
            )}
            <nav className="placa barra-mesa" aria-label="Pôr no mapa">
              {(['jogador', 'inimigo', 'neutro'] as Lado[]).map((l) => (
                <button
                  key={l}
                  aria-pressed={s.por === l}
                  title={`Pôr ${LADOS[l].nome.toLowerCase()} no mapa`}
                  onClick={() => por({ por: s.por === l ? null : l, papel: 'mestre' })}
                >
                  <i className="bola" style={{ '--cor': LADOS[l].cor } as React.CSSProperties} />
                  <span>{LADOS[l].nome}</span>
                </button>
              ))}
              <i className="risco" />
              <button
                aria-pressed={s.nevoa}
                title="Esconde dos jogadores o que os personagens ainda não viram"
                onClick={() => por({ nevoa: !s.nevoa })}
              >
                <Icone n="ver" />
                <span>Névoa</span>
              </button>
            </nav>
          </footer>
        </>
      ) : (
        !lendo && (
          <div className="vazia">
            <div className="placa">
              <h1>Mesa de jogo</h1>
              <p className="nota">
                Abra uma construção sua para jogar nela: ponha fichas, abra portas, suba escadas e
                revele o mapa conforme os personagens andam. Tudo fica guardado neste navegador.
              </p>
              <div className="acoes">
                <Arquivo
                  forte
                  nome="Abrir construção"
                  aceita=".json"
                  usa={(a) => void abrirArquivo(a)}
                />
                <button onClick={() => void porNaMesa(converter(torre(), 'realista'))}>
                  Usar o exemplo
                </button>
                <a className="botao" href="./construcao.html">
                  Ir ao editor
                </a>
              </div>
            </div>
          </div>
        )
      )}
      {s.aviso && (
        <p className="placa aviso" role="status">
          {s.aviso}
        </p>
      )}
      {carregando}
    </div>
  );
}
