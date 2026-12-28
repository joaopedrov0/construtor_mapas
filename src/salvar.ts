/** Entrega um arquivo à pessoa: no site, baixa; no aplicativo, pergunta onde salvar. */
interface Aplicativo {
  invoke: (
    comando: string,
    dados?: Uint8Array,
    opcoes?: { headers: Record<string, string> },
  ) => Promise<unknown>;
}
/** Só existe dentro do aplicativo instalado. */
export const aplicativo = () =>
  (globalThis as { __TAURI_INTERNALS__?: Aplicativo }).__TAURI_INTERNALS__;

function baixarNoNavegador(b: Blob, nome: string) {
  const u = URL.createObjectURL(b),
    a = document.createElement('a');
  a.href = u;
  a.download = nome;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(u);
  }, 10000);
}
/** O aplicativo recusa com um texto, e não com um erro. */
const pedir = async (app: Aplicativo, ...p: Parameters<Aplicativo['invoke']>) => {
  try {
    return (await app.invoke(...p)) === true;
  } catch (e) {
    throw e instanceof Error ? e : new Error(String(e));
  }
};
let emLote = false;
/** Devolve `false` quando a pessoa desiste de salvar. */
export async function baixar(b: Blob, nome: string): Promise<boolean> {
  const app = aplicativo();
  if (!app) {
    baixarNoNavegador(b, nome);
    return true;
  }
  const headers = { nome: encodeURIComponent(nome), lote: emLote ? '1' : '0' };
  return pedir(app, 'salvar', new Uint8Array(await b.arrayBuffer()), { headers });
}
/** Salvar por um botão ou atalho: a falha vira aviso na tela. */
export async function baixarOuAvisar(
  b: Blob,
  nome: string,
  avisar: (aviso: string) => void,
): Promise<boolean> {
  try {
    return await baixar(b, nome);
  } catch (e) {
    avisar((e as Error).message);
    return false;
  }
}
/** Vários arquivos de uma vez: no aplicativo, a pasta é escolhida só no começo. */
export async function baixarVarios(f: () => Promise<void>): Promise<boolean> {
  const app = aplicativo();
  if (app && !(await pedir(app, 'escolher_pasta'))) return false;
  emLote = true;
  try {
    await f();
  } finally {
    emLote = false;
  }
  return true;
}
