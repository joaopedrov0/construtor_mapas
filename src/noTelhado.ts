/** O que fica em cima do telhado: chaminés e janelas de telhado. A altura e o lado saem do telhado já desenhado. */
import type { Balde } from './geometria';
import { parteEm } from './casas';
import { fontes } from './luzes';
import { ambienteEm, novoId, QUADRADO as Q, type NoTelhado, type Projeto } from './modelo';
import { def } from './objetos';
import { face, type V3 } from './telhados';

/** Altura do telhado em um ponto, em metros, ou -1 onde não há telhado. */
export type Superficie = (x: number, z: number) => number;
export function superficie(g: Balde): Superficie {
  const T: number[] = [];
  for (let t = 0; t < g.i.length; t += 3) {
    if (g.n[g.i[t] * 3 + 1] < 0.05) continue;
    for (let j = 0; j < 3; j++) {
      const k = g.i[t + j] * 3;
      T.push(g.p[k], g.p[k + 1], g.p[k + 2]);
    }
  }
  return (x, z) => {
    let h = -1;
    for (let t = 0; t < T.length; t += 9) {
      const ax = T[t],
        az = T[t + 2],
        bx = T[t + 3],
        bz = T[t + 5],
        cx = T[t + 6],
        cz = T[t + 8],
        d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d,
        v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001)
        h = Math.max(h, u * T[t + 1] + v * T[t + 4] + (1 - u - v) * T[t + 7]);
    }
    return h;
  };
}
const guarda = new WeakMap<Projeto, Superficie[]>();
export function lembra(p: Projeto, i: number, s: Superficie) {
  let l = guarda.get(p);
  if (!l) guarda.set(p, (l = []));
  l[i] = s;
}
/** Andar cujo telhado cobre o ponto (em quadrados): o mais alto que tem ambiente ali. */
export function andarDoTelhado(p: Projeto, x: number, y: number): number {
  for (let i = p.andares.length - 1; i >= 0; i--)
    if (ambienteEm(p.andares[i], x, y) !== undefined) return i;
  return -1;
}

interface Janela {
  h: number;
  d: [number, number];
  k: number;
  fundo: number;
}
const PAREDE = 1.1,
  SUBIDA = 0.55,
  MEIA = 0.65;
/** Medidas da janela, ou `null` se ali o telhado for reto, pequeno demais ou perto demais de uma quina. */
export function medeJanela(s: Superficie, x: number, z: number): Janela | null {
  const h = s(x, z),
    e = 0.06,
    v = [s(x + e, z), s(x - e, z), s(x, z + e), s(x, z - e)];
  if (h < 0 || v.some((q) => q < 0)) return null;
  const gx = (v[0] - v[1]) / 2 / e,
    gz = (v[2] - v[3]) / 2 / e,
    tg = Math.hypot(gx, gz);
  if (tg < 0.25) return null;
  const d: [number, number] = [-gx / tg, -gz / tg];
  let topo = h;
  for (let a = 0.1; a < 12; a += 0.1) {
    const q = s(x - d[0] * a, z - d[1] * a);
    if (q < topo - 1e-3) break;
    topo = q;
  }
  const k = Math.min(1, (topo - h - 0.08) / (PAREDE + SUBIDA));
  if (k < 0.5) return null;
  const fundo = ((PAREDE + SUBIDA) * k) / tg,
    w = MEIA * k;
  for (const a of [-w, w])
    for (const b of [0, fundo * 0.6])
      if (s(x + d[1] * a - d[0] * b, z - d[0] * a - d[1] * b) < h - 0.12) return null;
  return { h, d, k, fundo };
}
/** `para` tem os mesmos telhados que `de`: aproveita o que já foi anotado. */
export function herdar(de: Projeto, para: Projeto) {
  const a = guarda.get(de);
  if (a && a !== guarda.get(para)) guarda.set(para, Object.assign([], a, guarda.get(para)));
}
/** Altura do telhado, em metros, no ponto em quadrados. */
export function alturaNoTelhado(p: Projeto, x: number, y: number): number {
  const c = parteEm(p, x, y),
    h = guarda.get(c?.p ?? p)?.[andarDoTelhado(p, x, y)]?.(x * Q, y * Q) ?? -1;
  return h < 0 ? -1 : h + (c?.y ?? 0);
}
/** Por que não dá para pôr a peça ali, ou `null` se dá. */
export function impede(p: Projeto, tipo: NoTelhado['tipo'], x: number, y: number): string | null {
  const s = guarda.get(parteEm(p, x, y)?.p ?? p)?.[andarDoTelhado(p, x, y)];
  if (!s || s(x * Q, y * Q) < 0) return 'Não há telhado nesse ponto.';
  return tipo === 'janela' && !medeJanela(s, x * Q, y * Q)
    ? 'A janela precisa de telhado inclinado e de espaço até a cumeeira. Tente mais perto da borda.'
    : null;
}
/** Chaminés sobre as lareiras e fogões que ainda não têm uma. */
export function chaminesQueFaltam(p: Projeto): NoTelhado[] {
  const tem = (p.noTelhado ?? []).filter((q) => q.tipo === 'chamine'),
    r: NoTelhado[] = [];
  for (const a of p.andares)
    for (const o of a.objetos)
      if (
        /lareira|fog[ãa]o/i.test(def(o)?.nome ?? '') &&
        ![...tem, ...r].some((q) => Math.hypot(q.x - o.x, q.y - o.y) < 0.8) &&
        !impede(p, 'chamine', o.x, o.y)
      )
        r.push({ id: novoId(), tipo: 'chamine', x: o.x, y: o.y });
  return r;
}

export interface Pecas {
  telha: Balde;
  parede: (amb: string) => Balde;
  liso: (tom: [number, number, number]) => Balde;
  vidro: Balde;
  luz: number;
  noite: boolean;
}
export function desenhaNoTelhado(p: Projeto, i: number, s: Superficie, b: Pecas) {
  for (const q of p.noTelhado ?? []) {
    if (andarDoTelhado(p, q.x, q.y) !== i) continue;
    const parede = b.parede(ambienteEm(p.andares[i], q.x, q.y)!),
      x = q.x * Q,
      z = q.y * Q,
      h = s(x, z);
    if (h < 0) continue;
    if (q.tipo === 'chamine') {
      // passa da parte do telhado que está por perto, como nas casas de verdade
      let perto = h,
        pe = h;
      for (let a = 0; a < 16; a++)
        for (const r of [0.4, 1.2, 2.2]) {
          const v = s(x + r * Math.cos((a * Math.PI) / 8), z + r * Math.sin((a * Math.PI) / 8));
          if (v >= 0) {
            perto = Math.max(perto, v);
            if (r === 0.4) pe = Math.min(pe, v);
          }
        }
      const t = Math.min(h + 2.6, Math.max(h + 1, perto + 0.5)),
        w = 0.36,
        v = 0.28;
      parede.caixa(x - w, pe - 0.25, z - v, x + w, t, z + v, 1, b.luz);
      parede.caixa(
        x - w - 0.07,
        t,
        z - v - 0.07,
        x + w + 0.07,
        t + 0.13,
        z + v + 0.07,
        1,
        b.luz * 1.1,
      );
      for (const a of [-0.16, 0.16]) {
        b.liso([0.42, 0.17, 0.09]).torno(
          x + a,
          z,
          [
            [0.12, t + 0.13],
            [0.1, t + 0.45],
            [0.075, t + 0.45],
          ],
          12,
          b.luz,
        );
        b.liso([0.02, 0.018, 0.016]).torno(
          x + a,
          z,
          [
            [0.085, t + 0.44],
            [0, t + 0.44],
          ],
          12,
          b.luz,
        );
      }
      continue;
    }
    const m = medeJanela(s, x, z);
    if (!m) continue;
    const { d, k, fundo } = m,
      w = MEIA * k,
      pe = m.h - 0.15,
      be = m.h + PAREDE * k,
      cu = be + SUBIDA * k,
      L = b.luz,
      frente: V3 = [d[0], 0, d[1]],
      lado = (a: number): V3 => [d[1] * a, 0, -d[0] * a];
    /** `a` para o lado, `y` para cima, `c` para a frente da parede. */
    const P = (a: number, y: number, c: number): V3 => [
      x + d[1] * a + d[0] * c,
      y,
      z - d[0] * a + d[1] * c,
    ];
    const cx = (
      g: Balde,
      a0: number,
      a1: number,
      y0: number,
      y1: number,
      c0: number,
      c1: number,
    ) => {
      face(g, [P(a0, y0, c1), P(a1, y0, c1), P(a1, y1, c1), P(a0, y1, c1)], frente, L);
      face(g, [P(a0, y1, c0), P(a1, y1, c0), P(a1, y1, c1), P(a0, y1, c1)], [0, 1, 0], L * 1.1);
      face(g, [P(a0, y0, c0), P(a1, y0, c0), P(a1, y0, c1), P(a0, y0, c1)], [0, -1, 0], L * 0.5);
      for (const [a, n] of [
        [a0, -1],
        [a1, 1],
      ])
        face(g, [P(a, y0, c0), P(a, y1, c0), P(a, y1, c1), P(a, y0, c1)], lado(n), L * 0.8);
    };
    face(parede, [P(-w, pe, 0), P(w, pe, 0), P(w, be, 0), P(0, cu, 0), P(-w, be, 0)], frente, L);
    for (const a of [-1, 1])
      face(
        parede,
        [P(a * w, pe, 0), P(a * w, be, 0), P(a * w, be, -fundo), P(a * w, pe, -fundo)],
        lado(a),
        L * 0.9,
      );
    const sai = 0.12,
      tg = (cu - be) / w,
      g = 0.06;
    for (const a of [-1, 1]) {
      const A = a * (w + sai),
        ya = be - sai * tg + g,
        yc = cu + g;
      face(
        b.telha,
        [P(0, yc, sai), P(A, ya, sai), P(A, ya, -fundo), P(0, yc, -fundo)],
        [lado(a)[0] * tg, 1, lado(a)[2] * tg],
        L,
      );
      face(
        b.telha,
        [P(0, yc - g, sai), P(A, ya - g, sai), P(A, ya - g, -fundo), P(0, yc - g, -fundo)],
        [-lado(a)[0] * tg, -1, -lado(a)[2] * tg],
        L * 0.6,
      );
      face(
        b.telha,
        [P(0, yc, sai), P(A, ya, sai), P(A, ya - g, sai), P(0, yc - g, sai)],
        frente,
        L * 0.8,
      );
      face(
        b.telha,
        [P(A, ya, sai), P(A, ya - g, sai), P(A, ya - g, -fundo), P(A, ya, -fundo)],
        lado(a),
        L * 0.8,
      );
    }
    // caixilho de madeira, vidro e peitoril
    const j = w * 0.56,
      y0 = m.h + 0.3 * k,
      y1 = be + 0.06 * k,
      mad: [number, number, number] = [0.2, 0.12, 0.07],
      r = 0.05 * k,
      clara =
        b.noite && fontes(p.andares[i]).some((f) => Math.hypot(f.x - q.x, f.y - q.y) < f.alcance);
    face(
      clara ? b.vidro : b.liso([0.07, 0.1, 0.13]),
      [P(-j, y0, 0.012), P(j, y0, 0.012), P(j, y1, 0.012), P(-j, y1, 0.012)],
      frente,
      1,
    );
    for (const [a0, a1, c0, c1] of [
      [-j - r, -j, y0 - r, y1 + r],
      [j, j + r, y0 - r, y1 + r],
      [-j, j, y1, y1 + r],
      [-j - r * 2, j + r * 2, y0 - r * 1.6, y0],
      [-r / 3, r / 3, y0, y1],
      [-j, j, (y0 + y1) / 2 - r / 3, (y0 + y1) / 2 + r / 3],
    ])
      cx(b.liso(mad), a0, a1, c0, c1, 0, 0.045);
  }
}
