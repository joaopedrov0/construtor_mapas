/** Encontro de pontes: acerta a altura de quem cruza ou encosta em outra e diz onde a mureta tem de abrir. Serve à construção e à cidade; só contas. */
export interface P2 {
  x: number;
  y: number;
}
/** Tabuleiro: linha do meio, altura em cada ponto e meia largura, tudo na mesma medida. */
export interface Pista {
  p: P2[];
  z: number[];
  w: number;
}
export interface Lugar {
  /** distância até a linha do meio */ d: number;
  /** posição na linha, em índice com fração */ s: number;
  z: number;
  /** passou da ponta */ alem: boolean;
}
/** Ponto da pista mais perto de (x, y). */
export function perto(f: Pista, x: number, y: number): Lugar | null {
  let r: Lugar | null = null;
  for (let i = 1; i < f.p.length; i++) {
    const a = f.p[i - 1],
      b = f.p[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      u = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
      k = Math.max(0, Math.min(1, u)),
      d = Math.hypot(a.x + dx * k - x, a.y + dy * k - y);
    if (!r || d < r.d)
      r = {
        d,
        s: i - 1 + k,
        z: f.z[i - 1] + (f.z[i] - f.z[i - 1]) * k,
        alem: (i === 1 && u < -0.001) || (i === f.p.length - 1 && u > 1.001),
      };
  }
  return r;
}
/** Altura da pista neste ponto, se ele estiver em cima dela. */
export const emCima = (f: Pista, x: number, y: number, folga = 0): number | undefined => {
  const q = perto(f, x, y);
  return q && q.d <= f.w + folga && (!q.alem || folga > 0) ? q.z : undefined;
};
/** Onde duas linhas se cruzam, com o seno do ângulo entre elas. */
export function encontros(a: P2[], b: P2[]): { sa: number; sb: number; seno: number }[] {
  const r: { sa: number; sb: number; seno: number }[] = [];
  for (let i = 1; i < a.length; i++) {
    const p = a[i - 1],
      q = a[i],
      x = q.x - p.x,
      y = q.y - p.y;
    for (let j = 1; j < b.length; j++) {
      const c = b[j - 1],
        d = b[j];
      if (
        Math.max(c.x, d.x) < Math.min(p.x, q.x) ||
        Math.min(c.x, d.x) > Math.max(p.x, q.x) ||
        Math.max(c.y, d.y) < Math.min(p.y, q.y) ||
        Math.min(c.y, d.y) > Math.max(p.y, q.y)
      )
        continue;
      const u = d.x - c.x,
        v = d.y - c.y,
        k = x * v - y * u;
      if (Math.abs(k) < 1e-9) continue;
      const t = ((c.x - p.x) * v - (c.y - p.y) * u) / k,
        s = ((c.x - p.x) * y - (c.y - p.y) * x) / k;
      if (t >= 0 && t < 1 && s >= 0 && s < 1)
        r.push({
          sa: i - 1 + t,
          sb: j - 1 + s,
          seno: Math.abs(k) / Math.hypot(x, y) / Math.hypot(u, v),
        });
    }
  }
  return r;
}
const suave = (t: number) => t * t * (3 - 2 * t);
/** Alturas de `a` corrigidas para ela passar no mesmo nível de cada pista de `outras` que cruza. Quem passa mais de `vao` acima ou abaixo fica como está. */
export function nivelar(a: Pista, outras: Pista[], vao: number): number[] {
  const ac = [0];
  for (let i = 1; i < a.p.length; i++)
    ac.push(ac[i - 1] + Math.hypot(a.p[i].x - a.p[i - 1].x, a.p[i].y - a.p[i - 1].y));
  const L = ac[ac.length - 1],
    n = a.p.length - 1,
    em = (l: number[], s: number) => {
      const i = Math.min(l.length - 2, Math.floor(s));
      return l[i] + (l[i + 1] - l[i]) * (s - i);
    },
    zonas: { a: number; b: number; d: number }[] = [];
  for (const o of outras)
    for (const c of encontros(a.p, o.p)) {
      const d = em(o.z, c.sb) - em(a.z, c.sa);
      if (Math.abs(d) > vao) continue;
      const m = em(ac, c.sa),
        r = Math.min(o.w / Math.max(0.35, c.seno), L * 0.2);
      zonas.push({ a: m - r, b: m + r, d });
    }
  if (!zonas.length) return a.z;
  zonas.sort((p, q) => p.a - q.a);
  for (let i = 1; i < zonas.length; i++)
    if (zonas[i].a < zonas[i - 1].b)
      zonas[i].a = zonas[i - 1].b = (zonas[i].a + zonas[i - 1].b) / 2;
  const pts: [number, number][] = [];
  for (const z of zonas) pts.push([Math.max(0, z.a), z.d], [Math.min(L, z.b), z.d]);
  if (pts[0][0] > 0) pts.unshift([0, 0]);
  if (pts[pts.length - 1][0] < L) pts.push([L, 0]);
  return a.z.map((z, i) => {
    const s = i === n ? L : ac[i];
    let k = 1;
    while (k < pts.length - 1 && pts[k][0] < s) k++;
    const [s0, d0] = pts[k - 1],
      [s1, d1] = pts[k];
    return z + d0 + (d1 - d0) * suave(Math.max(0, Math.min(1, (s - s0) / (s1 - s0 || 1))));
  });
}
/** Pedaços de 0 a 1 em que `fechado` não vale: o que sobra da mureta em um trecho. */
export function sobras(fechado: (u: number) => boolean, n = 6): [number, number][] {
  const v = Array.from({ length: n + 1 }, (_, i) => fechado(i / n));
  if (!v.includes(true)) return [[0, 1]];
  if (!v.includes(false)) return [];
  const r: [number, number][] = [];
  let de = v[0] ? -1 : 0;
  for (let i = 1; i <= n; i++) {
    if (v[i] === v[i - 1]) continue;
    let a = (i - 1) / n,
      b = i / n;
    for (let k = 0; k < 6; k++) {
      const m = (a + b) / 2;
      if (fechado(m) === v[i - 1]) a = m;
      else b = m;
    }
    const m = (a + b) / 2;
    if (v[i]) {
      r.push([de, m]);
      de = -1;
    } else de = m;
  }
  if (de >= 0) r.push([de, 1]);
  return r;
}
