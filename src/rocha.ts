/** Rocha em volta e por cima das cavernas. */
import type { Balde } from './geometria';
import { ambienteEm, QUADRADO as Q, type Andar, type Ponto } from './modelo';
import { projeta, type Trecho } from './paredes';
const nk = (q: Ponto) => `${q.x.toFixed(3)},${q.y.toFixed(3)}`,
  treme = (x: number, y: number) =>
    Math.sin(x * 1.7 + y * 0.9) * 0.5 +
    Math.sin(y * 2.3 - x * 1.1 + 2) * 0.3 +
    Math.sin(x * 4.1 + y * 3.7) * 0.2;
export interface Beira {
  t: Trecho;
  /** topo e pé da parede, em metros */ topo: number;
  pe: number;
  /** com o teto por cima, a rocha cobre também a parede */ teto?: boolean;
}
/** Encosta irregular do lado de fora das paredes da caverna. `e`: meia espessura da parede, em metros. */
/** Perto de uma curva apertada a parede muda muito de direção: esta é a direção média do trecho, para o corte da vista não alternar alto e baixo. */
export function rumo(l: Trecho[], t: Trecho): [number, number] {
  const n = (q: Trecho) => {
      const L = Math.hypot(q.q.x - q.p.x, q.q.y - q.p.y);
      return [
        -(q.q.y - q.p.y) / L,
        (q.q.x - q.p.x) / L,
        L,
        (q.p.x + q.q.x) / 2,
        (q.p.y + q.q.y) / 2,
        q.a === undefined ? 1 : -1,
      ];
    },
    o = n(t);
  let x = 0,
    y = 0;
  for (const q of l) {
    const m = n(q),
      d = Math.hypot(m[3] - o[3], m[4] - o[4]),
      s = m[5] * o[5];
    if (d > 2.5 || (m[0] * o[0] + m[1] * o[1]) * s < 0) continue;
    const k = m[2] * (1 - d / 3) * s;
    x += m[0] * k;
    y += m[1] * k;
  }
  const L = Math.hypot(x, y) || 1;
  return [x / L, y / L];
}
export function encosta(b: Balde, an: Andar, l: Beira[], e: number, luz: number) {
  const nos = new Map<string, { x: number; y: number; p: Ponto; tops: number[]; teto: boolean }>(),
    normal = ({ t }: Beira) => {
      const L = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y),
        s = t.a === undefined ? -1 : 1;
      return { x: (-(t.q.y - t.p.y) / L) * s, y: ((t.q.x - t.p.x) / L) * s };
    };
  for (const q of l) {
    const n = normal(q);
    for (const v of [q.t.p, q.t.q]) {
      const k = nk(v),
        u = nos.get(k) ?? { x: 0, y: 0, p: v, tops: [], teto: false };
      u.teto ||= !!q.teto;
      u.x += n.x;
      u.y += n.y;
      u.tops.push(q.topo);
      nos.set(k, u);
    }
  }
  const fora = new Map(
    [...nos].map(([k, u]) => {
      const m = Math.hypot(u.x, u.y) || 1,
        nx = u.x / m,
        ny = u.y / m,
        em = (d: number): Ponto => ({ x: u.p.x + nx * d, y: u.p.y + ny * d });
      let d = 0.72 + treme(u.p.x, u.p.y) * 0.3;
      for (
        let i = 0;
        i < 5 &&
        [1, 0.6, 1.45].some((f) => {
          const q = em(d * f);
          return ambienteEm(an, q.x, q.y) !== undefined;
        });
        i++
      )
        d *= 0.55;
      return [
        k,
        {
          d0: em(u.teto ? 0 : (e / Q) * 0.9),
          d1: em(d),
          d2: em(d * 1.45),
          h: treme(u.p.y * 1.3, u.p.x),
        },
      ];
    }),
  );
  const P = (q: Ponto, y: number) => [q.x * Q, y, q.y * Q],
    face = (v: number[][], para: number[]) => {
      for (const t of v.length === 4
        ? [
            [v[0], v[1], v[2]],
            [v[0], v[2], v[3]],
          ]
        : [v]) {
        const u = t[1].map((c, i) => c - t[0][i]),
          w = t[2].map((c, i) => c - t[0][i]);
        let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const m = Math.hypot(...n);
        if (m < 1e-7) continue;
        n = n.map((c) => c / m);
        const s = n[0] * para[0] + n[1] * para[1] + n[2] * para[2] < 0;
        b.plano(s ? [...t].reverse() : t, s ? n.map((c) => -c) : n, luz);
      }
    };
  for (const q of l) {
    const a = fora.get(nk(q.t.p))!,
      c = fora.get(nk(q.t.q))!,
      n = normal(q),
      alt = q.topo - q.pe,
      y1 = (o: { h: number }) => q.topo - alt * (0.1 + 0.07 * o.h),
      y2 = q.pe - 0.05;
    face(
      [P(a.d0, q.topo - 0.004), P(c.d0, q.topo - 0.004), P(c.d1, y1(c)), P(a.d1, y1(a))],
      [0, 1, 0],
    );
    face([P(a.d1, y1(a)), P(c.d1, y1(c)), P(c.d2, y2), P(a.d2, y2)], [n.x, 0.3, n.y]);
    const dx = q.t.q.x - q.t.p.x,
      dy = q.t.q.y - q.t.p.y;
    for (const [o, v, s] of [
      [a, q.t.p, -1],
      [c, q.t.q, 1],
    ] as const) {
      const ts = nos.get(nk(v))!.tops;
      if (ts.length > 1 && Math.min(...ts) >= q.topo - 0.01) continue;
      /* ponta solta ou vizinha mais baixa: fecha o corte */ face(
        [P(o.d0, q.topo - 0.004), P(o.d1, y1(o)), P(o.d2, y2), P(o.d0, y2)],
        [dx * s, 0, dy * s],
      );
    }
  }
}
/** Teto de pedra: sobe da borda para o meio, com ondulações. */
export function cupula(b: Balde, l: Trecho[], pol: Ponto[], y: number, luz: number) {
  const alto = (q: Ponto) => {
      let d = 9;
      for (const t of l) d = Math.min(d, projeta(t.p, t.q, q).d);
      return y + 0.02 + (1 - Math.exp(-d * 0.8)) * (1.15 + treme(q.x * 1.4, q.y * 1.4) * 0.5);
    },
    c = pol.reduce((s, q) => ({ x: s.x + q.x / pol.length, y: s.y + q.y / pol.length }), {
      x: 0,
      y: 0,
    }),
    P = (q: Ponto) => [q.x * Q, alto(q), q.y * Q],
    m = P(c);
  pol.forEach((q, i) => {
    const a = P(q),
      d = P(pol[(i + 1) % pol.length]),
      u = a.map((v, k) => v - m[k]),
      w = d.map((v, k) => v - m[k]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const L = Math.hypot(...n);
    if (L < 1e-7) return;
    n = n.map((v) => v / L);
    const s = n[1] < 0;
    b.plano(s ? [m, d, a] : [m, a, d], s ? n.map((v) => -v) : n, luz);
  });
}
