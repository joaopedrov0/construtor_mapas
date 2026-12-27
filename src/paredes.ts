/** Paredes de um andar como trechos retos: as da malha e as livres, já recortadas umas pelas outras. */
import {
  ambienteEm,
  arestasDe,
  igual,
  limpo,
  nivelEm,
  portoes,
  type TipoAresta,
  type Abertura,
  type Andar,
  type Forma,
  type Modelo,
  type Ponto,
} from './modelo';

/** `a` é o ambiente do lado -n e `b` o do lado +n, com n = (-dy, dx) da direção p -> q. */
export interface Trecho {
  p: Ponto;
  q: Ponto;
  a?: string;
  b?: string;
  tipo: 'parede' | 'porta' | 'janela' | 'baixa';
  malha: boolean;
  modelo?: Modelo;
}
interface Lado {
  p: Ponto;
  q: Ponto;
  f: Forma;
  s: number;
  l: number;
}
const EPS = 1e-3;
export const lados = (f: Forma): Lado[] => {
  const r: Lado[] = [];
  let s = 0;
  const n = f.pontos.length - (f.fechada ? 0 : 1);
  for (let i = 0; i < n; i++) {
    const p = f.pontos[i],
      q = f.pontos[(i + 1) % f.pontos.length],
      l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l > 1e-6) r.push({ p, q, f, s, l });
    s += l;
  }
  return r;
};
const comprimento = (ls: Lado[]) => ls.reduce((s, l) => s + l.l, 0);
const em = (p: Ponto, q: Ponto, t: number): Ponto => ({
  x: p.x + (q.x - p.x) * t,
  y: p.y + (q.y - p.y) * t,
});
/** Parâmetro em p-q onde cruza r-s, se cruzar. */
function cruza(p: Ponto, q: Ponto, r: Ponto, s: Ponto): number | null {
  const ax = q.x - p.x,
    ay = q.y - p.y,
    bx = s.x - r.x,
    by = s.y - r.y,
    d = ax * by - ay * bx;
  if (Math.abs(d) < 1e-9) return null;
  const t = ((r.x - p.x) * by - (r.y - p.y) * bx) / d,
    u = ((r.x - p.x) * ay - (r.y - p.y) * ax) / d;
  return t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6 ? t : null;
}
export function projeta(p: Ponto, q: Ponto, m: Ponto) {
  const dx = q.x - p.x,
    dy = q.y - p.y,
    t = Math.max(0, Math.min(1, ((m.x - p.x) * dx + (m.y - p.y) * dy) / (dx * dx + dy * dy)));
  return { t, d: Math.hypot(p.x + dx * t - m.x, p.y + dy * t - m.y) };
}
/** Divide p-q nos cortes, lê o ambiente dos dois lados e junta pedaços iguais. */
function pedacos(
  an: Andar,
  p: Ponto,
  q: Ponto,
  cortes: number[],
  fica: (m: Ponto, a?: string, b?: string) => boolean,
) {
  const l = Math.hypot(q.x - p.x, q.y - p.y),
    nx = (-(q.y - p.y) / l) * EPS,
    ny = ((q.x - p.x) / l) * EPS,
    t = [0, ...cortes.sort((a, b) => a - b), 1],
    r: { t0: number; t1: number; a?: string; b?: string; na: number; nb: number }[] = [],
    niv = !!an.niveis || an.formas.some((f) => f.nivel);
  for (let i = 1; i < t.length; i++) {
    if (t[i] - t[i - 1] < 1e-6) continue;
    const m = em(p, q, (t[i] + t[i - 1]) / 2),
      a = ambienteEm(an, m.x - nx, m.y - ny),
      b = ambienteEm(an, m.x + nx, m.y + ny);
    if (!fica(m, a, b)) continue;
    const na = niv ? nivelEm(an, m.x - nx, m.y - ny) : 0,
      nb = niv ? nivelEm(an, m.x + nx, m.y + ny) : 0,
      u = r.at(-1);
    if (
      u &&
      Math.abs(u.t1 - t[i - 1]) < 1e-6 &&
      u.a === a &&
      u.b === b &&
      u.na === na &&
      u.nb === nb
    )
      u.t1 = t[i];
    else r.push({ t0: t[i - 1], t1: t[i], a, b, na, nb });
  }
  return r;
}
export function ponteiro(ls: Lado[], fechada: boolean, s: number): Ponto {
  const T = comprimento(ls);
  s = fechada ? ((s % T) + T) % T : Math.max(0, Math.min(T, s));
  const l = ls.find((k) => s <= k.s + k.l + 1e-9) ?? ls[ls.length - 1];
  return em(l.p, l.q, Math.min(1, (s - l.s) / l.l));
}

const niveisEm = (an: Andar, m: Ponto, nx: number, ny: number): [number, number] => [
  nivelEm(an, m.x - nx * EPS, m.y - ny * EPS),
  nivelEm(an, m.x + nx * EPS, m.y + ny * EPS),
];
/** Altura do piso de cada lado do trecho: [lado a, lado b]. */
export function niveis(an: Andar, t: Trecho): [number, number] {
  const l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y);
  return niveisEm(an, em(t.p, t.q, 0.499), -(t.q.y - t.p.y) / l, (t.q.x - t.p.x) / l);
}
export function trechos(an: Andar): Trecho[] {
  const r: Trecho[] = [],
    fechadas = an.formas.filter((f) => f.fechada && f.amb),
    todos = fechadas.map(lados),
    cx = fechadas.map((f) => {
      const x = f.pontos.map((p) => p.x),
        y = f.pontos.map((p) => p.y);
      return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
    });
  const todas = arestasDe(an),
    pares = new Map(
      [...portoes(todas)].filter(([a, b]) => {
        const [p, q] = [a, b].map((e) =>
          niveisEm(
            an,
            e.o === 'h' ? { x: e.x + 0.5, y: e.y } : { x: e.x, y: e.y + 0.5 },
            e.o === 'h' ? 0 : 1,
            e.o === 'h' ? 1 : 0,
          ),
        );
        return (p[0] === q[0] || !a.a) && (p[1] === q[1] || !a.b);
      }),
    ),
    segunda = new Set(pares.values()),
    longe = (e: { o: 'h' | 'v'; x: number; y: number }) =>
      !cx.some((c) => c[0] <= e.x + 1 && c[2] >= e.x && c[1] <= e.y + 1 && c[3] >= e.y);
  for (const e of todas) {
    const par = pares.get(e);
    if (par && longe(e) && longe(par)) {
      r.push({
        p: e.o === 'h' ? { x: e.x, y: e.y } : { x: e.x, y: e.y + 2 },
        q: e.o === 'h' ? { x: e.x + 2, y: e.y } : { x: e.x, y: e.y },
        a: e.a,
        b: e.b,
        tipo: e.tipo,
        malha: true,
        modelo: e.modelo,
      });
      continue;
    }
    if (segunda.has(e) && longe(e) && longe([...pares].find((q) => q[1] === e)![0])) continue;
    const h = e.o === 'h',
      p: Ponto = h ? { x: e.x, y: e.y } : { x: e.x, y: e.y + 1 },
      q: Ponto = h ? { x: e.x + 1, y: e.y } : { x: e.x, y: e.y },
      x0 = Math.min(p.x, q.x),
      y0 = Math.min(p.y, q.y),
      x1 = Math.max(p.x, q.x),
      y1 = Math.max(p.y, q.y);
    const perto = todos
      .filter((_, i) => cx[i][0] <= x1 && cx[i][2] >= x0 && cx[i][1] <= y1 && cx[i][3] >= y0)
      .flat();
    if (!perto.length) {
      r.push({ p, q, a: e.a, b: e.b, tipo: e.tipo, malha: true, modelo: e.modelo });
      continue;
    }
    const manual = e.a === e.b,
      ps = pedacos(
        an,
        p,
        q,
        perto.map((l) => cruza(p, q, l.p, l.q)).filter((t) => t !== null),
        (m, a, b) => (manual || a !== b) && !perto.some((l) => projeta(l.p, l.q, m).d < 1e-3),
      );
    for (const k of ps) {
      const cheio = k.t0 < 1e-6 && k.t1 > 1 - 1e-6;
      r.push({
        p: em(p, q, k.t0),
        q: em(p, q, k.t1),
        a: k.a,
        b: k.b,
        tipo: cheio || e.tipo === 'baixa' ? e.tipo : 'parede',
        malha: cheio,
        ...(cheio || e.tipo === 'baixa' ? { modelo: e.modelo } : {}),
      });
    }
  }
  an.formas.forEach((f, fi) => {
    const ls = lados(f),
      T = comprimento(ls),
      outras = fechadas
        .filter((g) => g !== f)
        .map(lados)
        .flat(),
      antes = an.formas
        .slice(0, fi)
        .filter((g) => g.fechada && g.amb)
        .map(lados)
        .flat();
    const furos = f.aberturas.flatMap((o) =>
        f.fechada ? [-T, 0, T].map((d) => ({ o, u: o.s + d })) : [{ o, u: o.s }],
      ),
      feitas = new Set<Abertura>();
    for (const l of ls) {
      const c: number[] = [],
        ex = l.q.x - l.p.x,
        ey = l.q.y - l.p.y;
      for (const [o, d] of [
        [l.p.x, ex],
        [l.p.y, ey],
      ])
        if (Math.abs(d) > 1e-9)
          for (let g = Math.ceil(Math.min(o, o + d)); g <= Math.max(o, o + d); g++) {
            const t = (g - o) / d;
            if (t > 1e-6 && t < 1 - 1e-6) c.push(t);
          }
      for (const k of outras) {
        const t = cruza(l.p, l.q, k.p, k.q);
        if (t !== null) c.push(t);
      }
      for (const k of pedacos(
        an,
        l.p,
        l.q,
        c,
        (m, a, b) => (!f.fechada || a !== b) && !antes.some((z) => projeta(z.p, z.q, m).d < 1e-3),
      )) {
        let livres: [number, number][] = [[l.s + k.t0 * l.l, l.s + k.t1 * l.l]];
        const [k0, k1] = livres[0];
        for (const { o, u } of furos) {
          if (u >= k0 - 1e-6 && u <= k1 + 1e-6 && !feitas.has(o)) {
            feitas.add(o);
            if (o.tipo !== 'aberto')
              r.push({
                p: ponteiro(ls, f.fechada, u - 0.5),
                q: ponteiro(ls, f.fechada, u + 0.5),
                a: k.a,
                b: k.b,
                tipo: o.tipo,
                malha: false,
                modelo: o.modelo,
              });
          }
          livres = livres.flatMap(([a, b]): [number, number][] =>
            u + 0.5 <= a || u - 0.5 >= b
              ? [[a, b]]
              : (
                  [
                    [a, u - 0.5],
                    [u + 0.5, b],
                  ] as [number, number][]
                ).filter(([x, y]) => y - x > 1e-4),
          );
        }
        for (const [a, b] of livres)
          r.push({
            p: em(l.p, l.q, (a - l.s) / l.l),
            q: em(l.p, l.q, (b - l.s) / l.l),
            a: k.a,
            b: k.b,
            tipo: f.baixa ? 'baixa' : 'parede',
            malha: false,
            ...(f.baixa ? { modelo: f.baixa } : {}),
          });
      }
    }
  });
  return r;
}

/** Meia largura da fresta da seteira, em quadrados. */
export const FRESTA = 0.1;
/** Deixa ver e passar luz? Porta aberta, grade e janela deixam. */
export const vazado = (t: Trecho) =>
  t.tipo === 'janela' ||
  t.tipo === 'baixa' ||
  (t.tipo === 'porta' && (!!t.modelo?.aberta || t.modelo?.tipo === 'grade'));
/** O que o trecho tapa: ele inteiro, nada ou, na seteira, os dois lados da fresta. */
export function tapados(t: Trecho): [Ponto, Ponto][] {
  if (!vazado(t)) return [[t.p, t.q]];
  if (t.modelo?.tipo !== 'seteira') return [];
  const l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y);
  return [
    [t.p, em(t.p, t.q, 0.5 - FRESTA / l)],
    [em(t.p, t.q, 0.5 + FRESTA / l), t.q],
  ];
}
export const fresta = (t: Trecho): Trecho => {
  const [a, b] = tapados(t);
  return { ...t, p: a[1], q: b[0] };
};

/** Parede livre mais próxima do ponto, a no máximo `max` quadrados. */
export function formaPerto(
  an: Andar,
  m: Ponto,
  max: number,
): { f: Forma; s: number; d: number } | null {
  let r: { f: Forma; s: number; d: number } | null = null;
  for (const f of an.formas)
    for (const l of lados(f)) {
      const { t, d } = projeta(l.p, l.q, m);
      if (d <= max && (!r || d < r.d)) r = { f, s: l.s + t * l.l, d };
    }
  return r;
}
/** Aplica uma ferramenta de parede em uma linha livre, com a mesma lógica da malha: repetir desfaz. */
export function mudarForma(an: Andar, id: string, s: number, t: TipoAresta, m?: Modelo): Andar {
  const f = an.formas.find((q) => q.id === id);
  if (!f) return an;
  const ls = lados(f),
    T = comprimento(ls),
    dist = (o: Abertura) => {
      const d = Math.abs(o.s - s);
      return f.fechada ? Math.min(d, T - d) : d;
    };
  if (t === 'baixa') {
    const { baixa, ...r } = f,
      n = limpo(m) ?? {};
    return {
      ...an,
      formas: an.formas.map((q) =>
        q === f ? (baixa && igual(baixa, n) ? r : { ...r, baixa: n }) : q,
      ),
    };
  }
  const ja = f.aberturas.find((o) => dist(o) <= 0.5),
    sem = f.aberturas.filter((o) => o !== ja),
    troca = (aberturas: Abertura[]) => ({
      ...an,
      formas: an.formas.map((q) => (q === f ? { ...f, aberturas } : q)),
    });
  const modelo = t === 'porta' || t === 'janela' ? limpo(m) : undefined,
    com = modelo ? { modelo } : {};
  if (ja)
    return troca(
      t === 'parede' || (ja.tipo === t && igual(ja.modelo, modelo))
        ? sem
        : [...sem, { s: ja.s, tipo: t, ...com }],
    );
  if (t === 'parede' && f.baixa) {
    const { baixa: _, ...r } = f;
    return { ...an, formas: an.formas.map((q) => (q === f ? r : q)) };
  }
  if (t === 'parede') return f.fechada ? an : { ...an, formas: an.formas.filter((q) => q !== f) };
  if (T < 1.2) return an;
  let c = Math.round(s * 4) / 4;
  if (!f.fechada) c = Math.max(0.55, Math.min(T - 0.55, c));
  if (
    f.aberturas.some((o) => {
      const d = Math.abs(o.s - c);
      return (f.fechada ? Math.min(d, T - d) : d) < 1;
    })
  )
    return an;
  return troca([...sem, { s: c, tipo: t, ...com }]);
}
/** Recorta um segmento pelo retângulo. */
export function recorta(
  p: Ponto,
  q: Ponto,
  r: { x: number; y: number; w: number; h: number },
): [Ponto, Ponto] | null {
  let a = 0,
    b = 1;
  const dx = q.x - p.x,
    dy = q.y - p.y;
  for (const [u, v] of [
    [-dx, p.x - r.x],
    [dx, r.x + r.w - p.x],
    [-dy, p.y - r.y],
    [dy, r.y + r.h - p.y],
  ]) {
    if (Math.abs(u) < 1e-12) {
      if (v < -1e-9) return null;
    } else {
      const t = v / u;
      if (u < 0) a = Math.max(a, t);
      else b = Math.min(b, t);
    }
  }
  return b - a > 1e-6 ? [em(p, q, a), em(p, q, b)] : null;
}
