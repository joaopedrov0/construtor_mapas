/** Pontes: usam o traçado dos caminhos, com o meio mais alto que as pontas. Medidas em metros. */
import {
  ordemDaPonte,
  outrasPontes,
  perfil,
  pistaDe,
  andaresDaPonte,
  type Secao,
} from './caminhos';
import { emCima, sobras } from './cruzar';
export { ehPonte } from './caminhos';
import type { Balde } from './geometria';
import { irmaos } from './relevo';
import { ambienteEm, nivelEm, QUADRADO as Q, type Andar, type Caminho, type Ponto } from './modelo';
import { face, type V3 } from './telhados';
import { ESCALA } from './texturas';

export const PONTES: [string, string][] = [
  ['ponte_madeira', 'Ponte de madeira'],
  ['ponte_pedra', 'Ponte de pedra'],
];
export function montarPonte(
  c: Caminho,
  balde: (m: string) => Balde,
  real: boolean,
  luz: number,
  an?: Andar,
  /** metros a mais entre os andares, na vista aberta */ afasta = 0,
) {
  const pedra = c.mat === 'ponte_pedra',
    { s, L, w, H, y: y0, B: B0, de, ate, rampa, pousa } = perfil(c, an),
    alta = de + ate > 0,
    sobe = (t: number) => afasta * (de + (ate - de) * t),
    y = (t: number) => y0(t) + sobe(t),
    B = (t: number) => B0(t) + sobe(t);
  if (!s.length) return;
  const ans = an ? irmaos(an) : [];
  // as pontes que chegam a um andar de cima só descem até o chão onde ele está perto e livre
  const noChao = (v: V3, h: number) =>
    !alta ||
    (!ans.some((a) => ambienteEm(a, v[0] / Q, v[2] / Q) !== undefined) && h - solo(v) < 2.2);
  const solo = (v: V3) => (an?.relevo ? nivelEm(an, v[0] / Q, v[2] / Q) : 0);
  const P = (q: Secao, l: number, y: number): V3 => [q.x - q.dz * l, y, q.z + q.dx * l],
    chao = (v: V3): Ponto => ({ x: v[0] / Q, y: v[2] / Q }),
    lado = (q: Secao, k: number): V3 => [-q.dz * k, 0, q.dx * k];
  // onde outra ponte passa na mesma altura: ali a mureta abre e quem foi traçada depois fica um dedo abaixo
  const todas = outrasPontes(c),
    viz = todas
      .map((o) => {
        const f = perfil(o, an),
          [i, j] = andaresDaPonte(o, ans);
        return {
          ...pistaDe(f, (t) => afasta * (i + (j - i) * t)),
          antes: ordemDaPonte(o) < ordemDaPonte(c),
        };
      })
      .filter((f) => f.p.length > 1),
    antigas = viz.filter((f) => f.antes),
    ordem = viz.length ? ordemDaPonte(c) : 0,
    baixa = Math.min(ordem, 8) * 0.006;
  const dentro = (x: number, z: number, h: number, l = viz) =>
    l.some((f) => {
      const k = emCima(f, x, z, 0.001);
      return k !== undefined && Math.abs(k - h) < 1;
    });
  /** Trechos da beira, a `l` do meio, que ficam entre as seções a e b. */
  const beira = (a: Secao, b: Secao, l: number, corte = l) =>
    viz.length
      ? sobras((u) => {
          const p = P(a, corte, 0),
            q = P(b, corte, 0);
          return dentro(
            p[0] + (q[0] - p[0]) * u,
            p[2] + (q[2] - p[2]) * u,
            y(a.t + (b.t - a.t) * u),
          );
        })
      : ([[0, 1]] as [number, number][]);
  const entre = (a: V3, b: V3, u: number): V3 => [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ];
  if (!pedra) {
    const g = balde(real ? 'obj:realista/madeira_obj' : 'obj:madeira'),
      cor = (k: number): [number, number, number] =>
        real ? [0.46 * k, 0.33 * k, 0.23 * k] : [0.5 * k, 0.31 * k, 0.17 * k];
    for (let i = 0; i < s.length - 1; i++) {
      const a = s[i],
        b = s[i + 1],
        h = y((a.t + b.t) / 2),
        r = Math.sin(i * 91.7) * 43758.5,
        k = 0.8 + (r - Math.floor(r)) * 0.4,
        f = 0.025,
        m = (u: number): Secao => ({
          ...a,
          x: a.x + (b.x - a.x) * u,
          z: a.z + (b.z - a.z) * u,
          dx: a.dx + (b.dx - a.dx) * u,
          dz: a.dz + (b.dz - a.dz) * u,
        }),
        p = m(f * 2),
        q = m(1 - f * 2);
      if (
        antigas.length &&
        [
          [p, -w],
          [p, w],
          [q, -w],
          [q, w],
          [a, 0],
        ].every(([s, l]) => {
          const v = P(s as Secao, l as number, 0);
          return dentro(v[0], v[2], h, antigas);
        })
      )
        continue;
      g.tom = cor(k);
      g.prisma(
        [P(p, -w, 0), P(q, -w, 0), P(q, w, 0), P(p, w, 0)].map(chao),
        h - 0.06 - baixa,
        h - baixa,
        luz,
      );
    }
    g.tom = cor(0.6);
    for (const e of [-1, 1])
      for (let i = 0; i < s.length - 1; i++) {
        const A = P(s[i], e * (w - 0.12), y(s[i].t) - 0.13),
          B = P(s[i + 1], e * (w - 0.12), y(s[i + 1].t) - 0.13);
        g.barra(A, B, 0.07, luz);
        for (const [u, v] of beira(s[i], s[i + 1], e * w))
          for (const [h, r, k] of [
            [0.92, 0.04, 1.25],
            [0.5, 0.025, 1],
          ]) {
            const A = P(s[i], e * w, y(s[i].t) + h),
              B = P(s[i + 1], e * w, y(s[i + 1].t) + h);
            g.barra(entre(A, B, u), entre(A, B, v), r, luz * k);
          }
      }
    const n = Math.max(1, Math.round(L / 1.4));
    for (let j = 0; j <= n; j++) {
      const q = s[Math.round((j / n) * (s.length - 1))],
        h = y(q.t);
      for (const e of [-1, 1]) {
        const o = P(q, e * w, 0),
          z = 0.055;
        if (dentro(o[0], o[2], h)) continue;
        g.prisma(
          [
            [-z, -z],
            [z, -z],
            [z, z],
            [-z, z],
          ].map(([a, b]) => ({ x: (o[0] + a) / Q, y: (o[2] + b) / Q })),
          noChao(o, h) ? Math.min(solo(o) - 0.1, h - 0.2) : h - 0.3,
          h + 1,
          luz,
        );
      }
    }
    // escoras que seguram a ponta na parede
    for (const [i, k] of [
      [de, 0],
      [ate, 1],
    ])
      if (i)
        for (const e of [-1, 1]) {
          const m = Math.min(s.length - 1, Math.round((1.1 / L) * (s.length - 1))),
            q = s[k ? s.length - 1 : 0],
            v = s[k ? s.length - 1 - m : m];
          g.barra(
            P(q, e * (w - 0.12), y(q.t) - 1.2),
            P(v, e * (w - 0.12), y(v.t) - 0.16),
            0.06,
            luz,
          );
        }
    return;
  }
  // pedra: parapeitos dos dois lados e um vão em arco por baixo
  const W0 = w + Math.min(0.24, w * 0.3),
    degraus = rampa > 0.25,
    vao = (q: Secao) => {
      if (alta) {
        const d = L * Math.min(q.t, 1 - q.t),
          b = y(q.t) - 0.38 - Math.max(0, 1 - d / 1.6) ** 2,
          l = P(q, -W0, 0),
          r = P(q, W0, 0);
        return noChao(l, b) && noChao(r, b) ? Math.min(b, solo(l) - 0.1, solo(r) - 0.1) : b;
      }
      const u = (q.t - 0.5) / 0.33;
      if (pousa[+(q.t > 0.5)] && Math.abs(u) >= 1) return y(q.t) - 0.45;
      return Math.abs(u) >= 1
        ? Math.min(B(q.t), solo(P(q, -W0, 0)), solo(P(q, W0, 0))) - (an?.relevo ? 0.1 : 0)
        : B(q.t) + Math.max(0, H - 0.22) * Math.sqrt(1 - u * u);
    },
    g = balde(real ? 'parede:realista/castelo' : 'parede:pedra'),
    topo = balde(real ? 'terreno:realista/calcamento' : 'piso:pedra'),
    alto = 0.55,
    e = Math.min(0.24, w * 0.3);
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i],
      b = s[i + 1],
      ya = y(a.t),
      yb = y(b.t),
      va = vao(a),
      vb = vao(b),
      W = w + e,
      n0 = topo.p.length / 3;
    const da = degraus ? (ya + yb) / 2 : ya,
      db = degraus ? da : yb;
    face(
      topo,
      [P(a, -w, da - baixa), P(b, -w, db - baixa), P(b, w, db - baixa), P(a, w, da - baixa)],
      [0, 1, 0],
      luz,
    );
    for (let k = n0; k < topo.p.length / 3; k++) {
      const x = topo.p[k * 3] - a.x,
        z = topo.p[k * 3 + 2] - a.z;
      topo.u[k * 2] = (z * a.dx - x * a.dz) / ESCALA;
      topo.u[k * 2 + 1] = (a.t * L + x * a.dx + z * a.dz) / ESCALA;
    } // o calçamento segue a ponte, sem virar no alto
    if (degraus) {
      const antes = i ? (y(s[i - 1].t) + ya) / 2 : B(0),
        k = da > antes ? -1 : 1;
      face(
        g,
        [
          P(a, -w, Math.min(antes, da)),
          P(a, w, Math.min(antes, da)),
          P(a, w, Math.max(antes, da)),
          P(a, -w, Math.max(antes, da)),
        ],
        [a.dx * k, 0, a.dz * k],
        luz * 0.8,
      );
    }
    if (alta || Math.max(Math.abs(a.t - 0.5), Math.abs(b.t - 0.5)) < 0.33 || va !== vb)
      face(g, [P(a, -W, va), P(b, -W, vb), P(b, W, vb), P(a, W, va)], [0, -1, 0], luz * 0.5);
    for (const k of [-1, 1]) {
      const pe = degraus ? 0.3 : 0,
        livres = beira(a, b, k * (w + e / 2)),
        al = alto - baixa,
        X = (l: number, ha: number, hb: number, u: number) => entre(P(a, l, ha), P(b, l, hb), u);
      if (livres.length !== 1 || livres[0][0] || livres[0][1] < 1) {
        face(
          g,
          [P(a, k * W, va), P(b, k * W, vb), P(b, k * W, yb - baixa), P(a, k * W, ya - baixa)],
          lado(a, k),
          luz * 0.95,
        );
        face(
          topo,
          [
            P(a, k * w, ya - baixa),
            P(b, k * w, yb - baixa),
            P(b, k * W, yb - baixa),
            P(a, k * W, ya - baixa),
          ],
          [0, 1, 0],
          luz,
        );
      }
      for (const [u, v] of livres) {
        const inteira = !u && v === 1,
          fa = inteira ? va : ya - baixa,
          fb = inteira ? vb : yb - baixa;
        face(
          g,
          [
            X(k * W, fa, fb, u),
            X(k * W, fa, fb, v),
            X(k * W, ya + al, yb + al, v),
            X(k * W, ya + al, yb + al, u),
          ],
          lado(a, k),
          luz * 0.95,
        );
        face(
          g,
          [
            X(k * w, ya - pe, yb - pe, u),
            X(k * w, ya - pe, yb - pe, v),
            X(k * w, ya + al, yb + al, v),
            X(k * w, ya + al, yb + al, u),
          ],
          lado(a, -k),
          luz * 0.8,
        );
        face(
          g,
          [
            X(k * w, ya + al, yb + al, u),
            X(k * w, ya + al, yb + al, v),
            X(k * W, ya + al, yb + al, v),
            X(k * W, ya + al, yb + al, u),
          ],
          [0, 1, 0],
          luz * 1.15,
        );
        for (const [q, d] of [
          [u, -1],
          [v, 1],
        ])
          if (q > 0 && q < 1)
            face(
              g,
              [
                X(k * w, ya - baixa, yb - baixa, q),
                X(k * W, ya - baixa, yb - baixa, q),
                X(k * W, ya + al, yb + al, q),
                X(k * w, ya + al, yb + al, q),
              ],
              [a.dx * d, 0, a.dz * d],
              luz * 0.9,
            );
      }
    }
  }
  for (const [q, d] of [
    [s[0], -1],
    [s.at(-1)!, 1],
  ] as [Secao, number][])
    for (const k of [-1, 1]) {
      const o = P(q, k * (w + e / 2), 0);
      if (!dentro(o[0], o[2], y(q.t)))
        face(
          g,
          [
            P(q, k * w, vao(q)),
            P(q, k * (w + e), vao(q)),
            P(q, k * (w + e), y(q.t) + alto),
            P(q, k * w, y(q.t) + alto),
          ],
          [q.dx * d, 0, q.dz * d],
          luz * 0.9,
        );
    }
}
