/** Relevo do terreno: alturas em metros guardadas de meio em meio quadrado, no andar térreo. */
import { dentro, chave, lerChave, QUADRADO as Q, type Andar, type Ponto } from './modelo';

/** Vértices por quadrado. */
export const PASSO = 2;
export const ALTURA_MAX = 20,
  ALTURA_MIN = -12,
  LIMITE = 120;
export type Relevo = Record<string, number>;
export interface Pincel {
  /** altura a alcançar, em metros */ altura: number;
  /** diâmetro da parte plana, em quadrados */ tamanho: number;
  /** largura da encosta, em quadrados: pequena vira barranco */ encosta: number;
  modo: 'altura' | 'suavizar';
}
/** Alturas do terreno em metros, já contando onde ele foi aplainado. */
export interface Campo {
  x0: number;
  y0: number;
  w: number;
  h: number;
  a: Float32Array;
  min: number;
  max: number;
}

const suaviza = (t: number) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
const ateLinha = (p: Ponto, a: Ponto, b: Ponto) => {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

// ---- casas: cada construção separada tem o próprio nível
export type Sustento = NonNullable<Andar['sustento']>;
export interface Casa {
  /** nível do piso térreo, em metros */ y: number;
  sustento: Sustento;
}
/** `de`: quadrado -> casa, contando todos os andares. `formas`: contorno livre -> casa. */
export interface Obras {
  casas: Casa[];
  de: Map<string, number>;
  formas: Map<string, number>;
}
const elos = new WeakMap<Andar['celulas'], Andar[]>(),
  porAndar = new WeakMap<Andar, { l?: Andar[]; o: Obras | null }>(),
  prontas = new WeakMap<Relevo, { de: unknown[]; o: Obras }>();
/** Liga os andares de um projeto: assim cada um sabe em que terreno está, e um andar de cima pode unir duas casas. */
export const vincular = (ans: Andar[]) => {
  for (const a of ans) elos.set(a.celulas, ans);
};
/** Todos os andares do projeto a que este pertence, com ele no lugar do guardado. */
export const irmaos = (an: Andar): Andar[] =>
  elos.get(an.celulas)?.map((a) => (a.celulas === an.celulas ? an : a)) ?? [an];
/** Quadrados que um contorno livre toca. */
function tocados(f: Andar['formas'][number]): string[] {
  const r = new Set<string>(),
    xs = f.pontos.map((q) => q.x),
    ys = f.pontos.map((q) => q.y);
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x < Math.max(...xs); x++)
      if (
        [
          [0.5, 0.5],
          [0.02, 0.02],
          [0.98, 0.02],
          [0.02, 0.98],
          [0.98, 0.98],
        ].some(([a, b]) => dentro(f.pontos, x + a, y + b))
      )
        r.add(chave(x, y));
  f.pontos.forEach((p, i) => {
    const q = f.pontos[(i + 1) % f.pontos.length],
      c = f.pontos.reduce(
        (s, k) => ({ x: s.x + k.x / f.pontos.length, y: s.y + k.y / f.pontos.length }),
        { x: 0, y: 0 },
      ),
      n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 0.25);
    for (let k = 0; k <= n; k++) {
      const x = p.x + ((q.x - p.x) * k) / (n || 1),
        y = p.y + ((q.y - p.y) * k) / (n || 1);
      r.add(chave(Math.floor(x + (c.x - x) * 0.01), Math.floor(y + (c.y - y) * 0.01)));
    }
  });
  return [...r];
}
/** Casas do mapa e o nível de cada uma. Nada quando o terreno é plano. */
export function obras(an: Andar): Obras | null {
  if (an.casa) return null;
  const l = elos.get(an.celulas),
    ja = porAndar.get(an);
  if (ja && ja.l === l) return ja.o;
  const ans = l?.map((a) => (a.celulas === an.celulas ? an : a)) ?? [an],
    t = ans[0];
  let o: Obras | null = null;
  if (t.relevo) {
    const de = [t.sustento, t.sustentos, ...ans.flatMap((a) => [a.celulas, a.formas])],
      g = prontas.get(t.relevo);
    if (g && g.de.length === de.length && g.de.every((v, i) => v === de[i])) o = g.o;
    else prontas.set(t.relevo, { de, o: (o = separar(ans)) });
  }
  porAndar.set(an, { l, o });
  return o;
}
function separar(ans: Andar[]): Obras {
  const de = new Map<string, number>(),
    formas = new Map<string, number>(),
    casas: Casa[] = [],
    t = ans[0],
    r = t.relevo!,
    toca = new Map(
      ans.flatMap((a) => a.formas.filter((f) => f.amb).map((f) => [f.id, tocados(f)] as const)),
    );
  for (const a of ans) for (const k in a.celulas) de.set(k, -1);
  for (const ks of toca.values()) for (const k of ks) de.set(k, -1);
  // quadrados vizinhos, também pela quina, são a mesma casa
  const grupos: string[][] = [];
  for (const [k0, v] of de) {
    if (v >= 0) continue;
    const n = grupos.length,
      g = [k0];
    de.set(k0, n);
    for (let i = 0; i < g.length; i++) {
      const [x, y] = lerChave(g[i]);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const k = chave(x + a, y + b);
          if (de.get(k) === -1) {
            de.set(k, n);
            g.push(k);
          }
        }
    }
    grupos.push(g);
  }
  for (const [id, ks] of toca) formas.set(id, de.get(ks[0]) ?? -1);
  grupos.forEach((g, n) => {
    let max = -Infinity,
      soma = 0,
      q = 0;
    const ve = (i: number, j: number) => {
        const h = r[chave(i, j)] ?? 0;
        max = Math.max(max, h);
        soma += h;
        q++;
      },
      cel = (k: string) => {
        const [x, y] = lerChave(k);
        for (let a = 0; a <= PASSO; a++)
          for (let b = 0; b <= PASSO; b++) ve(x * PASSO + a, y * PASSO + b);
      };
    let s: Sustento | undefined;
    for (const k of g)
      if (k in t.celulas) {
        cel(k);
        s ??= t.sustentos?.[k];
      }
    for (const f of t.formas)
      if (f.amb && formas.get(f.id) === n) {
        s ??= t.sustentos?.[f.id];
        const xs = f.pontos.map((p) => p.x),
          ys = f.pontos.map((p) => p.y);
        for (
          let j = Math.floor(Math.min(...ys) * PASSO);
          j <= Math.ceil(Math.max(...ys) * PASSO);
          j++
        )
          for (
            let i = Math.floor(Math.min(...xs) * PASSO);
            i <= Math.ceil(Math.max(...xs) * PASSO);
            i++
          ) {
            const p = { x: i / PASSO, y: j / PASSO };
            if (
              dentro(f.pontos, p.x, p.y) ||
              f.pontos.some((a, m) => ateLinha(p, a, f.pontos[(m + 1) % f.pontos.length]) < 0.5)
            )
              ve(i, j);
          }
      }
    if (!q) g.forEach(cel); // só tem andares de cima
    s ??= t.sustento ?? 'pedra';
    casas.push({ sustento: s, y: Math.round((s === 'aplainar' ? soma / q : max) * 100) / 100 });
  });
  return { casas, de, formas };
}
/** Há uma casa nesse ponto? */
export const ocupado = (o: Obras, x: number, y: number) =>
  o.de.has(chave(Math.floor(x), Math.floor(y)));
/** A casa mais próxima de um ponto. */
export function casaPerto(o: Obras, x: number, y: number): number {
  let r = o.de.get(chave(Math.floor(x), Math.floor(y))) ?? -1,
    m = Infinity;
  if (r < 0)
    for (const [k, n] of o.de) {
      const [a, b] = lerChave(k),
        d = Math.hypot(a + 0.5 - x, b + 0.5 - y);
      if (d < m) {
        m = d;
        r = n;
      }
    }
  return r;
}
/** Nível da casa em um ponto, ou da que estiver encostada nele; sem nenhuma, 0. */
export function nivelDaCasa(an: Andar, x: number, y: number): number {
  const o = obras(an);
  if (!o) return 0;
  const i = Math.floor(x),
    j = Math.floor(y),
    n = o.de.get(chave(i, j));
  if (n !== undefined) return o.casas[n].y;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const v = o.de.get(chave(i + a, j + b));
      if (v !== undefined) return o.casas[v].y;
    }
  return 0;
}
const guardados = new WeakMap<Relevo, { o: Obras | null; c: Campo | null }>();
/** O terreno do mapa. Com "aplainar", ele encosta no nível da casa. */
export function campo(an: Andar): Campo | null {
  an = an.casa?.de ?? an;
  const r = an.relevo;
  if (!r) return null;
  const o = obras(an),
    ja = guardados.get(r);
  if (ja && ja.o === o) return ja.c;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    c: Campo | null = null;
  const inclui = (x: number, y: number) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  for (const k in r) inclui(...lerChave(k));
  const planas = (o?.casas ?? []).flatMap((k, n) => {
    if (k.sustento !== 'aplainar') return [];
    const cs = Object.keys(an.celulas).filter((q) => o!.de.get(q) === n),
      fs = an.formas.filter((f) => f.amb && o!.formas.get(f.id) === n),
      xs = [
        ...cs.flatMap((q) => [lerChave(q)[0], lerChave(q)[0] + 1]),
        ...fs.flatMap((f) => f.pontos.map((p) => p.x)),
      ],
      ys = [
        ...cs.flatMap((q) => [lerChave(q)[1], lerChave(q)[1] + 1]),
        ...fs.flatMap((f) => f.pontos.map((p) => p.y)),
      ];
    if (!xs.length) return [];
    const lim = (l: number[], f: (a: number, b: number) => number, d: number) =>
        Math.round((l.reduce(f) + d) * PASSO),
      b = [
        lim(xs, (p, q) => Math.min(p, q), -2),
        lim(ys, (p, q) => Math.min(p, q), -2),
        lim(xs, (p, q) => Math.max(p, q), 2),
        lim(ys, (p, q) => Math.max(p, q), 2),
      ];
    if (Math.abs(k.y) > 0.004) {
      inclui(b[0], b[1]);
      inclui(b[2], b[3]);
    }
    return [{ y: k.y, cs: new Set(cs), fs, b }];
  });
  if (x0 !== Infinity) {
    x0--;
    y0--;
    const w = x1 + 2 - x0,
      h = y1 + 2 - y0,
      a = new Float32Array(w * h);
    for (const k in r) {
      const [i, j] = lerChave(k);
      a[(j - y0) * w + i - x0] = r[k];
    }
    for (const { y, cs, fs, b } of planas)
      for (let j = Math.max(b[1], y0); j <= Math.min(b[3], y0 + h - 1); j++)
        for (let i = Math.max(b[0], x0); i <= Math.min(b[2], x0 + w - 1); i++) {
          const p = { x: i / PASSO, y: j / PASSO },
            cx = Math.floor(p.x),
            cy = Math.floor(p.y);
          let d = 1.6;
          for (let u = cx - 2; u <= cx + 2; u++)
            for (let v = cy - 2; v <= cy + 2; v++)
              if (cs.has(chave(u, v)))
                d = Math.min(
                  d,
                  Math.hypot(Math.max(u - p.x, 0, p.x - u - 1), Math.max(v - p.y, 0, p.y - v - 1)),
                );
          for (const f of fs) {
            if (dentro(f.pontos, p.x, p.y)) d = 0;
            else
              f.pontos.forEach((q, n) => {
                d = Math.min(d, ateLinha(p, q, f.pontos[(n + 1) % f.pontos.length]));
              });
          }
          const n = (j - y0) * w + i - x0;
          a[n] = y + (a[n] - y) * suaviza((d - 0.71) / 0.85);
        }
    let min = 0,
      max = 0;
    for (const v of a) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    c = { x0, y0, w, h, a, min, max };
  }
  guardados.set(r, { o, c });
  return c;
}
/** Altura em um ponto, igual à da malha desenhada. */
export function alturaRelevo(an: Andar, x: number, y: number): number {
  const c = campo(an),
    y0 = an.casa?.y ?? 0;
  if (!c) return 0;
  const u = x * PASSO - c.x0,
    v = y * PASSO - c.y0,
    i = Math.floor(u),
    j = Math.floor(v);
  if (i < 0 || j < 0 || i >= c.w - 1 || j >= c.h - 1) return 0 - y0;
  const f = u - i,
    g = v - j,
    n = j * c.w + i,
    a = c.a[n],
    b = c.a[n + 1],
    d = c.a[n + c.w],
    e = c.a[n + c.w + 1];
  return (
    (f + g <= 1 ? a + (b - a) * f + (d - a) * g : e + (d - e) * (1 - f) + (b - e) * (1 - g)) - y0
  );
}
/** Contorno levemente irregular, sempre igual no mesmo lugar. */
const treme = (x: number, y: number) =>
  (Math.sin(x * 1.9 + y * 0.7) + Math.sin(y * 2.3 - x * 1.1) + Math.sin(x * 4.1 + y * 3.7) * 0.5) /
  2.5;
/** Uma pincelada: guarda a força em cada vértice, para passar de novo no mesmo lugar não mudar o resultado. */
export class Pincelada {
  private forca = new Map<string, number>();
  r: Relevo;
  constructor(
    private de: Relevo,
    private p: Pincel,
  ) {
    this.r = { ...de };
  }
  passar(a: Ponto, b: Ponto) {
    const { tamanho, encosta, altura, modo } = this.p,
      R = tamanho / 2,
      E = Math.max(0.5, encosta),
      T = R + E + 0.5,
      n = modo === 'suavizar' ? new Map<string, number>() : null;
    for (
      let j = Math.ceil((Math.min(a.y, b.y) - T) * PASSO);
      j <= (Math.max(a.y, b.y) + T) * PASSO;
      j++
    )
      for (
        let i = Math.ceil((Math.min(a.x, b.x) - T) * PASSO);
        i <= (Math.max(a.x, b.x) + T) * PASSO;
        i++
      ) {
        const p = { x: i / PASSO, y: j / PASSO };
        if (Math.max(Math.abs(p.x), Math.abs(p.y)) > LIMITE) continue;
        const d = ateLinha(p, a, b) + treme(p.x, p.y) * Math.min(0.45, R * 0.25),
          w = suaviza(1 - (d - R) / E);
        if (w <= 0) continue;
        const k = chave(i, j);
        if (n) {
          let s = 0;
          for (let u = -1; u <= 1; u++)
            for (let v = -1; v <= 1; v++) s += this.r[chave(i + u, j + v)] ?? 0;
          const h = this.r[k] ?? 0;
          n.set(k, h + (s / 9 - h) * w * 0.6);
          continue;
        }
        if (w <= (this.forca.get(k) ?? 0)) continue;
        this.forca.set(k, w);
        const h = this.de[k] ?? 0;
        this.guarda(k, h + (altura - h) * w);
      }
    if (n) for (const [k, h] of n) this.guarda(k, h);
    return (this.r = { ...this.r });
  }
  private guarda(k: string, h: number) {
    h = Math.round(Math.max(ALTURA_MIN, Math.min(ALTURA_MAX, h)) * 100) / 100;
    if (h) this.r[k] = h;
    else delete this.r[k];
  }
}
export const vazio = (r?: Relevo) => {
  for (const _ in r) return false;
  return true;
};
/** Área com relevo, em quadrados. */
export const areaRelevo = (an: Andar) => {
  const c = campo(an);
  return c && { x: c.x0 / PASSO, y: c.y0 / PASSO, w: (c.w - 1) / PASSO, h: (c.h - 1) / PASSO };
};
/** Malha do terreno: a parte com relevo e, em volta, o plano até `T` metros. */
export function malhaRelevo(c: Campo, T: number, escala: number) {
  const nv = c.w * c.h + 16,
    P = new Float32Array(nv * 3),
    N = new Float32Array(nv * 3),
    U = new Float32Array(nv * 2),
    I = new Uint32Array((c.w - 1) * (c.h - 1) * 6 + 24),
    K = Q / PASSO;
  let q = 0,
    t = 0;
  const v = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
      P[q * 3] = x;
      P[q * 3 + 1] = y;
      P[q * 3 + 2] = z;
      N[q * 3] = nx;
      N[q * 3 + 1] = ny;
      N[q * 3 + 2] = nz;
      U[q * 2] = x / escala;
      U[q * 2 + 1] = -z / escala;
      q++;
    },
    at = (i: number, j: number) => (i < 0 || j < 0 || i >= c.w || j >= c.h ? 0 : c.a[j * c.w + i]);
  for (let j = 0; j < c.h; j++)
    for (let i = 0; i < c.w; i++) {
      const nx = (at(i - 1, j) - at(i + 1, j)) / (2 * K),
        nz = (at(i, j - 1) - at(i, j + 1)) / (2 * K),
        l = Math.sqrt(nx * nx + 1 + nz * nz);
      v((c.x0 + i) * K, at(i, j), (c.y0 + j) * K, nx / l, 1 / l, nz / l);
    }
  for (let j = 0; j < c.h - 1; j++)
    for (let i = 0; i < c.w - 1; i++) {
      const a = j * c.w + i,
        b = a + 1,
        d = a + c.w,
        e = d + 1;
      I[t++] = a;
      I[t++] = d;
      I[t++] = b;
      I[t++] = b;
      I[t++] = d;
      I[t++] = e;
    }
  const X0 = c.x0 * K,
    X1 = (c.x0 + c.w - 1) * K,
    Z0 = c.y0 * K,
    Z1 = (c.y0 + c.h - 1) * K;
  for (const [x0, z0, x1, z1] of [
    [-T, -T, T, Z0],
    [-T, Z1, T, T],
    [-T, Z0, X0, Z1],
    [X1, Z0, T, Z1],
  ]) {
    const b = q;
    for (const [x, z] of [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ])
      v(x, 0, z, 0, 1, 0);
    for (const k of [0, 1, 2, 0, 2, 3]) I[t++] = b + k;
  }
  return { p: P, n: N, u: U, i: I };
}
