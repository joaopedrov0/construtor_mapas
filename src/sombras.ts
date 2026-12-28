/** Sombra de contato e contorno das peças, tirados da silhueta real do modelo vista de cima. */
import { CATALOGO } from './catalogo';
import { montarObjeto } from './geometria';
import { medidaDe } from './objetos';
import { QUADRADO as Q, type Objeto, type Ponto } from './modelo';

export const LADO = 96;
/** `a`: opacidade 0..1 em LADO x LADO; `u` e `v`: meia largura e meia profundidade cobertas, em metros. */
export interface Mascara {
  a: Float32Array;
  u: number;
  v: number;
}
/** Descarta o que foi calculado para uma peça que mudou. */
export const esquecer = (tipo: string) => {
  mascaras.delete(tipo);
  contornos.delete(tipo);
};
const mascaras = new Map<string, Mascara>(),
  contornos = new Map<string, Ponto[]>();

function borrar(a: Float32Array, rx: number, ry: number) {
  const n = LADO,
    passe = (src: Float32Array, r: number, dx: number, dy: number) => {
      const s = new Float32Array(n * n),
        k = 2 * r + 1;
      for (let l = 0; l < n; l++) {
        let soma = 0;
        const at = (i: number) => (i < 0 || i >= n ? 0 : src[l * dy + i * dx]);
        for (let i = -r; i <= r; i++) soma += at(i);
        for (let i = 0; i < n; i++) {
          s[l * dy + i * dx] = soma / k;
          soma += at(i + r + 1) - at(i - r);
        }
      }
      return s;
    };
  for (let i = 0; i < 3; i++) {
    a = passe(a, rx, 1, n);
    a = passe(a, ry, n, 1);
  }
  return a;
}
/** Projeta os triângulos no chão. Só conta o que está abaixo de `teto` metros. */
function projetar(tipo: string, u: number, v: number, teto: number) {
  const n = LADO,
    a = new Float32Array(n * n);
  for (const b of montarObjeto({ tipo }, 3).values())
    for (let t = 0; t < b.i.length; t += 3) {
      const q = [0, 1, 2].map((k) => {
        const i = b.i[t + k] * 3;
        return [((b.p[i] / u + 1) / 2) * n, ((b.p[i + 2] / v + 1) / 2) * n, b.p[i + 1]];
      });
      if (Math.min(q[0][2], q[1][2], q[2][2]) > teto) continue;
      const [p0, p1, p2] = q,
        ar = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      if (Math.abs(ar) < 1e-6) continue;
      const xs = q.map((p) => p[0]),
        ys = q.map((p) => p[1]);
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(n, Math.max(...ys)); y++)
        for (
          let x = Math.max(0, Math.floor(Math.min(...xs)));
          x < Math.min(n, Math.max(...xs));
          x++
        ) {
          const w = (i: number[], j: number[]) =>
            ((j[0] - i[0]) * (y + 0.5 - i[1]) - (j[1] - i[1]) * (x + 0.5 - i[0])) / ar;
          if (w(p0, p1) >= -0.001 && w(p1, p2) >= -0.001 && w(p2, p0) >= -0.001) a[y * n + x] = 1;
        }
    }
  return a;
}
export function mascara(tipo: string): Mascara {
  let m = mascaras.get(tipo);
  if (m) return m;
  const d = CATALOGO[tipo],
    folga = d.grupo === 'pequeno' ? 0.07 : 0.22,
    u = d.larg / 2 + folga,
    v = d.prof / 2 + folga,
    px = (f: number, l: number) => Math.max(1, Math.round(((f / (2 * l)) * LADO) / 3));
  // o que encosta no chão faz uma sombra estreita e forte; o que está suspenso (o assento da cadeira), uma larga e fraca
  const soma = (m: Float32Array) => m.reduce((s, x) => s + x, 0),
    tudo = projetar(tipo, u, v, Infinity),
    base = projetar(tipo, u, v, d.grupo === 'pequeno' ? 0.03 : 0.15),
    k = 0.2 + (0.3 * soma(base)) / Math.max(1, soma(tudo));
  const corpo = borrar(tudo, px(folga * 0.8, u), px(folga * 0.8, v)),
    pe = borrar(base, px(folga * 0.22, u), px(folga * 0.22, v)),
    a = corpo.map((c, i) => 1 - (1 - c * k) * (1 - pe[i] * 0.45));
  mascaras.set(tipo, (m = { a, u, v }));
  return m;
}
/** Contorno convexo da peça no chão, em quadrados, já na posição dela. */
export function contornoDe(o: Objeto): Ponto[] {
  const d = CATALOGO[o.tipo],
    nome = d.medidas ? [o.tipo, ...medidaDe(d, o.medida)].join('|') : o.tipo;
  let c = contornos.get(nome);
  if (!c) {
    const p: Ponto[] = [];
    for (const b of montarObjeto(o, 3).values())
      for (let i = 0; i < b.p.length; i += 3) p.push({ x: b.p[i] / Q, y: b.p[i + 2] / Q });
    p.sort((a, b) => a.x - b.x || a.y - b.y);
    const meia = (l: Ponto[]) => {
      const r: Ponto[] = [];
      for (const q of l) {
        while (
          r.length > 1 &&
          (r[r.length - 1].x - r[r.length - 2].x) * (q.y - r[r.length - 2].y) -
            (r[r.length - 1].y - r[r.length - 2].y) * (q.x - r[r.length - 2].x) <=
            1e-7
        )
          r.pop();
        r.push(q);
      }
      r.pop();
      return r;
    };
    contornos.set(nome, (c = [...meia(p), ...meia([...p].reverse())]));
  }
  const g = (o.giro * Math.PI) / 180,
    k = Math.cos(g) * o.escala,
    s = Math.sin(g) * o.escala;
  return c.map((q) => ({ x: o.x + q.x * k - q.y * s, y: o.y + q.x * s + q.y * k }));
}
