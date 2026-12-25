/** Pontes: usam o traçado dos caminhos, com o meio mais alto que as pontas. Medidas em metros. */
import { perfil, type Secao } from "./caminhos";
export { ehPonte } from "./caminhos";
import type { Balde } from "./geometria";
import { irmaos } from "./relevo";
import { ambienteEm, nivelEm, QUADRADO as Q, type Andar, type Caminho, type Ponto } from "./modelo";
import { face, type V3 } from "./telhados";
import { ESCALA } from "./texturas";

export const PONTES: [string, string][] = [["ponte_madeira", "Ponte de madeira"], ["ponte_pedra", "Ponte de pedra"]];
export function montarPonte(c: Caminho, balde: (m: string) => Balde, real: boolean, luz: number, an?: Andar, /** metros a mais entre os andares, na vista aberta */ afasta = 0) {
  const pedra = c.mat === "ponte_pedra", { s, L, w, H, y: y0, B: B0, de, ate, rampa } = perfil(c, an), alta = de + ate > 0, sobe = (t: number) => afasta * (de + (ate - de) * t), y = (t: number) => y0(t) + sobe(t), B = (t: number) => B0(t) + sobe(t); if (!s.length) return; const ans = an ? irmaos(an) : [];
  // as pontes que chegam a um andar de cima só descem até o chão onde ele está perto e livre
  const noChao = (v: V3, h: number) => !alta || (!ans.some(a => ambienteEm(a, v[0] / Q, v[2] / Q) !== undefined) && h - solo(v) < 2.2); const solo = (v: V3) => an?.relevo ? nivelEm(an, v[0] / Q, v[2] / Q) : 0;
  const P = (q: Secao, l: number, y: number): V3 => [q.x - q.dz * l, y, q.z + q.dx * l], chao = (v: V3): Ponto => ({ x: v[0] / Q, y: v[2] / Q }), lado = (q: Secao, k: number): V3 => [-q.dz * k, 0, q.dx * k];
  if (!pedra) {
    const g = balde(real ? "obj:realista/madeira_obj" : "obj:madeira"), cor = (k: number): [number, number, number] => real ? [.46 * k, .33 * k, .23 * k] : [.5 * k, .31 * k, .17 * k];
    for (let i = 0; i < s.length - 1; i++) { const a = s[i], b = s[i + 1], h = y((a.t + b.t) / 2), r = Math.sin(i * 91.7) * 43758.5, k = .8 + (r - Math.floor(r)) * .4, f = .025, m = (u: number): Secao => ({ ...a, x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, dx: a.dx + (b.dx - a.dx) * u, dz: a.dz + (b.dz - a.dz) * u }), p = m(f * 2), q = m(1 - f * 2); g.tom = cor(k); g.prisma([P(p, -w, 0), P(q, -w, 0), P(q, w, 0), P(p, w, 0)].map(chao), h - .06, h, luz); }
    g.tom = cor(.6); for (const e of [-1, 1]) for (let i = 0; i < s.length - 1; i++) { const A = P(s[i], e * (w - .12), y(s[i].t) - .13), B = P(s[i + 1], e * (w - .12), y(s[i + 1].t) - .13); g.barra(A, B, .07, luz); g.barra(P(s[i], e * w, y(s[i].t) + .92), P(s[i + 1], e * w, y(s[i + 1].t) + .92), .04, luz * 1.25); g.barra(P(s[i], e * w, y(s[i].t) + .5), P(s[i + 1], e * w, y(s[i + 1].t) + .5), .025, luz); }
    const n = Math.max(1, Math.round(L / 1.4)); for (let j = 0; j <= n; j++) { const q = s[Math.round(j / n * (s.length - 1))], h = y(q.t); for (const e of [-1, 1]) { const o = P(q, e * w, 0), z = .055; g.prisma([[-z, -z], [z, -z], [z, z], [-z, z]].map(([a, b]) => ({ x: (o[0] + a) / Q, y: (o[2] + b) / Q })), noChao(o, h) ? Math.min(solo(o) - .1, h - .2) : h - .3, h + 1, luz); } }
    // escoras que seguram a ponta na parede
    for (const [i, k] of [[de, 0], [ate, 1]]) if (i) for (const e of [-1, 1]) { const m = Math.min(s.length - 1, Math.round(1.1 / L * (s.length - 1))), q = s[k ? s.length - 1 : 0], v = s[k ? s.length - 1 - m : m]; g.barra(P(q, e * (w - .12), y(q.t) - 1.2), P(v, e * (w - .12), y(v.t) - .16), .06, luz); }
    return;
  }
  // pedra: parapeitos dos dois lados e um vão em arco por baixo
  const W0 = w + Math.min(.24, w * .3), degraus = rampa > .25, vao = (q: Secao) => { if (alta) { const d = L * Math.min(q.t, 1 - q.t), b = y(q.t) - .38 - Math.max(0, 1 - d / 1.6) ** 2, l = P(q, -W0, 0), r = P(q, W0, 0); return noChao(l, b) && noChao(r, b) ? Math.min(b, solo(l) - .1, solo(r) - .1) : b; } const u = (q.t - .5) / .33; return Math.abs(u) >= 1 ? Math.min(B(q.t), solo(P(q, -W0, 0)), solo(P(q, W0, 0))) - (an?.relevo ? .1 : 0) : B(q.t) + Math.max(0, H - .22) * Math.sqrt(1 - u * u); }, g = balde(real ? "parede:realista/castelo" : "parede:pedra"), topo = balde(real ? "terreno:realista/calcamento" : "piso:pedra"), alto = .55, e = Math.min(.24, w * .3);
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i], b = s[i + 1], ya = y(a.t), yb = y(b.t), va = vao(a), vb = vao(b), W = w + e, n0 = topo.p.length / 3; const da = degraus ? (ya + yb) / 2 : ya, db = degraus ? da : yb; face(topo, [P(a, -w, da), P(b, -w, db), P(b, w, db), P(a, w, da)], [0, 1, 0], luz);
    for (let k = n0; k < topo.p.length / 3; k++) { const x = topo.p[k * 3] - a.x, z = topo.p[k * 3 + 2] - a.z; topo.u[k * 2] = (z * a.dx - x * a.dz) / ESCALA; topo.u[k * 2 + 1] = (a.t * L + x * a.dx + z * a.dz) / ESCALA; } // o calçamento segue a ponte, sem virar no alto
    if (degraus) { const antes = i ? (y(s[i - 1].t) + ya) / 2 : B(0), k = da > antes ? -1 : 1; face(g, [P(a, -w, Math.min(antes, da)), P(a, w, Math.min(antes, da)), P(a, w, Math.max(antes, da)), P(a, -w, Math.max(antes, da))], [a.dx * k, 0, a.dz * k], luz * .8); }
    if (alta || Math.max(Math.abs(a.t - .5), Math.abs(b.t - .5)) < .33 || va !== vb) face(g, [P(a, -W, va), P(b, -W, vb), P(b, W, vb), P(a, W, va)], [0, -1, 0], luz * .5);
    for (const k of [-1, 1]) { face(g, [P(a, k * W, va), P(b, k * W, vb), P(b, k * W, yb + alto), P(a, k * W, ya + alto)], lado(a, k), luz * .95); face(g, [P(a, k * w, ya - (degraus ? .3 : 0)), P(b, k * w, yb - (degraus ? .3 : 0)), P(b, k * w, yb + alto), P(a, k * w, ya + alto)], lado(a, -k), luz * .8); face(g, [P(a, k * w, ya + alto), P(b, k * w, yb + alto), P(b, k * W, yb + alto), P(a, k * W, ya + alto)], [0, 1, 0], luz * 1.15); }
  }
  for (const [q, d] of [[s[0], -1], [s.at(-1)!, 1]] as [Secao, number][]) for (const k of [-1, 1]) face(g, [P(q, k * w, vao(q)), P(q, k * (w + e), vao(q)), P(q, k * (w + e), y(q.t) + alto), P(q, k * w, y(q.t) + alto)], [q.dx * d, 0, q.dz * d], luz * .9);
}
