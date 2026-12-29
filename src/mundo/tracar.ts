/** Traça a costa e os climas de uma imagem: separa as cores dela em grupos e cada grupo vira mar, terra ou um clima. */
import { CAMADAS, type Camada, type Copia } from './papel';

export type Destino = Camada | 'mar' | 'campo' | 'cor' | 'traco';
export type Cor = [number, number, number];
export interface Grupo {
  cor: Cor;
  /** parte da imagem, de 0 a 1 */ parte: number;
  destino: Destino;
}
/** Quatro bytes por ponto, como no `ImageData`. */
export interface Imagem {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}
const GRUPOS = 9,
  AMOSTRAS = 9000,
  VOLTAS = 14;
const dist = (a: Cor, b: Cor) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const corDe = (d: Uint8ClampedArray, i: number): Cor => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
function maisPerto(c: Cor, l: Cor[]) {
  let m = 0,
    v = Infinity;
  l.forEach((q, i) => {
    const d = dist(c, q);
    if (d < v) {
      v = d;
      m = i;
    }
  });
  return m;
}
/** Começa pelas cores mais diferentes entre si, para o resultado ser sempre o mesmo. */
function sementes(px: Cor[]) {
  const s = [px[0]],
    longe = px.map((c) => dist(c, s[0]));
  while (s.length < GRUPOS) {
    const i = longe.reduce((m, v, k) => (v > longe[m] ? k : m), 0);
    if (longe[i] < 150) break;
    s.push(px[i]);
    px.forEach((c, k) => {
      longe[k] = Math.min(longe[k], dist(c, px[i]));
    });
  }
  return s;
}
function agrupar(px: Cor[]) {
  let cores = sementes(px),
    conta: number[] = [];
  for (let v = 0; v < VOLTAS; v++) {
    const soma = cores.map(() => [0, 0, 0, 0]);
    for (const c of px) {
      const s = soma[maisPerto(c, cores)];
      s[0] += c[0];
      s[1] += c[1];
      s[2] += c[2];
      s[3]++;
    }
    cores = cores.map((c, i) => {
      const [r, g, b, n] = soma[i];
      return n ? [r / n, g / n, b / n] : c;
    });
    conta = soma.map((s) => s[3]);
  }
  return cores.map((cor, i) => ({ cor, n: conta[i] })).filter((g) => g.n > 0);
}
/** Quantos pontos da beira da imagem são de cada cor: o mar costuma cercar o mapa. */
function naBeira({ w, h, data }: Imagem, cores: Cor[]) {
  const conta = cores.map(() => 0),
    ver = (i: number, j: number) => {
      conta[maisPerto(corDe(data, j * w + i), cores)]++;
    },
    m = Math.round(w * 0.03);
  for (let i = m; i < w - m; i += 4) {
    ver(i, m);
    ver(i, h - 1 - m);
  }
  for (let j = m; j < h - m; j += 4) {
    ver(m, j);
    ver(w - 1 - m, j);
  }
  const total = conta.reduce((a, b) => a + b, 0) || 1;
  return conta.map((v) => v / total);
}
/** Um palpite do que cada cor é. O usuário corrige na tela. */
export function palpite([r, g, b]: Cor, parte: number, beira: number): Destino {
  const luz = (r * 0.3 + g * 0.59 + b * 0.11) / 255,
    azul = b > r + 14 && b >= g - 14;
  if (beira > 0.3 || azul) return 'mar';
  if (luz < 0.2 && parte < 0.14) return 'traco';
  return climaDe([r, g, b], luz);
}
function climaDe([r, g, b]: Cor, luz: number): Destino {
  const viva = Math.max(r, g, b) - Math.min(r, g, b);
  if (luz > 0.82 && viva < 40) return 'neve';
  if (viva < 26) return luz < 0.32 ? 'vulcanica' : 'devastada';
  if (g >= r - 6) return luz < 0.42 ? 'floresta' : 'campo';
  return r - b > 70 && luz > 0.48 ? 'deserto' : 'campo';
}
const amostrar = (d: Uint8ClampedArray, serve: (i: number) => boolean) => {
  const n = d.length / 4,
    passo = Math.max(1, Math.floor(n / AMOSTRAS)) | 1,
    px: Cor[] = [];
  for (let i = 0; i < n; i += passo) if (serve(i)) px.push(corDe(d, i));
  return px;
};
const porTamanho = (l: Grupo[]) => l.sort((a, b) => b.parte - a.parte);
/** As cores da imagem, para separar água de terra. */
export function coresDaCosta(im: Imagem): Grupo[] {
  const px = amostrar(im.data, () => true),
    g = agrupar(px),
    beira = naBeira(
      im,
      g.map((q) => q.cor),
    );
  return porTamanho(
    g.map(({ cor, n }, i) => {
      const parte = n / px.length,
        d = palpite(cor, parte, beira[i]);
      return { cor, parte, destino: d === 'mar' || d === 'traco' ? d : 'campo' };
    }),
  );
}
/** As cores da terra, já sem letras, árvores e montanhas: cada ponto vale a média do que há em volta. */
export function coresDaTerra(im: Imagem, costa: Grupo[]): Grupo[] {
  const chao = terraDe(im, costa),
    px = amostrar(suavizar(im, chao), (i) => !!chao[i]);
  if (!px.length) return [];
  return porTamanho(
    agrupar(px).map(({ cor, n }) => {
      const parte = n / px.length;
      return { cor, parte, destino: palpite(cor, 1, 0) };
    }),
  );
}
/** Os quatro pontos em volta. Podem passar da última linha. */
const vizinhos = (i: number, w: number) => {
  const x = i % w;
  return [x ? i - 1 : i, x < w - 1 ? i + 1 : i, i - w, i + w].filter((k) => k >= 0);
};
/** Letras e contornos somem: cada ponto deles passa a ser o que há em volta. */
function semTraco(l: Uint8Array, w: number, h: number, traco: boolean[]) {
  let faltam = Array.from(l.keys()).filter((i) => traco[l[i]]);
  for (let v = 0; v < 24 && faltam.length; v++) {
    const antes = l.slice();
    faltam = faltam.filter((i) => {
      const viz = vizinhos(i, w).filter((k) => k < w * h && !traco[antes[k]]);
      if (viz.length) l[i] = antes[viz[v % viz.length]];
      return !viz.length;
    });
  }
}
/** Manchas menores que isto, em pontos, são letra ou sujeira, e não ilha nem lago. */
const MENOR_ILHA = 60,
  MENOR_LAGO = 160;
function semSujeira(m: Uint8Array, w: number) {
  const visto = new Uint8Array(m.length);
  const mancha = (s: number) => {
    const f = [s];
    visto[s] = 1;
    for (const o of f)
      for (const q of vizinhos(o, w).filter((k) => m[k] === m[s] && !visto[k])) {
        visto[q] = 1;
        f.push(q);
      }
    return f;
  };
  for (let s = 0; s < m.length; s++) {
    if (visto[s]) continue;
    const f = mancha(s),
      v = m[s];
    if (f.length < (v ? MENOR_ILHA : MENOR_LAGO))
      f.forEach((o) => {
        m[o] = 1 - v;
      });
  }
}
/** Borrão de caixa, três vezes: fica liso como uma gaussiana. */
function borrar(d: Float32Array, w: number, h: number, r: number) {
  const linha = (de: number, n: number, p: number, s: Float32Array) => {
    let soma = 0;
    for (let i = -r; i <= r; i++) soma += d[de + Math.max(0, Math.min(n - 1, i)) * p];
    for (let i = 0; i < n; i++) {
      s[i] = soma / (2 * r + 1);
      soma += d[de + Math.min(n - 1, i + r + 1) * p] - d[de + Math.max(0, i - r) * p];
    }
    for (let i = 0; i < n; i++) d[de + i * p] = s[i];
  };
  const sw = new Float32Array(w),
    sh = new Float32Array(h);
  for (let v = 0; v < 3; v++) {
    for (let j = 0; j < h; j++) linha(j * w, w, 1, sw);
    for (let i = 0; i < w; i++) linha(i, h, w, sh);
  }
  return d;
}
type Papeis = Copia & { h: number };
function pintarCamada(c: Papeis, camada: Camada, d: Float32Array) {
  const n = CAMADAS.indexOf(camada),
    l = [c.a, c.b, c.c][n >> 2];
  for (let i = 0; i < d.length; i++) l[i * 4 + (n % 4)] = c.t[i] > 90 ? d[i] * 255 : 0;
}
function pintarCor(c: Papeis, cor: Cor, d: Float32Array) {
  for (let i = 0; i < d.length; i++) {
    if (c.t[i] <= 90) continue;
    for (let k = 0; k < 3; k++) c.d[i * 4 + k] = Math.min(255, c.d[i * 4 + k] + cor[k] * d[i]);
    c.d[i * 4 + 3] = Math.min(255, c.d[i * 4 + 3] + 255 * d[i]);
  }
}
/** 1 onde é terra. */
function terraDe({ w, h, data }: Imagem, costa: Grupo[]) {
  const cores = costa.map((q) => q.cor),
    l = Uint8Array.from({ length: w * h }, (_, i) => maisPerto(corDe(data, i), cores)),
    com = (...d: Destino[]) => costa.map((q) => d.includes(q.destino));
  semTraco(l, w, h, com('traco'));
  const agua = com('mar', 'traco'),
    chao = l.map((v) => +!agua[v]);
  semSujeira(chao, w);
  return chao;
}
/** Borra só a terra, sem deixar a cor do mar entrar pela costa. */
function suavizar({ w, h, data }: Imagem, chao: Uint8Array) {
  const peso = borrar(Float32Array.from(chao), w, h, 5),
    s = new Uint8ClampedArray(data.length);
  for (let k = 0; k < 3; k++) {
    const d = borrar(
      Float32Array.from(chao, (v, i) => v * data[i * 4 + k]),
      w,
      h,
      5,
    );
    for (let i = 0; i < d.length; i++) s[i * 4 + k] = peso[i] > 0.001 ? d[i] / peso[i] : 0;
  }
  return s;
}
/** Faz o papel inteiro a partir da imagem, que já precisa ter o tamanho da grade dele. */
export function tracar(im: Imagem, costa: Grupo[], terra: Grupo[]): Copia {
  const { w, h } = im,
    n = w * h,
    chao = terraDe(im, costa),
    suave = suavizar(im, chao),
    cores = terra.map((q) => q.cor),
    l = Uint8Array.from({ length: n }, (_, i) => maisPerto(corDe(suave, i), cores)),
    // longe da costa, o borrão não pode misturar com o que o mar tem
    parte = (ok: boolean[]) => {
      const d = borrar(
          Float32Array.from(l, (v, i) => +(ok[v] && !!chao[i])),
          w,
          h,
          3,
        ),
        p = borrar(Float32Array.from(chao), w, h, 3);
      return d.map((v, i) => (p[i] > 0.001 ? v / p[i] : 0));
    },
    beira = borrar(Float32Array.from(chao), w, h, 1),
    c: Papeis = {
      t: Uint8Array.from(beira, (v) => Math.max(0, Math.min(255, 128 + (v - 0.5) * 420))),
      a: new Uint8Array(n * 4),
      b: new Uint8Array(n * 4),
      c: new Uint8Array(n * 4),
      d: new Uint8Array(n * 4),
      p: new Uint8Array(n),
      h,
    };
  for (const k of new Set(terra.map((q) => q.destino)))
    if ((CAMADAS as readonly string[]).includes(k))
      pintarCamada(c, k as Camada, parte(terra.map((q) => q.destino === k)));
  terra.forEach((q, i) => {
    if (q.destino === 'cor') pintarCor(c, q.cor, parte(terra.map((_, k) => k === i)));
  });
  return c;
}
