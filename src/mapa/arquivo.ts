/** Arquivo e salvamento automático dos editores de regiões, cidades e mundo. */
import { guardarItem, lerItem } from '../correio';
import { baixarOuAvisar } from '../salvar';
import type { Acoes, Campo, Comum } from './historia';

type Estado<R, A, C> = Comum<R, A, C> & Pick<Acoes<R, A, C>, 'abrir'>;
interface Loja<R, A, C> {
  getState: () => Estado<R, A, C>;
  setState: (d: Partial<Comum<R, A, C>>) => void;
  subscribe: (f: (a: Estado<R, A, C>, b: Estado<R, A, C>) => void) => unknown;
}
interface Opcoes<R, A, C, G> {
  usar: Loja<R, A, C>;
  campo: Campo<A, C>;
  /** nome do arquivo e final dele: `Vale.regiao.json` */ tipo: string;
  /** onde fica guardado neste navegador */ chave: string;
  /** nome do terreno dentro do arquivo */ parte: string;
  guardar: (c: C) => Promise<G>;
  ler: (g: G) => Promise<C>;
  validar: (d: unknown) => R;
  exemplo: () => void;
}
interface Salvo<R, C> {
  r: R;
  c: C;
  pendente: boolean;
}
export const limpo = (nome: string, vazio: string) =>
  nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '_')
    .replace(/^_+|_+$/g, '') || vazio;
const NAO_GUARDOU = 'O navegador não conseguiu salvar automaticamente. Use “Salvar”.';
const motivo = (e: unknown) =>
  e instanceof SyntaxError || !(e instanceof Error)
    ? 'Este arquivo não é um mapa do Construtor.'
    : e.message;

/** Guarda sozinho, no navegador, pouco depois de cada mudança. */
function criarGuarda<R, A, C, G>(o: Opcoes<R, A, C, G>) {
  let relogio = 0,
    falhou = false;
  const gravar = async () => {
    clearTimeout(relogio);
    const { r, pendente } = o.usar.getState();
    try {
      await guardarItem(o.chave, { r, c: o.campo.copia(), pendente } satisfies Salvo<R, C>);
      falhou = false;
    } catch {
      if (!falhou) o.usar.setState({ aviso: NAO_GUARDOU });
      falhou = true;
    }
  };
  const vigiar = () => {
    o.usar.subscribe((a, b) => {
      if (a.antes === b.antes && a.r === b.r && a.pendente === b.pendente) return;
      clearTimeout(relogio);
      relogio = window.setTimeout(() => void gravar(), 700);
    });
    addEventListener('visibilitychange', () => {
      if (document.hidden) void gravar();
    });
  };
  return { gravar, vigiar };
}

export function criarArquivo<R extends { nome: string }, A, C, G>(o: Opcoes<R, A, C, G>) {
  const guarda = criarGuarda(o);
  const nomeArquivo = () => limpo(o.usar.getState().r.nome, o.tipo);
  return {
    nomeArquivo,
    salvar: async () => {
      const { r } = o.usar.getState(),
        nome = `${nomeArquivo()}.${o.tipo}.json`,
        dados = JSON.stringify({ ...r, [o.parte]: await o.guardar(o.campo.copia()) });
      const salvou = await baixarOuAvisar(
        new Blob([dados], { type: 'application/json' }),
        nome,
        (aviso) => {
          o.usar.setState({ aviso });
        },
      );
      if (salvou && o.usar.getState().r === r) o.usar.setState({ pendente: false });
      await guarda.gravar();
    },
    abrirArquivo: async (f?: File) => {
      if (!f) return;
      try {
        const d = JSON.parse(await f.text()) as Record<string, unknown>,
          r = o.validar(d);
        o.usar.getState().abrir(r, await o.ler(d[o.parte] as G));
      } catch (e) {
        o.usar.setState({ aviso: motivo(e) });
      }
    },
    comecar: async () => {
      let achou = false;
      try {
        const s = await lerItem<Salvo<R, C>>(o.chave);
        if (s) o.usar.getState().abrir(o.validar(s.r), s.c, s.pendente);
        achou = !!s;
      } catch (e) {
        console.warn('Mapa salvo ilegível; abrindo o exemplo.', e);
      }
      if (!achou) {
        o.exemplo();
        o.usar.setState({ pendente: false });
      }
      o.usar.setState({ carregando: '', antes: [] });
      guarda.vigiar();
    },
  };
}
