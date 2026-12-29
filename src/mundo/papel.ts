/** O que é pintado no papel: terra e mar, climas, relevo e países, em uma grade fixa. */
import type { Area } from '../mapa/gestos';
import { fbm } from '../regiao/terreno';
import { ALTU, LARG, porAltura } from './modelo';
export const W = 1200,
  K = W / LARG;
/** Linhas da grade do papel aberto, e a metade delas. Mudam com o formato. */
export let H = 800,
  SH = H / 2;
/** Camadas de densidade: quatro em `a`, quatro em `b` e as outras em `c`. */
export const CAMADAS = [
  'deserto',
  'neve',
  'pantano',
  'estepe',
  'montanhas',
  'colinas',
  'floresta',
  'selva',
  'devastada',
  'vulcanica',
] as const;
export type Camada = (typeof CAMADAS)[number];
export type Operacao = 'terra' | 'mar' | 'limpar' | 'pais' | 'semPais' | 'cor' | 'semCor' | Camada;
export type { Area };
export interface Copia {
  t: Uint8Array;
  a: Uint8Array;
  b: Uint8Array;
  c: Uint8Array;
  /** cor livre, já multiplicada pela força */ d: Uint8Array;
  p: Uint8Array;
  /** linhas da grade, quando é o papel inteiro */ h?: number;
}
export const TUDO: Area = { x0: 0, y0: 0, x1: W - 1, y1: H - 1 };
/** Troca o formato do papel: daqui em diante, tudo é medido com ele. */
export function redimensionar(h: number) {
  H = h;
  SH = h / 2;
  TUDO.y1 = h - 1;
  porAltura(h / K);
}
const passo = (a: number, b: number, v: number) => {
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  },
  CLIMA: Camada[] = ['deserto', 'neve', 'pantano', 'estepe', 'devastada', 'vulcanica'],
  POR_PONTO = { t: 1, a: 4, b: 4, c: 4, d: 4, p: 1 } as const,
  PARTES = Object.keys(POR_PONTO) as (keyof typeof POR_PONTO)[];
const numeros = (l: readonly Camada[]) => l.map((c) => CAMADAS.indexOf(c)),
  ALTO: Camada[] = ['montanhas', 'colinas'],
  MATA: Camada[] = ['floresta', 'selva'],
  tira = (c: Camada) => {
    if (CLIMA.includes(c)) return CLIMA;
    return ALTO.includes(c) ? ALTO : MATA;
  };
/** O que sai quando cada coisa entra, em posições de `CAMADAS`. */
const SAI = Object.fromEntries([
  ['limpar', numeros(CAMADAS)],
  ...CAMADAS.map((c) => [c, numeros(tira(c))]),
]) as Record<Camada | 'limpar', number[]>;
interface Gesto {
  op: Operacao;
  forca: number;
  pais: number;
  cor: number[];
}
export class Papel {
  /** 0 mar, 255 terra; a costa fica em 128 */ t = new Uint8Array(W * H);
  a = new Uint8Array(W * H * 4);
  b = new Uint8Array(W * H * 4);
  c = new Uint8Array(W * H * 4);
  d = new Uint8Array(W * H * 4);
  /** número do país, 0 sem dono */ p = new Uint8Array(W * H);
  i(x: number, y: number) {
    return (
      Math.max(0, Math.min(H - 1, Math.floor(y * K))) * W +
      Math.max(0, Math.min(W - 1, Math.floor(x * K)))
    );
  }
  terra(x: number, y: number) {
    return x >= 0 && y >= 0 && x < LARG && y < ALTU && this.t[this.i(x, y)] > 127;
  }
  private de(grupo: number) {
    if (grupo === 0) return this.a;
    return grupo === 1 ? this.b : this.c;
  }
  camada(c: Camada, x: number, y: number) {
    const n = CAMADAS.indexOf(c);
    return this.de(n >> 2)[this.i(x, y) * 4 + (n % 4)] / 255;
  }
  /** Mistura a cor livre no ponto `o`; sem cor, tira. */
  private tingir(o: number, v: number, cor: number[] | null) {
    for (let k = 0; k < 4; k++)
      this.d[o * 4 + k] = this.d[o * 4 + k] * (1 - v) + (cor ? cor[k] * v : 0);
  }
  pais(x: number, y: number) {
    return this.p[this.i(x, y)];
  }
  pintar(
    op: Operacao,
    x: number,
    y: number,
    raio: number,
    forca: number,
    pais = 0,
    cor = '#c06a2c',
  ): Area {
    const r = {
        x0: Math.max(0, Math.floor((x - raio) * K)),
        y0: Math.max(0, Math.floor((y - raio) * K)),
        x1: Math.min(W - 1, Math.ceil((x + raio) * K)),
        y1: Math.min(H - 1, Math.ceil((y + raio) * K)),
      },
      g: Gesto = {
        op,
        forca,
        pais,
        cor: [1, 3, 5].map((k) => parseInt(cor.slice(k, k + 2), 16)).concat(255),
      },
      e = Math.max(16, Math.min(70, raio * 0.5));
    for (let j = r.y0; j <= r.y1; j++)
      for (let i = r.x0; i <= r.x1; i++) {
        const X = (i + 0.5) / K,
          Y = (j + 0.5) / K,
          d = Math.hypot(X - x, Y - y) / raio;
        if (d >= 1) continue;
        const f = 1 - passo(0, 1, d);
        this.ponto(j * W + i, f + (fbm(X / e, Y / e, 5) - 0.5) * 1.2 * (1 - f * 0.7), g);
      }
    return r;
  }
  /** Um ponto do pincel. `q`: quanto ele pesa ali. */
  private ponto(o: number, q: number, g: Gesto) {
    const { t, p } = this;
    switch (g.op) {
      case 'terra':
        t[o] = Math.max(t[o], 255 * passo(0.14, 0.42, q));
        return;
      case 'mar':
        t[o] = Math.min(t[o], 255 * (1 - passo(0.14, 0.42, q)));
        if (t[o] < 100) this.afundar(o);
        return;
      case 'pais':
      case 'semPais':
        if (q > 0.22 && t[o] > 60) p[o] = g.op === 'pais' ? g.pais : 0;
        return;
      default:
        this.cobrir(o, passo(0.2, 0.5, q) * (0.3 + g.forca * 0.7), g);
    }
  }
  private afundar(o: number) {
    this.p[o] = 0;
    for (const l of [this.a, this.b, this.c, this.d]) l.fill(0, o * 4, o * 4 + 4);
  }
  /** Põe um clima, uma mata, serra ou cor, tirando o que não convive com ele. */
  private cobrir(o: number, v: number, { op, cor }: Gesto) {
    if (op === 'cor' || op === 'semCor' || op === 'limpar')
      this.tingir(o, v, op === 'cor' ? cor : null);
    if (op === 'cor' || op === 'semCor') return;
    for (const c of SAI[op as Camada | 'limpar']) this.de(c >> 2)[o * 4 + (c % 4)] *= 1 - v;
    if (op === 'limpar') return;
    const n = CAMADAS.indexOf(op as Camada),
      l = this.de(n >> 2),
      c = o * 4 + (n % 4);
    l[c] = Math.max(l[c], v * 255);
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
    const { t, a, b, c, d, p } = this;
    return {
      t: t.slice(),
      a: a.slice(),
      b: b.slice(),
      c: c.slice(),
      d: d.slice(),
      p: p.slice(),
      h: H,
    };
  }
  recorte(r: Area, de: Copia = this): Copia {
    if (r === TUDO) return de === this ? this.copia() : de;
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
    return Object.fromEntries(
      PARTES.map((k) => [k, tira(de[k], POR_PONTO[k])]),
    ) as unknown as Copia;
  }
  /** Põe de volta um papel inteiro. Os guardados antes dos climas novos não têm `c`, `d` nem `h`. */
  private trocar(d: Copia) {
    const h = d.h ?? 800;
    if (h !== H) redimensionar(h);
    for (const k of PARTES)
      this[k] = (d[k] as Uint8Array | undefined)?.slice() ?? new Uint8Array(W * h * POR_PONTO[k]);
  }
  repor(r: Area, d: Copia) {
    if (d.h || !(d.c as Uint8Array | undefined)) {
      this.trocar(d);
      return;
    }
    const w = r.x1 - r.x0 + 1,
      n = r.y1 - r.y0 + 1,
      poe = (l: Uint8Array, s: Uint8Array, c: number) => {
        for (let j = 0; j < n; j++)
          l.set(s.subarray(j * w * c, (j + 1) * w * c), ((r.y0 + j) * W + r.x0) * c);
      };
    for (const k of PARTES) poe(this[k], d[k], POR_PONTO[k]);
  }
}
/** `distancias`: até a costa, em unidades do papel, positiva na terra e negativa no mar, em meia resolução. */
export const SW = W / 2;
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
/** No arquivo, cada canal fica inteiro e separado: assim comprime bem melhor. */
function canais(l: Uint8Array[], n: number, faz: (l: Uint8Array, o: number, d: number) => void) {
  l.forEach((q, j) => {
    for (let o = 0; o < n * 4; o++) faz(q, o, (2 + j * 4 + (o % 4)) * n + (o >> 2));
  });
}
export async function guardar(c: Copia): Promise<Guardado> {
  const h = c.h ?? H,
    n = W * h,
    extra = c.c.some((v) => v) || c.d.some((v) => v),
    m = new Uint8Array(n * (extra ? 18 : 10));
  m.set(c.t);
  m.set(c.p, n);
  canais(extra ? [c.a, c.b, c.c, c.d] : [c.a, c.b], n, (l, o, d) => {
    m[d] = l[o];
  });
  const z = await fluxo(m, new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode(...z.subarray(i, i + 32768));
  return { w: W, h, dados: btoa(s) };
}
export async function ler(g: Guardado): Promise<Copia> {
  if (g?.w !== W || !(g.h >= 400 && g.h <= 1200 && g.h % 2 === 0) || typeof g.dados !== 'string')
    throw new Error('O desenho deste arquivo não pôde ser lido.');
  const m = await fluxo(
      Uint8Array.from(atob(g.dados), (c) => c.charCodeAt(0)),
      new DecompressionStream('gzip'),
    ),
    n = W * g.h,
    extra = m.length === n * 18;
  if (m.length !== n * 10 && !extra) throw new Error('O desenho deste arquivo está incompleto.');
  const c: Copia = {
    t: m.slice(0, n),
    p: m.slice(n, 2 * n),
    a: new Uint8Array(n * 4),
    b: new Uint8Array(n * 4),
    c: new Uint8Array(n * 4),
    d: new Uint8Array(n * 4),
    h: g.h,
  };
  canais(extra ? [c.a, c.b, c.c, c.d] : [c.a, c.b], n, (l, o, d) => {
    l[o] = m[d];
  });
  return c;
}
