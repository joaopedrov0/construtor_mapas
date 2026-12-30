/** Relevo e climas de uma região, em uma grade fixa. Os pincéis usam ruído para o resultado parecer natural. */
import type { Area } from '../mapa/gestos';
import { erguerVulcao, pincelar, temFogo, type Vulcao } from '../mapa/fogo';
export const N = 513,
  ALTO = 6000,
  FUNDO = -1500;
/** Canais dos climas, na ordem em que ficam guardados. O que sobra é planície. */
export const CLIMAS = [
  'deserto',
  'neve',
  'pantano',
  'estepe',
  'rocha',
  'lavoura',
  'lago',
  'floresta',
  'vulcanica',
  'lava',
] as const;
export type Clima = (typeof CLIMAS)[number];
export type Operacao =
  | 'terra'
  | 'mar'
  | 'colinas'
  | 'montanhas'
  | 'planalto'
  | 'subir'
  | 'descer'
  | 'suavizar'
  | 'planicie'
  | Clima;
export type { Area };
export interface Pincel {
  op: Operacao;
  /** km */ raio: number;
  /** metros, para montanhas e colinas */ altura: number;
  /** 0 a 1 */ forca: number;
}

const hash = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const ruido = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v),
    p = hash(i, j),
    q = hash(i + 1, j),
    r = hash(i, j + 1),
    s = hash(i + 1, j + 1);
  return p + (q - p) * a + (r - p + (p - q - r + s) * a) * b;
};
/** Ruído em camadas, de 0 a 1. */
export const fbm = (x: number, y: number, n = 5) => {
  let s = 0,
    a = 0.5,
    t = 0;
  for (let i = 0; i < n; i++) {
    s += ruido(x, y) * a;
    t += a;
    a *= 0.5;
    [x, y] = [x * 1.62 + y * 1.18 + 17.3, y * 1.62 - x * 1.18 + 9.1];
  }
  return s / t;
};
/** Cristas: o que dá cara de cordilheira. */
export const cristas = (x: number, y: number, n = 6) => {
  const dx = fbm(x * 0.7 + 5, y * 0.7, 3) - 0.5,
    dy = fbm(x * 0.7, y * 0.7 + 9, 3) - 0.5;
  x += dx * 0.9;
  y += dy * 0.9;
  let s = 0,
    a = 0.5,
    t = 0,
    peso = 1;
  for (let i = 0; i < n; i++) {
    let r = 1 - Math.abs(ruido(x, y) * 2 - 1);
    r *= r;
    s += r * a * peso;
    t += a;
    peso = Math.min(1, r * 1.6);
    a *= 0.5;
    [x, y] = [x * 1.62 + y * 1.18 + 31.7, y * 1.62 - x * 1.18 + 3.3];
  }
  return s / t;
};
const passo = (a: number, b: number, v: number) => {
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  },
  mistura = (a: number, b: number, t: number) => a + (b - a) * t;

export class Terreno {
  h = new Float32Array(N * N);
  /** climas: 4 canais em cada, de 0 a 255 */ a = new Uint8Array(N * N * 4);
  b = new Uint8Array(N * N * 4);
  /** terra vulcânica e lava */ c = new Uint8Array(N * N * 4);
  constructor(
    public lado = 60,
    tipo: 'terra' | 'mar' = 'terra',
  ) {
    this.limpar(tipo);
  }
  limpar(tipo: 'terra' | 'mar') {
    this.a.fill(0);
    this.b.fill(0);
    this.c.fill(0);
    const k = 60 / this.lado;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const [x, y] = [this.km(i) * k, this.km(j) * k];
        this.h[j * N + i] =
          tipo === 'mar' ? -320 + fbm(x / 9, y / 9, 4) * 160 : 25 + fbm(x / 7, y / 7) * 130;
      }
  }
  km(i: number) {
    return (i / (N - 1)) * this.lado;
  }
  /** Altura em metros em um ponto, em km. Fora do mapa vale a da borda. */
  em(x: number, y: number): number {
    const k = (N - 1) / this.lado,
      u = Math.max(0, Math.min(N - 1.001, x * k)),
      v = Math.max(0, Math.min(N - 1.001, y * k)),
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      o = j * N + i,
      { h } = this;
    return mistura(mistura(h[o], h[o + 1], a), mistura(h[o + N], h[o + N + 1], a), b);
  }
  /** Quanto há de um clima em um ponto, de 0 a 1. */
  clima(c: Clima, x: number, y: number): number {
    const k = (N - 1) / this.lado,
      i = Math.max(0, Math.min(N - 1, Math.round(x * k))),
      j = Math.max(0, Math.min(N - 1, Math.round(y * k))),
      n = CLIMAS.indexOf(c);
    return [this.a, this.b, this.c][n >> 2][(j * N + i) * 4 + (n % 4)] / 255;
  }
  /** Uma carimbada do pincel. `antes`: alturas do começo do traço, para repassar não empilhar serra sobre serra. `alvo` é a altura do começo do traço, para planaltos e lagos. */
  pintar(p: Pincel, x: number, y: number, alvo: number, antes: Float32Array = this.h): Area {
    const k = (N - 1) / this.lado,
      z = 60 / this.lado,
      r = p.raio,
      x0 = Math.max(0, Math.floor((x - r) * k)),
      x1 = Math.min(N - 1, Math.ceil((x + r) * k)),
      y0 = Math.max(0, Math.floor((y - r) * k)),
      y1 = Math.min(N - 1, Math.ceil((y + r) * k)),
      { h, a, b } = this,
      canal = CLIMAS.indexOf(p.op as Clima),
      copia = p.op === 'suavizar' ? h.slice() : h;
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const X = this.km(i),
          Y = this.km(j),
          d = Math.hypot(X - x, Y - y) / r;
        if (d >= 1) continue;
        const o = j * N + i,
          f = 1 - passo(0, 1, d),
          u = X * z,
          v = Y * z,
          H = h[o];
        let n = H;
        if (canal >= 0 || p.op === 'planicie') {
          // climas: beirada quebrada, e um clima toma o lugar do outro
          const q = Math.min(
              1,
              passo(0.28, 0.62, f + (fbm(u / 1.6, v / 1.6, 4) - 0.5) * 0.7) *
                (0.35 + p.forca * 0.65) *
                (p.op === 'floresta' ? 1 : 1.05),
            ),
            some = (arr: Uint8Array, c: number) => {
              arr[o * 4 + c] *= 1 - q;
            };
          pincelar(this.c, o * 4, p.op, q);
          if (p.op === 'floresta') b[o * 4 + 3] = Math.max(b[o * 4 + 3], q * 255);
          else {
            for (let c = 0; c < 4; c++) {
              some(a, c);
              if (c < 3 || !['neve', 'pantano', 'rocha', 'vulcanica'].includes(p.op)) some(b, c);
            }
            if (canal >= 0 && canal < 8) {
              const arr = canal < 4 ? a : b;
              arr[o * 4 + (canal % 4)] = Math.max(arr[o * 4 + (canal % 4)], q * 255);
            }
            if (p.op === 'lago' && q > 0) n = mistura(H, Math.max(2, alvo), passo(0.02, 0.4, f));
          }
        } else if (p.op === 'montanhas')
          n = Math.max(
            H,
            Math.max(0, Math.min(antes[o], 400)) +
              Math.pow(f, 0.8) *
                p.altura *
                (0.12 + 1.05 * cristas(u / 7, v / 7)) *
                (0.4 + p.forca * 0.6) -
              30 * (1 - f),
          );
        else if (p.op === 'colinas')
          n = Math.max(
            H,
            Math.max(0, Math.min(antes[o], 120)) +
              f *
                p.altura *
                0.22 *
                passo(0.25, 0.8, fbm(u / 2.6, v / 2.6, 5)) *
                (0.4 + p.forca * 0.6),
          );
        else if (p.op === 'terra' || p.op === 'mar') {
          const e = Math.max(0.9, Math.min(3.4, r * z * 0.42)),
            q = f + (fbm(u / e, v / e, 6) - 0.5) * 1.25 * (1 - f * 0.7);
          n =
            p.op === 'terra'
              ? Math.max(H, mistura(-260, 25 + fbm(u / 7, v / 7) * 130, passo(0.16, 0.4, q)))
              : Math.min(
                  H,
                  mistura(Math.max(H, 20), -60 - 340 * passo(0.3, 1, q), passo(0.16, 0.4, q)),
                );
          if (p.op === 'mar' && n < 0)
            b[o * 4 + 3] = b[o * 4 + 2] = this.c[o * 4] = this.c[o * 4 + 1] = 0;
        } else if (p.op === 'planalto') n = mistura(H, alvo, passo(0, 0.45, f));
        else if (p.op === 'subir' || p.op === 'descer')
          n = H + (p.op === 'subir' ? 1 : -1) * f * p.forca * 55;
        else if (p.op === 'suavizar') {
          let s = 0,
            t = 0;
          for (let e = -2; e <= 2; e++)
            for (let g = -2; g <= 2; g++) {
              const m =
                Math.max(0, Math.min(N - 1, j + e)) * N + Math.max(0, Math.min(N - 1, i + g));
              s += copia[m];
              t++;
            }
          n = mistura(H, s / t, f * (0.25 + p.forca * 0.7));
        }
        h[o] = Math.max(FUNDO, Math.min(ALTO, n));
      }
    return { x0, y0, x1, y1 };
  }
  /** Ergue um vulcão, queimando o que havia em volta. */
  vulcao(v: Vulcao): Area {
    const { a, b } = this;
    return erguerVulcao(
      { n: N, lado: this.lado, h: this.h, fogo: this.c, canais: 4 },
      v,
      (o, { terra, lava }) => {
        const fica = 1 - terra;
        for (let k = 0; k < 4; k++) a[o * 4 + k] *= fica;
        for (let k = 0; k < 3; k++) b[o * 4 + k] *= fica;
        b[o * 4 + 3] *= 1 - Math.max(terra * 0.9, lava);
      },
    );
  }
  copia(): Copia {
    return { h: this.h.slice(), a: this.a.slice(), b: this.b.slice(), c: this.c.slice() };
  }
  recorte(r: Area, de: Copia = this): Copia {
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1,
      c: Copia = {
        h: new Float32Array(w * n),
        a: new Uint8Array(w * n * 4),
        b: new Uint8Array(w * n * 4),
        c: new Uint8Array(w * n * 4),
      };
    for (let j = 0; j < n; j++) {
      const o = (r.y0 + j) * N + r.x0;
      c.h.set(de.h.subarray(o, o + w), j * w);
      c.a.set(de.a.subarray(o * 4, (o + w) * 4), j * w * 4);
      c.b.set(de.b.subarray(o * 4, (o + w) * 4), j * w * 4);
      if (de.c) c.c?.set(de.c.subarray(o * 4, (o + w) * 4), j * w * 4);
    }
    return c;
  }
  repor(r: Area, c: Copia) {
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1;
    for (let j = 0; j < n; j++) {
      const o = (r.y0 + j) * N + r.x0;
      this.h.set(c.h.subarray(j * w, (j + 1) * w), o);
      this.a.set(c.a.subarray(j * w * 4, (j + 1) * w * 4), o * 4);
      this.b.set(c.b.subarray(j * w * 4, (j + 1) * w * 4), o * 4);
      if (c.c) this.c.set(c.c.subarray(j * w * 4, (j + 1) * w * 4), o * 4);
      else this.c.fill(0, o * 4, (o + w) * 4);
    }
  }
}
export interface Copia {
  h: Float32Array;
  a: Uint8Array;
  b: Uint8Array;
  /** falta nas cópias guardadas antes dos vulcões */ c?: Uint8Array;
}
export const TUDO: Area = { x0: 0, y0: 0, x1: N - 1, y1: N - 1 };

// ---- arquivo: alturas em passos de 25 cm, tudo comprimido
const fluxo = async (d: Uint8Array, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(
    await new Response(
      new Blob([d as Uint8Array<ArrayBuffer>]).stream().pipeThrough(t),
    ).arrayBuffer(),
  );
const texto = (d: Uint8Array) => {
    let s = '';
    for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768));
    return btoa(s);
  },
  bytes = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
export interface Guardado {
  n: number;
  alturas: string;
  climas: string;
}
export async function guardar(c: Copia): Promise<Guardado> {
  const h = new Int16Array(N * N);
  let antes = 0;
  for (let i = 0; i < h.length; i++) {
    const v = Math.round(c.h[i] * 4);
    h[i] = v - antes;
    antes = v;
  } // só a diferença: comprime bem melhor
  // sem vulcões, o arquivo continua como antes, e versões antigas do editor o abrem
  const fogo = c.c && temFogo(c.c) ? c.c : null,
    m = new Uint8Array(N * N * (fogo ? 10 : 8));
  if (fogo)
    for (let i = 0; i < N * N; i++) {
      m[8 * N * N + i] = fogo[i * 4];
      m[9 * N * N + i] = fogo[i * 4 + 1];
    }
  for (let i = 0; i < N * N; i++)
    for (let k = 0; k < 4; k++) {
      m[k * N * N + i] = c.a[i * 4 + k];
      m[(k + 4) * N * N + i] = c.b[i * 4 + k];
    }
  const [x, y] = await Promise.all([
    fluxo(new Uint8Array(h.buffer), new CompressionStream('gzip')),
    fluxo(m, new CompressionStream('gzip')),
  ]);
  return { n: N, alturas: texto(x), climas: texto(y) };
}
/** As duas camadas do fim do arquivo; os de antes dos vulcões não têm. */
function lerFogo(m: Uint8Array): Uint8Array {
  const c = new Uint8Array(N * N * 4),
    n = m.length > N * N * 8 ? N * N : 0;
  for (let i = 0; i < n; i++) {
    c[i * 4] = m[8 * N * N + i];
    c[i * 4 + 1] = m[9 * N * N + i];
  }
  return c;
}
export async function ler(g: Guardado): Promise<Copia> {
  if (g?.n !== N || typeof g.alturas !== 'string' || typeof g.climas !== 'string')
    throw new Error('O terreno deste arquivo não pôde ser lido.');
  const [x, m] = await Promise.all([
    fluxo(bytes(g.alturas), new DecompressionStream('gzip')),
    fluxo(bytes(g.climas), new DecompressionStream('gzip')),
  ]);
  if (x.length !== N * N * 2 || ![8, 10].includes(m.length / (N * N)))
    throw new Error('O terreno deste arquivo está incompleto.');
  const d = new Int16Array(x.buffer, x.byteOffset, N * N),
    c: Copia = {
      h: new Float32Array(N * N),
      a: new Uint8Array(N * N * 4),
      b: new Uint8Array(N * N * 4),
      c: lerFogo(m),
    };
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v += d[i];
    c.h[i] = v / 4;
  }
  for (let i = 0; i < N * N; i++)
    for (let k = 0; k < 4; k++) {
      c.a[i * 4 + k] = m[k * N * N + i];
      c.b[i * 4 + k] = m[(k + 4) * N * N + i];
    }
  return c;
}
