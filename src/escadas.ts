/** Escadas: do caminho traçado aos degraus. Só contas: quem desenha é `geometria.ts`. Alturas em metros acima do piso do andar. */
import { casaDaEscada, casas, parte } from './casas';
import { obras } from './relevo';
import { trechos } from './paredes';
import {
  ambienteEm,
  chave,
  dentro,
  limpo,
  nivelEm,
  QUADRADO as Q,
  type Andar,
  type Escada,
  type Modelo,
  type Ponto,
  type Projeto,
} from './modelo';

export interface Degrau {
  pol: Ponto[];
  de: number;
  ate: number;
  /** faixa da beirada de quem sobe */ beira?: Ponto[];
}
export interface Lance {
  degraus: Degrau[];
  base: number;
  topo: number;
  /** Chega ao andar de cima? Então abre o piso dele. */
  chega: boolean;
  /** Comprimento do caminho, em metros, e tamanho de cada degrau. */
  comprimento: number;
  pisada: number;
  espelho: number;
  /** Linhas do corrimão, com a altura do degrau em cada ponto. */
  trilhos: { x: number; y: number; h: number }[][];
  /** Beirada onde o último degrau termina. */
  fim?: [Ponto, Ponto];
}
/** `r`: raio da curva, positivo quando o centro fica do lado direito de quem desce (o lado de `d` negativo em `lado`). */
interface Pos {
  x: number;
  y: number;
  dx: number;
  dy: number;
  r?: number;
}
interface Peca {
  l: number;
  em: (s: number) => Pos;
}
type Trecho =
  | { pecas: Peca[]; l: number }
  | { quina: (w: number) => { pol: Ponto[]; esq: Ponto[]; dir: Ponto[] } };
const LARGO = 1.5; // raio, em quadrados, das curvas abertas

const dist = (a: Ponto, b: Ponto) => Math.hypot(b.x - a.x, b.y - a.y);
export const limpaCaminho = (p: Ponto[]) => p.filter((q, i) => !i || dist(q, p[i - 1]) > 0.05);
/** Divide o caminho em trechos de degraus e, com patamares, nas quinas planas entre eles. */
function trajeto(e: Escada, pts: Ponto[]): Trecho[] {
  const r: Trecho[] = [];
  let pecas: Peca[] = [],
    de = pts[0];
  const w = e.largura;
  const reta = (a: Ponto, b: Ponto) => {
      const l = dist(a, b);
      if (l > 1e-4) {
        const dx = (b.x - a.x) / l,
          dy = (b.y - a.y) / l;
        pecas.push({ l, em: (s) => ({ x: a.x + dx * s, y: a.y + dy * s, dx, dy }) });
      }
    },
    fecha = () => {
      if (pecas.length) r.push({ pecas, l: pecas.reduce((s, p) => s + p.l, 0) });
      pecas = [];
    };
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1],
      p = pts[i],
      b = pts[i + 1],
      la = dist(a, p),
      lb = dist(p, b),
      d1 = { x: (p.x - a.x) / la, y: (p.y - a.y) / la },
      d2 = { x: (b.x - p.x) / lb, y: (b.y - p.y) / lb },
      v = d1.x * d2.y - d1.y * d2.x,
      giro = Math.atan2(v, d1.x * d2.x + d1.y * d2.y),
      g = Math.abs(giro);
    if (g < 0.02) continue;
    const t = Math.tan(Math.min(g, 2.6) / 2),
      raio =
        e.cantos === 'curva'
          ? Math.max(LARGO, w / 2 + 0.02)
          : w / 2 + (e.cantos === 'patamar' ? 0 : 0.02),
      c = Math.min(raio * t, la / 2 - (i > 1 ? 0 : 1e-3), lb / 2 - (i < pts.length - 2 ? 0 : 1e-3)),
      k = c / t,
      s = Math.sign(v),
      p1 = { x: p.x - d1.x * c, y: p.y - d1.y * c },
      p2 = { x: p.x + d2.x * c, y: p.y + d2.y * c };
    reta(de, p1);
    de = p2;
    if (e.cantos === 'patamar' && g < 1.9 && c > (w / 2) * t - 1e-6) {
      fecha();
      r.push({
        quina: (l) => {
          const n1 = { x: (-d1.y * s * l) / 2, y: (d1.x * s * l) / 2 },
            n2 = { x: (-d2.y * s * l) / 2, y: (d2.x * s * l) / 2 },
            den = p1,
            f1 = { x: den.x + n1.x, y: den.y + n1.y },
            g1 = { x: p2.x + n2.x, y: p2.y + n2.y },
            f2 = { x: p1.x - n1.x, y: p1.y - n1.y },
            g2 = { x: p2.x - n2.x, y: p2.y - n2.y },
            m = (l / 2) * t,
            fora = { x: p.x - n1.x + d1.x * m, y: p.y - n1.y + d1.y * m },
            dentroL = dist(f1, g1) < 0.02 ? [f1] : [f1, g1],
            foraL = [f2, fora, g2];
          return {
            pol: [...foraL, ...[...dentroL].reverse()],
            esq: s < 0 ? dentroL : foraL,
            dir: s < 0 ? foraL : dentroL,
          };
        },
      });
    } else {
      const cx = p1.x - d1.y * s * k,
        cy = p1.y + d1.x * s * k,
        a0 = Math.atan2(p1.y - cy, p1.x - cx),
        da = Math.min(g, 2.6) * s;
      pecas.push({
        l: Math.max(1e-4, k * Math.abs(da)),
        em: (q) => {
          const u = a0 + (s * q) / k;
          return {
            x: cx + k * Math.cos(u),
            y: cy + k * Math.sin(u),
            dx: -Math.sin(u) * s,
            dy: Math.cos(u) * s,
            r: s * k,
          };
        },
      });
    }
  }
  reta(de, pts[pts.length - 1]);
  fecha();
  return r;
}
const ao = (t: { pecas: Peca[]; l: number }, s: number): Pos => {
  for (const p of t.pecas) {
    if (s <= p.l + 1e-9) return p.em(Math.min(s, p.l));
    s -= p.l;
  }
  const u = t.pecas[t.pecas.length - 1];
  return u.em(u.l);
};
/** De onde a escada sai e até onde sobe. Traçada morro abaixo, ela é lida ao contrário. */
function alturas(e: Escada, an: Andar): { base: number; topo: number; pts: Ponto[] } {
  const p = limpaCaminho(e.pontos),
    n = p.length,
    teto = (b: number) => (an.casa?.fora ? b + an.altura : an.altura),
    sai = (a: Ponto, b: Ponto, d: number): Ponto => {
      const l = dist(a, b) || 1;
      return { x: a.x + ((b.x - a.x) / l) * d, y: a.y + ((b.y - a.y) / l) * d };
    };
  if (e.caracol || n < 2) {
    const base = p[0] ? nivelEm(an, p[0].x, p[0].y) : 0;
    return { base, topo: typeof e.ate === 'number' ? base + e.ate : teto(base), pts: p };
  }
  const base = nivelEm(an, ...xy(sai(p[0], p[1], 0.05))),
    pe = nivelEm(an, ...xy(sai(p[0], p[1], -0.1))),
    fim = nivelEm(an, ...xy(sai(p[n - 1], p[n - 2], -0.1)));
  if (typeof e.ate === 'number') return { base, topo: base + e.ate, pts: p };
  if (e.ate !== 'andar') {
    if (fim > base + 0.01) return { base, topo: fim, pts: p };
    if (pe > base + 0.01) return { base, topo: pe, pts: [...p].reverse() };
  }
  return { base, topo: teto(base), pts: p };
}
const entre = (a: Ponto, b: Ponto): Ponto => ({
  x: a.x + (b.x - a.x) * 0.16,
  y: a.y + (b.y - a.y) * 0.16,
});
const xy = (p: Ponto): [number, number] => [p.x, p.y];
const guarda = new WeakMap<Escada, { an: Andar; l: Lance }>();
const noMapa = new WeakMap<Escada, { an: Andar; l: Lance }>();
/** Degraus da escada. No andar inteiro, as alturas já contam o nível da casa; em uma parte, saem do piso dela. */
export function lance(e: Escada, an: Andar): Lance {
  const o = obras(an);
  if (!o) return daParte(e, an);
  const j = noMapa.get(e);
  if (j?.an === an) return j.l;
  const n = casaDaEscada(o, e),
    y = o.casas[n]?.y ?? 0,
    u = daParte(e, parte(an, n, o)),
    l: Lance = {
      ...u,
      base: u.base + y,
      topo: u.topo + y,
      degraus: u.degraus.map((d) => ({ ...d, de: d.de + y, ate: d.ate + y })),
      trilhos: u.trilhos.map((t) => t.map((q) => ({ ...q, h: q.h + y }))),
    };
  noMapa.set(e, { an, l });
  return l;
}
function daParte(e: Escada, an: Andar): Lance {
  const j = guarda.get(e);
  if (j?.an === an) return j.l;
  const l = fazer(e, an);
  guarda.set(e, { an, l });
  return l;
}
function fazer(e: Escada, an: Andar): Lance {
  const { base, topo, pts } = alturas(e, an),
    R = Math.max(0.05, topo - base),
    r: Lance = {
      degraus: [],
      base,
      topo,
      chega: !an.casa?.fora && topo >= an.altura - 0.01,
      comprimento: 0,
      pisada: 0,
      espelho: 0,
      trilhos: [],
    };
  if (pts.length < 2) return r;
  if (e.caracol) {
    const [c, i] = pts,
      fora = Math.max(0.4, dist(c, i)),
      n = Math.max(2, Math.round(R / 0.2)),
      passo = Math.min(0.27 / (fora * 0.6 * Q), Math.PI / 5),
      a0 = Math.atan2(i.y - c.y, i.x - c.x),
      s = e.caracol,
      P = (k: number, a: number): Ponto => ({ x: c.x + k * Math.cos(a), y: c.y + k * Math.sin(a) }),
      t: Lance['trilhos'][0] = [];
    for (let j = 0; j < n; j++) {
      const a = a0 + s * passo * j,
        b = a + s * passo * 1.02,
        h = base + (R * (j + 1)) / n;
      r.degraus.push({
        pol: [P(0.05, a), P(fora, a), P(fora, (a + b) / 2), P(fora, b), P(0.05, b)],
        de: h - 0.08,
        ate: h,
        beira: [P(0.05, a), P(fora, a), P(fora, a + (b - a) * 0.16), P(0.05, a + (b - a) * 0.16)],
      });
      t.push({ ...P(fora - 0.04, (a + b) / 2), h });
    }
    const z = a0 + s * passo * (n - 1) + s * passo * 1.02;
    return {
      ...r,
      fim: [P(0.05, z), P(fora, z)],
      comprimento: n * passo * fora * 0.6 * Q,
      pisada: passo * fora * 0.6 * Q,
      espelho: R / n,
      trilhos: [t],
    };
  }
  const ts = trajeto(e, pts),
    L = ts.reduce((s, t) => s + ('l' in t ? t.l : 0), 0),
    min = Math.max(1, Math.ceil(R / 0.25 - 1e-6)),
    total = Math.min(
      Math.max(min, Math.floor(R / 0.15)),
      Math.max(min, Math.round((L * Q) / 0.27)),
    ),
    q = ts.map((t) => ('l' in t ? Math.max(1, Math.round((total * t.l) / L)) : 0)),
    N = q.reduce((s, v) => s + v, 0),
    esq: Lance['trilhos'][0] = [],
    dir: Lance['trilhos'][0] = [],
    dentroW = Math.max(0.1, e.largura - 0.08),
    G = R / N,
    de = (h: number, g: number) => (e.fechada || R <= 1 ? base : Math.max(base, h - g));
  let j = 0,
    fim: Lance['fim'];
  ts.forEach((t, i) => {
    if ('quina' in t) {
      const h = base + (R * j) / N,
        k = t.quina(dentroW);
      r.degraus.push({ pol: t.quina(e.largura).pol, de: de(h, 0.22), ate: h });
      esq.push(...k.esq.map((p) => ({ ...p, h })));
      dir.push(...k.dir.map((p) => ({ ...p, h })));
      return;
    }
    const lado = (s: number, d: number): Ponto => {
      const p = ao(t, s);
      if (p.r && d * p.r < 0)
        d = Math.sign(d) * Math.min(Math.abs(d), Math.max(0.01, Math.abs(p.r) - 0.02));
      return { x: p.x + p.dy * d, y: p.y - p.dx * d };
    };
    for (let k = 0; k < q[i]; k++) {
      const s0 = (t.l * k) / q[i],
        s1 = (t.l * (k + 1)) / q[i],
        h = base + (R * ++j) / N,
        w = e.largura / 2,
        pol = [lado(s0, w), lado(s1, w), lado(s1, -w), lado(s0, -w)];
      r.degraus.push({
        pol: pol.filter((p, m) => dist(p, pol[(m + 1) % 4]) > 1e-3),
        de: de(h, Math.max(0.2, G + 0.07)),
        ate: h,
        beira: [pol[0], entre(pol[0], pol[1]), entre(pol[3], pol[2]), pol[3]],
      });
      esq.push({ ...lado((s0 + s1) / 2, dentroW / 2), h });
      dir.push({ ...lado((s0 + s1) / 2, -dentroW / 2), h });
      fim = [pol[1], pol[2]];
    }
  });
  // onde o caminho passa por cima dele mesmo, o degrau vira laje, para não tapar quem passa embaixo
  r.degraus.forEach((d, i) => {
    const c = {
      x: d.pol.reduce((s, p) => s + p.x, 0) / d.pol.length,
      y: d.pol.reduce((s, p) => s + p.y, 0) / d.pol.length,
    };
    if (
      r.degraus
        .slice(0, Math.max(0, i - 3))
        .some((u) => d.ate - u.ate > 1.5 && dentro(u.pol, c.x, c.y))
    )
      d.de = Math.max(d.de, d.ate - 0.3);
  });
  return {
    ...r,
    fim,
    comprimento: L * Q,
    pisada: (L * Q) / N,
    espelho: R / N,
    trilhos: [esq, dir],
  };
}
/** Caminho que volta quase por cima dele mesmo: não há como fazer a curva. */
export const dobrada = (e: Escada) =>
  !e.caracol &&
  limpaCaminho(e.pontos).some((p, i, l) => {
    const a = l[i - 1],
      b = l[i + 1];
    return (
      !!a &&
      !!b &&
      ((p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y)) / dist(a, p) / dist(p, b) < -0.857
    );
  });
export const ingreme = (l: Lance) => l.pisada < 0.2;
/** Quadrados de caminho para uma subida confortável. */
export const precisa = (l: Lance) => Math.ceil((((l.topo - l.base) * 1.2) / Q) * 2) / 2;

// ---- recortes de polígonos convexos
const area2 = (p: Ponto[]) =>
  p.reduce((s, a, i) => {
    const b = p[(i + 1) % p.length];
    return s + a.x * b.y - b.x * a.y;
  }, 0);
export function corta(p: Ponto[], a: Ponto, b: Ponto, s: number): Ponto[] {
  const d = (q: Ponto) => {
      const v = ((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) * s;
      return Math.abs(v) < 1e-9 ? 0 : v;
    },
    r: Ponto[] = [];
  p.forEach((u, i) => {
    const v = p[(i + 1) % p.length],
      du = d(u),
      dv = d(v);
    if (du >= 0) r.push(u);
    if ((du > 0 && dv < 0) || (du < 0 && dv > 0)) {
      const t = du / (du - dv);
      r.push({ x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t });
    }
  });
  return r;
}
export const grande = (p: Ponto[]) => p.length > 2 && Math.abs(area2(p)) > 2e-4;
/** O que sobra de `pol` sem os recortes, em pedaços convexos. */
export function subtrai(pol: Ponto[], furos: Ponto[][]): Ponto[][] {
  let r = [pol];
  for (const f of furos) {
    const s = Math.sign(area2(f));
    r = r.flatMap((p) => {
      let resto = p;
      const fora: Ponto[][] = [];
      for (let i = 0; i < f.length && resto.length > 2; i++) {
        const a = f[i],
          b = f[(i + 1) % f.length];
        if (dist(a, b) < 1e-6) continue;
        const o = corta(resto, a, b, -s);
        if (grande(o)) fora.push(o);
        resto = corta(resto, a, b, s);
      }
      return grande(resto) ? fora : [p];
    });
  }
  return r;
}
const cobre = (pol: Ponto[], x: number, y: number) => {
  let p: Ponto[] = [
    { x, y },
    { x: x + 1, y },
    { x: x + 1, y: y + 1 },
    { x, y: y + 1 },
  ];
  const s = Math.sign(area2(pol));
  for (let i = 0; i < pol.length && p.length > 2; i++) {
    const a = pol[i],
      b = pol[(i + 1) % pol.length];
    if (dist(a, b) > 1e-6) p = corta(p, a, b, s);
  }
  return p.length > 2 ? Math.abs(area2(p)) / 2 : 0;
};
/** Quadrados que os polígonos ocupam de verdade (encostar não conta). */
export function celulasDe(ps: Ponto[][]): [number, number][] {
  const r = new Map<string, number>();
  for (const p of ps)
    for (
      let y = Math.floor(Math.min(...p.map((q) => q.y)));
      y < Math.max(...p.map((q) => q.y));
      y++
    )
      for (
        let x = Math.floor(Math.min(...p.map((q) => q.x)));
        x < Math.max(...p.map((q) => q.x));
        x++
      ) {
        const a = cobre(p, x, y);
        if (a) r.set(chave(x, y), (r.get(chave(x, y)) ?? 0) + a);
      }
  return [...r]
    .filter(([, a]) => a > 0.1)
    .map(([k]) => k.split(',').map(Number) as [number, number]);
}
export const celulasEscada = (e: Escada, an: Andar) =>
  celulasDe(lance(e, an).degraus.map((d) => d.pol));
export const naEscada = (e: Escada, an: Andar, p: Ponto) =>
  lance(e, an).degraus.some((d) => dentro(d.pol, p.x, p.y));
/** Tem onde apoiar? No térreo a escada pode ficar do lado de fora. */
export const cabe = (e: Escada, an: Andar, terreo: boolean) => {
  const c = celulasEscada(e, an);
  return (
    c.length > 0 && c.every(([x, y]) => terreo || ambienteEm(an, x + 0.5, y + 0.5) !== undefined)
  );
};
const RODA = Array.from({ length: 8 }, (_, i) => ({
  x: 0.17 * Math.cos((i * Math.PI) / 4 + 0.31),
  y: 0.17 * Math.sin((i * Math.PI) / 4 + 0.31),
}));
/** Parede no meio dos degraus? "aqui": neste andar; "acima": no andar de cima, onde quem sobe bateria nela. Encostar não conta, portas e vãos livres são passagem, e dá para passar por cima de uma parede baixa. */
export function atravessa(e: Escada, an: Andar, cima?: Andar): 'aqui' | 'acima' | undefined {
  const l = lance(e, an),
    bate = (a: Andar, ds: Degrau[]) => {
      if (!ds.length) return false;
      const xs = ds.flatMap((d) => d.pol.map((p) => p.x)),
        ys = ds.flatMap((d) => d.pol.map((p) => p.y)),
        x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        y0 = Math.min(...ys),
        y1 = Math.max(...ys);
      return trechos(a).some((t) => {
        if (
          t.tipo === 'porta' ||
          Math.max(t.p.x, t.q.x) < x0 ||
          Math.min(t.p.x, t.q.x) > x1 ||
          Math.max(t.p.y, t.q.y) < y0 ||
          Math.min(t.p.y, t.q.y) > y1
        )
          return false;
        const us = t.tipo === 'baixa' ? ds.filter((d) => d.de - l.base < 1.1) : ds,
          dentroDela = (x: number, y: number) => us.some((d) => dentro(d.pol, x, y)),
          n = Math.max(1, Math.ceil(dist(t.p, t.q) / 0.06));
        for (let i = 0; i <= n; i++) {
          const x = t.p.x + ((t.q.x - t.p.x) * i) / n,
            y = t.p.y + ((t.q.y - t.p.y) * i) / n;
          if (RODA.every((r) => dentroDela(x + r.x, y + r.y))) return true;
        }
        return false;
      });
    };
  return bate(an, l.degraus)
    ? 'aqui'
    : cima &&
        l.chega &&
        bate(
          cima,
          l.degraus.filter((d) => d.ate > an.altura - 2.1),
        )
      ? 'acima'
      : undefined;
}
export const AVISO_PAREDE = {
  aqui: 'A escada atravessa uma parede.',
  acima: 'A escada sai embaixo de uma parede do andar de cima.',
};
export interface Vaos {
  /** quadrados inteiros sem piso */ furos: Ponto[][];
  cel: Set<string>;
  /** pedaços de piso entre o último degrau e a borda da abertura */ patamar: Ponto[][];
  /** bordas por onde se sai da escada */ saidas: Set<string>;
}
const quadro = (x: number, y: number): Ponto[] => [
  { x, y },
  { x: x + 1, y },
  { x: x + 1, y: y + 1 },
  { x, y: y + 1 },
];
/** Parte de `p` dentro de `f`, os dois convexos. */
export function comum(p: Ponto[], f: Ponto[]): Ponto[] {
  const s = Math.sign(area2(f));
  for (let i = 0; i < f.length && p.length > 2; i++) p = corta(p, f[i], f[(i + 1) % f.length], s);
  return grande(p) ? p : [];
}
/** Abertura no piso do andar `i`, sempre em quadrados inteiros: onde quem sobe do andar de baixo bateria a cabeça. */
export function vaos(p: Projeto, i: number): Vaos {
  const an = p.andares[i - 1],
    r: Vaos = { furos: [], cel: new Set(), patamar: [], saidas: new Set() };
  if (!an || i >= p.andares.length) return r;
  const cs = an.casa ? null : casas(p);
  if (cs) {
    for (const c of cs) {
      const v = vaos(c.p, i);
      r.furos.push(...v.furos);
      r.patamar.push(...v.patamar);
      v.cel.forEach((k) => r.cel.add(k));
      v.saidas.forEach((k) => r.saidas.add(k));
    }
    return r;
  }
  const ls = an.escadas
      .map((e) => ({ e, l: lance(e, an) }))
      .filter((q) => q.l.chega)
      .map((q) => ({
        ...q,
        ds: q.l.degraus.filter((d) => d.ate > an.altura - 2.1).map((d) => d.pol),
      })),
    todos = ls.flatMap((q) => q.ds);
  for (const [x, y] of celulasDe(todos)) {
    r.cel.add(chave(x, y));
    r.furos.push(quadro(x, y));
  }
  for (const { e, l } of ls) {
    const u = l.degraus.at(-1);
    if (!l.fim || !u) continue;
    const [a, b] = l.fim,
      w = dist(a, b) || 1,
      tx = (b.x - a.x) / w,
      ty = (b.y - a.y) / w,
      m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      c = {
        x: u.pol.reduce((s, q) => s + q.x, 0) / u.pol.length,
        y: u.pol.reduce((s, q) => s + q.y, 0) / u.pol.length,
      },
      s = Math.sign((m.x - c.x) * -ty + (m.y - c.y) * tx) || 1,
      nx = -ty * s,
      ny = tx * s,
      k = e.caracol ? 0 : 0.5;
    const A = { x: a.x - tx * k, y: a.y - ty * k },
      B = { x: b.x + tx * 0.5, y: b.y + ty * 0.5 },
      pol = [
        A,
        B,
        { x: B.x + nx * 1.5, y: B.y + ny * 1.5 },
        { x: A.x + nx * 1.5, y: A.y + ny * 1.5 },
      ];
    for (const parte of subtrai(pol, todos))
      for (const f of r.furos) {
        const q = comum(parte, f);
        if (q.length) r.patamar.push(q);
      }
    for (const t of [-w / 2 + 0.15, 0, w / 2 - 0.15]) {
      let x = Math.floor(m.x + tx * t - nx * 0.02),
        y = Math.floor(m.y + ty * t - ny * 0.02);
      for (let d = 0; d < 3 && r.cel.has(chave(x, y)); d += 0.03) {
        const X = Math.floor(m.x + tx * t + nx * d),
          Y = Math.floor(m.y + ty * t + ny * d);
        if (X !== x && Y === y) r.saidas.add(`v,${Math.max(x, X)},${y}`);
        else if (Y !== y && X === x) r.saidas.add(`h,${x},${Math.max(y, Y)}`);
        x = X;
        y = Y;
      }
    }
  }
  return r;
}
/** Põe parede baixa em volta das aberturas do andar `i`, menos por onde se sai. Repetir desfaz. */
export function cercarVao(p: Projeto, i: number, m?: Modelo): Projeto {
  const an = p.andares[i],
    v = vaos(p, i),
    ks: string[] = [];
  for (const k of v.cel) {
    const [x, y] = k.split(',').map(Number),
      aqui = ambienteEm(an, x + 0.5, y + 0.5);
    if (aqui === undefined) continue;
    for (const [dx, dy, a] of [
      [0, -1, `h,${x},${y}`],
      [0, 1, `h,${x},${y + 1}`],
      [-1, 0, `v,${x},${y}`],
      [1, 0, `v,${x + 1},${y}`],
    ] as [number, number, string][])
      if (
        !v.cel.has(chave(x + dx, y + dy)) &&
        ambienteEm(an, x + dx + 0.5, y + dy + 0.5) === aqui &&
        !v.saidas.has(a)
      )
        ks.push(a);
  }
  if (!ks.length) return p;
  const pronto = ks.every((k) => an.arestas[k] === 'baixa'),
    arestas = { ...an.arestas },
    modelos = { ...an.modelos },
    n = limpo(m);
  for (const k of ks) {
    delete modelos[k];
    if (pronto) delete arestas[k];
    else {
      arestas[k] = 'baixa';
      if (n) modelos[k] = n;
    }
  }
  return { ...p, andares: p.andares.map((a, j) => (j === i ? { ...a, arestas, modelos } : a)) };
}
