/** Pedaços de interface usados pelos editores de regiões e de mundo. */
import { useEffect, useRef, useState } from 'react';
import {
  CONJUNTOS,
  COR_NATURAL,
  igual,
  limpas,
  so,
  type Conjuntos,
  type Cores,
  type Tinta,
} from './cores';
import { Icone } from './icones';
import type { Onde } from './ilha';
import { iguais, PALETAS, TONS_NATURAIS, tonsDe, VARIA, type Tons } from './tons';
import { EFEITOS, vidaDe, type Vida } from './vida';
import { lerItem, tirarItem, type Envio } from './correio';
/** Mapa que veio de outro editor (`?trazer`), aberto só depois da confirmação. */
export function Chegada({
  chave,
  oque,
  atual,
  pendente,
  salvar,
  abrir,
}: {
  chave: string;
  oque: string;
  atual: string;
  pendente: boolean;
  salvar: () => void;
  abrir: (e: Envio) => void;
}) {
  const [e, setE] = useState<Envio | null>(null);
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('trazer')) return;
    history.replaceState(null, '', location.pathname);
    lerItem<Envio>(chave)
      .then((v) => {
        if (v) {
          setE(v);
          tirarItem(chave);
        }
      })
      .catch((err) => console.warn('Mapa não recebido.', err));
  }, []);
  if (!e) return null;
  return (
    <div className="carregando" style={{ pointerEvents: 'auto' }}>
      <div className="placa" role="dialog" aria-label={`Abrir ${oque}`}>
        <p>
          Abrir “{e.nome}” no lugar de “{atual}”?
        </p>
        {pendente && <small>“{atual}” tem mudanças que só estão neste navegador.</small>}
        <div className="linha">
          {pendente && <button onClick={salvar}>Salvar atual</button>}
          <button onClick={() => setE(null)}>Cancelar</button>
          <button
            className="forte"
            onClick={() => {
              setE(null);
              abrir(e);
            }}
          >
            Abrir
          </button>
        </div>
      </div>
    </div>
  );
}
export function Barra({
  rotulo,
  valor,
  min,
  max,
  passo,
  texto,
  mudar,
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo: number;
  texto: string;
  mudar: (v: number) => void;
}) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <input
        type="range"
        aria-label={rotulo}
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => mudar(+e.target.value)}
      />
      <output style={{ width: 64 }}>{texto}</output>
    </label>
  );
}
export const num = (v: number, d = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: d });

/** Cores do cenário: conjuntos prontos e cada cor em separado. `espera`: para editores que remontam a cena a cada cor. */
export function PainelCores({
  c = {},
  tintas,
  conjuntos = CONJUNTOS,
  natural = COR_NATURAL,
  brilha = true,
  espera = 0,
  por,
}: {
  c?: Cores;
  tintas: [Tinta, string][];
  conjuntos?: Conjuntos;
  natural?: Cores;
  brilha?: boolean;
  espera?: number;
  /** `junto`: ainda mexendo na mesma cor, vale um passo só do desfazer */ por: (
    c?: Cores,
    junto?: string,
  ) => void;
}) {
  const relogio = useRef(0),
    usa = [...tintas.map((t) => t[0]), ...(brilha ? ['brilho' as const] : [])],
    muda = (q: Cores, t: string) => {
      clearTimeout(relogio.current);
      const f = () => por(limpas(q), 'cor' + t);
      if (espera) relogio.current = window.setTimeout(f, espera);
      else f();
    };
  return (
    <>
      <h3>Cores</h3>
      <div className="opcoes" role="group" aria-label="Conjuntos de cores">
        {conjuntos.map(([n, q]) => (
          <button key={n} aria-pressed={igual(q, c, usa)} onClick={() => por(limpas(so(q, usa)))}>
            {n}
          </button>
        ))}
      </div>
      <div className="cores">
        {tintas.map(([t, n]) => (
          <div key={t}>
            <label>
              <input
                type="color"
                aria-label={`Cor: ${n.toLowerCase()}`}
                value={c[t] ?? natural[t]}
                onChange={(e) => muda({ ...c, [t]: e.target.value }, t)}
              />
              {n}
            </label>
            {c[t] && (
              <button
                className="ic"
                aria-label={`${n}: voltar à cor natural`}
                title="Voltar à cor natural"
                onClick={() => por(limpas({ ...c, [t]: undefined }))}
              >
                <Icone n="desf" t={15} />
              </button>
            )}
          </div>
        ))}
      </div>
      {brilha && (
        <div className="controles">
          <Barra
            rotulo="Brilho da água"
            valor={c.brilho ?? 0}
            min={0}
            max={1}
            passo={0.05}
            texto={c.brilho ? `${Math.round(c.brilho * 100)}%` : 'Sem'}
            mudar={(brilho) => por(limpas({ ...c, brilho }), 'brilho')}
          />
        </div>
      )}
    </>
  );
}
/** Cores das paredes e dos telhados. `base` é o que vale quando a peça não tem cor própria; `curto` esconde as paletas prontas. */
export function PainelTons({
  t = {},
  base = {},
  curto,
  unico,
  por,
}: {
  t?: Tons;
  base?: Tons;
  curto?: boolean;
  /** um prédio só */ unico?: boolean;
  por: (t?: Tons, junto?: string) => void;
}) {
  return (
    <>
      {curto ? <h2>Cores</h2> : <h3>Casas e telhados</h3>}
      {!curto && (
        <div className="opcoes" role="group" aria-label="Paletas de casas e telhados">
          {PALETAS.map(([n, q]) => (
            <button
              key={n}
              aria-pressed={iguais(q, { ...t, varia: undefined })}
              onClick={() => por(tonsDe({ ...q, varia: t.varia }))}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      <div className="cores">
        {(
          [
            ['parede', 'Paredes'],
            ['telhado', 'Telhados'],
          ] as const
        ).map(([k, n]) => (
          <div key={k}>
            <label>
              <input
                type="color"
                aria-label={k === 'parede' ? 'Cor da parede' : 'Cor do telhado'}
                value={t[k] ?? base[k] ?? TONS_NATURAIS[k]}
                onChange={(e) => por(tonsDe({ ...t, [k]: e.target.value }), 'tom' + k)}
              />
              {n}
            </label>
            {t[k] && (
              <button
                className="ic"
                aria-label={`${n}: voltar à cor de antes`}
                title={curto ? 'Usar a cor do mapa' : 'Voltar à cor natural'}
                onClick={() => por(tonsDe({ ...t, [k]: undefined }))}
              >
                <Icone n="desf" t={15} />
              </button>
            )}
          </div>
        ))}
      </div>
      {!unico && (t.parede || t.telhado) && (
        <Barra
          rotulo="Variação"
          valor={Math.round((t.varia ?? base.varia ?? VARIA) * 100)}
          min={0}
          max={100}
          passo={10}
          texto={
            (t.varia ?? base.varia ?? VARIA)
              ? `${Math.round((t.varia ?? base.varia ?? VARIA) * 100)}%`
              : 'Iguais'
          }
          mudar={(v) => por(tonsDe({ ...t, varia: v / 100 }), 'varia')}
        />
      )}
    </>
  );
}
/** Pássaros, nuvens, neve e o resto: cada efeito com a própria quantidade. */
export function PainelVida({
  v = {},
  andando,
  animar,
  dica,
  por,
}: {
  v?: Vida;
  andando: boolean;
  animar: (v: boolean) => void;
  dica?: string;
  por: (v?: Vida, junto?: string) => void;
}) {
  return (
    <>
      <div className="controles">
        {EFEITOS.map(([k, n]) => (
          <Barra
            key={k}
            rotulo={n}
            valor={v[k] ?? 0}
            min={0}
            max={1}
            passo={0.05}
            texto={v[k] ? `${Math.round(v[k]! * 100)}%` : 'Sem'}
            mudar={(x) => por(vidaDe({ ...v, [k]: x }), 'vida' + k)}
          />
        ))}
      </div>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <label className="marca">
          <input type="checkbox" checked={andando} onChange={(e) => animar(e.target.checked)} />
          Em movimento
        </label>
        <button className="fraco" disabled={!Object.keys(v).length} onClick={() => por()}>
          Tirar tudo
        </button>
      </div>
      {dica && <p className="dica">{dica}</p>}
    </>
  );
}
/** Em terra, em uma ilha no céu ou no fundo do mar. */
export function PainelOnde({
  v,
  por,
  rotulo,
}: {
  v?: Onde;
  por: (v?: Onde) => void;
  rotulo: string;
}) {
  return (
    <div className="opcoes" role="group" aria-label={rotulo}>
      {(
        [
          [undefined, 'Em terra'],
          ['ceu', 'Ilha no céu'],
          ['mar', 'Fundo do mar'],
        ] as const
      ).map(([k, n]) => (
        <button key={n} aria-pressed={v === k} onClick={() => por(k)}>
          {n}
        </button>
      ))}
    </div>
  );
}
/** Abas dentro de um painel. */
export function Partes<T extends string>({
  l,
  v,
  por,
}: {
  l: [T, string][];
  v: T;
  por: (v: T) => void;
}) {
  return (
    <div className="opcoes" role="group" aria-label="O que ajustar">
      {l.map(([k, n]) => (
        <button key={k} aria-pressed={v === k} onClick={() => por(k)}>
          {n}
        </button>
      ))}
    </div>
  );
}
