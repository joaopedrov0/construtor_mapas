/** Atalhos de teclado iguais nos editores de regiões, cidades e mundo. */
import { useEffect, useRef } from 'react';
import type { Ponto } from '../regiao/modelo';

type Basica = 'selecionar' | 'regua' | 'apagar';
interface Alvo {
  f: string;
  traco: Ponto[];
  sel: unknown;
  por: (d: { traco?: Ponto[]; sel?: null; f?: 'selecionar' }) => void;
  desfazer: () => void;
  refazer: () => void;
}
interface Opcoes {
  estado: () => Alvo;
  /** ferramenta que desenha ponto a ponto */ traca: string;
  salvar: () => void;
  concluir: () => void;
  apagar: () => void;
  ir: (f: Basica) => void;
  /** Esc também fecha o menu */ fechar: () => void;
  /** [ e ]: multiplica o tamanho do pincel */ pincel: (k: number) => void;
  outras?: Partial<Record<string, () => void>>;
}
const DIGITANDO = 'input:not([type=range]):not([type=checkbox]), textarea, select';
const digitando = (e: KeyboardEvent) =>
  e.target instanceof Element && !!e.target.closest(DIGITANDO);

const voltarPonto = (q: Alvo) => {
  q.por({ traco: q.traco.slice(0, -1) });
};
function comCtrl(e: KeyboardEvent, k: string, o: Opcoes) {
  if (k !== 'z' && k !== 'y') return;
  e.preventDefault();
  const q = o.estado();
  if (k === 'y' || e.shiftKey) q.refazer();
  else if (q.f === o.traca && q.traco.length) voltarPonto(q);
  else q.desfazer();
}
function escapar(o: Opcoes) {
  const q = o.estado();
  if (q.traco.length) q.por({ traco: [] });
  else if (q.sel) q.por({ sel: null });
  else q.por({ f: 'selecionar' });
  o.fechar();
}
const apagar = (o: Opcoes) => {
  const q = o.estado();
  if (q.traco.length) voltarPonto(q);
  else o.apagar();
};
const SIMPLES: Partial<Record<string, (o: Opcoes) => void>> = {
  escape: escapar,
  delete: apagar,
  backspace: apagar,
  s: (o) => {
    o.ir('selecionar');
  },
  r: (o) => {
    o.ir('regua');
  },
  x: (o) => {
    o.ir('apagar');
  },
  '[': (o) => {
    o.pincel(1 / 1.2);
  },
  ']': (o) => {
    o.pincel(1.2);
  },
};
function tecla(e: KeyboardEvent, o: Opcoes) {
  const k = e.key.toLowerCase(),
    ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && k === 's') {
    e.preventDefault();
    o.salvar();
  } else if (digitando(e)) return;
  else if (ctrl) comCtrl(e, k, o);
  else if (k === 'enter' && o.estado().f === o.traca) {
    e.preventDefault();
    o.concluir();
  } else (o.outras?.[k] ?? (() => SIMPLES[k]?.(o)))();
}
export function useTeclas(o: Opcoes) {
  const atual = useRef(o);
  useEffect(() => {
    atual.current = o;
  });
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      tecla(e, atual.current);
    };
    addEventListener('keydown', f);
    return () => {
      removeEventListener('keydown', f);
    };
  }, []);
}
