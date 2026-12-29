/** Controles das bandejas dos editores de regiões, cidades e mundo. */
import { useEffect, useState, type ReactNode } from 'react';
import { baixar, baixarVarios } from '../salvar';
import { Icone, type NomeIcone } from '../icones';
import { Barra, num } from '../partes';

type Item<T> = readonly [T, string, string, string?];
/** Botões com ícone (ou com a cor, se começar com #) e nome. */
export const Fila = <T extends string>({
  l,
  v,
  por,
  alto,
  justa,
}: {
  l: readonly Item<T>[];
  v: T;
  por: (v: T) => void;
  alto?: boolean;
  /** botões mais estreitos, para caber mais */ justa?: boolean;
}) => (
  <div className={justa ? 'fila justa' : 'fila'}>
    {l.map(([k, nome, i]) => (
      <button
        key={k}
        aria-pressed={v === k}
        style={alto ? { height: 72 } : undefined}
        onClick={() => {
          por(k);
        }}
      >
        {i.startsWith('#') ? <i style={{ background: i }} /> : <Icone n={i as NomeIcone} t={26} />}
        <span>{nome}</span>
      </button>
    ))}
  </div>
);
/** Lugares separados por grupo. */
export const Paleta = <T extends string>({
  l,
  ...o
}: {
  l: readonly [string, readonly Item<T>[]][];
  v: T;
  por: (v: T) => void;
  alto?: boolean;
}) => (
  <div className="paleta">
    {l.map(([g, q]) => (
      <div key={g}>
        <h3>{g}</h3>
        <Fila l={q} {...o} />
      </div>
    ))}
  </div>
);
/** Uma escolha entre poucas. */
export const Opcoes = <T,>({
  l,
  v,
  por,
  rotulo,
}: {
  l: readonly (readonly [T, string])[];
  v: T;
  por: (v: T) => void;
  rotulo?: string;
}) => (
  <div className="opcoes" role="group" aria-label={rotulo}>
    {l.map(([k, n]) => (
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
const MATAS = [
  [undefined, 'Árvores misturadas'],
  ['copa', 'Só copas redondas'],
  ['pinheiro', 'Só pinheiros'],
] as const;
type Mata = (typeof MATAS)[number][0];
export const Arvores = (o: { v: Mata; por: (v: Mata) => void; rotulo: string }) => (
  <div style={{ marginTop: 8 }}>
    <Opcoes l={MATAS} {...o} />
  </div>
);
/** Botões de quem desenha ponto a ponto. */
export const Tracado = ({ concluir, cancelar }: { concluir: () => void; cancelar: () => void }) => (
  <>
    <button className="forte" onClick={concluir}>
      Concluir
    </button>
    <button onClick={cancelar}>Cancelar</button>
  </>
);
interface Linha {
  nome?: string;
  largura: number;
}
/** Ajustes de um rio, rua ou rota. `largura`: a barra dela. */
export const PainelLinha = ({
  titulo,
  l,
  mudar,
  tirar,
  nota,
  largura,
  extra,
  botoes,
  rotulo = 'Nome da linha',
}: {
  titulo: string;
  l: Linha;
  mudar: (d: { nome: string }, tag: string) => void;
  tirar: () => void;
  nota: string;
  largura: ReactNode;
  /** depois do nome */ extra?: ReactNode;
  botoes?: ReactNode;
  rotulo?: string;
}) => (
  <section>
    <h2>{titulo}</h2>
    <label className="campo">
      <span>Nome</span>
      <input
        aria-label={rotulo}
        value={l.nome ?? ''}
        placeholder="Sem nome"
        onChange={(e) => {
          mudar({ nome: e.target.value }, 'nome');
        }}
      />
    </label>
    {extra}
    <p className="nota">{nota}</p>
    {largura}
    <p className="nota">Arraste os pontos amarelos para mudar o trajeto.</p>
    <div className="linha">
      {botoes}
      <button onClick={tirar}>Remover</button>
    </div>
  </section>
);
/** Largura em vezes a comum. */
export const Vezes = ({
  rotulo = 'Largura',
  v,
  base,
  casas,
  por,
}: {
  rotulo?: string;
  v: number;
  base: number;
  casas: number;
  por: (largura: number) => void;
}) => (
  <Barra
    rotulo={rotulo}
    valor={v / base}
    min={0.5}
    max={3}
    passo={0.1}
    texto={`${num(v / base)}×`}
    mudar={(k) => {
      por(+(k * base).toFixed(casas));
    }}
  />
);
export const Marca = ({
  v,
  por,
  children,
}: {
  v: boolean;
  por: (v: boolean) => void;
  children: ReactNode;
}) => (
  <label className="marca">
    <input
      type="checkbox"
      checked={v}
      onChange={(e) => {
        por(e.target.checked);
      }}
    />
    {children}
  </label>
);
/** Largura da imagem exportada. */
export const Tamanho = ({
  rotulo,
  v,
  por,
  texto,
}: {
  rotulo: string;
  v: number;
  por: (v: number) => void;
  texto: (v: number) => string;
}) => (
  <label className="campo">
    <span>{rotulo}</span>
    <select
      aria-label={rotulo}
      value={v}
      onChange={(e) => {
        por(+e.target.value);
      }}
    >
      {[2048, 4096, 8192].map((k) => (
        <option key={k} value={k}>
          {texto(k)}
        </option>
      ))}
    </select>
  </label>
);

/** `periodos`: uma imagem para cada parte do dia. */
export const BotoesDeFoto = ({
  ocupado,
  mapa,
  atual,
  periodos,
}: {
  ocupado: boolean;
  mapa: () => void;
  atual: () => void;
  periodos?: () => void;
}) => (
  <div className="opcoes" style={{ marginTop: 8 }}>
    <button className="forte" disabled={ocupado} onClick={mapa}>
      PNG do mapa inteiro
    </button>
    <button disabled={ocupado} onClick={atual}>
      PNG da vista atual
    </button>
    {periodos && (
      <button disabled={ocupado} onClick={periodos}>
        Um PNG por período
      </button>
    )}
  </div>
);
/** Tamanho escrito de uma imagem quadrada. */
export const quadrada = (v: number) => `${String(v)} × ${String(v)}`;

const pausa = () => new Promise((ok) => setTimeout(ok, 60));
const png = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, erro) => {
    c.toBlob((b) => {
      if (b) ok(b);
      else erro(new Error('O navegador não conseguiu gerar a imagem. Tente um tamanho menor.'));
    }, 'image/png');
  });
export interface Foto {
  /** começo do nome do arquivo; o tamanho entra sozinho */ nome: string;
  tirar: () => HTMLCanvasElement;
}
/** Gera e baixa imagens, uma de cada vez, avisando do andamento. */
export function useFotos(avisar: (aviso: string) => void): [boolean, (l: Foto[]) => void] {
  const [ocupado, setOcupado] = useState(false);
  const gerar = async (l: Foto[]) => {
    const tirar = async () => {
      for (const [i, f] of l.entries()) {
        avisar(
          l.length > 1
            ? `Gerando imagem ${String(i + 1)} de ${String(l.length)}…`
            : 'Gerando a imagem…',
        );
        await pausa();
        const c = f.tirar();
        await baixar(await png(c), `${f.nome}-${String(c.width)}x${String(c.height)}.png`);
      }
    };
    setOcupado(true);
    try {
      await (l.length > 1 ? baixarVarios(tirar) : tirar());
      avisar('');
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };
  return [
    ocupado,
    (l) => {
      void gerar(l);
    },
  ];
}

interface Olho {
  cam: { dist: number };
  altu: number;
  aoDesenhar: (() => void) | null;
}
const PASSOS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
/** Régua do canto, na vista de cima. `motor`: sempre a mesma função. */
export function Escala({
  planta,
  motor,
  unidade,
  menor,
}: {
  planta: boolean;
  motor: () => Olho | null;
  unidade: string;
  /** menor medida escrita */ menor: number;
}) {
  const [e, setE] = useState<[number, number] | null>(null);
  useEffect(() => {
    const m = motor();
    if (!m || !planta) {
      setE(null);
      return;
    }
    const f = () => {
      const k = (2 * m.cam.dist * Math.tan((16 * Math.PI) / 180)) / m.altu,
        n = PASSOS.find((v) => v >= menor && v / k > 70) ?? 500;
      setE((a) => (a && a[0] === n && Math.abs(a[1] - n / k) < 0.5 ? a : [n, n / k]));
    };
    m.aoDesenhar = f;
    f();
    return () => {
      m.aoDesenhar = null;
    };
  }, [planta, motor, menor]);
  return (
    e && (
      <p className="placa escala">
        {num(e[0])} {unidade}
        <i style={{ width: e[1] }} />
      </p>
    )
  );
}
