/** O que é pintado no papel: terra e mar, climas, relevo e países, em uma grade fixa. */
import { fbm } from '../regiao/terreno';
import { ALTU, LARG } from './modelo';
export const W = 1200,
  H = 800,
  K = W / LARG;
/** Camadas de densidade: quatro em `a`, quatro em `b`. */
export const CAMADAS = [
  'deserto',
  'neve',
  'pantano',
  'estepe',
  'montanhas',
  'colinas',
  'floresta',
  'selva',
] as const;
export type Camada = (typeof CAMADAS)[number];
export type Operacao = 'terra' | 'mar' | 'limpar' | 'pais' | 'semPais' | Camada;
export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Copia {
  t: Uint8Array;
  a: Uint8Array;
  b: Uint8Array;
  p: Uint8Array;
}
export const TUDO: Area = { x0: 0, y0: 0, x1: W - 1, y1: H - 1 };
export const unir = (a: Area | null, b: Area): Area =>
  a
    ? {
        x0: Math.min(a.x0, b.x0),
        y0: Math.min(a.y0, b.y0),
        x1: Math.max(a.x1, b.x1),
        y1: Math.max(a.y1, b.y1),
      }
    : b;
const passo = (a: number, b: number, v: number) => {
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  },
  CLIMA: Camada[] = ['deserto', 'neve', 'pantano', 'estepe'];
export class Papel {
  /** 0 mar, 255 terra; a costa fica em 128 */ t = new Uint8Array(W * H);
  a = new Uint8Array(W * H * 4);
  b = new Uint8Array(W * H * 4);
  /** número do país, 0 sem dono */ p = new Uint8Array(W * H);
  private i(x: number, y: number) {
    return (
      Math.max(0, Math.min(H - 1, Math.floor(y * K))) * W +
      Math.max(0, Math.min(W - 1, Math.floor(x * K)))
    );
  }
  terra(x: number, y: number) {
    return x >= 0 && y >= 0 && x < LARG && y < ALTU && this.t[this.i(x, y)] > 127;
  }
  camada(c: Camada, x: number, y: number) {
    const n = CAMADAS.indexOf(c);
    return (n < 4 ? this.a : this.b)[this.i(x, y) * 4 + (n % 4)] / 255;
  }
  pais(x: number, y: number) {
    return this.p[this.i(x, y)];
  }
  pintar(op: Operacao, x: number, y: number, raio: number, forca: number, pais = 0): Area {
    const r = {
        x0: Math.max(0, Math.floor((x - raio) * K)),
        y0: Math.max(0, Math.floor((y - raio) * K)),
        x1: Math.min(W - 1, Math.ceil((x + raio) * K)),
        y1: Math.min(H - 1, Math.ceil((y + raio) * K)),
      },
      { t, a, b, p } = this,
      n = CAMADAS.indexOf(op as Camada),
      e = Math.max(16, Math.min(70, raio * 0.5));
    for (let j = r.y0; j <= r.y1; j++)
      for (let i = r.x0; i <= r.x1; i++) {
        const X = (i + 0.5) / K,
          Y = (j + 0.5) / K,
          d = Math.hypot(X - x, Y - y) / raio;
        if (d >= 1) continue;
        const o = j * W + i,
          f = 1 - passo(0, 1, d),
          q = f + (fbm(X / e, Y / e, 5) - 0.5) * 1.2 * (1 - f * 0.7);
        if (op === 'terra') t[o] = Math.max(t[o], 255 * passo(0.14, 0.42, q));
        else if (op === 'mar') {
          t[o] = Math.min(t[o], 255 * (1 - passo(0.14, 0.42, q)));
          if (t[o] < 100) {
            p[o] = 0;
            a.fill(0, o * 4, o * 4 + 4);
            b.fill(0, o * 4, o * 4 + 4);
          }
        } else if (op === 'pais' || op === 'semPais') {
          if (q > 0.22 && t[o] > 60) p[o] = op === 'pais' ? pais : 0;
        } else {
          const v = passo(0.2, 0.5, q) * (0.3 + forca * 0.7);
          if (n < 4) for (const c of CLIMA) a[o * 4 + CAMADAS.indexOf(c)] *= 1 - v;
          if (n < 0 || op === 'montanhas' || op === 'colinas')
            for (let c = 0; c < 4; c++) if (n < 0 || c < 2) b[o * 4 + c] *= 1 - v;
          if (op === 'floresta' || op === 'selva') for (const c of [2, 3]) b[o * 4 + c] *= 1 - v;
          if (n >= 0) {
            const l = n < 4 ? a : b,
              c = o * 4 + (n % 4);
            l[c] = Math.max(l[c], v * 255);
          }
        }
      }
    return r;
  }
  /** Pinta toda a terra contínua que ainda não tem dono, a partir de um ponto. */
  preencher(x: number, y: number, pais: number): Area | null {
    const s = this.i(x, y),
      { t, p } = this,
      de = p[s];
    if (t[s] < 128 || de === pais) return null;
    const f = [s],
      r: Area = { x0: s % W, x1: s % W, y0: Math.floor(s / W), y1: Math.floor(s / W) };
    p[s] = pais;
    while (f.length) {
      const o = f.pop()!,
        i = o % W,
        j = (o - i) / W;
      r.x0 = Math.min(r.x0, i);
      r.x1 = Math.max(r.x1, i);
      r.y0 = Math.min(r.y0, j);
      r.y1 = Math.max(r.y1, j);
      for (const [u, v] of [
        [i - 1, j],
        [i + 1, j],
        [i, j - 1],
        [i, j + 1],
      ]) {
        if (u < 0 || v < 0 || u >= W || v >= H) continue;
        const q = v * W + u;
        if (p[q] === de && t[q] > 60) {
          p[q] = pais;
          f.push(q);
        }
      }
    }
    return r;
  }
  apagarPais(n: number) {
    for (let i = 0; i < this.p.length; i++) if (this.p[i] === n) this.p[i] = 0;
  }
  copia(): Copia {
    return { t: this.t.slice(), a: this.a.slice(), b: this.b.slice(), p: this.p.slice() };
  }
  recorte(r: Area, de: Copia = this): Copia {
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1,
      tira = (l: Uint8Array, c: number) => {
        const s = new Uint8Array(w * n * c);
        for (let j = 0; j < n; j++) {
          const o = ((r.y0 + j) * W + r.x0) * c;
          s.set(l.subarray(o, o + w * c), j * w * c);
        }
        return s;
      };
    return { t: tira(de.t, 1), a: tira(de.a, 4), b: tira(de.b, 4), p: tira(de.p, 1) };
  }
  repor(r: Area, d: Copia) {
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1,
      poe = (l: Uint8Array, s: Uint8Array, c: number) => {
        for (let j = 0; j < n; j++)
          l.set(s.subarray(j * w * c, (j + 1) * w * c), ((r.y0 + j) * W + r.x0) * c);
      };
    poe(this.t, d.t, 1);
    poe(this.a, d.a, 4);
    poe(this.b, d.b, 4);
    poe(this.p, d.p, 1);
  }
}
/** `distancias`: até a costa, em unidades do papel, positiva na terra e negativa no mar, em meia resolução. */
export const SW = W / 2,
  SH = H / 2;
/** Quadrado da distância, em casas, até a casa mais próxima que não é `dentro`; 0 fora. */
export function distancias2(l: Uint8Array, w: number, h: number, dentro: boolean): Float32Array {
  const INF = 1e9,
    g = new Float32Array(w * h),
    m = Math.max(w, h),
    f = new Float32Array(m),
    v = new Int32Array(m),
    z = new Float32Array(m + 1);
  for (let i = 0; i < g.length; i++) g[i] = !!l[i] === dentro ? INF : 0;
  const linha = (o: number, passo: number, q: number) => {
    for (let i = 0; i < q; i++) f[i] = g[o + i * passo];
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let i = 1; i < q; i++) {
      let s = 0;
      for (;;) {
        const a = v[k];
        s = (f[i] + i * i - f[a] - a * a) / (2 * i - 2 * a);
        if (s <= z[k] && k > 0) k--;
        else break;
      }
      k++;
      v[k] = i;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let i = 0; i < q; i++) {
      while (z[k + 1] < i) k++;
      const d = i - v[k];
      g[o + i * passo] = d * d + f[v[k]];
    }
  };
  for (let i = 0; i < w; i++) linha(i, w, h);
  for (let j = 0; j < h; j++) linha(j * w, 1, w);
  return g;
}
export function distancias(t: Uint8Array): Float32Array<ArrayBuffer> {
  const n = SW * SH,
    l = new Uint8Array(n);
  for (let j = 0; j < SH; j++)
    for (let i = 0; i < SW; i++) l[j * SW + i] = +(t[j * 2 * W + i * 2] > 127);
  const a = distancias2(l, SW, SH, true),
    b = distancias2(l, SW, SH, false),
    s = new Float32Array(n),
    u = LARG / SW;
  for (let i = 0; i < n; i++)
    s[i] = Math.min(2000, Math.sqrt(a[i]) * u) - Math.min(2000, Math.sqrt(b[i]) * u);
  return s;
}
// ---- arquivo
const fluxo = async (d: Uint8Array, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(
    await new Response(
      new Blob([d as Uint8Array<ArrayBuffer>]).stream().pipeThrough(t),
    ).arrayBuffer(),
  );
export interface Guardado {
  w: number;
  h: number;
  dados: string;
}
export async function guardar(c: Copia): Promise<Guardado> {
  const n = W * H,
    m = new Uint8Array(n * 10);
  m.set(c.t);
  m.set(c.p, n);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      m[(2 + k) * n + i] = c.a[i * 4 + k];
      m[(6 + k) * n + i] = c.b[i * 4 + k];
    }
  const z = await fluxo(m, new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode(...z.subarray(i, i + 32768));
  return { w: W, h: H, dados: btoa(s) };
}
export async function ler(g: Guardado): Promise<Copia> {
  if (g?.w !== W || g.h !== H || typeof g.dados !== 'string')
    throw new Error('O desenho deste arquivo não pôde ser lido.');
  const m = await fluxo(
      Uint8Array.from(atob(g.dados), (c) => c.charCodeAt(0)),
      new DecompressionStream('gzip'),
    ),
    n = W * H;
  if (m.length !== n * 10) throw new Error('O desenho deste arquivo está incompleto.');
  const c: Copia = {
    t: m.slice(0, n),
    p: m.slice(n, 2 * n),
    a: new Uint8Array(n * 4),
    b: new Uint8Array(n * 4),
  };
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      c.a[i * 4 + k] = m[(2 + k) * n + i];
      c.b[i * 4 + k] = m[(6 + k) * n + i];
    }
  return c;
}
