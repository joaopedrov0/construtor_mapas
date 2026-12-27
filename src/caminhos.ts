/** Caminhos e rios desenhados no terreno: uma linha suave com largura e beirada que se desfaz no chão. */
import { ambienteEm, nivelEm, QUADRADO as Q, type Andar, type Caminho, type Ponto } from './modelo';
import { emCima, encontros, nivelar, perto, type Pista } from './cruzar';
import { irmaos, nivelDaCasa, obras, ocupado } from './relevo';

/** Passa pelos pontos com curvas suaves. Medidas em quadrados. */
export function suave(p: Ponto[], reto = false): Ponto[] {
  const v = p.filter((q, i) => !i || Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) > 0.05);
  if (reto || v.length < 3) return v;
  const r: Ponto[] = [v[0]];
  for (let i = 0; i < v.length - 1; i++) {
    const a = v[i - 1] ?? v[i],
      b = v[i],
      c = v[i + 1],
      d = v[i + 2] ?? c,
      n = Math.max(2, Math.min(24, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) * 3)));
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        f = (a: number, b: number, c: number, d: number) =>
          0.5 *
          (2 * b +
            (c - a) * t +
            (2 * a - 5 * b + 4 * c - d) * t * t +
            (3 * b - a - 3 * c + d) * t * t * t);
      r.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) });
    }
  }
  return r;
}
/** Beirada irregular, sempre igual para o mesmo ponto. */
const treme = (s: number, l: number) =>
  Math.sin(s * 2.1 + l * 5) * 0.5 + Math.sin(s * 5.3 + l * 2) * 0.3 + Math.sin(s * 11.7 + l) * 0.2;
/** Lago redondo: anéis da margem até o centro, no mesmo formato da faixa. */
function lagoa(
  c: Caminho,
  fina: boolean,
): { p: number[]; a: number[]; tom: number[]; i: number[] } {
  const { x, y } = c.pontos[0],
    rx = c.largura / 2,
    ry = c.redondo! / 2,
    m = Math.min(rx, ry),
    b = Math.min(0.3, m * 0.5),
    N = voltas(c),
    P: number[] = [],
    A: number[] = [],
    T: number[] = [],
    I: number[] = [],
    an: [number, number, number, number][] = [
      [1, b, 0, 0.45],
      [1, 0, 0.9, 0.55],
      [0.62, 0, 1, 1],
      [0, 0, 1, 1],
    ];
  if (fina)
    for (let j = an.length - 1; j > 0; j--) {
      const a = an[j - 1],
        d = an[j],
        n = Math.ceil(((a[0] - d[0]) * Math.max(rx, ry) + a[1] - d[1]) / 0.4);
      for (let k = n - 1; k > 0; k--)
        an.splice(
          j,
          0,
          a.map((v, i) => v + ((d[i] - v) * k) / n) as [number, number, number, number],
        );
    }
  for (let k = 0; k <= N; k++) {
    const g = (k / N) * 2 * Math.PI,
      co = Math.cos(g),
      se = Math.sin(g),
      onda =
        (Math.sin(g * 3 + x) * 0.5 + Math.sin(g * 7 + y) * 0.3 + Math.sin(g * 13) * 0.2) *
        Math.min(0.14, m * 0.25);
    for (const [f, e, a, t] of an) {
      const o = e + (f > 0.7 ? onda : 0);
      P.push((x + co * (rx * f + o)) * Q, 0, (y + se * (ry * f + o)) * Q);
      A.push(a);
      T.push(t);
    }
  }
  const n = an.length;
  for (let k = 0; k < N; k++)
    for (let j = 0; j < n - 1; j++) {
      const o = k * n + j;
      I.push(o, o + 1, o + n, o + 1, o + n + 1, o + n);
    }
  return { p: P, a: A, tom: T, i: I };
}
const voltas = (c: Caminho) =>
  Math.max(24, Math.min(160, Math.ceil((Math.PI * Math.max(c.largura, c.redondo!)) / 0.34)));
/** O ponto está no caminho, ou a menos de `folga` quadrados dele? */
export function noCaminho(c: Caminho, p: Ponto, folga = 0): boolean {
  if (c.redondo) {
    const x = (p.x - c.pontos[0].x) / (c.largura / 2 + folga),
      y = (p.y - c.pontos[0].y) / (c.redondo / 2 + folga);
    return x * x + y * y <= 1;
  }
  const v = suave(c.pontos, c.reto);
  return v.some((a, i) => {
    const b = v[i + 1];
    if (!b) return false;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      t = Math.max(
        0,
        Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
      );
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) <= c.largura / 2 + folga;
  });
}
/** Faixa em metros: posição, opacidade e tom de cada vértice. */
export function faixa(
  c: Caminho,
  fina = false,
): { p: number[]; a: number[]; tom: number[]; i: number[] } {
  if (c.redondo) return lagoa(c, fina);
  const v = suave(c.pontos, c.reto),
    P: number[] = [],
    A: number[] = [],
    T: number[] = [],
    I: number[] = [];
  if (v.length < 2) return { p: P, a: A, tom: T, i: I };
  const pts: Ponto[] = [];
  for (let i = 0; i < v.length; i++) {
    const u = v[i + 1];
    pts.push(v[i]);
    if (u) {
      const n = Math.floor(Math.hypot(u.x - v[i].x, u.y - v[i].y) / 0.34);
      for (let k = 1; k < n; k++)
        pts.push({ x: v[i].x + ((u.x - v[i].x) * k) / n, y: v[i].y + ((u.y - v[i].y) * k) / n });
    }
  }
  const agua = c.mat === 'agua',
    w = c.largura / 2,
    b = Math.min(0.3, w * 0.5),
    cols: [number, number, number][] = agua
      ? [
          [-w - b, 0, 0.45],
          [-w, 0.9, 0.55],
          [-w * 0.62, 1, 1],
          [w * 0.62, 1, 1],
          [w, 0.9, 0.55],
          [w + b, 0, 0.45],
        ]
      : [
          [-w - b * 0.5, 0, 0.9],
          [-w + b * 0.5, 1, 1],
          [w - b * 0.5, 1, 1],
          [w + b * 0.5, 0, 0.9],
        ];
  let s = 0;
  if (fina)
    for (let j = cols.length - 1; j > 0; j--) {
      const [l0, a0, t0] = cols[j - 1],
        [l1, a1, t1] = cols[j],
        n = Math.ceil((l1 - l0) / 0.4);
      for (let k = n - 1; k > 0; k--) {
        const f = k / n;
        cols.splice(j, 0, [l0 + (l1 - l0) * f, a0 + (a1 - a0) * f, t0 + (t1 - t0) * f]);
      }
    } // no relevo, a faixa precisa acompanhar o chão
  const secao = (q: Ponto, dx: number, dy: number, some: number, k = 1) =>
    cols.forEach(([l, a, t]) => {
      const o =
        l +
        (Math.abs(l) > w * 0.7
          ? Math.sign(l) * treme(s, Math.sign(l)) * Math.min(0.14, w * 0.25)
          : 0);
      P.push((q.x - dy * o * k) * Q, 0, (q.y + dx * o * k) * Q);
      A.push(a * some);
      T.push(t);
    });
  pts.forEach((q, i) => {
    const a = pts[i - 1] ?? q,
      d = pts[i + 1] ?? q,
      l = Math.hypot(d.x - a.x, d.y - a.y) || 1,
      dx = (d.x - a.x) / l,
      dy = (d.y - a.y) / l;
    if (i) s += Math.hypot(q.x - a.x, q.y - a.y);
    if (!i) secao({ x: q.x - dx * b, y: q.y - dy * b }, dx, dy, 0);
    const e = Math.hypot(q.x - a.x, q.y - a.y),
      quina =
        e && i < pts.length - 1 ? Math.max(0.5, ((q.x - a.x) * dx + (q.y - a.y) * dy) / e) : 1;
    secao(q, dx, dy, 1, 1 / quina);
    if (i === pts.length - 1) secao({ x: q.x + dx * b, y: q.y + dy * b }, dx, dy, 0);
  });
  const n = cols.length,
    m = P.length / 3 / n;
  for (let k = 0; k < m - 1; k++)
    for (let j = 0; j < n - 1; j++) {
      const o = k * n + j;
      I.push(o, o + 1, o + n, o + 1, o + n + 1, o + n);
    } // virada para cima
  return { p: P, a: A, tom: T, i: I };
}
export const ehPonte = (c: Pick<Caminho, 'mat'>) => c.mat.startsWith('ponte_');
export interface Secao {
  x: number;
  z: number;
  /** direção */ dx: number;
  dz: number;
  t: number;
}
/** Pontos igualmente espaçados pelo caminho. */
function secoes(c: Caminho, passo: number): { s: Secao[]; L: number } {
  const v = suave(c.pontos, c.reto).map((p) => [p.x * Q, p.y * Q]),
    ac = [0];
  for (let i = 1; i < v.length; i++)
    ac.push(ac[i - 1] + Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]));
  const L = ac.at(-1)!;
  if (v.length < 2 || L < 0.3) return { s: [], L: 0 };
  const em = (d: number) => {
      d = Math.max(0, Math.min(L, d));
      let i = 1;
      while (i < ac.length - 1 && ac[i] < d) i++;
      const k = (d - ac[i - 1]) / (ac[i] - ac[i - 1] || 1);
      return [v[i - 1][0] + (v[i][0] - v[i - 1][0]) * k, v[i - 1][1] + (v[i][1] - v[i - 1][1]) * k];
    },
    n = Math.max(4, Math.round(L / passo));
  return {
    L,
    s: Array.from({ length: n + 1 }, (_, i) => {
      const d = (L * i) / n,
        [x, z] = em(d),
        a = em(d - 0.12),
        b = em(d + 0.12),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x, z, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, t: i / n };
    }),
  };
}
/** Medidas da ponte, em metros acima do térreo: seções, comprimento, meia largura, subida do arco, altura do tabuleiro `y` e linha entre as pontas `B`. Uma ponta que chega a uma casa fica no piso do andar dela; as outras, no terreno.
 *  `de` e `ate` são os números dos andares; `solta` diz se a ponta de um andar de cima não encosta em piso nenhum. */
export interface Perfil {
  s: Secao[];
  L: number;
  w: number;
  H: number;
  y: (t: number) => number;
  B: (t: number) => number;
  de: number;
  ate: number;
  solta: [boolean, boolean];
  /** a ponta encosta no meio de outra ponte */ pousa: [boolean, boolean];
  /** metros que sobe para cada metro andado */ rampa: number;
}
/** Acima disso, a ponte fica difícil de subir a pé. */
export const RAMPA_MAX = 0.7;
/** Números dos andares que a ponte liga. */
export const andaresDaPonte = (
  c: Pick<Caminho, 'de' | 'ate'>,
  ans: { id: string }[],
): [number, number] => {
  const n = (id?: string) =>
    id === undefined
      ? 0
      : Math.max(
          0,
          ans.findIndex((a) => a.id === id),
        );
  return [n(c.de), n(c.ate)];
};
/** Pontes do mesmo projeto: uma precisa saber das outras para se encontrarem na mesma altura. */
const vizinhas = new WeakMap<Caminho, Caminho[]>();
export const ligarPontes = (cs?: Caminho[]) => {
  const l = (cs ?? []).filter(ehPonte);
  for (const c of l) vizinhas.set(c, l);
};
/** Mostra as pontes do projeto a uma que ainda está sendo traçada, sem mexer nas outras. */
export const apresentar = (c: Caminho, cs?: Caminho[]) => {
  if (ehPonte(c)) vizinhas.set(c, [...(cs ?? []).filter(ehPonte), c]);
  return c;
};
/** Quantas pontes foram traçadas antes desta. */
export const ordemDaPonte = (c: Caminho) => Math.max(0, vizinhas.get(c)?.indexOf(c) ?? 0);
export const outrasPontes = (c: Caminho) => (vizinhas.get(c) ?? []).filter((o) => o !== c);
/** O tabuleiro como pista, em metros. `sobe` é o afastamento dos andares na vista aberta. */
export const pistaDe = (f: Perfil, sobe: (t: number) => number = () => 0): Pista => ({
  p: f.s.map((q) => ({ x: q.x, y: q.z })),
  z: f.s.map((q) => f.y(q.t) + sobe(q.t)),
  w: f.w,
});
/** Até que diferença de altura duas pontes se juntam; acima disso, uma passa por cima da outra. */
export const JUNTA = 2;
const fazendo = new Set<Caminho>();
let cortou = false;
const perfis = new WeakMap<Caminho, { k: unknown[]; p: Perfil }>();
/** `an` pode ser qualquer andar do projeto. */
export function perfil(c: Caminho, an?: Andar): Perfil {
  const ans = an ? irmaos(an) : [],
    t0 = ans[0],
    [de, ate] = andaresDaPonte(c, ans),
    o = t0 ? obras(t0) : null,
    baseDe = (i: number) => ans.slice(0, i).reduce((s, a) => s + a.altura, 0),
    k = [
      o,
      t0?.relevo,
      de,
      ate,
      ...ans.flatMap((a) => [a.altura, a.celulas, a.formas, a.niveis]),
      vizinhas.get(c),
    ],
    ja = perfis.get(c);
  if (ja && ja.k.every((v, i) => v === k[i])) return ja.p;
  // as outras pontes que já têm altura: quem veio antes manda, e quem encosta a ponta se ajeita a quem passa
  const fora = !fazendo.size;
  if (fora) cortou = false;
  fazendo.add(c);
  const todas = vizinhas.get(c) ?? [],
    meu = todas.indexOf(c),
    pedra = c.mat === 'ponte_pedra',
    { s, L } = secoes(c, pedra ? 0.3 : 0.25),
    sai = pedra ? 0.06 : 0.12,
    perfilDe = (o: Caminho) => {
      if (!fazendo.has(o)) return perfil(o, an);
      cortou = true;
      return null;
    },
    linha = (o: Caminho) => suave(o.pontos, o.reto).map((p) => ({ x: p.x * Q, y: p.y * Q }));
  const pousar = (q: Secao | undefined, z: number): number | undefined => {
    let r: number | undefined;
    if (q)
      for (const o of todas) {
        if (o === c) continue;
        const v = linha(o),
          l = v.length > 1 && perto({ p: v, z: v.map(() => 0), w: 0 }, q.x, q.z);
        /* no meio da outra, e não ponta com ponta */ if (
          !l ||
          l.d > (o.largura * Q) / 2 + 0.3 ||
          Math.min(
            Math.hypot(q.x - v[0].x, q.z - v[0].y),
            Math.hypot(q.x - v.at(-1)!.x, q.z - v.at(-1)!.y),
          ) <
            (o.largura * Q) / 2
        )
          continue;
        const f = perfilDe(o),
          h = f && emCima(pistaDe(f), q.x, q.z, 0.3);
        if (
          h !== undefined &&
          h !== null &&
          Math.abs(h - z) < Math.max(JUNTA + 0.5, (t0?.altura ?? 3) / 2 + 1.2)
        )
          r = h - sai;
      }
    return r;
  };
  const pe = (q: Secao | undefined, d: number, i: number): [number, boolean] => {
    if (!q || !t0) return [0, false];
    const a = ans[i],
      em = (k: number): [number, number] => [q.x / Q + q.dx * d * k, q.z / Q + q.dz * d * k];
    for (const k of [0.1, 0.5, 0.9])
      if (ambienteEm(a, ...em(k)) !== undefined || (!i && o && ocupado(o, ...em(k))))
        return [baseDe(i) + nivelEm(a, ...em(k)), false];
    return i ? [baseDe(i) + nivelDaCasa(a, ...em(0.1)), true] : [nivelEm(a, ...em(0.1)), false];
  };
  const [a0, ar] = pe(s[0], -1, de),
    [b0, br] = pe(s.at(-1), 1, ate),
    pa = pousar(s[0], a0),
    pb = pousar(s.at(-1), b0),
    a = pa ?? a0,
    b = pb ?? b0,
    sa = ar && pa === undefined,
    sb = br && pb === undefined,
    rampa = L ? Math.abs(b - a) / L : 0,
    H = (pedra ? Math.min(1.1, L * 0.13) : Math.min(0.7, L * 0.09)) * Math.max(0, 1 - 2 * rampa),
    B = (t: number) => a + (b - a) * t,
    p: Perfil = {
      s,
      L,
      w: (c.largura * Q) / 2,
      H,
      B,
      y: (t) => B(t) + sai + Math.sin(Math.PI * t) * H,
      de,
      ate,
      solta: [sa, sb],
      pousa: [pa !== undefined, pb !== undefined],
      rampa,
    };
  if (s.length && meu > 0) {
    const aqui = linha(c),
      antes = todas
        .slice(0, meu)
        .filter((o) => encontros(aqui, linha(o)).length)
        .map(perfilDe)
        .filter((f) => f?.s.length)
        .map((f) => pistaDe(f!)),
      eu = pistaDe(p),
      z = nivelar(eu, antes, JUNTA);
    if (z !== eu.z) {
      const y0 = p.y,
        n = s.length - 1,
        dif = z.map((v, i) => v - eu.z[i]);
      p.y = (t) => {
        const k = Math.max(0, Math.min(1, t)) * n,
          i = Math.min(n - 1, Math.floor(k));
        return y0(t) + dif[i] + (dif[i + 1] - dif[i]) * (k - i);
      };
    }
  }
  fazendo.delete(c);
  if (fora || !cortou) perfis.set(c, { k, p });
  return p;
}
/** Altura, acima do piso de `an`, do tabuleiro da ponte que passa em um ponto (em quadrados), ou nada. Entre andares diferentes, cada um fica com o trecho mais perto dele. */
export function pontoNaPonte(
  cs: Caminho[] | undefined,
  an: Andar,
  x: number,
  y: number,
): number | undefined {
  if (!cs?.some(ehPonte)) return undefined;
  const ans = irmaos(an),
    i0 = Math.max(0, ans.indexOf(an)),
    piso = ans.slice(0, i0).reduce((s, a) => s + a.altura, 0);
  let r: number | undefined;
  for (const c of cs) {
    if (!ehPonte(c)) continue;
    const p = perfil(c, an);
    if (i0 < Math.min(p.de, p.ate) || i0 > Math.max(p.de, p.ate)) continue;
    let m = Infinity,
      t = 0,
      alem = false;
    for (let i = 0; i < p.s.length - 1; i++) {
      const a = p.s[i],
        b = p.s[i + 1],
        dx = b.x - a.x,
        dz = b.z - a.z,
        u = ((x * Q - a.x) * dx + (y * Q - a.z) * dz) / (dx * dx + dz * dz || 1);
      const k = Math.max(0, Math.min(1, u)),
        d = Math.hypot(a.x + dx * k - x * Q, a.z + dz * k - y * Q);
      if (d < m) {
        m = d;
        t = a.t + (b.t - a.t) * k;
        alem = (!i && u < -0.01) || (i === p.s.length - 2 && u > 1.01);
      }
    }
    if (m <= p.w && !alem && Math.abs(p.de + (p.ate - p.de) * t - i0) <= 0.5)
      r = Math.max(r ?? -Infinity, p.y(t) - piso);
  }
  return r;
}
/** Ordem de pintura dos caminhos: os iguais ficam na mesma camada, para um emendar no outro sem beirada no meio. Pedra fica por cima de terra e grama; nos outros casos vale a ordem em que foram traçados. */
export function camadas(cs: Caminho[], jeito: (c: Caminho) => string): Caminho[][] {
  const duro = (c: Caminho) => +/calcamento|rocha/.test(c.mat),
    l = cs.map((c) => {
      const p = c.redondo
          ? beiras(c)
          : suave(c.pontos, c.reto).flatMap((a, i, v) => {
              const b = v[i + 1];
              if (!b) return [a];
              const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.4);
              return Array.from({ length: n }, (_, k) => ({
                x: a.x + ((b.x - a.x) * k) / n,
                y: a.y + ((b.y - a.y) * k) / n,
              }));
            }),
        r = c.redondo ? 0.3 : c.largura / 2 + 0.3,
        xs = p.map((q) => q.x),
        ys = p.map((q) => q.y);
      return {
        c,
        k: jeito(c),
        p,
        r,
        x0: Math.min(...xs) - r,
        x1: Math.max(...xs) + r,
        y0: Math.min(...ys) - r,
        y1: Math.max(...ys) + r,
        embaixo: new Set<number>(),
      };
    });
  l.forEach((a, i) =>
    l.forEach((b, j) => {
      if (j <= i || a.k === b.k || a.x0 > b.x1 || b.x0 > a.x1 || a.y0 > b.y1 || b.y0 > a.y1) return;
      if (!a.p.some((q) => noCaminho(b.c, q, a.r)) && !b.p.some((q) => noCaminho(a.c, q, b.r)))
        return;
      const agua = a.c.mat === 'agua' || b.c.mat === 'agua';
      if (!agua && duro(a.c) > duro(b.c)) a.embaixo.add(j);
      else b.embaixo.add(i);
    }),
  );
  const falta = new Set(l.map((_, i) => i)),
    r: Caminho[][] = [];
  while (falta.size) {
    // de cada jeito, tudo o que já pode ser pintado; de preferência um jeito que acabe de uma vez
    const pode = (k: string) => {
      const s = new Set<number>();
      for (let mais = true; mais;) {
        mais = false;
        for (const i of falta)
          if (
            l[i].k === k &&
            !s.has(i) &&
            [...l[i].embaixo].every((j) => !falta.has(j) || s.has(j))
          ) {
            s.add(i);
            mais = true;
          }
      }
      return s;
    };
    let vai: Set<number> | null = null;
    for (const k of new Set([...falta].map((i) => l[i].k))) {
      const s = pode(k);
      if (!s.size) continue;
      if ([...falta].every((i) => l[i].k !== k || s.has(i))) {
        vai = s;
        break;
      }
      vai ??= s;
    }
    vai ??= new Set([[...falta][0]]);
    r.push([...vai].sort((a, b) => a - b).map((i) => l[i].c));
    for (const i of vai) falta.delete(i);
  }
  return r;
}
export function caminhoEm(cs: Caminho[] | undefined, p: Ponto): Caminho | undefined {
  const l = [...(cs ?? [])].reverse(),
    ponte = (c: Caminho) => c.mat.startsWith('ponte_');
  return [...l.filter(ponte), ...l.filter((c) => !ponte(c))].find((c) =>
    noCaminho(c, p, Math.max(0, 0.3 - c.largura / 2)),
  );
}
/** Contorno para mostrar a seleção. */
export function beiras(c: Caminho): Ponto[] {
  if (c.redondo) {
    const f = lagoa(c, false).p;
    return Array.from({ length: voltas(c) }, (_, k) => ({
      x: f[k * 12] / Q,
      y: f[k * 12 + 2] / Q,
    }));
  }
  const f = faixa(c),
    n = c.mat === 'agua' ? 6 : 4,
    m = f.p.length / 3 / n,
    em = (k: number, j: number): Ponto => ({
      x: f.p[(k * n + j) * 3] / Q,
      y: f.p[(k * n + j) * 3 + 2] / Q,
    }),
    r: Ponto[] = [];
  for (let k = 0; k < m; k++) r.push(em(k, 0));
  for (let k = m - 1; k >= 0; k--) r.push(em(k, n - 1));
  return r;
}
