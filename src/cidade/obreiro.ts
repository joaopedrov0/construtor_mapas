/** Ergue a cidade fora da tela, para o editor não engasgar. */
import { Chao, type Copia } from './chao';
import { erguer } from './casario';
import type { Cidade } from './modelo';
onmessage = (e: MessageEvent<{ n: number; c: Cidade; t: Copia }>) => {
  const { n, c, t } = e.data,
    chao = new Chao(c.lado);
  Object.assign(chao, t);
  chao.cavar(c);
  const o = erguer(c, chao);
  postMessage({ n, o });
};
