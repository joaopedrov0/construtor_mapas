/** Faz nascer uma região de um pedaço do mundo: a costa ganha recortes, a densidade de serra vira relevo e as linhas são cortadas na beira. */
import {
  LARGURA,
  novaRegiao,
  type Linha,
  type Marco,
  type Ponto,
  type Regiao,
  type TipoMarco,
} from '../regiao/modelo';
import { doMundo } from '../cores';
import { cristas, fbm, N, Terreno } from '../regiao/terreno';
import { ALTU, LARG, type Mundo, type Marco as DoMundo } from './modelo';
import { comSoltos } from './soltos';
import { TAM } from './simbolos';
import { RAIO_VULCAO } from '../mapa/fogo';
import { distancias2, H, W, type Papel } from './papel';
export const TAMANHOS = [60, 120, 300, 600, 1250];
/** O pedaço que combina com a largura do mundo: perto de um dezesseis avos dela. */
export const pedaco = (m: Pick<Mundo, 'km'>) =>
  TAMANHOS.reduce((a, b) =>
    Math.abs(Math.log((b * 16) / m.km)) < Math.abs(Math.log((a * 16) / m.km)) ? b : a,
  );
const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  passo = (a: number, b: number, v: number) => {
    v = lim((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  },
  mistura = (a: number, b: number, t: number) => a + (b - a) * t;
const VIRA: Partial<Record<DoMundo['tipo'], TipoMarco>> = {
  capital: 'capital',
  cidade: 'cidade',
  vila: 'vila',
  porto: 'porto',
  fortaleza: 'castelo',
  ruina: 'ruina',
  maravilha: 'templo',
  vulcao: 'vulcao',
  nome: 'area',
  mar: 'area',
};
/** O quadrado recortado, em unidades do papel: não passa da beira do mundo. */
export function quadro(m: Pick<Mundo, 'km'>, p: Ponto, lado: number) {
  const l = Math.min(ALTU, (lado * LARG) / m.km);
  return {
    x: lim(p.x - l / 2, 0, LARG - l),
    y: lim(p.y - l / 2, 0, ALTU - l),
    l,
    lado: (l * m.km) / LARG,
  };
}
/** Leitura suave de um canal do papel, sem mostrar os quadradinhos da grade. */
function leitor(d: Uint8Array, canais: number, canal: number) {
  return (u: number, v: number) => {
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      w = (t: number) => [
        (1 - t) ** 3 / 6,
        (3 * t ** 3 - 6 * t * t + 4) / 6,
        (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6,
        t ** 3 / 6,
      ],
      x = w(a),
      y = w(b);
    let s = 0;
    for (let q = 0; q < 4; q++) {
      const o = lim(j + q - 1, 0, H - 1) * W;
      for (let k = 0; k < 4; k++)
        s += d[(o + lim(i + k - 1, 0, W - 1)) * canais + canal] * x[k] * y[q];
    }
    return s / 255;
  };
}
/** Os trechos de uma linha que ficam dentro do quadrado, com pontas exatamente na beira. */
export function cortar(p: Ponto[], l: number): Ponto[][] {
  const r: Ponto[][] = [];
  let a: Ponto[] = [];
  for (let i = 1; i < p.length; i++) {
    const u = p[i - 1],
      v = p[i],
      dx = v.x - u.x,
      dy = v.y - u.y;
    let t0 = 0,
      t1 = 1;
    for (const [d, q] of [
      [-dx, u.x],
      [dx, l - u.x],
      [-dy, u.y],
      [dy, l - u.y],
    ]) {
      if (Math.abs(d) < 1e-9) {
        if (q < 0) t1 = -1;
      } else if (d < 0) t0 = Math.max(t0, q / d);
      else t1 = Math.min(t1, q / d);
    }
    if (t0 >= t1) {
      if (a.length) r.push(a);
      a = [];
      continue;
    }
    if (!a.length || t0 > 0) {
      if (a.length) r.push(a);
      a = [{ x: u.x + dx * t0, y: u.y + dy * t0 }];
    }
    a.push({ x: u.x + dx * t1, y: u.y + dy * t1 });
    if (t1 < 1) {
      r.push(a);
      a = [];
    }
  }
  if (a.length) r.push(a);
  return r.filter((q) => q.length > 1);
}
/** Tira os pontos que quase não mudam o desenho. */
export function enxugar(p: Ponto[], e: number): Ponto[] {
  if (p.length < 3) return p;
  const a = p[0],
    b = p[p.length - 1],
    dx = b.x - a.x,
    dy = b.y - a.y,
    c = Math.hypot(dx, dy);
  let m = 0,
    k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d =
      c < 1e-6
        ? Math.hypot(p[i].x - a.x, p[i].y - a.y)
        : Math.abs((p[i].x - a.x) * dy - (p[i].y - a.y) * dx) / c;
    if (d > m) {
      m = d;
      k = i;
    }
  }
  return m <= e
    ? [a, b]
    : [...enxugar(p.slice(0, k + 1), e).slice(0, -1), ...enxugar(p.slice(k), e)];
}

/** Um lugar do mundo a caminho da região. */
interface Casa extends Ponto {
  k: DoMundo;
  tipo: TipoMarco;
  tamanho?: number;
}
/** O vulcão desenhado no mundo vira montanha de verdade. `largura`: a do desenho, em partes do lado da região. */
function erguer(t: Terreno, c: Casa, largura: number) {
  const raio = lim(largura * 0.5 * (c.k.tamanho ?? 1), 0.05, 0.16);
  t.vulcao({
    x: c.x,
    y: c.y,
    raio,
    altura: 1400 + raio * 14000,
    lava: true,
    base: Math.max(20, Math.min(1200, t.em(c.x, c.y))),
    semente: Array.from(c.k.id).reduce((s, q) => s * 7 + q.charCodeAt(0), 3) % 9973,
  });
  c.tamanho = +((raio * 60) / RAIO_VULCAO).toFixed(2);
}

export function recortar(
  m: Mundo,
  inteiro: Papel,
  onde: Ponto,
  tamanho: number,
  nome: string,
  caminho: (l: Mundo['linhas'][number]) => Ponto[],
): { r: Regiao; t: Terreno } {
  const p = comSoltos(inteiro, m, caminho),
    q = quadro(m, onde, tamanho),
    lado = Math.round(q.lado * 10) / 10,
    f = lado / q.l,
    z = lado / 60,
    cel = m.km / W,
    n2 = N * N,
    r = novaRegiao(lado),
    t = new Terreno(lado),
    { h, a, b } = t,
    km = (v: Ponto): Ponto => ({ x: (v.x - q.x) * f, y: (v.y - q.y) * f }),
    dentro = (v: Ponto) => v.x >= 0 && v.y >= 0 && v.x <= lado && v.y <= lado,
    i0 = (v: number) => lim(Math.round((v / lado) * (N - 1)), 0, N - 1);
  r.nome = nome;
  const cores = doMundo(m.cores);
  if (cores) r.cores = { ...cores };
  const casas = m.marcos
      .filter((k) => VIRA[k.tipo] && dentro(km(k)))
      .map((k): Casa => ({ k, tipo: VIRA[k.tipo]!, ...km(k) })),
    firmes = casas.filter((c) => c.tipo !== 'area' && c.tipo !== 'vulcao' && c.tipo !== 'porto');
  // ruído preso ao mundo, para regiões vizinhas do mesmo tamanho combinarem
  const X = (q.x * m.km) / LARG,
    Y = (q.y * m.km) / LARG,
    oit = lim(Math.round(Math.log2((2 * cel) / (lado / N))), 2, 7),
    T = leitor(p.t, 1, 0),
    A = [0, 1, 2, 3].map((c) => leitor(p.a, 4, c)),
    B = [0, 1, 2, 3].map((c) => leitor(p.b, 4, c)),
    VU = leitor(p.c, 4, 1),
    terra = new Uint8Array(n2),
    U = new Float32Array(n2),
    V = new Float32Array(n2);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = t.km(i),
        y = t.km(j),
        wx = (X + x) / cel,
        wy = (Y + y) / cel,
        o = j * N + i,
        u = wx - 0.5 + (fbm(wx / 2.6, wy / 2.6, oit) - 0.5) * 2.6,
        v = wy - 0.5 + (fbm(wx / 2.6 + 40, wy / 2.6 + 70, oit) - 0.5) * 2.6;
      U[o] = u;
      V[o] = v;
      terra[o] =
        T(u, v) > 0.5 || firmes.some((c) => Math.hypot(c.x - x, c.y - y) < 1.4 * z) ? 1 : 0;
    }
  const cu = 60 / (N - 1),
    dt = distancias2(terra, N, N, true),
    dm = distancias2(terra, N, N, false),
    vale = new Uint8Array(n2).fill(1),
    noMar = (v: Ponto) => !terra[i0(v.y) * N + i0(v.x)];
  // portos vão para a beira da água mais próxima; sem água por perto, viram cidades
  for (const c of casas)
    if (c.tipo === 'porto') {
      let d = 16 * z,
        g: Ponto | null = null;
      for (let j = 0; j < N; j += 2)
        for (let i = 0; i < N; i += 2) {
          const o = j * N + i;
          if (!terra[o] || dt[o] > 9) continue;
          const e = Math.hypot(t.km(i) - c.x, t.km(j) - c.y);
          if (e < d) {
            d = e;
            g = { x: t.km(i), y: t.km(j) };
          }
        }
      if (g) {
        c.x = g.x;
        c.y = g.y;
      } else c.tipo = 'cidade';
    }
  let id = 0;
  for (const l of m.linhas) {
    if (l.tipo === 'muralha' || l.tipo === 'serra') continue;
    const tipo = l.tipo,
      mudou = (v: Ponto, w: Ponto): Ponto => {
        const c = casas.find((k) => Math.hypot(k.k.x - w.x, k.k.y - w.y) < 1);
        return c ? { x: c.x, y: c.y } : v;
      },
      bruto = caminho(l),
      pts = bruto.map((v, i) => (i && i < bruto.length - 1 ? km(v) : mudou(km(v), v)));
    let partes = cortar(pts, lado);
    if (tipo === 'rio')
      partes = partes.flatMap((v) => {
        const s: Ponto[][] = [[]];
        for (const w of v)
          if (noMar(w)) {
            if (s[s.length - 1].length) {
              s[s.length - 1].push(w);
              s.push([]);
            }
          } else s[s.length - 1].push(w);
        return s.filter((w) => w.length > 1);
      });
    for (const v of partes) {
      const pontos = enxugar(v, 0.12 * z).map((w) => ({ x: +w.x.toFixed(3), y: +w.y.toFixed(3) })),
        g: Linha = { id: `w${id++}`, tipo, pontos, largura: +(LARGURA[tipo] * z).toFixed(3) };
      if (l.nome) g.nome = l.nome;
      r.linhas.push(g);
      if (tipo === 'rio')
        for (let i = 1; i < v.length; i++) {
          const c =
            Math.ceil((Math.hypot(v[i].x - v[i - 1].x, v[i].y - v[i - 1].y) / lado) * N) + 1;
          for (let k = 0; k <= c; k++)
            vale[
              i0(mistura(v[i - 1].y, v[i].y, k / c)) * N + i0(mistura(v[i - 1].x, v[i].x, k / c))
            ] = 0;
        }
    }
  }
  const temRio = r.linhas.some((l) => l.tipo === 'rio'),
    dr = temRio ? distancias2(vale, N, N, true) : null,
    vilas = casas.filter((c) => c.tipo !== 'area' && c.tipo !== 'vulcao');
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const o = j * N + i,
        x = t.km(i),
        y = t.km(j),
        u = (X + x) / z,
        v = (Y + y) / z,
        c = Math.sqrt(dt[o]) * cu,
        g = U[o],
        w = V[o];
      a.fill(0, o * 4, o * 4 + 4);
      b.fill(0, o * 4, o * 4 + 4);
      if (!terra[o]) {
        const s = Math.sqrt(dm[o]) * cu;
        h[o] =
          -4 -
          70 * passo(0, 1.6, s) -
          300 * passo(0.8, 15, s) +
          (fbm(u / 9, v / 9, 4) - 0.5) * 40 * passo(0, 4, s);
        continue;
      }
      const r1 = fbm(u / 5, v / 5, 5) - 0.5,
        r2 = fbm(u / 1.6 + 30, v / 1.6, 4) - 0.5,
        mt = passo(0.12, 0.8, B[0](g, w) + r1 * 0.3),
        co = passo(0.15, 0.8, B[1](g, w) + r1 * 0.4),
        perto = vilas.length ? Math.min(...vilas.map((k) => Math.hypot(k.x - x, k.y - y))) / z : 99;
      let s = 3 + (22 + fbm(u / 7, v / 7) * 130) * passo(0, 3, c);
      s +=
        (co * 620 * passo(0.25, 0.8, fbm(u / 2.6, v / 2.6, 5)) +
          mt * 3500 * (0.1 + 1.05 * cristas(u / 7, v / 7))) *
        passo(0.2, 5, c);
      if (dr) {
        const d = Math.sqrt(dr[o]) * cu;
        s = 2 + (s - 2) * mistura(0.12, 1, passo(0.3, 6.5, d));
      }
      if (perto < 3) s = mistura(lim(s * 0.3, 6, 320), s, passo(0.9, 3, perto));
      h[o] = s;
      const mancha = (d: number, k = 0.5) =>
        passo(0.34, 0.62, d + r1 * k + r2 * 0.35) * (d > 0.04 ? 1 : 0);
      for (let k = 0; k < 4; k++)
        a[o * 4 + k] = 255 * mancha(A[k](g, w)) * (k === 2 ? passo(500, 200, s) : 1);
      t.c[o * 4] = 255 * mancha(VU(g, w));
      b[o * 4 + 3] =
        255 *
        passo(0.4, 0.6, Math.max(B[2](g, w), B[3](g, w)) * 0.72 + r1 * 1.5 + r2 * 0.5) *
        passo(1, 1.8, perto) *
        (Math.max(B[2](g, w), B[3](g, w)) > 0.04 ? 1 : 0);
      if (perto < 6) {
        const l =
          passo(0.45, 0.7, passo(6, 1.5, perto) + r2 * 0.9) *
          passo(420, 200, s) *
          passo(0.4, 0.1, (a[o * 4] + a[o * 4 + 1]) / 255);
        b[o * 4 + 1] = 255 * l;
        b[o * 4 + 3] *= 1 - l;
      }
    }
  for (const c of casas) if (c.tipo === 'vulcao') erguer(t, c, (TAM.vulcao * f) / lado);
  r.marcos = casas.map((c, i): Marco => ({
    id: `w${i}`,
    tipo: c.tipo,
    x: +c.x.toFixed(3),
    y: +c.y.toFixed(3),
    nome: c.k.nome.replace(/\s*\n\s*/g, ' '),
    ...(c.tamanho ? { tamanho: c.tamanho } : {}),
    ...(c.k.notas ? { notas: c.k.notas } : {}),
  }));
  return { r, t };
}
