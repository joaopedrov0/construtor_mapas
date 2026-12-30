import type { Motor } from './motor';
import type { Captura, Projeto } from './modelo';
import { marcarPendente, usar } from './estado';
import { doConjunto, doProjeto } from './pecas';
import { baixar, baixarOuAvisar } from './salvar';
import { faltaTextura, prontas } from './texturas';
import { gerarUvtt } from './uvtt';
const limpo = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'mapa';
const png = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, erro) =>
    c.toBlob(
      (b) => (b ? ok(b) : erro(new Error('O navegador não conseguiu gerar a imagem.'))),
      'image/png',
    ),
  );
const base64 = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const l = new FileReader();
    l.onload = () => ok((l.result as string).split(',')[1]);
    l.onerror = () => erro(l.error);
    l.readAsDataURL(b);
  });
/** Um andar que ainda não foi aberto só pede as texturas dele na hora da foto: nesse caso, espera e tira outra. */
async function comTexturas(tirar: () => HTMLCanvasElement) {
  await prontas();
  const c = tirar();
  if (!faltaTextura()) return c;
  await prontas();
  return tirar();
}
export async function exportarPng(m: Motor, p: Projeto, c: Captura) {
  const foto = await comTexturas(() => m.fotografar(c));
  await baixar(await png(foto), `${limpo(p.nome)}-${limpo(c.nome)}-${c.w}x${c.h}.png`);
}
/** A vista atual do editor, em 3840 pixels de largura. */
export async function exportarVista(m: Motor, p: Projeto) {
  const foto = await comTexturas(() => m.fotografarVista(3840));
  await baixar(await png(foto), `${limpo(p.nome)}-vista.png`);
}
/** Sem `luzNoUvtt`, a imagem sai clara e sem luz pintada, porque quem ilumina é a mesa virtual. */
/** No .uvtt a grade nunca é desenhada na imagem: a mesa virtual põe a dela. */
export async function exportarUvtt(m: Motor, p: Projeto, c: Captura) {
  const an = c.andar === 'externo' ? p.andares[0] : p.andares.find((a) => a.id === c.andar);
  if (!an) throw new Error('O andar desta captura não existe mais.');
  const foto = await comTexturas(() => m.fotografar({ ...c, grade: false }, !c.luzNoUvtt));
  await baixar(
    new Blob([JSON.stringify(gerarUvtt(an, c, await base64(await png(foto))))], {
      type: 'application/json',
    }),
    `${limpo(p.nome)}-${limpo(c.nome)}.uvtt`,
  );
}
const avisar = (aviso: string) => {
  usar.setState({ aviso });
};
export function salvarConjunto(nome: string) {
  void baixarOuAvisar(
    new Blob([JSON.stringify(doConjunto(nome))], { type: 'application/json' }),
    `${limpo(nome)}.conjunto.json`,
    avisar,
  );
}
/** O arquivo leva junto as peças importadas que o projeto usa, para abrir em qualquer computador. */
async function guardarProjeto(p: Projeto) {
  const pecas = doProjeto(p);
  const salvou = await baixarOuAvisar(
    new Blob([JSON.stringify(pecas.length ? { ...p, pecas } : p, null, 1)], {
      type: 'application/json',
    }),
    `${limpo(p.nome)}.construcao.json`,
    avisar,
  );
  // com a janela de salvar aberta, o mapa pode ter mudado
  if (salvou && usar.getState().p === p) marcarPendente(false);
}
export function salvarProjeto(p: Projeto) {
  void guardarProjeto(p);
}
