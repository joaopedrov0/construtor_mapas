/** Relevo, bairros, mata e lavoura de uma cidade, em uma grade fixa. A água é o que fica abaixo de zero. */
import { fbm, type Area } from '../regiao/terreno';
import { erguerVulcao, pincelar, temFogo, type Vulcao } from '../mapa/fogo';
import { traco, type Cidade, type Ponto } from './modelo';
export const N = 513;
export type { Area };
export type Operacao =
  | 'terra'
  | 'agua'
  | 'subir'
  | 'descer'
  | 'suavizar'
  | 'nivelar'
  | 'mata'
  | 'lavoura'
  | 'campo'
  | 'vulcanica'
  | 'lava'
  | 'bairro'
  | 'semBairro';
export interface Pincel {
  op: Operacao;
  raio: number;
  forca: number;
  bairro: number;
}
export interface Copia {
  h: Float32Array;
  b: Uint8Array;
  f: Uint8Array;
  l: Uint8Array;
  /** falta nas cópias guardadas antes dos vulcões */ v?: Uint8Array;
}
export const TUDO: Area = { x0: 0, y0: 0, x1: N - 1, y1: N - 1 };
const passo = (a: number, b: number, v: number) => {
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  },
  mistura = (a: number, b: number, t: number) => a + (b - a) * t;
/** Distância de um ponto até o trecho de reta a-b. */
export const aoTrecho = (x: number, y: number, a: Ponto, b: Ponto) => {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))),
    u = x - a.x - dx * t,
    v = y - a.y - dy * t;
  return Math.sqrt(u * u + v * v);
};
export class Chao {
  h = new Float32Array(N * N);
  /** número do bairro */ b = new Uint8Array(N * N);
  /** mata */ f = new Uint8Array(N * N);
  l = new Uint8Array(N * N);
  /** terra vulcânica e lava, dois números por ponto */ v = new Uint8Array(N * N * 2);
  /** altura já com o leito dos rios: é a que vale */ e = new Float32Array(N * N);
  constructor(public lado = 1200) {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++)
        this.h[j * N + i] = 3 + fbm(this.m(i) / 190, this.m(j) / 190, 4) * 4;
    this.e.set(this.h);
  }
  m(i: number) {
    return (i / (N - 1)) * this.lado;
  }
  private i(x: number, y: number) {
    const k = (N - 1) / this.lado;
    return (
      Math.max(0, Math.min(N - 1, Math.round(y * k))) * N +
      Math.max(0, Math.min(N - 1, Math.round(x * k)))
    );
  }
  em(x: number, y: number, d = this.e): number {
    const k = (N - 1) / this.lado,
      u = Math.max(0, Math.min(N - 1.001, x * k)),
      v = Math.max(0, Math.min(N - 1.001, y * k)),
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      o = j * N + i;
    return mistura(mistura(d[o], d[o + 1], a), mistura(d[o + N], d[o + N + 1], a), b);
  }
  bairro(x: number, y: number) {
    return this.b[this.i(x, y)];
  }
  mata(x: number, y: number) {
    return this.f[this.i(x, y)] / 255;
  }
  lavoura(x: number, y: number) {
    return this.l[this.i(x, y)] / 255;
  }
  vulcanica(x: number, y: number) {
    return this.v[this.i(x, y) * 2] / 255;
  }
  lava(x: number, y: number) {
    return this.v[this.i(x, y) * 2 + 1] / 255;
  }
  /** Ergue um vulcão. O que havia em cima, bairros também, some. */
  vulcao(v: Vulcao): Area {
    const { h, b, f, l } = this;
    return erguerVulcao(
      { n: N, lado: this.lado, h, fogo: this.v, canais: 2 },
      v,
      (o, { terra }) => {
        h[o] = Math.min(160, h[o]);
        if (terra > 0.3) b[o] = 0;
        f[o] *= 1 - terra;
        l[o] *= 1 - terra;
      },
    );
  }
  /** Cobre o mapa inteiro de terra vulcânica, com manchas, e queima parte das matas. */
  vulcanizar() {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const o = j * N + i,
          q = this.h[o] < 0 ? 0 : passo(0.24, 0.42, fbm(this.m(i) / 90 + 60, this.m(j) / 90, 4));
        this.v[o * 2] = 255 * q;
        this.f[o] *= 1 - 0.6 * q;
        this.l[o] *= 1 - 0.8 * q;
      }
  }
  /** Abre o leito dos rios no relevo pintado. */
  cavar(c: Pick<Cidade, 'vias'>) {
    this.e.set(this.h);
    const k = (N - 1) / this.lado,
      d = new Float32Array(N * N).fill(1e9);
    let tem = false;
    for (const v of c.vias)
      if (v.tipo === 'rio') {
        tem = true;
        const p = traco(v),
          r = v.largura / 2 + 16;
        for (let q = 1; q < p.length; q++) {
          const a = p[q - 1],
            b = p[q],
            x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r) * k)),
            x1 = Math.min(N - 1, Math.ceil((Math.max(a.x, b.x) + r) * k)),
            y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r) * k)),
            y1 = Math.min(N - 1, Math.ceil((Math.max(a.y, b.y) + r) * k));
          for (let j = y0; j <= y1; j++)
            for (let i = x0; i <= x1; i++)
              d[j * N + i] = Math.min(d[j * N + i], aoTrecho(i / k, j / k, a, b) - v.largura / 2);
        }
      }
    if (tem)
      for (let i = 0; i < d.length; i++)
        if (d[i] < 16)
          this.e[i] = Math.min(
            this.e[i],
            d[i] < 0
              ? Math.max(-3, d[i] * 0.9)
              : mistura(0, this.h[i], passo(0, 14, d[i])) + Math.min(0.6, d[i] * 0.3),
          );
  }
  pintar(p: Pincel, x: number, y: number, alvo: number): Area {
    const k = (N - 1) / this.lado,
      r = p.raio,
      x0 = Math.max(0, Math.floor((x - r) * k)),
      x1 = Math.min(N - 1, Math.ceil((x + r) * k)),
      y0 = Math.max(0, Math.floor((y - r) * k)),
      y1 = Math.min(N - 1, Math.ceil((y + r) * k)),
      { h, b, f, l } = this,
      c = p.op === 'suavizar' ? h.slice() : h,
      e = Math.max(12, r * 0.5);
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const X = i / k,
          Y = j / k,
          d = Math.hypot(X - x, Y - y) / r;
        if (d >= 1) continue;
        const o = j * N + i,
          w = 1 - passo(0, 1, d),
          q = w + (fbm(X / e, Y / e, 4) - 0.5) * 0.8 * (1 - w * 0.7);
        if (p.op === 'bairro' || p.op === 'semBairro') {
          if (
            d + (fbm(X / 26, Y / 26, 3) - 0.5) * Math.min(0.3, 12 / r) < 0.97 &&
            h[o] > 0 &&
            this.v[o * 2 + 1] < 90
          )
            b[o] = p.op === 'bairro' ? p.bairro : 0;
        } else if (p.op === 'terra')
          h[o] = Math.max(
            h[o],
            mistura(-3, 3 + fbm(X / 190, Y / 190, 4) * 4, passo(0.12, 0.42, q)),
          );
        else if (p.op === 'agua') {
          h[o] = Math.min(
            h[o],
            mistura(Math.max(h[o], 1), -4 - 3 * passo(0.4, 1, q), passo(0.12, 0.42, q)),
          );
          if (h[o] < 0) b[o] = f[o] = l[o] = this.v[o * 2] = this.v[o * 2 + 1] = 0;
        } else if (p.op === 'subir' || p.op === 'descer')
          h[o] += (p.op === 'subir' ? 1 : -1) * w * p.forca * 0.8;
        else if (p.op === 'nivelar') h[o] = mistura(h[o], alvo, passo(0, 0.45, w));
        else if (p.op === 'suavizar') {
          let s = 0;
          for (let u = -2; u <= 2; u++)
            for (let v = -2; v <= 2; v++)
              s += c[Math.max(0, Math.min(N - 1, j + u)) * N + Math.max(0, Math.min(N - 1, i + v))];
          h[o] = mistura(h[o], s / 25, w * (0.25 + p.forca * 0.7));
        } else {
          const v = passo(0.2, 0.5, q) * (0.35 + p.forca * 0.65);
          pincelar(this.v, o * 2, p.op, v);
          b[o] *= p.op === 'lava' && v > 0.4 ? 0 : 1;
          if (p.op !== 'mata' && p.op !== 'vulcanica') f[o] *= 1 - v;
          if (p.op !== 'lavoura') l[o] *= 1 - v;
          if (p.op === 'mata') f[o] = Math.max(f[o], v * 255);
          if (p.op === 'lavoura') l[o] = Math.max(l[o], v * 255);
        }
        h[o] = Math.max(-12, Math.min(160, h[o]));
      }
    return { x0, y0, x1, y1 };
  }
  apagarBairro(n: number) {
    for (let i = 0; i < this.b.length; i++) if (this.b[i] === n) this.b[i] = 0;
  }
  copia(): Copia {
    return {
      h: this.h.slice(),
      b: this.b.slice(),
      f: this.f.slice(),
      l: this.l.slice(),
      v: this.v.slice(),
    };
  }
  recorte(r: Area, de: Copia = this): Copia {
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1,
      c: Copia = {
        h: new Float32Array(w * n),
        b: new Uint8Array(w * n),
        f: new Uint8Array(w * n),
        l: new Uint8Array(w * n),
        v: new Uint8Array(w * n * 2),
      };
    for (const q of ['h', 'b', 'f', 'l'] as const)
      for (let j = 0; j < n; j++) {
        const o = (r.y0 + j) * N + r.x0;
        c[q].set(de[q].subarray(o, o + w), j * w);
      }
    if (de.v)
      for (let j = 0; j < n; j++) {
        const o = ((r.y0 + j) * N + r.x0) * 2;
        c.v?.set(de.v.subarray(o, o + w * 2), j * w * 2);
      }
    return c;
  }
  repor(r: Area, c: Copia) {
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1;
    for (const q of ['h', 'b', 'f', 'l'] as const)
      for (let j = 0; j < n; j++)
        this[q].set(c[q].subarray(j * w, (j + 1) * w), (r.y0 + j) * N + r.x0);
    for (let j = 0; j < n; j++) {
      const o = ((r.y0 + j) * N + r.x0) * 2;
      if (c.v) this.v.set(c.v.subarray(j * w * 2, (j + 1) * w * 2), o);
      else this.v.fill(0, o, o + w * 2);
    }
  }
}
// ---- arquivo: alturas em passos de 2 cm, tudo comprimido
const fluxo = async (d: Uint8Array, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(
    await new Response(
      new Blob([d as Uint8Array<ArrayBuffer>]).stream().pipeThrough(t),
    ).arrayBuffer(),
  );
export interface Guardado {
  n: number;
  dados: string;
}
export async function guardar(c: Copia): Promise<Guardado> {
  const n = N * N,
    h = new Int16Array(n),
    // sem vulcões, o arquivo continua como antes, e versões antigas do editor o abrem
    fogo = c.v && temFogo(c.v) ? c.v : null,
    m = new Uint8Array(n * (fogo ? 7 : 5));
  let a = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.round(c.h[i] * 50);
    h[i] = v - a;
    a = v;
  }
  m.set(new Uint8Array(h.buffer));
  m.set(c.b, n * 2);
  m.set(c.f, n * 3);
  m.set(c.l, n * 4);
  if (fogo) m.set(fogo, n * 5);
  const z = await fluxo(m, new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode(...z.subarray(i, i + 32768));
  return { n: N, dados: btoa(s) };
}
export async function ler(g: Guardado): Promise<Copia> {
  if (g?.n !== N || typeof g.dados !== 'string')
    throw new Error('O terreno deste arquivo não pôde ser lido.');
  const m = await fluxo(
      Uint8Array.from(atob(g.dados), (c) => c.charCodeAt(0)),
      new DecompressionStream('gzip'),
    ),
    n = N * N;
  if (![5, 7].includes(m.length / n)) throw new Error('O terreno deste arquivo está incompleto.');
  const d = new Int16Array(m.slice(0, n * 2).buffer),
    h = new Float32Array(n);
  let a = 0;
  for (let i = 0; i < n; i++) {
    a += d[i];
    h[i] = a / 50;
  }
  return {
    h,
    b: m.slice(n * 2, n * 3),
    f: m.slice(n * 3, n * 4),
    l: m.slice(n * 4, n * 5),
    v: m.length > n * 5 ? m.slice(n * 5) : new Uint8Array(n * 2),
  };
}
