/** Menu inicial: a página já vem pronta; aqui só entra o nome do mapa em andamento de cada editor. */
import { lerItem } from '../correio';
import { avisarVersao } from './versao';

/** Onde cada editor guarda o mapa aberto. */
const GUARDADOS: Record<string, string> = { cidade: 'cidade', regiao: 'aberta', mundo: 'mundo' };

const nomeDe = (v: unknown): string => {
  const n = (v as { nome?: unknown } | null | undefined)?.nome;
  return typeof n === 'string' ? n.trim() : '';
};
async function emAndamento(mapa: string): Promise<string> {
  if (mapa === 'construcao')
    return nomeDe(JSON.parse(localStorage.getItem('construtor-mapas:projeto') ?? 'null'));
  if (!(mapa in GUARDADOS)) return '';
  return nomeDe((await lerItem<{ r: unknown }>(GUARDADOS[mapa]))?.r);
}
async function mostrar(a: HTMLAnchorElement) {
  const nome = await emAndamento(a.dataset.mapa ?? ''),
    em = a.querySelector('em');
  if (!nome || !em) return;
  em.textContent = `Em andamento: ${nome}`;
  em.hidden = false;
}

if (new URLSearchParams(location.search).has('trazer'))
  // endereço antigo do editor de construções, de abas abertas antes do menu existir
  location.replace(`./construcao.html${location.search}`);
else {
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-mapa]'))
    mostrar(a).catch(() => {
      // guardado ilegível: o cartão fica só com a descrição
    });
  avisarVersao().catch(() => {
    // sem internet: tenta de novo na próxima vez
  });
}
