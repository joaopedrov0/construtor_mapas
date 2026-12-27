/** Mapa de luz de um andar, em planta: cada fonte ilumina só o que enxerga. Dados puros; quem desenha é o motor. */
import { Color, ShapeUtils, Vector2 } from 'three';
import { beiras } from './caminhos';
import { COR_NATURAL } from './cores';
import { CATALOGO } from './catalogo';
import {
  dentro,
  lerChave,
  QUADRADO as Q,
  type Andar,
  type Periodo,
  type Ponto,
  type Projeto,
  type Sol,
} from './modelo';
import { bloqueia, def } from './objetos';
import { trechos, type Trecho, FRESTA, tapados, vazado } from './paredes';
import { contornoDe } from './sombras';
import { juntar } from './uvtt';

export interface Fonte {
  x: number;
  y: number;
  alcance: number;
  cor: string;
  /** para onde a peça está virada, em graus */ giro?: number;
}
/** `n` aponta para fora do móvel: só a face de trás bloqueia, para a luz alcançar o próprio móvel. */
interface Barreira {
  p: Ponto;
  q: Ponto;
  n?: Ponto;
  corpo?: Ponto[];
}
export const CORES_SOL: Record<
  Periodo,
  { cor: string; sol: number; ceu: string; chao: string; luzes: number; janela: number }
> = {
  dia: { cor: '#fff1dc', sol: 2.3, ceu: '#f2f6ff', chao: '#b8ab98', luzes: 0.22, janela: 0.4 },
  tarde: { cor: '#ffb888', sol: 1.9, ceu: '#b9b4d8', chao: '#8a7680', luzes: 0.8, janela: 0.7 },
  noite: { cor: '#9db8ff', sol: 0.5, ceu: '#8ea6e6', chao: '#59658f', luzes: 1.25, janela: 0.22 },
};
export const corDaLuz = (tipo: string, cor?: string) => {
  const d = CATALOGO[tipo];
  return d.corLuz === 'cor' ? (cor ?? d.cor!) : (d.corLuz ?? '#ffb765');
};
export const fontes = (an: Andar, sem?: Set<string>): Fonte[] =>
  an.objetos
    .filter((o) => def(o)?.luz && !sem?.has(o.id))
    .map((o) => ({
      x: o.x,
      y: o.y,
      alcance: def(o).luz! * o.escala,
      cor: corDaLuz(o.tipo, o.cor),
      giro: o.giro,
    }));

export function barreiras(an: Andar, ts: Trecho[] = trechos(an), sem?: Set<string>): Barreira[] {
  const r: Barreira[] = [],
    malha: { o: 'h' | 'v'; x: number; y: number }[] = [];
  for (const t of ts)
    if (vazado(t)) {
      for (const [p, q] of tapados(t)) r.push({ p, q });
    } else {
      if (t.malha && Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y) < 1.5)
        malha.push({
          o: t.p.y === t.q.y ? 'h' : 'v',
          x: Math.min(t.p.x, t.q.x),
          y: Math.min(t.p.y, t.q.y),
        });
      else r.push({ p: t.p, q: t.q });
    }
  for (const [p, q] of juntar(malha)) r.push({ p, q });
  for (const o of an.objetos)
    if (def(o) && bloqueia(o) && !sem?.has(o.id)) {
      const c = contornoDe(o);
      c.forEach((p, i) => {
        const q = c[(i + 1) % c.length];
        r.push({ p, q, n: { x: q.y - p.y, y: p.x - q.x }, corpo: c });
      });
    }
  return r;
}
/** Distância de `c` até a primeira barreira na direção (dx, dy), no máximo `max`. */
function bate(c: Ponto, dx: number, dy: number, bs: Barreira[], max: number) {
  let m = max;
  for (const { p, q } of bs) {
    const ex = q.x - p.x,
      ey = q.y - p.y,
      d = dx * ey - dy * ex;
    if (Math.abs(d) < 1e-12) continue;
    const px = p.x - c.x,
      py = p.y - c.y,
      t = (px * ey - py * ex) / d,
      u = (px * dy - py * dx) / d;
    if (t > 1e-6 && t < m && u >= -1e-9 && u <= 1 + 1e-9) m = t;
  }
  return m;
}
/** As barreiras que importam para uma luz em `c`: ao alcance, sem as faces voltadas para ela e sem o móvel onde ela está. */
function perto(c: Ponto, R: number, bs: Barreira[]) {
  return bs.filter(({ p, q, n, corpo }) => {
    if (n && n.x * (p.x - c.x) + n.y * (p.y - c.y) <= 0) return false;
    if (corpo && dentro(corpo, c.x, c.y)) return false;
    const dx = q.x - p.x,
      dy = q.y - p.y,
      t = Math.max(
        0,
        Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / (dx * dx + dy * dy || 1)),
      );
    return Math.hypot(p.x + dx * t - c.x, p.y + dy * t - c.y) <= R;
  });
}
const FOLGA = 0.13;
/** Tira a chama de dentro da parede. Bem na linha dela, a luz sairia para os dois lados: vale o lado para onde a peça está virada. */
export function afastar<T extends Ponto & { giro?: number }>(f: T, bs: Barreira[]): T {
  let { x, y } = f;
  const g = ((f.giro ?? 0) * Math.PI) / 180,
    fx = -Math.sin(g),
    fy = Math.cos(g);
  for (let v = 0; v < 2; v++)
    for (const { p, q, n } of bs) {
      if (n) continue;
      const dx = q.x - p.x,
        dy = q.y - p.y,
        l = Math.hypot(dx, dy);
      if (l < 1e-9) continue;
      const t = ((x - p.x) * dx + (y - p.y) * dy) / (l * l);
      if (t < -1e-6 || t > 1 + 1e-6) continue;
      const nx = -dy / l,
        ny = dx / l,
        d = (x - p.x) * nx + (y - p.y) * ny;
      if (Math.abs(d) >= FOLGA) continue;
      const s = Math.abs(d) > 0.005 ? Math.sign(d) : nx * fx + ny * fy < -1e-6 ? -1 : 1;
      x += nx * (s * FOLGA - d);
      y += ny * (s * FOLGA - d);
    }
  return x === f.x && y === f.y ? f : { ...f, x, y };
}
/** Polígono visível a partir de `c`, em volta dele. */
export function visivel(c: Ponto, R: number, todas: Barreira[]): Ponto[] {
  const bs = perto(c, R, todas),
    a: number[] = [];
  for (let i = 0; i < 48; i++) a.push((i / 48) * 2 * Math.PI - Math.PI);
  for (const b of bs)
    for (const q of [b.p, b.q]) {
      const g = Math.atan2(q.y - c.y, q.x - c.x);
      a.push(g - 1e-4, g + 1e-4);
    }
  a.sort((x, y) => x - y);
  let u = -9;
  const unicos = a.filter((g) => g - u > 1e-6 && ((u = g), true));
  return unicos.map((g) => {
    const dx = Math.cos(g),
      dy = Math.sin(g),
      t = bate(c, dx, dy, bs, R);
    return { x: c.x + dx * t, y: c.y + dy * t };
  });
}
export const enxerga = (a: Ponto, b: Ponto, bs: Barreira[]) => {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return d < 1e-6 || bate(a, (b.x - a.x) / d, (b.y - a.y) / d, perto(a, d, bs), d) >= d - 1e-6;
};

/** Triângulos do mapa. `pos` em quadrados; `rel` é a posição relativa à fonte (1 = fim do alcance); `raio` é o alcance em metros, um por vértice (0 = sol ou lua); `cor` é linear. */
export interface Mapa {
  pos: number[];
  rel: number[];
  raio: number[];
  cor: number[];
  area: { x: number; y: number; w: number; h: number };
}
const linear = (c: string, k: number) =>
  [1, 3, 5].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * k;
  });
/** Leques já calculados. Mexer em um canto do mapa só recalcula as luzes que alcançam aquele canto. */
const leques = new Map<string, { pos: number[]; rel: number[] }>();
function leque(f: Fonte, todas: Barreira[]) {
  const bs = perto(f, f.alcance + 0.2, todas),
    k = [
      f.x,
      f.y,
      f.alcance,
      ...bs.map((b) => `${b.p.x},${b.p.y},${b.q.x},${b.q.y}${b.n ? 'm' : ''}`),
    ].join(';'),
    ja = leques.get(k);
  if (ja) return ja;
  const pos: number[] = [],
    rel: number[] = [];
  // cada chama vira vários pontos próximos: é o que suaviza a borda das sombras
  for (let i = 0; i < AMOSTRAS; i++) {
    const g = i * 2.4,
      r = RAIO * Math.sqrt((i + 0.5) / AMOSTRAS),
      t = { x: f.x + r * Math.cos(g), y: f.y + r * Math.sin(g) },
      c = enxerga(f, t, bs) ? t : f,
      v = visivel(c, f.alcance, bs),
      R = (p: Ponto) => rel.push((p.x - c.x) / f.alcance, (p.y - c.y) / f.alcance);
    for (let j = 0; j < v.length; j++) {
      const p = v[j],
        q = v[(j + 1) % v.length];
      pos.push(c.x, c.y, p.x, p.y, q.x, q.y);
      R(c);
      R(p);
      R(q);
    }
  }
  if (leques.size > 1500) leques.clear();
  const n = { pos, rel };
  leques.set(k, n);
  return n;
}
const AMOSTRAS = 8,
  RAIO = 0.07;
export function mapaDeLuz(
  an: Andar,
  sol: Sol,
  area: Mapa['area'],
  sem?: Set<string>,
  abertos?: Set<string>,
  /** só as luzes e janelas desta parte; as paredes de todas continuam bloqueando */ so?: Andar,
  /** luz que não vem de objeto: a água que brilha */ mais: Fonte[] = [],
): Mapa {
  const ts = trechos(an),
    bs = barreiras(an, ts, sem),
    m: Mapa = { pos: [], rel: [], raio: [], cor: [], area },
    L = CORES_SOL[sol.periodo],
    tri = (v: Ponto[], r: Ponto[], c: number[]) => {
      for (let i = 0; i < 3; i++) {
        m.pos.push(v[i].x, v[i].y);
        m.rel.push(r[i].x, r[i].y);
        m.raio.push(0);
        m.cor.push(c[0], c[1], c[2]);
      }
    };
  const forca = (L.luzes * sol.forca) / 100;
  if (forca > 0)
    for (const f of [...fontes(so ?? an, sem), ...mais].map((f) => afastar(f, bs))) {
      const [r, g, b] = linear(f.cor, (forca * 1.7) / AMOSTRAS),
        l = leque(f, bs);
      for (let i = 0; i < l.pos.length; i += 2) {
        m.pos.push(l.pos[i], l.pos[i + 1]);
        m.rel.push(l.rel[i], l.rel[i + 1]);
        m.raio.push(f.alcance * Q);
        m.cor.push(r, g, b);
      }
    }
  if (sol.ligado) {
    const cor = linear(L.cor, L.janela),
      O = { x: 0, y: 0 };
    for (const [a, b, c, d] of sols(so ?? an, sol, so ? trechos(so) : ts, bs, abertos)) {
      tri([a, b, c], [O, O, O], cor);
      tri([a, c, d], [O, O, O], cor);
    }
  }
  return m;
}
/** Manchas de sol (ou luar) que entram pelas janelas externas. */
export function sols(
  an: Andar,
  sol: Sol,
  ts = trechos(an),
  bs = barreiras(an, ts),
  abertos?: Set<string>,
): Ponto[][] {
  const az = (sol.azimute * Math.PI) / 180,
    dx = -Math.sin(az),
    dy = Math.cos(az),
    k = 1 / Math.tan((sol.elevacao * Math.PI) / 180) / Q,
    H = an.altura,
    alto = Math.min(2.05, H - 0.3),
    N = 10,
    r: Ponto[][] = [],
    fora = (a?: string) => !a || !!abertos?.has(a);
  if (abertos?.size)
    for (const k in an.celulas)
      if (abertos.has(an.celulas[k])) {
        const [x, y] = lerChave(k);
        r.push([
          { x, y },
          { x: x + 1, y },
          { x: x + 1, y: y + 1 },
          { x, y: y + 1 },
        ]);
      }
  if (abertos?.size)
    for (const f of an.formas)
      if (f.amb && abertos.has(f.amb))
        for (const t of ShapeUtils.triangulateShape(
          f.pontos.map((p) => new Vector2(p.x, p.y)),
          [],
        )) {
          const [u, v, w] = t.map((i) => f.pontos[i]);
          r.push([u, v, w, w]);
        }
  for (const t of ts) {
    if (t.tipo === 'baixa' || !vazado(t) || fora(t.a) === fora(t.b)) continue;
    const porta = t.tipo === 'porta',
      de = porta ? 0 : 0.95,
      ate = porta ? Math.min(2.1, H - 0.3) : alto,
      estreita = t.modelo?.tipo === 'seteira',
      l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y),
      s = fora(t.a) ? 1 : -1;
    if (((-(t.q.y - t.p.y) * dx + (t.q.x - t.p.x) * dy) / l) * s < 0.05) continue;
    let ant: [Ponto, Ponto] | null = null;
    for (let i = 0; i <= N; i++) {
      const f = estreita ? 0.5 + FRESTA * ((2 * i) / N - 1) : 0.1 + (0.8 * i) / N,
        c = { x: t.p.x + (t.q.x - t.p.x) * f, y: t.p.y + (t.q.y - t.p.y) * f },
        atras = bate(c, -dx, -dy, bs, 1e3);
      if (atras < 1e3 && H - 1.5 > atras / k) {
        ant = null;
        continue;
      }
      const m = bate(c, dx, dy, perto(c, ate * k + 1, bs), 1e3),
        a = Math.min(de * k, m),
        b = Math.min(ate * k, m),
        par: [Ponto, Ponto] = [
          { x: c.x + dx * a, y: c.y + dy * a },
          { x: c.x + dx * b, y: c.y + dy * b },
        ];
      if (ant && b > a) r.push([ant[0], par[0], par[1], ant[1]]);
      ant = par;
    }
  }
  return r;
}
/** Luz da água que brilha: pontos ao longo das margens, no máximo uns 80 por rio ou lago. */
export function daAgua(p: Pick<Projeto, 'caminhos' | 'cores'>): Fonte[] {
  const k = p.cores?.brilho;
  if (!k) return [];
  return (p.caminhos ?? [])
    .filter((c) => c.mat === 'agua')
    .flatMap((c) => {
      const b = beiras(c),
        r: Fonte[] = [],
        n = b.length;
      let total = 0;
      for (let i = 0; i < n; i++)
        total += Math.hypot(b[(i + 1) % n].x - b[i].x, b[(i + 1) % n].y - b[i].y);
      const passo = Math.max(2, total / 80),
        cor = new Color(c.cor ?? p.cores?.agua ?? COR_NATURAL.agua).multiplyScalar(k * 0.55);
      let falta = 0;
      for (let i = 0; i < n; i++) {
        const a = b[i],
          q = b[(i + 1) % n],
          l = Math.hypot(q.x - a.x, q.y - a.y);
        while (falta < l) {
          r.push({
            x: a.x + ((q.x - a.x) * falta) / l,
            y: a.y + ((q.y - a.y) * falta) / l,
            alcance: 4.5,
            cor: '#' + cor.getHexString(),
          });
          falta += passo;
        }
        falta -= l;
      }
      return r;
    });
}
/** A janela tem luz atrás do vidro? */
export function acesa(t: Trecho, fs: Fonte[], bs: Barreira[]) {
  const l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y),
    nx = (-(t.q.y - t.p.y) / l) * 0.3,
    ny = ((t.q.x - t.p.x) / l) * 0.3,
    mx = (t.p.x + t.q.x) / 2,
    my = (t.p.y + t.q.y) / 2;
  return (
    [
      [t.a, -1],
      [t.b, 1],
    ] as const
  ).some(([amb, s]) => {
    if (!amb) return false;
    const c = { x: mx + nx * s, y: my + ny * s };
    return fs.some((f0) => {
      const f = afastar(f0, bs);
      return Math.hypot(f.x - c.x, f.y - c.y) < f.alcance * 0.85 && enxerga(f, c, bs);
    });
  });
}
