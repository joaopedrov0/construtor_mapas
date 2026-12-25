/** Paredes baixas: mureta, ameias e cercas. Medidas em metros; `s` corre ao longo da parede. */
import type { Balde } from "./geometria";
import { QUADRADO as Q, type Modelo, type Ponto } from "./modelo";

export interface Cerca { p: Ponto; q: Ponto; /** altura do piso onde ela se apoia */ y: number; /** até onde a base desce */ pe: number; /** deslocamento para o lado mais alto */ d: number; e: number; ma: string; mb: string; luz: number; real: boolean; modelo?: Modelo; malha: boolean; balde: (m: string) => Balde }
type Tom = [number, number, number];
export const ALTURA_BAIXA = 1;
export const vazada = (m?: Modelo) => m?.tipo === "madeira" || m?.tipo === "ferro";
export const capa = (real: boolean): [string, Tom] => real ? ["obj:realista/cantaria", [.92, .9, .86]] : ["obj:liso", [.34, .33, .31]];

export function cerca(v: Cerca) {
  const L = Math.hypot(v.q.x - v.p.x, v.q.y - v.p.y) * Q, [PEDRA, CLARA] = capa(v.real), MADEIRA = v.real ? "obj:realista/madeira_obj" : "obj:madeira";
  const cx = (m: string, t: Tom, s0: number, s1: number, d: number, a: number, b: number) => { const g = v.balde(m), antes = g.tom; g.tom = t; g.parede(v.p, v.q, s0, s1, v.d - d, v.d + d, v.y + a, v.y + b, 1, v.luz); g.tom = antes; };
  const corpo = (s0: number, s1: number, a: number, b: number) => { const f = (m: string, d0: number, d1: number) => v.balde(m).parede(v.p, v.q, s0, s1, d0, d1, a, b, .8, v.luz); if (v.ma === v.mb) f(v.ma, -v.e, v.e); else { f(v.ma, -v.e, 0); f(v.mb, 0, v.e); } };
  if (!vazada(v.modelo)) {
    const j = v.malha ? v.e : 0, ameia = v.modelo?.tipo === "ameia", h = ameia ? .7 : ALTURA_BAIXA - .07; corpo(j, L - j, v.pe, v.y + h); cx(PEDRA, ameia ? CLARA.map(c => c * .5) as Tom : CLARA, j, L - j, v.e + .035, h, h + .07);
    if (ameia) { const n = Math.max(1, Math.round(L / .75)), t = L / n; for (let i = 0; i < n; i++) { const a = Math.max(j, (i + .22) * t), b = Math.min(L - j, (i + .78) * t); corpo(a, b, v.y + h + .07, v.y + 1.3); cx(PEDRA, CLARA, a - .02, b + .02, v.e + .03, 1.3, 1.36); } }
    return;
  }
  const ferro = v.modelo?.tipo === "ferro", m = ferro ? "obj:liso" : MADEIRA, k = (i: number): Tom => { if (ferro) return [.045, .046, .052]; const x = Math.sin(i * 91.7 + v.p.x * 13 + v.p.y * 29) * 43758.5, u = .85 + (x - Math.floor(x)) * .3; return v.real ? [.2 * u, .12 * u, .07 * u] : [.24 * u, .13 * u, .06 * u]; };
  const r = ferro ? .05 : .085, n = Math.max(1, Math.round(L / 1.5)), fino = ferro ? .009 : .02, passo = ferro ? .125 : .17;
  for (let i = 0; i <= n; i++) { const s = L * i / n; cx(m, k(i), s - r, s + r, r, v.pe - v.y, ALTURA_BAIXA + .04); }
  cx(m, k(20), 0, L, ferro ? .035 : .065, ALTURA_BAIXA - .07, ALTURA_BAIXA - (ferro ? .035 : 0)); cx(m, k(21), 0, L, ferro ? .012 : .028, .1, ferro ? .125 : .16);
  const b = Math.max(1, Math.round(L / passo)); for (let i = 0; i < b; i++) { const s = L * (i + .5) / b; cx(m, k(30 + i), s - fino, s + fino, fino, .12, ALTURA_BAIXA + (ferro ? .05 : -.05)); }
}
