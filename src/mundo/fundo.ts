/** Imagem de decalque: abrir, ajustar o papel a ela e traçar o mapa sozinho. */
import { ALTU, LARG } from './modelo';
import { comAltura, descer } from './formato';
import { H, K, redimensionar, TUDO, W } from './papel';
import { muda, papel, usar, vista } from './estado';
import { coresDaCosta, coresDaTerra, tracar, type Grupo, type Imagem } from './tracar';

/** Lado maior da imagem guardada no arquivo. */
const MAIOR = 2048;
const erro = (aviso: string) => {
  usar.setState({ aviso });
};
const folha = (w: number, h: number) => {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  const c = k.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('O navegador não deixou ler a imagem.');
  return { k, c };
};
/** Linhas da grade para uma proporção, no que o papel aceita. */
const linhasPara = (prop: number) => Math.max(400, Math.min(1200, Math.round((W * prop) / 2) * 2));
export function mudarFormato(h: number) {
  if (h === H) return;
  const antes = papel.copia(),
    de = H,
    novo = comAltura(antes, h);
  redimensionar(h);
  papel.repor(TUDO, novo);
  usar.getState().pintou(TUDO, antes, (r) => descer(r, de, h));
  vista.motor?.papelMudou();
}
const vazio = () => {
  const { r } = usar.getState();
  return !r.marcos.length && !r.linhas.length && !papel.t.some((v) => v > 100);
};
/** Encaixa a imagem inteira no papel. */
const encaixar = (prop: number) => {
  const w = Math.min(LARG, ALTU / prop);
  return { w, x: (LARG - w) / 2, y: (ALTU - w * prop) / 2 };
};
export async function abrirFundo(f?: File) {
  if (!f) return;
  try {
    const b = await createImageBitmap(f),
      z = Math.min(1, MAIOR / Math.max(b.width, b.height)),
      { k, c } = folha(Math.round(b.width * z), Math.round(b.height * z)),
      prop = b.height / b.width;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, k.width, k.height);
    c.drawImage(b, 0, 0, k.width, k.height);
    b.close();
    if (vazio()) mudarFormato(linhasPara(prop));
    const img = k.toDataURL('image/jpeg', 0.86);
    muda.mundo({ fundo: { img, prop, ...encaixar(prop), opac: 0.6, ver: true } });
  } catch {
    erro('Não consegui abrir esta imagem. Use PNG, JPG ou WebP.');
  }
}
/** Papel com a proporção da imagem, e ela cobrindo tudo. */
export function papelDaImagem() {
  const { fundo } = usar.getState().r;
  if (!fundo) return;
  mudarFormato(linhasPara(fundo.prop));
  muda.mundo({ fundo: { ...fundo, ...encaixar(fundo.prop) } });
}
/** A parte da imagem que cobre o papel, com um ponto por quadradinho da grade. */
async function amostra(): Promise<Imagem> {
  const { fundo } = usar.getState().r;
  if (!fundo) throw new Error('Abra uma imagem primeiro.');
  const i = new Image();
  i.src = fundo.img;
  await i.decode();
  const { c } = folha(W, H);
  c.imageSmoothingQuality = 'high';
  // o que a imagem não cobre fica com a cor do canto dela, que costuma ser mar
  c.drawImage(i, 0, 0, 8, 8, 0, 0, W, H);
  c.drawImage(i, fundo.x * K, fundo.y * K, fundo.w * K, fundo.w * fundo.prop * K);
  return { w: W, h: H, data: c.getImageData(0, 0, W, H).data };
}
export interface Cores {
  costa: Grupo[];
  terra: Grupo[];
}
/** Sem `costa`, separa também a água da terra. */
export async function lerCores(ja?: Grupo[]): Promise<Cores> {
  try {
    const im = await amostra(),
      costa = ja ?? coresDaCosta(im);
    return { costa, terra: coresDaTerra(im, costa) };
  } catch (e) {
    erro(e instanceof Error ? e.message : 'Não consegui ler a imagem.');
    return { costa: [], terra: [] };
  }
}
export async function tracarFundo(g: Cores) {
  usar.setState({ aviso: 'Traçando o mapa…' });
  await new Promise((ok) => setTimeout(ok, 60));
  try {
    const novo = tracar(await amostra(), g.costa, g.terra),
      antes = papel.copia();
    papel.repor(TUDO, novo);
    usar.getState().pintou(TUDO, antes);
    vista.motor?.papelMudou();
    erro('');
  } catch (e) {
    erro(e instanceof Error ? e.message : 'Não consegui traçar a imagem.');
  }
}
