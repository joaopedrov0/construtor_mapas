/** Telhados inclinados. Cômodos vizinhos com a mesma cobertura viram um telhado só. Horizontais em quadrados, alturas em metros. */
import { ShapeUtils, Vector2 } from "three";
import type { Balde } from "./geometria";
import { subtrai } from "./escadas";
import { ambienteEm, chave, lerChave, QUADRADO as Q, type Andar, type Cobertura, type Ponto, type Projeto } from "./modelo";

export const ANGULO: Record<Cobertura["forma"], number> = { reto: 0, duas: 42, quatro: 38, cone: 62 };
const BEIRAL = .38, GROSSO = .12, PAREDE = .15;
export const coberturaDe = (p: Projeto, amb?: string): Cobertura => p.ambientes.find(a => a.id === amb)?.cobertura ?? p.cobertura ?? { forma: "reto" };
const tangente = (c: Cobertura) => Math.tan(Math.max(5, Math.min(75, c.angulo ?? ANGULO[c.forma])) * Math.PI / 180);
export interface Obra { telha: Balde; parede: (amb: string) => Balde; /** altura do teto de cada cômodo */ tDe: (amb: string) => number; t: number; luz: number }
export type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Face qualquer, virada para o lado de `n0`. */
export function face(b: Balde, v: V3[], n0: V3, luz: number) { let n = cruz(sub(v[1], v[0]), sub(v[2], v[0])); const l = Math.hypot(...n); if (l < 1e-7) return; n = n.map(k => k / l) as V3; if (n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] < 0) { v = [...v].reverse(); n = n.map(k => -k) as V3; } b.plano(v, n, luz); }
/** Água do telhado: face de cima e de baixo, sem a parte onde o andar de cima passa. */
function agua(o: Obra, v: V3[], furos: Ponto[][]) {
  const pol = v.map(q => ({ x: q[0] / Q, y: q[2] / Q })), n = cruz(sub(v[1], v[0]), sub(v[2], v[0])); if (Math.abs(n[1]) < 1e-9) return; const h = (p: Ponto) => v[0][1] - (n[0] * (p.x * Q - v[0][0]) + n[2] * (p.y * Q - v[0][2])) / n[1], fs = furos.filter(f => Math.min(...f.map(q => q.x)) < Math.max(...pol.map(q => q.x)) && Math.max(...f.map(q => q.x)) > Math.min(...pol.map(q => q.x)) && Math.min(...f.map(q => q.y)) < Math.max(...pol.map(q => q.y)) && Math.max(...f.map(q => q.y)) > Math.min(...pol.map(q => q.y)));
  for (const p of fs.length ? subtrai(pol, fs) : [pol]) for (let i = 1; i < p.length - 1; i++) { const t = [p[0], p[i], p[i + 1]].map(q => [q.x * Q, h(q), q.y * Q] as V3); face(o.telha, t, [0, 1, 0], o.luz); face(o.telha, t.map(q => [q[0], q[1] - GROSSO, q[2]] as V3), [0, -1, 0], o.luz * .6); }
}
const testeira = (o: Obra, a: V3, b: V3, n: V3) => face(o.telha, [a, b, [b[0], b[1] - GROSSO, b[2]], [a[0], a[1] - GROSSO, a[2]]], n, o.luz * .8);

/** Desenha os telhados inclinados do andar. Devolve o que já foi coberto; o resto segue com laje reta. */
export function telhados(p: Projeto, i: number, o: Obra, pula: (x: number, y: number) => boolean): { celulas: Set<string>; formas: Set<string> } {
  const an = p.andares[i], cima: Andar | undefined = p.andares[i + 1], aberto = new Set(p.ambientes.filter(a => a.aberto).map(a => a.id)), feito = { celulas: new Set<string>(), formas: new Set<string>() };
  const furos = (cima?.formas ?? []).filter(f => f.amb).flatMap(f => ShapeUtils.triangulateShape(f.pontos.map(q => new Vector2(q.x, q.y)), []).map(t => t.map(k => f.pontos[k]))), tipo = new Map<string, string>();
  for (const k in an.celulas) { const a = an.celulas[k], c = coberturaDe(p, a), [x, y] = lerChave(k); if (cima && k in cima.celulas || aberto.has(a) || c.forma === "reto" || pula(x, y)) continue; tipo.set(k, JSON.stringify([c.forma, c.angulo, c.cruza, o.tDe(a)])); }
  for (const [k0, tp] of tipo) {
    if (feito.celulas.has(k0)) continue; const reg = new Set([k0]), fila = [k0]; while (fila.length) { const [x, y] = lerChave(fila.pop()!); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = chave(x + dx, y + dy); if (!reg.has(k) && tipo.get(k) === tp) { reg.add(k); fila.push(k); } } } for (const k of reg) feito.celulas.add(k);
    regiao({ ...o, t: o.tDe(an.celulas[k0]) }, reg, coberturaDe(p, an.celulas[k0]), an, k => !!cima && k in cima.celulas && !aberto.has(cima.celulas[k]), k => k in an.celulas || (!!cima && k in cima.celulas), furos, cima?.altura ?? 0);
  }
  for (const f of an.formas) { const c = coberturaDe(p, f.amb); if (!f.amb || aberto.has(f.amb) || c.forma === "reto") continue; const g = centro(f.pontos); if (cima && ambienteEm(cima, g.x, g.y) !== undefined) continue; feito.formas.add(f.id); livre({ ...o, t: o.tDe(f.amb) }, f.pontos, f.amb, c, furos); }
  return feito;
}

function regiao(o: Obra, reg: Set<string>, c: Cobertura, an: Andar, alto: (k: string) => boolean, ocupado: (k: string) => boolean, furos: Ponto[][], hCima: number) {
  // tudo em meios quadrados: cumeeiras e quinas sempre caem nessa malha
  const cs = [...reg].map(lerChave), x0 = Math.min(...cs.map(q => q[0])), x1 = Math.max(...cs.map(q => q[0])) + 1, y0 = Math.min(...cs.map(q => q[1])), y1 = Math.max(...cs.map(q => q[1])) + 1, m = Q / 2, cel = (gx: number, gy: number) => chave(gx >> 1, gy >> 1), meu = (gx: number, gy: number) => reg.has(cel(gx, gy)), guarda = new Map<string, boolean>();
  /** Quadradinho sob o telhado, ou sob a parte mais alta do prédio, onde ele se encosta. */
  const cheio = (gx: number, gy: number) => { const k = cel(gx, gy); let r = guarda.get(k); if (r === undefined) guarda.set(k, r = reg.has(k) || alto(k)); return r; };
  // encostado em um andar mais alto, o telhado deita o quanto for preciso para não tapar as janelas dele
  const encosta = cs.some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => alto(chave(x + a, y + b)))); let tg = tangente(c), sobe = tg * PAREDE + GROSSO + .01; const limita = (d: number) => { if (encosta && d) { tg = Math.min(tg, hCima * .3 / (d * m)); sobe = tg * PAREDE + GROSSO + .01; } };
  if (c.forma === "cone" && reg.size === (x1 - x0) * (y1 - y0)) { livre(o, [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], an.celulas[cs[0].join()], c, furos); return; }
  /** Para onde o beiral empurra um canto. Encostado em outro telhado ou em um terraço, não há beiral. */
  const sai = (gx: number, gy: number): [number, number] => { let sx = 0, sy = 0; for (const dx of [-1, 0]) for (const dy of [-1, 0]) if (!cheio(gx + dx, gy + dy)) { if (ocupado(cel(gx + dx, gy + dy))) return [0, 0]; sx += dx ? -1 : 1; sy += dy ? -1 : 1; } return [Math.sign(sx), Math.sign(sy)]; };
  const lados: [number, number, number, number][] = [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 2, 3], [-1, 0, 3, 0]], cantos = [[0, 0], [1, 0], [1, 1], [0, 1]];
  if (c.forma !== "duas") {
    const dist = new Map<string, number>(), id = (x: number, y: number) => x + "," + y; let onda: [number, number][] = []; const R = Math.max(x1 - x0, y1 - y0) + 2, vis = new Set<string>();
    // distância até a borda, contada em quadrado: dá as quatro águas de qualquer planta feita na malha
    for (const [x, y] of cs) for (let a = 0; a <= 2; a++) for (let b = 0; b <= 2; b++) { const gx = x * 2 + a, gy = y * 2 + b; if (vis.has(id(gx, gy))) continue; vis.add(id(gx, gy)); }
    const perto = (gx: number, gy: number) => !(cheio(gx - 1, gy - 1) && cheio(gx, gy - 1) && cheio(gx - 1, gy) && cheio(gx, gy)); const visto = new Set(vis); onda = [...vis].map(k => k.split(",").map(Number) as [number, number]);
    for (let t = 0, borda = onda; t < R && borda.length; t++) { const n: [number, number][] = []; for (const [x, y] of borda) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = id(x + a, y + b); if (!visto.has(k) && (cheio(x + a, y + b) || cheio(x + a - 1, y + b - 1) || cheio(x + a - 1, y + b) || cheio(x + a, y + b - 1))) { visto.add(k); n.push([x + a, y + b]); } } borda = n; onda.push(...n); }
    let frente = onda.filter(([x, y]) => perto(x, y)); for (const [x, y] of frente) dist.set(id(x, y), 0); for (let d = 1; frente.length; d++) { const n: [number, number][] = []; for (const [x, y] of frente) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = id(x + a, y + b); if (visto.has(k) && !dist.has(k)) { dist.set(k, d); n.push([x + a, y + b]); } } frente = n; }
    limita(Math.max(...[...vis].map(k => dist.get(k) ?? 0)));
    for (const [cx, cy] of cs) for (const [ax, ay] of cantos) {
      const gx = cx * 2 + ax, gy = cy * 2 + ay, ds = cantos.map(([a, b]) => dist.get(id(gx + a, gy + b)) ?? 0), v = cantos.map(([a, b], j): V3 => { const [sx, sy] = ds[j] ? [0, 0] : sai(gx + a, gy + b), fora = sx || sy ? BEIRAL : 0; return [(gx + a) * m + sx * fora, o.t + sobe + tg * (ds[j] * m - fora), (gy + b) * m + sy * fora]; }), mi = Math.min(...ds);
      if (ds[0] + ds[2] === ds[1] + ds[3]) { agua(o, [v[0], v[1], v[2]], furos); agua(o, [v[0], v[2], v[3]], furos); }
      else { const e = ds[0] + ds[2] === 2 * mi + 1 ? 0 : 1; agua(o, [v[e], v[e + 1], v[(e + 2) % 4]], furos); agua(o, [v[e], v[(e + 2) % 4], v[(e + 3) % 4]], furos); }
      for (const [dx, dy, a, b] of lados) if (!cheio(gx + dx, gy + dy)) testeira(o, v[a], v[b], [dx, 0, dy]);
    }
    return;
  }
  // duas águas: a cumeeira corre pelo lado comprido, e cada fileira sobe até o próprio meio
  const emX = (x1 - x0 >= y1 - y0) !== !!c.cruza, corre = new Map<string, [number, number]>();
  const trecho = (gx: number, gy: number): [number, number] => { const k = gx + "," + gy, j = corre.get(k); if (j) return j; let a = emX ? gy : gx, b = a + 1; const ok = (s: number) => emX ? cheio(gx, s) : cheio(s, gy); while (ok(a - 1)) a--; while (ok(b)) b++; corre.set(k, [a, b]); return [a, b]; };
  if (encosta) limita(Math.max(...cs.flatMap(([cx, cy]) => cantos.map(([ax, ay]) => { const gx = cx * 2 + ax, gy = cy * 2 + ay, [a, b] = trecho(gx, gy), w = emX ? gy : gx; return Math.max(Math.min(w - a, b - w), Math.min(w + 1 - a, b - w - 1)); }))));
  for (const [cx, cy] of cs) for (const [ax, ay] of cantos) {
    const gx = cx * 2 + ax, gy = cy * 2 + ay, [a, b] = trecho(gx, gy), alt = (w: number, [s, e]: [number, number]) => tg * Math.min(w - s * m, e * m - w), v = cantos.map(([u, w]): V3 => { const [sx, sy] = sai(gx + u, gy + w), X = (gx + u) * m + sx * BEIRAL, Z = (gy + w) * m + sy * BEIRAL; return [X, o.t + sobe + alt(emX ? Z : X, [a, b]), Z]; });
    agua(o, [v[0], v[1], v[2]], furos); agua(o, [v[0], v[2], v[3]], furos);
    for (const [dx, dy, j, k] of lados) {
      const nx = gx + dx, ny = gy + dy, fora = !cheio(nx, ny); if (fora) testeira(o, v[j], v[k], [dx, 0, dy]); if (emX ? dy : dx) continue;
      // oitão: a parede que fecha a ponta do telhado
      const ponta = (q: number): Ponto => { const [u, w] = cantos[q], s = emX ? gy + w : gx + u, d = s === a ? -PAREDE : s === b ? PAREDE : 0; return { x: (gx + u) * m + (emX ? dx * PAREDE * +fora : d), y: (gy + w) * m + (emX ? d : dy * PAREDE * +fora) }; }, P = ponta(j), R = ponta(k), W = (t: Ponto) => emX ? t.y : t.x, parede = o.parede(an.celulas[chave(cx, cy)]);
      const teto = (t: Ponto) => o.t + sobe + alt(W(t), [a, b]) - GROSSO + .02; if (fora) face(parede, [[P.x, o.t - .02, P.y], [R.x, o.t - .02, R.y], [R.x, teto(R), R.y], [P.x, teto(P), P.y]], [dx, 0, dy], o.luz * .95);
      else if (meu(nx, ny)) { const t2 = trecho(nx, ny), baixo = (t: Ponto) => o.t + sobe + alt(W(t), t2) - GROSSO; if (baixo(P) < teto(P) - .05 || baixo(R) < teto(R) - .05) face(parede, [[P.x, Math.min(baixo(P), teto(P)), P.y], [R.x, Math.min(baixo(R), teto(R)), R.y], [R.x, teto(R), R.y], [P.x, teto(P), P.y]], [dx, 0, dy], o.luz * .95); }
    }
  }
}
function centro(p: Ponto[]): Ponto { let a = 0, x = 0, y = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length], c = q.x * r.y - r.x * q.y; a += c; x += (q.x + r.x) * c; y += (q.y + r.y) * c; }); return Math.abs(a) < 1e-9 ? p[0] : { x: x / (3 * a), y: y / (3 * a) }; }
/** Contorno afastado `d` quadrados para fora. */
function afasta(p: Ponto[], d: number): Ponto[] { const s = Math.sign(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q.x * r.y - r.x * q.y; }, 0)); return p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], n = (u: Ponto, v: Ponto) => { const l = Math.hypot(v.x - u.x, v.y - u.y) || 1; return [(v.y - u.y) / l * s, -(v.x - u.x) / l * s]; }, [ax, ay] = n(a, q), [bx, by] = n(q, b), k = Math.max(.35, 1 + ax * bx + ay * by); return { x: q.x + (ax + bx) / k * d, y: q.y + (ay + by) / k * d }; }); }
/** Telhado sobre contorno livre: pontudo no meio, ou de duas águas. */
function livre(o: Obra, p: Ponto[], amb: string, c: Cobertura, furos: Ponto[][]) {
  const tg = tangente(c), g = centro(p), sobe = tg * PAREDE + GROSSO + .01, fora = afasta(p, BEIRAL / Q), par = afasta(p, PAREDE / Q), n = p.length, normal = (a: Ponto, b: Ponto): V3 => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = (b.y - a.y) / l, y = -(b.x - a.x) / l, s = Math.sign(((a.x + b.x) / 2 - g.x) * x + ((a.y + b.y) / 2 - g.y) * y) || 1; return [x * s, 0, y * s]; };
  if (c.forma !== "duas") {
    // raio até o lado mais próximo; os outros lados ficam um pouco menos inclinados, como em uma pirâmide
    const r = Math.min(...p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return Math.abs((b.x - a.x) * (g.y - a.y) - (b.y - a.y) * (g.x - a.x)) / l; })) * Q, pe = o.t + sobe - tg * BEIRAL, topo: V3 = [g.x * Q, o.t + sobe + tg * r, g.y * Q];
    fora.forEach((a, i) => { const b = fora[(i + 1) % n], A: V3 = [a.x * Q, pe, a.y * Q], B: V3 = [b.x * Q, pe, b.y * Q]; agua(o, [A, B, topo], furos); testeira(o, A, B, normal(a, b)); }); return;
  }
  const xs = p.map(q => q.x), ys = p.map(q => q.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), emX = (w >= h) !== !!c.cruza, e = emX ? "y" : "x", mi = Math.min(...(emX ? ys : xs)), ma = Math.max(...(emX ? ys : xs)), meio = (mi + ma) / 2, alt = (q: Ponto) => o.t + sobe + tg * ((ma - mi) / 2 - Math.abs(q[e] - meio)) * Q;
  const parte = (v: Ponto[]) => v.flatMap((a, i) => { const b = v[(i + 1) % v.length]; if ((a[e] - meio) * (b[e] - meio) >= -1e-9) return [a]; const t = (meio - a[e]) / (b[e] - a[e]); return [a, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }]; }), F = parte(fora), W = parte(par);
  for (const s of [-1, 1]) { const v = F.filter(q => (q[e] - meio) * s >= -1e-6); if (v.length > 2) for (const t of ShapeUtils.triangulateShape(v.map(q => new Vector2(q.x, q.y)), [])) agua(o, t.map(k => [v[k].x * Q, alt(v[k]), v[k].y * Q] as V3), furos); }
  F.forEach((a, i) => { const b = F[(i + 1) % F.length]; testeira(o, [a.x * Q, alt(a), a.y * Q], [b.x * Q, alt(b), b.y * Q], normal(a, b)); });
  W.forEach((a, i) => { const b = W[(i + 1) % W.length], y = (q: Ponto) => Math.max(o.t - .02, alt(q) - GROSSO + .02); face(o.parede(amb), [[a.x * Q, o.t - .02, a.y * Q], [b.x * Q, o.t - .02, b.y * Q], [b.x * Q, y(b), b.y * Q], [a.x * Q, y(a), a.y * Q]], normal(a, b), o.luz * .95); });
}
