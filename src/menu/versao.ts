/** Aviso de versão nova. Só o aplicativo procura, e é o único pedido que ele faz à internet. */
import { aplicativo } from '../salvar';

const REPO = 'joaopedrov0/construtor_mapas';

/** Compara números como 0.10.0 e v0.9.2. */
export function maisNova(outra: string, minha: string): boolean {
  const partes = (v: string) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number),
    a = partes(outra),
    b = partes(minha);
  if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}
async function ultima(): Promise<string> {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) return '';
  const v = ((await r.json()) as { tag_name?: unknown }).tag_name;
  return typeof v === 'string' ? v : '';
}
export async function avisarVersao(): Promise<void> {
  if (!aplicativo()) return;
  const v = await ultima(),
    em = document.querySelector('header');
  if (!em || !maisNova(v, import.meta.env.VITE_VERSAO as string)) return;
  const p = document.createElement('p'),
    a = document.createElement('a');
  p.className = 'versao';
  p.setAttribute('role', 'status');
  a.href = `https://github.com/${REPO}/releases/latest`;
  a.textContent = 'Baixar a atualização';
  p.append(`Há uma versão nova, a ${v.replace(/^v/, '')}. `, a);
  em.append(p);
}
