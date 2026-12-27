/** Partes destruídas da cidade: marcas de pincel guardadas em ordem, somadas em uma textura que todo o resto consulta. */
export interface Dano {
  x: number;
  y: number;
  /** m */ r: number;
  /** quanto quebra, de 0 a 1 */ q: number;
  /** quanto queima, de 0 a 1 */ f: number;
  /** desfaz em vez de destruir */ cura?: true;
}
export type Estrago = 'ruina' | 'incendio' | 'ambos' | 'refazer';
export const DANO = 256,
  MAX_DANOS = 900;
export const marca = (t: Estrago, x: number, y: number, r: number, forca: number): Dano => ({
  x: +x.toFixed(1),
  y: +y.toFixed(1),
  r: Math.round(r),
  q: t === 'ruina' || t === 'ambos' ? forca : 0,
  f: t === 'incendio' || t === 'ambos' ? forca : 0,
  ...(t === 'refazer' ? { cura: true as const } : {}),
});
/** Junta marcas novas; as antigas que ficaram inteiras embaixo de uma reconstrução somem do arquivo. */
export function juntar(l: Dano[] = [], novas: Dano[]): Dano[] | undefined {
  let r = l;
  for (const n of novas) {
    if (n.cura) r = r.filter((d) => Math.hypot(d.x - n.x, d.y - n.y) + d.r > n.r * 0.6);
    r = n.cura && !r.length ? r : [...r, n];
  }
  while (r.length && r[0].cura) r = r.slice(1);
  return r.length ? r.slice(-MAX_DANOS) : undefined;
}
export function danosDe(v: unknown): Dano[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const n = (k: unknown) => typeof k === 'number' && Number.isFinite(k),
    um = (k: number) => Math.max(0, Math.min(1, k)),
    l = v
      .filter((d) => d && n(d.x) && n(d.y) && n(d.r) && d.r > 0 && n(d.q) && n(d.f))
      .slice(-MAX_DANOS)
      .map((d): Dano => ({
        x: d.x,
        y: d.y,
        r: d.r,
        q: um(d.q),
        f: um(d.f),
        ...(d.cura ? { cura: true as const } : {}),
      }));
  return l.length ? l : undefined;
}
/** Quebra no vermelho e fogo no verde, de 0 a 255. */
export function pintarDanos(
  l: Dano[] | undefined,
  lado: number,
  d = new Uint8Array(DANO * DANO * 4),
): Uint8Array {
  d.fill(0);
  const k = DANO / lado;
  for (const m of l ?? []) {
    const r = Math.max(m.r, 1.5 / k);
    for (let j = Math.max(0, Math.floor((m.y - r) * k)); j < Math.min(DANO, (m.y + r) * k); j++)
      for (let i = Math.max(0, Math.floor((m.x - r) * k)); i < Math.min(DANO, (m.x + r) * k); i++) {
        const v = Math.hypot((i + 0.5) / k - m.x, (j + 0.5) / k - m.y) / r;
        if (v >= 1) continue;
        const t = Math.min(1, (1 - v) / 0.4),
          s = t * t * (3 - 2 * t),
          o = (j * DANO + i) * 4;
        if (m.cura) {
          d[o] *= 1 - s;
          d[o + 1] *= 1 - s;
        } else {
          d[o] = Math.max(d[o], m.q * s * 255);
          d[o + 1] = Math.max(d[o + 1], m.f * s * 255);
        }
      }
  }
  return d;
}
export const lerDano = (d: Uint8Array, lado: number, x: number, y: number): [number, number] => {
  const c = (v: number) => Math.max(0, Math.min(DANO - 1, Math.floor((v / lado) * DANO))),
    o = (c(y) * DANO + c(x)) * 4;
  return [d[o] / 255, d[o + 1] / 255];
};
/** Cada casa resiste um pouco diferente. Igual ao que está em `DANIFICA`. */
export const daCasa = (q: number, sorte: number) => Math.max(0, Math.min(1, q * 1.3 - sorte * 0.3));
export const DANIFICA =
  'uniform sampler2D uDano; vec2 dano(vec2 p){ return texture2D(uDano, p/uLado).rg; }';
