/** Telhados inclinados. Cômodos vizinhos com a mesma cobertura viram um telhado só. Horizontais em quadrados, alturas em metros. */
import { ShapeUtils, Vector2 } from 'three';
import type { Balde } from './geometria';
import { corta, grande, subtrai } from './escadas';
import {
  ambienteEm,
  chave,
  lerChave,
  QUADRADO as Q,
  type Andar,
  type Cobertura,
  type Ponto,
  type Projeto,
} from './modelo';

export const ANGULO: Record<Cobertura['forma'], number> = {
  reto: 0,
  duas: 42,
  quatro: 38,
  cone: 62,
  oriental: 40,
};
/** Quanto o telhado passa da face de fora da parede, em metros. */
export const BEIRAL = 0.23;
const GROSSO = 0.12,
  PAREDE = 0.15;
/** O telhado oriental é curvo: começa deitado no beiral e termina íngreme na cumeeira. `u` vai de 0 a 1. */
const PE = 0.42,
  curva = (u: number) => PE * u + (1 - PE) * u * u;
const orienta = (c: Cobertura) => c.forma === 'oriental';
export const beiralPadrao = (c: Cobertura) => (orienta(c) ? 0.75 : BEIRAL);
export const coberturaDe = (p: Projeto, amb?: string): Cobertura =>
  p.ambientes.find((a) => a.id === amb)?.cobertura ??
  (p.ambientes.find((a) => a.id === amb)?.caverna ? { forma: 'reto' as const } : p.cobertura) ?? {
    forma: 'reto',
  };
/** O beiral desce junto com a água: o limite evita que ele tape portas e janelas. */
export const beiralMax = (c: Cobertura) =>
  Math.floor(Math.min(1.5, 1.25 / (tangente(c) * (orienta(c) ? PE : 1)) - PAREDE) * 20) / 20;
const beiralDe = (c: Cobertura) =>
  PAREDE + Math.max(0.05, Math.min(beiralMax(c), c.beiral ?? beiralPadrao(c)));
const tangente = (c: Cobertura) =>
  Math.tan((Math.max(5, Math.min(75, c.angulo ?? ANGULO[c.forma])) * Math.PI) / 180);
export interface Obra {
  telha: Balde;
  parede: (amb: string) => Balde;
  /** altura do teto de cada cômodo */ tDe: (amb: string) => number;
  t: number;
  luz: number;
}
export type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cruz = (a: V3, b: V3): V3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
/** Face qualquer, virada para o lado de `n0`. */
export function face(b: Balde, v: V3[], n0: V3, luz: number) {
  let n = cruz(sub(v[1], v[0]), sub(v[2], v[0]));
  const l = Math.hypot(...n);
  if (l < 1e-7) return;
  n = n.map((k) => k / l) as V3;
  if (n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] < 0) {
    v = [...v].reverse();
    n = n.map((k) => -k) as V3;
  }
  b.plano(v, n, luz);
}
/** Água do telhado: face de cima e de baixo, sem a parte onde o andar de cima passa. */
function agua(o: Obra, v: V3[], furos: Ponto[][]) {
  const pol = v.map((q) => ({ x: q[0] / Q, y: q[2] / Q })),
    n = cruz(sub(v[1], v[0]), sub(v[2], v[0]));
  if (Math.abs(n[1]) < 1e-9) return;
  const h = (p: Ponto) =>
      v[0][1] - (n[0] * (p.x * Q - v[0][0]) + n[2] * (p.y * Q - v[0][2])) / n[1],
    fs = furos.filter(
      (f) =>
        Math.min(...f.map((q) => q.x)) < Math.max(...pol.map((q) => q.x)) &&
        Math.max(...f.map((q) => q.x)) > Math.min(...pol.map((q) => q.x)) &&
        Math.min(...f.map((q) => q.y)) < Math.max(...pol.map((q) => q.y)) &&
        Math.max(...f.map((q) => q.y)) > Math.min(...pol.map((q) => q.y)),
    );
  for (const p of fs.length ? subtrai(pol, fs) : [pol])
    for (let i = 1; i < p.length - 1; i++) {
      const t = [p[0], p[i], p[i + 1]].map((q) => [q.x * Q, h(q), q.y * Q] as V3);
      face(o.telha, t, [0, 1, 0], o.luz);
      face(
        o.telha,
        t.map((q) => [q[0], q[1] - GROSSO, q[2]] as V3),
        [0, -1, 0],
        o.luz * 0.6,
      );
    }
}
const testeira = (o: Obra, a: V3, b: V3, n: V3) =>
  face(o.telha, [a, b, [b[0], b[1] - GROSSO, b[2]], [a[0], a[1] - GROSSO, a[2]]], n, o.luz * 0.8);

/** Cumeeira ou espigão: uma fiada de telhas grossas de A até B. */
function cume(o: Obra, A: V3, B: V3, r = 0.1) {
  const l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1,
    x = (-(B[2] - A[2]) / l) * r,
    z = ((B[0] - A[0]) / l) * r,
    em = (q: V3, s: number, y: number): V3 => [q[0] + x * s, q[1] + y, q[2] + z * s],
    h = r * 1.5,
    k = o.luz * 0.72;
  for (const s of [-1, 1])
    face(
      o.telha,
      [em(A, s, -0.06), em(B, s, -0.06), em(B, s * 0.7, h), em(A, s * 0.7, h)],
      [x * s, r * 0.3, z * s],
      k,
    );
  face(o.telha, [em(A, -0.7, h), em(B, -0.7, h), em(B, 0.7, h), em(A, 0.7, h)], [0, 1, 0], k * 1.1);
  for (const [q, d] of [
    [A, -1],
    [B, 1],
  ] as [V3, number][])
    face(
      o.telha,
      [em(q, -1, -0.06), em(q, 1, -0.06), em(q, 0.7, h), em(q, -0.7, h)],
      [z * d, 0, -x * d],
      k,
    );
}
/** Ponta erguida no fim de um espigão ou da cumeeira. */
function chifre(o: Obra, q: V3, dx: number, dz: number, t = 0.3) {
  const l = Math.hypot(dx, dz) || 1,
    a: V3 = [q[0] + (dx / l) * t, q[1] + t * 0.45, q[2] + (dz / l) * t];
  cume(o, q, a, 0.09);
  cume(o, a, [a[0] + (dx / l) * t * 0.5, a[1] + t * 0.7, a[2] + (dz / l) * t * 0.5], 0.065);
}
/** Remate no alto de um telhado que termina em ponta. */
function remate(o: Obra, q: V3) {
  for (const [r, y0, y1] of [
    [0.2, -0.1, 0.14],
    [0.1, 0.14, 0.3],
    [0.15, 0.3, 0.42],
    [0.05, 0.42, 0.95],
  ]) {
    const c = [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ];
    c.forEach(([x, z], i) => {
      const [u, v] = c[(i + 1) % 4];
      face(
        o.telha,
        [
          [q[0] + x, q[1] + y0, q[2] + z],
          [q[0] + u, q[1] + y0, q[2] + v],
          [q[0] + u, q[1] + y1, q[2] + v],
          [q[0] + x, q[1] + y1, q[2] + z],
        ],
        [x + u, 0, z + v],
        o.luz * 0.75,
      );
    });
    face(
      o.telha,
      c.map(([x, z]) => [q[0] + x, q[1] + y1, q[2] + z] as V3),
      [0, 1, 0],
      o.luz * 0.8,
    );
  }
}
/** Quanto a ponta do beiral sobe a `d` metros do canto. */
const ergue = (beiral: number, d: number) => (0.2 + 0.4 * beiral) * Math.max(0, 1 - d / 1.9) ** 2;

/** Desenha os telhados inclinados do andar. Devolve o que já foi coberto; o resto segue com laje reta. */
export function telhados(
  p: Projeto,
  i: number,
  o: Obra,
  pula: (x: number, y: number) => boolean,
): { celulas: Set<string>; formas: Set<string> } {
  const an = p.andares[i],
    cima: Andar | undefined = p.andares[i + 1],
    aberto = new Set(p.ambientes.filter((a) => a.aberto).map((a) => a.id)),
    feito = { celulas: new Set<string>(), formas: new Set<string>() };
  const furos = (cima?.formas ?? [])
      .filter((f) => f.amb)
      .flatMap((f) =>
        ShapeUtils.triangulateShape(
          f.pontos.map((q) => new Vector2(q.x, q.y)),
          [],
        ).map((t) => t.map((k) => f.pontos[k])),
      ),
    tipo = new Map<string, string>();
  for (const k in an.celulas) {
    const a = an.celulas[k],
      c = coberturaDe(p, a),
      [x, y] = lerChave(k);
    if ((cima && k in cima.celulas) || aberto.has(a) || c.forma === 'reto' || pula(x, y)) continue;
    tipo.set(k, JSON.stringify([c.forma, c.angulo, c.cruza, c.beiral, o.tDe(a)]));
  }
  for (const [k0, tp] of tipo) {
    if (feito.celulas.has(k0)) continue;
    const reg = new Set([k0]),
      fila = [k0];
    while (fila.length) {
      const [x, y] = lerChave(fila.pop()!);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const k = chave(x + dx, y + dy);
        if (!reg.has(k) && tipo.get(k) === tp) {
          reg.add(k);
          fila.push(k);
        }
      }
    }
    for (const k of reg) feito.celulas.add(k);
    regiao(
      { ...o, t: o.tDe(an.celulas[k0]) },
      reg,
      coberturaDe(p, an.celulas[k0]),
      an,
      (k) => !!cima && k in cima.celulas && !aberto.has(cima.celulas[k]),
      (k) => k in an.celulas || (!!cima && k in cima.celulas),
      furos,
      cima?.altura ?? 0,
    );
  }
  for (const f of an.formas) {
    const c = coberturaDe(p, f.amb);
    if (!f.amb || aberto.has(f.amb) || c.forma === 'reto') continue;
    const g = centro(f.pontos);
    if (cima && ambienteEm(cima, g.x, g.y) !== undefined) continue;
    feito.formas.add(f.id);
    livre({ ...o, t: o.tDe(f.amb) }, f.pontos, f.amb, c, furos);
  }
  if (cima) abas(p, an, cima, o, aberto, pula);
  return feito;
}
/** Aba curva entre um andar e outro, em volta das paredes: o que dá a um prédio alto a cara de pagode. */
function abas(
  p: Projeto,
  an: Andar,
  cima: Andar,
  o: Obra,
  aberto: Set<string>,
  pula: (x: number, y: number) => boolean,
) {
  const m = Q / 2,
    ha = (gx: number, gy: number) => {
      const k = chave(gx >> 1, gy >> 1);
      return k in an.celulas || k in cima.celulas;
    },
    volta = [
      [-1, -1],
      [0, -1],
      [-1, 0],
      [0, 0],
    ];
  const canto = (gx: number, gy: number): [number, number, number] => {
    let sx = 0,
      sy = 0,
      n = 0;
    for (const [dx, dy] of volta)
      if (ha(gx + dx, gy + dy)) n++;
      else {
        sx += dx ? -1 : 1;
        sy += dy ? -1 : 1;
      }
    return [Math.sign(sx), Math.sign(sy), n];
  };
  for (const k in an.celulas) {
    const a = an.celulas[k],
      c = coberturaDe(p, a),
      [cx, cy] = lerChave(k);
    if (
      !orienta(c) ||
      !(k in cima.celulas) ||
      aberto.has(a) ||
      aberto.has(cima.celulas[k]) ||
      pula(cx, cy)
    )
      continue;
    const fora = Math.min(1.3, beiralDe(c) + 0.25),
      y1 = o.tDe(a) + 0.5,
      y0 = y1 - 0.42 * fora;
    for (const [ax, ay] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const gx = cx * 2 + ax,
        gy = cy * 2 + ay;
      for (const [dx, dy, A, B] of [
        [0, -1, [0, 0], [1, 0]],
        [1, 0, [1, 0], [1, 1]],
        [0, 1, [1, 1], [0, 1]],
        [-1, 0, [0, 1], [0, 0]],
      ] as [number, number, number[], number[]][]) {
        if (ha(gx + dx, gy + dy)) continue;
        const pt = ([u, v]: number[]) => {
            const X = gx + u,
              Y = gy + v,
              [sx, sy, n] = canto(X, Y);
            let d = 9;
            for (let s = -3; s <= 3; s++) {
              const q = dx ? [X, Y + s] : [X + s, Y];
              if (canto(q[0], q[1])[2] === 1) d = Math.min(d, Math.abs(s) * m);
            }
            return {
              i: [X * m + sx * (PAREDE - 0.03), y1, Y * m + sy * (PAREDE - 0.03)] as V3,
              e: [X * m + sx * fora, y0 + ergue(fora, d), Y * m + sy * fora] as V3,
              q: n === 1 ? [sx, sy] : null,
            };
          },
          P = pt(A),
          R = pt(B);
        agua(o, [P.i, P.e, R.e], []);
        agua(o, [P.i, R.e, R.i], []);
        testeira(o, P.e, R.e, [dx, 0, dy]);
        if (P.q) {
          cume(o, P.e, P.i, 0.08);
          chifre(o, P.e, P.q[0], P.q[1], 0.24);
        }
      }
    }
  }
}

function regiao(
  o: Obra,
  reg: Set<string>,
  c: Cobertura,
  an: Andar,
  alto: (k: string) => boolean,
  ocupado: (k: string) => boolean,
  furos: Ponto[][],
  hCima: number,
) {
  // tudo em meios quadrados: cumeeiras e quinas sempre caem nessa malha
  const cs = [...reg].map(lerChave),
    x0 = Math.min(...cs.map((q) => q[0])),
    beiral = beiralDe(c),
    x1 = Math.max(...cs.map((q) => q[0])) + 1,
    y0 = Math.min(...cs.map((q) => q[1])),
    y1 = Math.max(...cs.map((q) => q[1])) + 1,
    m = Q / 2,
    cel = (gx: number, gy: number) => chave(gx >> 1, gy >> 1),
    meu = (gx: number, gy: number) => reg.has(cel(gx, gy)),
    guarda = new Map<string, boolean>();
  /** Quadradinho sob o telhado, ou sob a parte mais alta do prédio, onde ele se encosta. */
  const cheio = (gx: number, gy: number) => {
    const k = cel(gx, gy);
    let r = guarda.get(k);
    if (r === undefined) guarda.set(k, (r = reg.has(k) || alto(k)));
    return r;
  };
  // encostado em um andar mais alto, o telhado deita o quanto for preciso para não tapar as janelas dele
  const encosta = cs.some(([x, y]) =>
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([a, b]) => alto(chave(x + a, y + b))),
  );
  let tg = tangente(c),
    sobe = tg * PAREDE + GROSSO + 0.01;
  const limita = (d: number) => {
    if (encosta && d) {
      tg = Math.min(tg, (hCima * 0.3) / (d * m));
      sobe = tg * PAREDE + GROSSO + 0.01;
    }
  };
  if (c.forma === 'cone' && reg.size === (x1 - x0) * (y1 - y0)) {
    livre(
      o,
      [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ],
      an.celulas[cs[0].join()],
      c,
      furos,
    );
    return;
  }
  /** Para onde o beiral empurra um canto. Encostado em outro telhado ou em um terraço, não há beiral. */
  const sai = (gx: number, gy: number): [number, number] => {
    let sx = 0,
      sy = 0;
    for (const dx of [-1, 0])
      for (const dy of [-1, 0])
        if (!cheio(gx + dx, gy + dy)) {
          if (ocupado(cel(gx + dx, gy + dy))) return [0, 0];
          sx += dx ? -1 : 1;
          sy += dy ? -1 : 1;
        }
    return [Math.sign(sx), Math.sign(sy)];
  };
  const lados: [number, number, number, number][] = [
      [0, -1, 0, 1],
      [1, 0, 1, 2],
      [0, 1, 2, 3],
      [-1, 0, 3, 0],
    ],
    cantos = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
  if (c.forma !== 'duas') {
    const dist = new Map<string, number>(),
      id = (x: number, y: number) => x + ',' + y;
    let onda: [number, number][] = [];
    const R = Math.max(x1 - x0, y1 - y0) + 2,
      vis = new Set<string>();
    // distância até a borda, contada em quadrado: dá as quatro águas de qualquer planta feita na malha
    for (const [x, y] of cs)
      for (let a = 0; a <= 2; a++)
        for (let b = 0; b <= 2; b++) {
          const gx = x * 2 + a,
            gy = y * 2 + b;
          if (vis.has(id(gx, gy))) continue;
          vis.add(id(gx, gy));
        }
    const perto = (gx: number, gy: number) =>
      !(cheio(gx - 1, gy - 1) && cheio(gx, gy - 1) && cheio(gx - 1, gy) && cheio(gx, gy));
    const visto = new Set(vis);
    onda = [...vis].map((k) => k.split(',').map(Number) as [number, number]);
    for (let t = 0, borda = onda; t < R && borda.length; t++) {
      const n: [number, number][] = [];
      for (const [x, y] of borda)
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            const k = id(x + a, y + b);
            if (
              !visto.has(k) &&
              (cheio(x + a, y + b) ||
                cheio(x + a - 1, y + b - 1) ||
                cheio(x + a - 1, y + b) ||
                cheio(x + a, y + b - 1))
            ) {
              visto.add(k);
              n.push([x + a, y + b]);
            }
          }
      borda = n;
      onda.push(...n);
    }
    let frente = onda.filter(([x, y]) => perto(x, y));
    for (const [x, y] of frente) dist.set(id(x, y), 0);
    for (let d = 1; frente.length; d++) {
      const n: [number, number][] = [];
      for (const [x, y] of frente)
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            const k = id(x + a, y + b);
            if (visto.has(k) && !dist.has(k)) {
              dist.set(k, d);
              n.push([x + a, y + b]);
            }
          }
      frente = n;
    }
    const Dm = Math.max(1, ...[...vis].map((k) => dist.get(k) ?? 0));
    limita(Dm);
    const ori = orienta(c),
      sobeEm = (d: number, fora: number) =>
        ori ? tg * (m * Dm * curva(d / Dm) - PE * fora) : tg * (d * m - fora);
    const pontas = ori
        ? [...vis]
            .map((k) => k.split(',').map(Number))
            .filter(
              ([x, y]) =>
                !dist.get(id(x, y)) &&
                +cheio(x - 1, y - 1) + +cheio(x, y - 1) + +cheio(x - 1, y) + +cheio(x, y) === 1 &&
                sai(x, y).every(Boolean),
            )
        : [],
      D = (x: number, y: number) => dist.get(id(x, y)) ?? -1,
      fim = new Map<string, { q: V3; n: number; dx: number; dy: number }>();
    for (const [cx, cy] of cs)
      for (const [ax, ay] of cantos) {
        const gx = cx * 2 + ax,
          gy = cy * 2 + ay,
          ds = cantos.map(([a, b]) => dist.get(id(gx + a, gy + b)) ?? 0),
          v = cantos.map(([a, b], j): V3 => {
            const [sx, sy] = ds[j] ? [0, 0] : sai(gx + a, gy + b),
              fora = sx || sy ? beiral : 0;
            return [
              (gx + a) * m + sx * fora,
              o.t +
                sobe +
                sobeEm(ds[j], fora) +
                (fora && pontas.length
                  ? ergue(
                      beiral,
                      Math.min(...pontas.map(([x, y]) => Math.hypot(gx + a - x, gy + b - y) * m)),
                    )
                  : 0),
              (gy + b) * m + sy * fora,
            ];
          }),
          mi = Math.min(...ds);
        if (ori) {
          if (ds.filter((d) => d === mi).length === 3) {
            const j = ds.findIndex((d) => d !== mi),
              e = (j + 2) % 4;
            if (ds[j] > mi) {
              cume(o, v[e], v[j]);
              if (!mi) chifre(o, v[e], cantos[e][0] - cantos[j][0], cantos[e][1] - cantos[j][1]);
            }
          }
          for (const [dx, dy, a, b] of lados) {
            const d = ds[a],
              X = [gx + cantos[a][0], gy + cantos[a][1]],
              Y = [gx + cantos[b][0], gy + cantos[b][1]];
            if (
              !d ||
              ds[b] !== d ||
              [1, -1].some(
                (s) => D(X[0] + dx * s, X[1] + dy * s) >= d || D(Y[0] + dx * s, Y[1] + dy * s) >= d,
              )
            )
              continue;
            if (dx > 0 || dy > 0) cume(o, v[a], v[b], 0.13);
            for (const [q, w, ou] of [
              [X, v[a], Y],
              [Y, v[b], X],
            ] as [number[], V3, number[]][]) {
              const k = id(q[0], q[1]),
                f = fim.get(k) ?? { q: w, n: 0, dx: q[0] - ou[0], dy: q[1] - ou[1] };
              if (dx > 0 || dy > 0) f.n++;
              fim.set(k, f);
            }
          }
          ds.forEach((d, j) => {
            const x = gx + cantos[j][0],
              y = gy + cantos[j][1],
              k = id(x, y);
            if (
              d &&
              !fim.has(k) &&
              [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => (!a && !b) || D(x + a, y + b) < d))
            )
              fim.set(k, { q: v[j], n: 0, dx: 0, dy: 0 });
          });
        }
        if (ds[0] + ds[2] === ds[1] + ds[3]) {
          agua(o, [v[0], v[1], v[2]], furos);
          agua(o, [v[0], v[2], v[3]], furos);
        } else {
          const e = ds[0] + ds[2] === 2 * mi + 1 ? 0 : 1;
          agua(o, [v[e], v[e + 1], v[(e + 2) % 4]], furos);
          agua(o, [v[e], v[(e + 2) % 4], v[(e + 3) % 4]], furos);
        }
        for (const [dx, dy, a, b] of lados)
          if (!cheio(gx + dx, gy + dy)) testeira(o, v[a], v[b], [dx, 0, dy]);
      }
    for (const f of fim.values())
      if (!f.n) remate(o, f.q);
      else if (f.n === 1) chifre(o, f.q, f.dx, f.dy, 0.34);
    return;
  }
  // duas águas: a cumeeira corre pelo lado comprido, e cada fileira sobe até o próprio meio
  const emX = x1 - x0 >= y1 - y0 !== !!c.cruza,
    corre = new Map<string, [number, number]>();
  const trecho = (gx: number, gy: number): [number, number] => {
    const k = gx + ',' + gy,
      j = corre.get(k);
    if (j) return j;
    let a = emX ? gy : gx,
      b = a + 1;
    const ok = (s: number) => (emX ? cheio(gx, s) : cheio(s, gy));
    while (ok(a - 1)) a--;
    while (ok(b)) b++;
    corre.set(k, [a, b]);
    return [a, b];
  };
  if (encosta)
    limita(
      Math.max(
        ...cs.flatMap(([cx, cy]) =>
          cantos.map(([ax, ay]) => {
            const gx = cx * 2 + ax,
              gy = cy * 2 + ay,
              [a, b] = trecho(gx, gy),
              w = emX ? gy : gx;
            return Math.max(Math.min(w - a, b - w), Math.min(w + 1 - a, b - w - 1));
          }),
        ),
      ),
    );
  for (const [cx, cy] of cs)
    for (const [ax, ay] of cantos) {
      const gx = cx * 2 + ax,
        gy = cy * 2 + ay,
        [a, b] = trecho(gx, gy),
        alt = (w: number, [s, e]: [number, number]) => tg * Math.min(w - s * m, e * m - w),
        v = cantos.map(([u, w]): V3 => {
          const [sx, sy] = sai(gx + u, gy + w),
            X = (gx + u) * m + sx * beiral,
            Z = (gy + w) * m + sy * beiral;
          return [X, o.t + sobe + alt(emX ? Z : X, [a, b]), Z];
        });
      agua(o, [v[0], v[1], v[2]], furos);
      agua(o, [v[0], v[2], v[3]], furos);
      for (const [dx, dy, j, k] of lados) {
        const nx = gx + dx,
          ny = gy + dy,
          fora = !cheio(nx, ny);
        if (fora) testeira(o, v[j], v[k], [dx, 0, dy]);
        if (emX ? dy : dx) continue;
        // oitão: a parede que fecha a ponta do telhado
        const ponta = (q: number): Ponto => {
            const [u, w] = cantos[q],
              s = emX ? gy + w : gx + u,
              d = s === a ? -PAREDE : s === b ? PAREDE : 0;
            return {
              x: (gx + u) * m + (emX ? dx * PAREDE * +fora : d),
              y: (gy + w) * m + (emX ? d : dy * PAREDE * +fora),
            };
          },
          P = ponta(j),
          R = ponta(k),
          W = (t: Ponto) => (emX ? t.y : t.x),
          parede = o.parede(an.celulas[chave(cx, cy)]);
        const teto = (t: Ponto) => o.t + sobe + alt(W(t), [a, b]) - GROSSO + 0.02;
        if (fora)
          face(
            parede,
            [
              [P.x, o.t - 0.02, P.y],
              [R.x, o.t - 0.02, R.y],
              [R.x, teto(R), R.y],
              [P.x, teto(P), P.y],
            ],
            [dx, 0, dy],
            o.luz * 0.95,
          );
        else if (meu(nx, ny)) {
          const t2 = trecho(nx, ny),
            baixo = (t: Ponto) => o.t + sobe + alt(W(t), t2) - GROSSO;
          if (baixo(P) < teto(P) - 0.05 || baixo(R) < teto(R) - 0.05)
            face(
              parede,
              [
                [P.x, Math.min(baixo(P), teto(P)), P.y],
                [R.x, Math.min(baixo(R), teto(R)), R.y],
                [R.x, teto(R), R.y],
                [P.x, teto(P), P.y],
              ],
              [dx, 0, dy],
              o.luz * 0.95,
            );
        }
      }
    }
}
function centro(p: Ponto[]): Ponto {
  let a = 0,
    x = 0,
    y = 0;
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length],
      c = q.x * r.y - r.x * q.y;
    a += c;
    x += (q.x + r.x) * c;
    y += (q.y + r.y) * c;
  });
  return Math.abs(a) < 1e-9 ? p[0] : { x: x / (3 * a), y: y / (3 * a) };
}
/** Contorno afastado `d` quadrados para fora. */
function afasta(p: Ponto[], d: number): Ponto[] {
  const s = Math.sign(
    p.reduce((a, q, i) => {
      const r = p[(i + 1) % p.length];
      return a + q.x * r.y - r.x * q.y;
    }, 0),
  );
  return p.map((q, i) => {
    const a = p[(i + p.length - 1) % p.length],
      b = p[(i + 1) % p.length],
      n = (u: Ponto, v: Ponto) => {
        const l = Math.hypot(v.x - u.x, v.y - u.y) || 1;
        return [((v.y - u.y) / l) * s, (-(v.x - u.x) / l) * s];
      },
      [ax, ay] = n(a, q),
      [bx, by] = n(q, b),
      k = Math.max(0.35, 1 + ax * bx + ay * by);
    return { x: q.x + ((ax + bx) / k) * d, y: q.y + ((ay + by) / k) * d };
  });
}
const area = (p: Ponto[]) =>
  p.reduce((a, q, i) => {
    const r = p[(i + 1) % p.length];
    return a + q.x * r.y - r.x * q.y;
  }, 0);
/** Tem canto para dentro? Dobras de poucos graus não contam. */
export const reentra = (p: Ponto[]) => {
  const s = Math.sign(area(p));
  return p.some((b, i) => {
    const a = p[(i + p.length - 1) % p.length],
      c = p[(i + 1) % p.length],
      ux = b.x - a.x,
      uy = b.y - a.y,
      vx = c.x - b.x,
      vy = c.y - b.y,
      k = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    return k > 1e-9 && ((ux * vy - uy * vx) * s) / k < -0.05;
  });
};
const planos = new WeakMap<Ponto[], { beiral: number; as: { v: Ponto[]; d: number[] }[] }>();
/** Uma água por lado de um contorno com reentrâncias, todas com a mesma inclinação. Devolve pedaços convexos com a distância de cada ponto até o beiral do seu lado: a altura é proporcional a ela. */
export function aguas(contorno: Ponto[]): { v: Ponto[]; d: number[] }[] {
  let p = contorno.filter((q, i) => {
    const r = contorno[(i + 1) % contorno.length];
    return Math.hypot(q.x - r.x, q.y - r.y) > 1e-5;
  });
  if (area(p) < 0) p = [...p].reverse();
  const n = p.length,
    L = p.map((a, i) => {
      const b = p[(i + 1) % n],
        l = Math.hypot(b.x - a.x, b.y - a.y);
      return { a, b, l, tx: (b.x - a.x) / l, ty: (b.y - a.y) / l };
    }),
    dist = (i: number, q: Ponto) => (q.y - L[i].a.y) * L[i].tx - (q.x - L[i].a.x) * L[i].ty,
    dentro = L.map((u, i) => {
      const v = L[(i + 1) % n];
      return u.tx * v.ty - u.ty * v.tx < -1e-6;
    });
  const tapado = (i: number, q: Ponto) => {
    const e = L[i],
      t = Math.max(0, Math.min(e.l, (q.x - e.a.x) * e.tx + (q.y - e.a.y) * e.ty)),
      fx = e.a.x + e.tx * t,
      fy = e.a.y + e.ty * t,
      dx = fx - q.x,
      dy = fy - q.y;
    return L.some((k, j) => {
      if (j === i || j === (i + 1) % n || j === (i + n - 1) % n) return false;
      const D = dx * k.ty - dy * k.tx;
      if (Math.abs(D) < 1e-12) return false;
      const x = k.a.x - q.x,
        y = k.a.y - q.y,
        s = (x * k.ty - y * k.tx) / D,
        u = (x * dy - y * dx) / D;
      return s > 1e-6 && s < 1 - 1e-6 && u > 0 && u < k.l;
    });
  };
  /** De que lado é a água que passa pelo ponto: o beiral mais próximo. Em um canto para dentro, a divisa é a bissetriz. */
  const dono = (q: Ponto) => {
    const o = L.map((_, i) => i)
      .map((i) => [dist(i, q), i])
      .filter(([d]) => d > -1e-6)
      .sort((a, b) => a[0] - b[0]);
    for (const [d, i] of o)
      if (
        !(dentro[i] && dist((i + 1) % n, q) > d + 1e-7) &&
        !(dentro[(i + n - 1) % n] && dist((i + n - 1) % n, q) > d + 1e-7) &&
        !tapado(i, q)
      )
        return i;
    return o[0]?.[1] ?? 0;
  };
  const r: { v: Ponto[]; d: number[] }[] = [],
    meio = (v: Ponto[]): Ponto => ({
      x: v.reduce((s, q) => s + q.x, 0) / v.length,
      y: v.reduce((s, q) => s + q.y, 0) / v.length,
    }),
    donos = (v: Ponto[]) => {
      const m = meio(v);
      return new Set([
        dono(m),
        ...v.map((q) => dono({ x: q.x + (m.x - q.x) * 0.02, y: q.y + (m.y - q.y) * 0.02 })),
      ]);
    },
    poe = (v: Ponto[], i: number) => r.push({ v, d: v.map((q) => Math.max(0, dist(i, q))) });
  /** Parte ao longo da linha em que as duas águas se encontram. */
  const encontro = (v: Ponto[], i: number, j: number): Ponto[][] => {
    const nx = -L[i].ty + L[j].ty,
      ny = L[i].tx - L[j].tx,
      k = nx * nx + ny * ny;
    if (k < 1e-9) return [v];
    const c = dist(i, { x: 0, y: 0 }) - dist(j, { x: 0, y: 0 }),
      a = { x: (-nx * c) / k, y: (-ny * c) / k },
      b = { x: a.x - ny, y: a.y + nx };
    return [corta(v, a, b, 1), corta(v, a, b, -1)].filter(
      (q) => q.length > 2 && Math.abs(area(q)) > 1e-7,
    );
  };
  const parte = (v: Ponto[], nivel: number) => {
    const ds = [...donos(v)];
    if (ds.length === 1) {
      poe(v, ds[0]);
      return;
    }
    let ps = [v];
    if (ds.length < 5)
      for (let i = 0; i < ds.length; i++)
        for (let j = 0; j < i; j++) ps = ps.flatMap((q) => encontro(q, ds[i], ds[j]));
    if (nivel >= 7 || (ds.length < 5 && ps.every((q) => donos(q).size === 1))) {
      for (const q of ps) poe(q, dono(meio(q)));
      return;
    }
    const xs = v.map((q) => q.x),
      ys = v.map((q) => q.y),
      w = Math.max(...xs) - Math.min(...xs),
      h = Math.max(...ys) - Math.min(...ys),
      a =
        w > h
          ? { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: 0 }
          : { x: 0, y: (Math.max(...ys) + Math.min(...ys)) / 2 },
      b = w > h ? { x: a.x, y: 1 } : { x: 1, y: a.y };
    for (const s of [1, -1]) {
      const q = corta(v, a, b, s);
      if (grande(q)) parte(q, nivel + 1);
    }
  };
  for (const t of ShapeUtils.triangulateShape(
    p.map((q) => new Vector2(q.x, q.y)),
    [],
  ))
    parte(
      t.map((k) => p[k]),
      0,
    );
  return r;
}
/** Telhado sobre contorno livre: pontudo no meio, de duas águas ou, com reentrâncias, uma água por lado. */
function livre(o: Obra, p: Ponto[], amb: string, c: Cobertura, furos: Ponto[][]) {
  const tg = tangente(c),
    beiral = beiralDe(c),
    g = centro(p),
    sobe = tg * PAREDE + GROSSO + 0.01,
    fora = afasta(p, beiral / Q),
    par = afasta(p, PAREDE / Q),
    n = p.length,
    sentido = Math.sign(area(p)) || 1,
    normal = (a: Ponto, b: Ponto): V3 => {
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return [((b.y - a.y) / l) * sentido, 0, (-(b.x - a.x) / l) * sentido];
    };
  if (orienta(c) && !reentra(p)) {
    // de baixo para cima em faixas, cada uma mais íngreme; em poucos lados, os cantos se erguem
    const r =
        Math.min(
          ...p.map((a, i) => {
            const b = p[(i + 1) % n],
              l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            return Math.abs((b.x - a.x) * (g.y - a.y) - (b.y - a.y) * (g.x - a.x)) / l;
          }),
        ) * Q,
      pe = o.t + sobe - PE * tg * beiral,
      alto = tg * r + PE * tg * beiral,
      quina = n <= 12,
      S = quina ? 4 : 1,
      F = 6,
      borda = fora.flatMap((a, i) => {
        const b = fora[(i + 1) % n],
          l = Math.hypot(b.x - a.x, b.y - a.y) * Q;
        return Array.from({ length: S }, (_, k) => ({
          x: a.x + ((b.x - a.x) * k) / S,
          y: a.y + ((b.y - a.y) * k) / S,
          e: quina ? ergue(beiral, (Math.min(k, S - k) / S) * l) : 0,
        }));
      }),
      N = borda.length,
      em = (i: number, t: number): V3 => {
        const q = borda[(i + N) % N];
        return [
          (q.x + (g.x - q.x) * t) * Q,
          pe + alto * curva(t) + q.e * (1 - t) ** 4,
          (q.y + (g.y - q.y) * t) * Q,
        ];
      };
    for (let i = 0; i < N; i++) {
      for (let f = 0; f < F; f++) {
        const a = em(i, f / F),
          b = em(i + 1, f / F),
          c2 = em(i + 1, (f + 1) / F),
          d = em(i, (f + 1) / F);
        agua(o, [a, b, c2], furos);
        if (f < F - 1) agua(o, [a, c2, d], furos);
        if (quina && i % S === 0) cume(o, a, d);
      }
      const a = em(i, 0),
        b = em(i + 1, 0);
      testeira(o, a, b, normal({ x: a[0], y: a[2] }, { x: b[0], y: b[2] }));
      if (quina && i % S === 0) chifre(o, a, a[0] - g.x * Q, a[2] - g.y * Q);
    }
    remate(o, em(0, 1));
    return;
  }
  if (c.forma !== 'duas' && reentra(p)) {
    let q = planos.get(p);
    if (q?.beiral !== beiral) planos.set(p, (q = { beiral, as: aguas(fora) }));
    const { as } = q;
    const pe = o.t + sobe - tg * beiral;
    for (const { v, d } of as)
      agua(
        o,
        v.map((q, i) => [q.x * Q, pe + tg * d[i] * Q, q.y * Q] as V3),
        furos,
      );
    fora.forEach((a, i) => {
      const b = fora[(i + 1) % n];
      testeira(o, [a.x * Q, pe, a.y * Q], [b.x * Q, pe, b.y * Q], normal(a, b));
    });
    return;
  }
  if (c.forma !== 'duas') {
    // raio até o lado mais próximo; os outros lados ficam um pouco menos inclinados, como em uma pirâmide
    const r =
        Math.min(
          ...p.map((a, i) => {
            const b = p[(i + 1) % n],
              l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            return Math.abs((b.x - a.x) * (g.y - a.y) - (b.y - a.y) * (g.x - a.x)) / l;
          }),
        ) * Q,
      pe = o.t + sobe - tg * beiral,
      topo: V3 = [g.x * Q, o.t + sobe + tg * r, g.y * Q];
    fora.forEach((a, i) => {
      const b = fora[(i + 1) % n],
        A: V3 = [a.x * Q, pe, a.y * Q],
        B: V3 = [b.x * Q, pe, b.y * Q];
      agua(o, [A, B, topo], furos);
      testeira(o, A, B, normal(a, b));
    });
    return;
  }
  const xs = p.map((q) => q.x),
    ys = p.map((q) => q.y),
    w = Math.max(...xs) - Math.min(...xs),
    h = Math.max(...ys) - Math.min(...ys),
    emX = w >= h !== !!c.cruza,
    e = emX ? 'y' : 'x',
    mi = Math.min(...(emX ? ys : xs)),
    ma = Math.max(...(emX ? ys : xs)),
    meio = (mi + ma) / 2,
    alt = (q: Ponto) => o.t + sobe + tg * ((ma - mi) / 2 - Math.abs(q[e] - meio)) * Q;
  const parte = (v: Ponto[]) =>
      v.flatMap((a, i) => {
        const b = v[(i + 1) % v.length];
        if ((a[e] - meio) * (b[e] - meio) >= -1e-9) return [a];
        const t = (meio - a[e]) / (b[e] - a[e]);
        return [a, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }];
      }),
    F = parte(fora),
    W = parte(par);
  for (const s of [-1, 1]) {
    const v = F.filter((q) => (q[e] - meio) * s >= -1e-6);
    if (v.length > 2)
      for (const t of ShapeUtils.triangulateShape(
        v.map((q) => new Vector2(q.x, q.y)),
        [],
      ))
        agua(
          o,
          t.map((k) => [v[k].x * Q, alt(v[k]), v[k].y * Q] as V3),
          furos,
        );
  }
  F.forEach((a, i) => {
    const b = F[(i + 1) % F.length];
    testeira(o, [a.x * Q, alt(a), a.y * Q], [b.x * Q, alt(b), b.y * Q], normal(a, b));
  });
  W.forEach((a, i) => {
    const b = W[(i + 1) % W.length],
      y = (q: Ponto) => Math.max(o.t - 0.02, alt(q) - GROSSO + 0.02);
    face(
      o.parede(amb),
      [
        [a.x * Q, o.t - 0.02, a.y * Q],
        [b.x * Q, o.t - 0.02, b.y * Q],
        [b.x * Q, y(b), b.y * Q],
        [a.x * Q, y(a), a.y * Q],
      ],
      normal(a, b),
      o.luz * 0.95,
    );
  });
}
