/** Passa mapas entre os editores e guarda a região aberta, no próprio navegador. */
const banco = () =>
  new Promise<IDBDatabase>((ok, erro) => {
    const r = indexedDB.open('construtor-regioes', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('itens');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
async function usarBanco<T>(
  modo: IDBTransactionMode,
  f: (s: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const b = await banco();
  try {
    return await new Promise<T>((ok, erro) => {
      const t = b.transaction('itens', modo),
        r = f(t.objectStore('itens'));
      t.oncomplete = () => ok(r.result as T);
      t.onerror = t.onabort = () =>
        erro(t.error ?? new Error('O navegador não conseguiu guardar.'));
    });
  } finally {
    b.close();
  }
}
export const guardarItem = (k: string, v: unknown) =>
  usarBanco<void>('readwrite', (s) => s.put(v, k));
export const lerItem = <T>(k: string) => usarBanco<T | undefined>('readonly', (s) => s.get(k));
export const tirarItem = (k: string) => usarBanco<void>('readwrite', (s) => s.delete(k));
/** Construção enviada pelo editor de regiões, à espera de ser aberta. */
export interface Envio {
  nome: string;
  dados: string;
}
export function baixar(b: Blob, nome: string) {
  const u = URL.createObjectURL(b),
    a = document.createElement('a');
  a.href = u;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}
