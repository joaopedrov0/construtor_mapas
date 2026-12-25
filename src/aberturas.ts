/** Portas e janelas feitas sob medida para o vão. Medidas em metros; `s` corre ao longo da parede. */
import type { Balde } from "./geometria";
import { QUADRADO as Q, type Modelo, type Ponto } from "./modelo";
import type { Trecho } from "./paredes";

export interface Vao {
  p: Ponto; q: Ponto;
  /** Começo e fim do vão, altura do piso, da soleira, do alto do vão e do corte da vista. */
  a: number; b: number; y0: number; de: number; ate: number; corte: number;
  /** Meia espessura da parede e material de cada lado dela. */
  e: number; ma: string; mb: string; luz: number; vidro: string;
  /** Realista: arco e moldura de pedra. Estilizado: vão reto e peças lisas. */
  real: boolean; modelo?: Modelo;
  /** Para que lado da parede a porta abre: 1 ou -1. */
  lado: number;
  balde: (m: string) => Balde;
}
type Tom = [number, number, number];
const sorte = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, ANGULO = 84 * Math.PI / 180;
/** Porta externa abre para dentro; `giro` inverte. */
export const ladoDe = (t: Trecho) => (t.b ? 1 : -1) * ((t.modelo?.giro ?? 0) & 2 ? -1 : 1);
/** Folhas de uma porta: onde fica a dobradiça (distância do meio do vão) e para que lado da parede a folha se estende. */
const folhas = (m: Modelo | undefined, w: number) => m?.tipo === "dupla" ? [{ s: -w, d: 1, l: w }, { s: w, d: -1, l: w }] : (m?.giro ?? 0) & 1 ? [{ s: w, d: -1, l: 2 * w }] : [{ s: -w, d: 1, l: 2 * w }];
/** Linhas das folhas abertas, em quadrados, para a prévia. */
export function rastro(t: Trecho): [Ponto, Ponto][] {
  if (t.tipo !== "porta" || !t.modelo?.aberta || t.modelo.tipo === "grade") return []; const l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y), x = (t.q.x - t.p.x) / l, y = (t.q.y - t.p.y) / l, L = ladoDe(t), mx = (t.p.x + t.q.x) / 2, my = (t.p.y + t.q.y) / 2;
  return folhas(t.modelo, l / 2 - .2).map(f => { const p = { x: mx + x * f.s, y: my + y * f.s }, c = Math.cos(ANGULO) * f.d * f.l, s = Math.sin(ANGULO) * L * f.l; return [p, { x: p.x + x * c - y * s, y: p.y + y * c + x * s }]; });
}

export function abertura(v: Vao, porta: boolean) {
  const { p, q, y0, e, luz, corte, real, modelo } = v, MADEIRA = real ? "obj:realista/madeira_obj" : "obj:madeira", PEDRA = real ? "obj:realista/cantaria" : "obj:liso", FERRO = "obj:liso", grade = modelo?.tipo === "grade", fina = modelo?.tipo === "seteira", meio = (v.a + v.b) / 2, h = (v.b - v.a) / 2, w = real ? h - .05 : h, flecha = Math.min(w > .8 ? .42 : .22, w * .5, (v.ate - v.de) * .4), nasce = real ? Math.max(v.ate - flecha - .03, Math.min(1.26, v.ate - .1)) : v.ate, inteiro = corte > v.ate, R = (w * w + flecha * flecha) / (2 * flecha), cy = nasce + flecha - R, A = Math.asin(w / R), semente = Math.round((p.x * 31 + p.y * 17 + q.x * 7) * 4);
  /** Altura do arco na distância `s` do meio. */
  const arco = (s: number) => real ? Math.min(v.ate, cy + Math.sqrt(Math.max(0, R * R - s * s))) : v.ate;
  const com = (m: string, tom: Tom, f: (b: Balde) => void) => { const b = v.balde(m), antes = b.tom; b.tom = tom; f(b); b.tom = antes; };
  const cx = (m: string, t: Tom, s0: number, s1: number, d0: number, d1: number, b0: number, b1: number) => { const u = Math.min(b1, corte); if (u > b0) com(m, t, b => b.parede(p, q, meio + s0, meio + s1, d0, d1, y0 + b0, y0 + u, b1 > corte && m === PEDRA ? .6 : 1, luz)); };
  /** Contorno no plano da parede, com espessura. */
  const chapa = (m: string, t: Tom, pts: [number, number][], d0: number, d1: number, emPe = false, desvio = 0) => com(m, t, b => b.perfil(p, q, pts.map(([s, y]) => [meio + s, y0 + y]), d0, d1, luz, emPe, desvio));
  const pedra = (i: number): Tom => { const k = (.86 + sorte(semente + i) * .26) * (real ? 1 : .32); return [k, k * .97, k * .92]; }, madeira = (i: number): Tom => { const k = .75 + sorte(semente + i * 3) * .5; return real ? [.125 * k, .068 * k, .038 * k] : [.27 * k, .145 * k, .072 * k]; }, FE: Tom = [.035, .036, .04], CHUMBO: Tom = [.07, .072, .078];

  // ---- moldura: blocos alternados dos lados, aduelas no arco
  const f = e + .035; if (real) for (const l of [-1, 1]) { let y = v.de, i = 0; while (y < nasce - .01) { const alt = nasce - y < .42 ? nasce - y : .27, larg = i % 2 ? .1 : .15, s0 = l < 0 ? -h - larg + .05 : w, s1 = l < 0 ? -w : h + larg - .05; cx(PEDRA, pedra(i + (l > 0 ? 20 : 0)), s0, s1, -f, f, y, y + alt - (corte > y + alt ? .007 : 0)); y += alt; i++; } }
  if (inteiro && real) {
    const n = 14, curva = Array.from({ length: n + 1 }, (_, i): [number, number] => { const s = -w + 2 * w * i / n; return [s, arco(s)]; }), alma: [number, number][] = [[-h, nasce], ...curva, [h, nasce], [h, v.ate], [-h, v.ate]]; if (v.ma === v.mb) chapa(v.ma, [1, 1, 1], alma, -e, e); else { chapa(v.ma, [1, 1, 1], alma, -e, 0); chapa(v.mb, [1, 1, 1], alma, 0, e); }
    const N = Math.max(3, Math.round(A * R / .15) * 2 - 1); for (let i = 0; i < N; i++) { const a0 = -A + 2 * A * i / N + .004, a1 = -A + 2 * A * (i + 1) / N - .004, chave = i === (N - 1) / 2, r1 = R + (chave ? .2 : .15), P = (a: number, r: number): [number, number] => [r * Math.sin(a), cy + r * Math.cos(a)], am = (a0 + a1) / 2; chapa(PEDRA, pedra(40 + i), [P(a0, R), P(am, R), P(a1, R), P(a1, r1), P(am, r1), P(a0, r1)], -f - (chave ? .015 : 0), f + (chave ? .015 : 0)); }
  }
  if (porta) {
    if (real) cx(PEDRA, pedra(60), -w, w, -f, f, 0, .025);
    if (grade) barras(modelo?.aberta ? Math.max(nasce, v.ate - .4) : .02, .14, true); else for (const [k, o] of folhas(modelo, w).entries()) folha(o, k);
  } else {
    if (real || fina) cx(PEDRA, pedra(61), -h - .1, h + .1, -e - (fina ? .035 : .08), e + (fina ? .035 : .08), v.de - .075, v.de); // peitoril
    if (fina) return; if (grade) { barras(v.de, .13, false); return; }
    const m = .045; for (const l of [-1, 1]) cx(MADEIRA, madeira(l + 2), l < 0 ? -w : w - m, l < 0 ? -w + m : w, -.04, .04, v.de, nasce); cx(MADEIRA, madeira(5), -w + m, w - m, -.04, .04, v.de, v.de + m); cx(MADEIRA, madeira(6), -.022, .022, -.04, .04, v.de + m, inteiro ? nasce + flecha - m : corte);
    if (inteiro) { const n = 10; for (let i = 0; i < n; i++) { const s0 = -w + 2 * w * i / n, s1 = -w + 2 * w * (i + 1) / n; chapa(MADEIRA, madeira(7), [[s0, arco(s0) - m], [s1, arco(s1) - m], [s1, arco(s1)], [s0, arco(s0)]], -.04, .04); } cx(MADEIRA, madeira(8), -w + m, w - m, -.032, .032, nasce - m / 2, nasce + m / 2); }
    const c0 = Math.min(nasce, corte); cx(v.vidro, [1, 1, 1], -w + m, w - m, -.006, .006, v.de + m, c0); if (inteiro) chapa(v.vidro, [1, 1, 1], [[-w + m, nasce], [w - m, nasce], ...Array.from({ length: 9 }, (_, i): [number, number] => { const s = (w - m) * (1 - i / 4); return [s, arco(s) - m * .5]; })], -.006, .006);
    const k = .006; if (modelo?.tipo === "dupla") { cx(MADEIRA, madeira(9), -.05, .05, -.055, .055, v.de + m, inteiro ? nasce + flecha - m : corte); for (const l of [-1, 1]) { cx(MADEIRA, madeira(10 + l), l * w * .5 - .018, l * w * .5 + .018, -.034, .034, v.de + m, Math.min(corte, nasce)); if (corte > v.de + .5) cx(FERRO, FE, l * .09 - .012, l * .09 + .012, -.07, .07, v.de + .34, v.de + .5); } }
    const vaosV = Math.max(3, Math.round(w / .2)); for (const l of [-1, 1]) for (let j = 1; j < vaosV; j++) { const s = l * (.022 + (w - m - .022) * j / vaosV); cx(FERRO, CHUMBO, s - k, s + k, -.012, .012, v.de + m, inteiro ? arco(s) - m : c0); } for (let y = v.de + m + .16; y < c0 - .05; y += .16) cx(FERRO, CHUMBO, -w + m, w - m, -.011, .011, y - k, y + k);
  }

  /** Grade de ferro no vão, com pontas embaixo quando é de porta. */
  function barras(y: number, passo: number, pontas: boolean) {
    const n = Math.round(2 * w / passo), t = 2 * w / n, r = .016; for (let i = 0; i < n; i++) { const s = -w + (i + .5) * t; cx(FERRO, FE, s - r, s + r, -r, r, y + (pontas ? .07 : 0), arco(s)); if (pontas && y + .07 < corte) chapa(FERRO, FE, [[s, y], [s + r, y + .07], [s - r, y + .07]], -r, r); }
    for (let z = y + .2; z < arco(w * .9) - .04; z += pontas ? .26 : .34) cx(FERRO, [.055, .057, .062], -w, w, -r - .008, r + .008, z, z + .035);
  }
  /** Uma folha de porta, desenhada a partir da dobradiça para poder girar. */
  function folha(o: { s: number; d: number; l: number }, k: number) {
    const L = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / L, uy = (q.y - p.y) / L, ab = modelo?.aberta ? ANGULO : 0, c = Math.cos(ab) * o.d, z = Math.sin(ab) * v.lado, at = ab ? v.lado * (e - .04) / Q : 0, sm = (meio + o.s) / Q;
    const O = { x: p.x + ux * sm - uy * at, y: p.y + uy * sm + ux * at }, D = { x: O.x + ux * c - uy * z, y: O.y + uy * c + ux * z }, topo = (x: number) => (inteiro ? arco(o.s + o.d * x) - .004 : Math.min(corte, real ? nasce : v.ate));
    const cx = (t: Tom, s0: number, s1: number, d: number, b0: number, b1: number) => { const u = Math.min(b1, corte); if (u > b0) com(FERRO, t, b => b.parede(O, D, s0, s1, -d, d, y0 + b0, y0 + u, 1, luz)); };
    const n = Math.max(2, Math.round(o.l / .18)), t = o.l / n; for (let i = 0; i < n; i++) { const s0 = i * t + .003, s1 = s0 + t - .006, m = (s0 + s1) / 2; com(MADEIRA, madeira(i + k * 9), b => b.perfil(O, D, [[s0, .03], [s1, .03], [s1, topo(s1)], [m, topo(m)], [s0, topo(s0)]].map(([s, y]) => [s, y0 + y]), -.055, .055, luz, true, sorte(semente + i))); }
    cx([.012, .01, .008], 0, o.l, .03, .03, Math.min(nasce, corte - .03)); // o que se vê entre as tábuas
    for (const y of [.32, 1.02, 1.62]) { if (y + .06 > corte || y > nasce - .1) continue; cx(FE, 0, o.l * .86, .065, y, y + .055); for (let i = 0; i < n - 1; i++) { const s = (i + .5) * t; cx([.075, .077, .083], s - .011, s + .011, .075, y + .016, y + .038); } }
    if (corte > 1.2) { const s = o.l - .1; cx(FE, s - .03, s + .03, .065, .92, 1.1); const K = 10, u = (j: number, r: number): [number, number] => [s + r * Math.sin(j / K * 2 * Math.PI), y0 + .97 - r * Math.cos(j / K * 2 * Math.PI)]; for (let i = 0; i < K; i++) for (const d of [-.082, .07]) com(FERRO, [.09, .092, .1], b => b.perfil(O, D, [u(i, .042), u(i, .058), u(i + 1, .058), u(i + 1, .042)], d, d + .012, luz)); }
  }
}
