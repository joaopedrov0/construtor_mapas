/** A moldura dos editores de regiões, cidades e mundo: cabeçalho, menu, câmera, ajustes, bandeja e abas. */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icone, type NomeIcone } from '../icones';

export interface Painel {
  menu: boolean;
  setMenu: (v: boolean) => void;
  menuRef: RefObject<HTMLDivElement | null>;
  recolhida: boolean;
  setRecolhida: (v: boolean) => void;
  /** faz e fecha o menu */ comMenu: (f: () => unknown) => () => void;
}
export function usePainel(): Painel {
  const [menu, setMenu] = useState(false),
    [recolhida, setRecolhida] = useState(false),
    menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const fora = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    addEventListener('pointerdown', fora);
    return () => {
      removeEventListener('pointerdown', fora);
    };
  }, [menu]);
  const comMenu = (f: () => unknown) => () => {
    setMenu(false);
    f();
  };
  return { menu, setMenu, menuRef, recolhida, setRecolhida, comMenu };
}

/** Botão só com ícone. */
export const BotaoIcone = ({
  nome,
  dica = nome,
  icone,
  t,
  ...resto
}: {
  nome: string;
  dica?: string;
  icone: NomeIcone;
  t?: number;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  'aria-pressed'?: boolean;
  'aria-expanded'?: boolean;
}) => (
  <button className="ic" aria-label={nome} title={dica} {...resto}>
    <Icone n={icone} t={t} />
  </button>
);

export interface Mapa {
  r: { nome: string };
  antes: unknown[];
  depois: unknown[];
  pendente: boolean;
  aviso: string;
  carregando: string;
  desfazer: () => void;
  refazer: () => void;
}
const GUARDADO =
  'Há mudanças guardadas só neste navegador. Baixe o arquivo para não perder o mapa (Ctrl+S)';
const Historico = ({ s, oque, salvar }: { s: Mapa; oque: string; salvar: () => unknown }) => (
  <div className="lado fim">
    <div className="placa">
      <BotaoIcone
        nome="Desfazer"
        dica="Desfazer (Ctrl+Z)"
        icone="desf"
        disabled={!s.antes.length}
        onClick={s.desfazer}
      />
      <BotaoIcone
        nome="Refazer"
        dica="Refazer (Ctrl+Y)"
        icone="refa"
        disabled={!s.depois.length}
        onClick={s.refazer}
      />
      <i className="risco" />
      <button
        title={s.pendente ? GUARDADO : `Baixa ${oque} em um arquivo (Ctrl+S)`}
        onClick={() => {
          salvar();
        }}
      >
        Salvar{s.pendente && <i className="pendente" aria-hidden="true" />}
      </button>
    </div>
  </div>
);

const EDITORES = {
  construcao: ['Editor de construções', 'casas, castelos e cavernas por dentro.'],
  cidade: ['Editor de cidades', 'bairros, ruas e movimento.'],
  regiao: ['Editor de regiões', 'relevo, climas, rios e estradas.'],
  mundo: ['Editor de mundo', 'continentes, países e mares.'],
} as const;
type Editor = keyof typeof EDITORES;
interface DoMenu {
  s: Mapa;
  p: Painel;
  /** o que é o mapa, com artigo: "a região" */ oque: string;
  salvar: () => unknown;
  abrir: (f?: File) => unknown;
  exemplo?: () => void;
  outros: Editor[];
  teclas: string;
  /** partes para criar um mapa */ novo: ReactNode;
}
const Menu = ({
  p,
  salvar,
  exemplo,
  outros,
  teclas,
  novo,
  escolher,
}: DoMenu & { escolher: () => void }) => (
  <div className="placa menu">
    <div className="acoes">
      <button onClick={p.comMenu(escolher)}>Abrir</button>
      <button title="Ctrl+S" onClick={p.comMenu(salvar)}>
        Salvar arquivo
      </button>
      {exemplo && <button onClick={p.comMenu(exemplo)}>Exemplo</button>}
      <a className="botao" href="./index.html">
        Menu inicial
      </a>
    </div>
    {novo}
    <section>
      <h2>Outros mapas</h2>
      <p className="nota">
        {outros.map((k, i) => (
          <span key={k}>
            {i > 0 && <br />}
            <a href={`./${k}.html`}>{EDITORES[k][0]}</a>: {EDITORES[k][1]}
          </span>
        ))}
      </p>
    </section>
    <section>
      <h2>Mouse e teclado</h2>
      <p className="nota">{teclas}</p>
    </section>
  </div>
);
/** `children`: o que fica no meio, como a troca de vista. */
export function Cabecalho({
  mudarNome,
  children,
  ...o
}: DoMenu & { mudarNome: (nome: string) => void; children: ReactNode }) {
  const arquivo = useRef<HTMLInputElement>(null),
    { s, p } = o,
    rotulo = o.oque.replace(/^a /, 'Nome da ').replace(/^o /, 'Nome do ');
  return (
    <header>
      <div className="lado" ref={p.menuRef}>
        <div className="placa">
          <BotaoIcone
            nome="Menu do mapa"
            icone="menu"
            aria-expanded={p.menu}
            onClick={() => {
              p.setMenu(!p.menu);
            }}
          />
          <input
            className="nome"
            aria-label={rotulo}
            value={s.r.nome}
            onChange={(e) => {
              mudarNome(e.target.value);
            }}
          />
        </div>
        {p.menu && <Menu {...o} escolher={() => arquivo.current?.click()} />}
      </div>
      <input
        ref={arquivo}
        type="file"
        accept=".json"
        hidden
        onChange={(e) => {
          o.abrir(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {children}
      <Historico s={s} oque={o.oque} salvar={o.salvar} />
    </header>
  );
}
/** De cima ou inclinada. */
export const Vista = ({
  planta,
  por,
  children,
}: {
  planta: boolean;
  por: (d: { planta: boolean }) => void;
  children?: ReactNode;
}) => (
  <div className="placa" role="group" aria-label="Vista">
    {[true, false].map((v) => (
      <button
        key={String(v)}
        aria-pressed={planta === v}
        onClick={() => {
          por({ planta: v });
        }}
      >
        {v ? 'De cima' : 'Inclinada'}
      </button>
    ))}
    {children}
  </div>
);

interface Camera {
  enquadrar: () => void;
  girar: (g: number) => void;
  cam: { rumo: number };
}
/** Enquadrar, girar e voltar ao norte. */
export function Giro({
  rumo,
  motor,
  por,
}: {
  rumo: number;
  motor: () => Camera | null;
  por: (d: { rumo: number }) => void;
}) {
  const girar = (g: (m: Camera) => number) => () => {
    const m = motor();
    if (!m) return;
    m.girar(g(m));
    por({ rumo: m.cam.rumo });
  };
  return (
    <div className="trilho">
      <div className="placa coluna" role="group" aria-label="Câmera">
        <BotaoIcone
          nome="Enquadrar"
          dica="Enquadrar tudo"
          icone="enq"
          onClick={() => motor()?.enquadrar()}
        />
        <BotaoIcone nome="Girar para a esquerda" icone="giraE" onClick={girar(() => -45)} />
        <BotaoIcone nome="Girar para a direita" icone="gira" onClick={girar(() => 45)} />
        <button
          className="ic"
          aria-label="Voltar ao norte"
          title="Voltar ao norte"
          onClick={girar((m) => -m.cam.rumo)}
        >
          <span className="bussola" style={{ transform: `rotate(${String(rumo)}deg)` }}>
            <Icone n="norte" />
          </span>
        </button>
      </div>
    </div>
  );
}
export const Ajustes = ({ fechar, children }: { fechar: () => void; children: ReactNode }) => (
  <aside className="placa" aria-label="Ajustes">
    <button className="ic fecha" aria-label="Fechar ajustes" title="Fechar" onClick={fechar}>
      <Icone n="fecha" t={16} />
    </button>
    {children}
  </aside>
);
/** O recado do momento e a espera. `some`: sempre a mesma função. Recado terminado em reticências fica até o fim do trabalho. */
export function Avisos({ s, extra, some }: { s: Mapa; extra?: string; some: () => void }) {
  useEffect(() => {
    if (!s.aviso || s.aviso.endsWith('…')) return;
    const t = setTimeout(some, 6000);
    return () => {
      clearTimeout(t);
    };
  }, [s.aviso, some]);
  const texto = s.aviso || extra;
  return (
    <>
      {texto && (
        <p className="placa aviso" role="status">
          {texto}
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
    </>
  );
}

/** Uma aba da barra de baixo: nome interno, nome, ícone e explicação. */
export type Aba<T extends string> = readonly [T, string, NomeIcone, string];
/** Título, explicação e conteúdo da bandeja. */
export type Secao = [string, string, () => ReactNode];
const Bandeja = ({ p, secao: [titulo, regra, Corpo] }: { p: Painel; secao: Secao }) => (
  <div
    className={p.recolhida ? 'placa bandeja curta' : 'placa bandeja'}
    role="region"
    aria-label={titulo}
  >
    <div className="regra">
      <b>{titulo}</b>
      <span>{regra}</span>
      <BotaoIcone
        nome={p.recolhida ? 'Abrir bandeja' : 'Recolher bandeja'}
        dica=""
        icone={p.recolhida ? 'abre' : 'desce'}
        t={18}
        aria-expanded={!p.recolhida}
        onClick={() => {
          p.setRecolhida(!p.recolhida);
        }}
      />
    </div>
    {!p.recolhida && <Corpo />}
  </div>
);
/** Bandeja e abas. `recado`: explicação curta quando a ferramenta não tem bandeja. */
export const Rodape = <T extends string>({
  p,
  ativa,
  secao,
  recado,
  abas,
  ir,
}: {
  p: Painel;
  ativa: T;
  secao: Secao | undefined;
  recado: string | undefined;
  abas: readonly Aba<T>[];
  ir: (id: T) => void;
}) => (
  <footer>
    {recado && (
      <div className="placa bandeja curta">
        <p className="dica">{recado}</p>
      </div>
    )}
    {secao && <Bandeja p={p} secao={secao} />}
    <nav className="placa" aria-label="Ferramentas">
      {abas.map(([id, nome, icone, dica], i) => [
        // as três primeiras servem para tudo; o risco separa as que criam
        i === 3 && <i key="risco" className="risco" />,
        <button
          key={id}
          aria-pressed={ativa === id}
          title={dica}
          onClick={() => {
            // clicar de novo na aba aberta volta a selecionar
            ir(ativa === id && !p.recolhida ? abas[0][0] : id);
          }}
        >
          <Icone n={icone} t={22} />
          <span>{nome}</span>
        </button>,
      ])}
    </nav>
  </footer>
);
