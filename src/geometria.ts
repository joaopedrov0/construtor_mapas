/** Transforma andares em malhas. Tudo de um mesmo material vira uma malha só, para desenhar rápido. */
import { beiradas } from './beirada';
import { ehPonte, suave } from './caminhos';
import { cupula, encosta, rumo, type Beira } from './rocha';
import { casas } from './casas';
import * as THREE from 'three';
import { FOLHAS, type Estilo, type Pena } from './catalogo';
import {
  ambienteEm,
  base,
  chave,
  coberto,
  dentroDeForma,
  lerChave,
  nivelEm,
  peDireito,
  tetos,
  QUADRADO as Q,
  type Ambiente,
  type Andar,
  type Caminho,
  type Forma,
  type Objeto,
  type Ponto,
  type Projeto,
} from './modelo';
import { abertura, ladoDe } from './aberturas';
import { estiloDe, telhadoDe } from './estilos';
import { ALTURA_BAIXA, capa, cerca, vazada } from './baixas';
import { lance, subtrai, vaos } from './escadas';
import { apoio, def, ehPlanta } from './objetos';
import { sustentar } from './sustento';
import { telhados } from './telhados';
import { andarDoTelhado, desenhaNoTelhado, lembra, superficie } from './noTelhado';
import { niveis, trechos, type Trecho } from './paredes';
import { ESCALA } from './texturas';
const ESP = 0.3,
  LAJE = 0.16;

export class Balde {
  p: number[] = [];
  n: number[] = [];
  u: number[] = [];
  c: number[] = [];
  i: number[] = [];
  private _tom: [number, number, number] = [1, 1, 1];
  /** troca a cor de cada peça que entra, mantendo as diferenças de claro e escuro */ pinta?: (
    t: [number, number, number],
  ) => [number, number, number];
  get tom() {
    return this._tom;
  }
  set tom(t) {
    this._tom = this.pinta ? this.pinta(t) : t;
  }
  /** Quatro cantos em sentido anti-horário, vistos do lado da normal. */
  quad(v: number[][], n: number[], luz = 1) {
    const b = this.p.length / 3;
    for (const [x, y, z] of v) {
      this.p.push(x, y, z);
      this.n.push(n[0], n[1], n[2]);
      this.c.push(luz * this.tom[0], luz * this.tom[1], luz * this.tom[2]);
      if (n[1]) this.u.push(x / ESCALA, -z / ESCALA);
      else if (n[0]) this.u.push(z / ESCALA, y / ESCALA);
      else this.u.push(x / ESCALA, y / ESCALA);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  caixa(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, topo = 1, luz = 1) {
    this.quad(
      [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      [0, 1, 0],
      topo * luz,
    );
    this.quad(
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
      ],
      [0, -1, 0],
      luz,
    );
    this.quad(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 0, 1],
      luz,
    );
    this.quad(
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
      [0, 0, -1],
      luz,
    );
    this.quad(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      [1, 0, 0],
      luz,
    );
    this.quad(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      [-1, 0, 0],
      luz,
    );
  }
  /** Face redonda virada para cima, com o veio da madeira reto, em volta da origem. */
  roda(r: number, y: number, n: number) {
    const m = Math.round(n / 2),
      em = (i: number) => [-r * Math.cos((i * Math.PI) / m), r * Math.sin((i * Math.PI) / m)];
    for (let i = 0; i < m; i++) {
      const [x0, z0] = em(i),
        [x1, z1] = em(i + 1);
      this.quad(
        [
          [x0, y, z0],
          [x1, y, z1],
          [x1, y, -z1],
          [x0, y, -z0],
        ],
        [0, 1, 0],
      );
    }
  }
  /** Caixa girada: s ao longo de p -> q, d na espessura. */
  parede(
    p: Ponto,
    q: Ponto,
    s0: number,
    s1: number,
    d0: number,
    d1: number,
    y0: number,
    y1: number,
    topo: number,
    luz: number,
  ) {
    const px = p.x * Q,
      pz = p.y * Q,
      l = Math.hypot(q.x - p.x, q.y - p.y),
      dx = (q.x - p.x) / l,
      dz = (q.y - p.y) / l,
      nx = -dz,
      nz = dx,
      P = (s: number, d: number, y: number) => [px + dx * s + nx * d, y, pz + dz * s + nz * d],
      u = px * dx + pz * dz,
      face = (v: number[][], n: number[], us: number[], k: number) => {
        this.quad(v, n, k);
        const b = this.u.length - 8;
        for (let j = 0; j < 4; j++) {
          this.u[b + j * 2] = us[j] / ESCALA;
          this.u[b + j * 2 + 1] = v[j][1] / ESCALA;
        }
      };
    this.quad([P(s0, d1, y1), P(s1, d1, y1), P(s1, d0, y1), P(s0, d0, y1)], [0, 1, 0], topo * luz);
    this.quad([P(s0, d0, y0), P(s1, d0, y0), P(s1, d1, y0), P(s0, d1, y0)], [0, -1, 0], luz);
    face(
      [P(s0, d1, y0), P(s1, d1, y0), P(s1, d1, y1), P(s0, d1, y1)],
      [nx, 0, nz],
      [u + s0, u + s1, u + s1, u + s0],
      luz,
    );
    face(
      [P(s1, d0, y0), P(s0, d0, y0), P(s0, d0, y1), P(s1, d0, y1)],
      [-nx, 0, -nz],
      [u + s1, u + s0, u + s0, u + s1],
      luz,
    );
    face(
      [P(s1, d1, y0), P(s1, d0, y0), P(s1, d0, y1), P(s1, d1, y1)],
      [dx, 0, dz],
      [d1, d0, d0, d1],
      luz,
    );
    face(
      [P(s0, d0, y0), P(s0, d1, y0), P(s0, d1, y1), P(s0, d0, y1)],
      [-dx, 0, -dz],
      [d0, d1, d1, d0],
      luz,
    );
  }
  /** Contorno (s, y) no plano da parede, em sentido anti-horário, com espessura de d0 a d1. `emPe`: veios na vertical. */
  perfil(
    p: Ponto,
    q: Ponto,
    pts: [number, number][],
    d0: number,
    d1: number,
    luz: number,
    emPe = false,
    desvio = 0,
  ) {
    const l = Math.hypot(q.x - p.x, q.y - p.y),
      dx = (q.x - p.x) / l,
      dz = (q.y - p.y) / l,
      nx = -dz,
      nz = dx,
      u0 = (p.x * dx + p.y * dz) * Q,
      P = (s: number, y: number, d: number) => [
        p.x * Q + dx * s + nx * d,
        y,
        p.y * Q + dz * s + nz * d,
      ],
      uv = (s: number, y: number) => {
        const u = emPe ? y : s + u0,
          v = emPe ? s + desvio : y;
        this.u.push(u / ESCALA, v / ESCALA);
      };
    const T = THREE.ShapeUtils.triangulateShape(
      pts.map(([s, y]) => new THREE.Vector2(s, y)),
      [],
    );
    for (const [d, k] of [
      [d1, 1],
      [d0, -1],
    ]) {
      const b = this.p.length / 3;
      for (const [s, y] of pts) {
        this.p.push(...P(s, y, d));
        this.n.push(nx * k, 0, nz * k);
        this.c.push(luz * this.tom[0], luz * this.tom[1], luz * this.tom[2]);
        uv(s, y);
      }
      for (const [i, j, m] of T) {
        const o =
          (pts[j][0] - pts[i][0]) * (pts[m][1] - pts[i][1]) -
          (pts[j][1] - pts[i][1]) * (pts[m][0] - pts[i][0]);
        o > 0 === k > 0 ? this.i.push(b + i, b + j, b + m) : this.i.push(b + i, b + m, b + j);
      }
    }
    pts.forEach(([s, y], i) => {
      const [s2, y2] = pts[(i + 1) % pts.length],
        ds = s2 - s,
        dy = y2 - y,
        c = Math.hypot(ds, dy);
      if (c < 1e-6) return;
      const b = this.p.length / 3;
      for (const [a, e, d] of [
        [s, y, d0],
        [s2, y2, d0],
        [s2, y2, d1],
        [s, y, d1],
      ]) {
        this.p.push(...P(a, e, d));
        this.n.push((dx * dy) / c, -ds / c, (dz * dy) / c);
        this.c.push(luz * this.tom[0], luz * this.tom[1], luz * this.tom[2]);
        uv(a + (Math.abs(dy) > Math.abs(ds) ? d : 0), e + (Math.abs(dy) > Math.abs(ds) ? 0 : d));
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
  }
  /** Polígono horizontal, em quadrados. */
  chapa(pts: Ponto[], y: number, cima: boolean, luz: number) {
    const v = pts.map((p) => new THREE.Vector2(p.x * Q, p.y * Q)),
      b = this.p.length / 3;
    for (const q of v) {
      this.p.push(q.x, y, q.y);
      this.n.push(0, cima ? 1 : -1, 0);
      this.u.push(q.x / ESCALA, -q.y / ESCALA);
      this.c.push(luz * this.tom[0], luz * this.tom[1], luz * this.tom[2]);
    }
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v, [])) {
      const s = (v[j].x - v[i].x) * (v[k].y - v[i].y) - (v[j].y - v[i].y) * (v[k].x - v[i].x);
      s < 0 === cima ? this.i.push(b + i, b + j, b + k) : this.i.push(b + i, b + k, b + j);
    }
  }
  /** Polígono em pé: tampa, fundo e lados. */
  prisma(pts: Ponto[], y0: number, y1: number, luz: number) {
    let ar = 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      ar += p.x * q.y - q.x * p.y;
    });
    const v = ar < 0 ? pts : [...pts].reverse();
    this.chapa(v, y1, true, luz);
    this.chapa(v, y0, false, luz);
    let u = 0;
    v.forEach((p, i) => {
      const q = v[(i + 1) % v.length],
        dx = (q.x - p.x) * Q,
        dz = (q.y - p.y) * Q,
        l = Math.hypot(dx, dz);
      if (l < 1e-6) return;
      this.quad(
        [
          [p.x * Q, y0, p.y * Q],
          [q.x * Q, y0, q.y * Q],
          [q.x * Q, y1, q.y * Q],
          [p.x * Q, y1, p.y * Q],
        ],
        [-dz / l, 0, dx / l],
        luz,
      );
      const b = this.u.length - 8;
      [
        [u, y0],
        [u + l, y0],
        [u + l, y1],
        [u, y1],
      ].forEach(([s, y], j) => {
        this.u[b + j * 2] = s / ESCALA;
        this.u[b + j * 2 + 1] = y / ESCALA;
      });
      u += l;
    });
  }
  /** Face plana em qualquer inclinação, com as fiadas da textura na horizontal. */
  plano(v: number[][], n: number[], luz: number) {
    const h = Math.hypot(n[0], n[2]),
      t = h < 1e-6 ? [1, 0, 0] : [-n[2] / h, 0, n[0] / h],
      s = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]],
      k = s[1] < 0 ? -1 : 1,
      b = this.p.length / 3,
      d = (a: number[], c: number[]) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    for (const q of v) {
      this.p.push(q[0], q[1], q[2]);
      this.n.push(n[0], n[1], n[2]);
      this.c.push(luz * this.tom[0], luz * this.tom[1], luz * this.tom[2]);
      this.u.push(d(q, t) / ESCALA, (d(q, s) * k) / ESCALA);
    }
    for (let i = 1; i < v.length - 1; i++) this.i.push(b, b + i, b + i + 1);
  }
  /** Barra inclinada de seção quadrada, em metros. */
  barra(a: number[], b: number[], r: number, luz: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      h = Math.hypot(dx, dz),
      l = Math.hypot(h, dy);
    if (h < 1e-4) return;
    const n = [-dz / h, 0, dx / h],
      c = [((-dx / h) * dy) / l, h / l, ((-dz / h) * dy) / l],
      P = (o: number[], s: number, t: number) =>
        [0, 1, 2].map((i) => o[i] + n[i] * s * r + c[i] * t * r);
    this.quad([P(a, 1, 1), P(b, 1, 1), P(b, -1, 1), P(a, -1, 1)], c, luz);
    this.quad(
      [P(a, -1, -1), P(b, -1, -1), P(b, 1, -1), P(a, 1, -1)],
      c.map((k) => -k),
      luz,
    );
    this.quad([P(a, 1, -1), P(b, 1, -1), P(b, 1, 1), P(a, 1, 1)], n, luz);
    this.quad(
      [P(b, -1, -1), P(a, -1, -1), P(a, -1, 1), P(b, -1, 1)],
      n.map((k) => -k),
      luz,
    );
  }
  /** Sólido de revolução: perfil [raio, altura] de baixo para cima. */
  torno(x: number, z: number, perfil: [number, number][], n: number, luz = 1) {
    for (let j = 1; j < perfil.length; j++) {
      const [r0, y0] = perfil[j - 1],
        [r1, y1] = perfil[j],
        dr = r1 - r0,
        dy = y1 - y0,
        l = Math.hypot(dr, dy);
      if (l < 1e-6) continue;
      const nr = dy / l,
        ny = -dr / l,
        b = this.p.length / 3;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        for (const [r, y] of [
          [r0, y0],
          [r1, y1],
        ]) {
          this.p.push(x + r * c, y, z + r * s);
          this.n.push(nr * c, ny, nr * s);
          this.u.push((a * Math.max(r0, r1)) / ESCALA, (Math.abs(ny) > 0.9 ? r : y) / ESCALA);
          this.c.push(luz * this.tom[0], luz * this.tom[1], luz * this.tom[2]);
        }
      }
      for (let i = 0; i < n; i++) {
        const k = b + i * 2;
        if (r1 > 1e-6) this.i.push(k, k + 1, k + 3);
        if (r0 > 1e-6) this.i.push(k, k + 3, k + 2);
      }
    }
  }
  /** Copia outra malha para cá, com giro, escala e posição. */
  juntar(o: Balde, x: number, y: number, z: number, giro: number, e: number, luz: number) {
    const b = this.p.length / 3,
      a = (giro * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    for (let i = 0; i < o.p.length; i += 3) {
      this.p.push(
        x + (o.p[i] * c - o.p[i + 2] * s) * e,
        y + o.p[i + 1] * e,
        z + (o.p[i] * s + o.p[i + 2] * c) * e,
      );
      this.n.push(o.n[i] * c - o.n[i + 2] * s, o.n[i + 1], o.n[i] * s + o.n[i + 2] * c);
      this.c.push(o.c[i] * luz, o.c[i + 1] * luz, o.c[i + 2] * luz);
    }
    for (const v of o.u) this.u.push(v);
    for (const v of o.i) this.i.push(b + v);
  }
  /** Junta outra malha com a mesma orientação, `y` metros acima. */
  subir(o: Balde, y: number) {
    const b = this.p.length / 3;
    for (let i = 0; i < o.p.length; i++) this.p.push(i % 3 === 1 ? o.p[i] + y : o.p[i]);
    for (const v of o.n) this.n.push(v);
    for (const v of o.c) this.c.push(v);
    for (const v of o.u) this.u.push(v);
    for (const v of o.i) this.i.push(b + v);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
export type Baldes = Map<string, Balde>;
export const pega = (b: Baldes, k: string) => {
  let r = b.get(k);
  if (!r) {
    b.set(k, (r = new Balde()));
    const v = k.indexOf('~v');
    if (v > 0) {
      const cor = tomDe(k.slice(v + 2)),
        liso = k.startsWith('obj:liso');
      r.pinta = (t) => {
        if (!liso) return naMadeira(t, cor);
        const s = t[0] + t[1] + t[2];
        return s < 0.25
          ? t
          : (cor.map(
              (c) => c * Math.min(1.2, s),
            ) as typeof t); /* no liso, o que é escuro é ferro */
      };
    }
  }
  return r;
};
/** Tonalidade escolhida, no nome do material. */
const til = (cor?: string) => (cor ? '~' + cor : '');
/** Material de uma peça de madeira ou de pedra com a tonalidade dela. `toda`: tudo é da mesma peça, até o que usa textura de parede ou piso. */
const tinta = (m: string, c?: { madeira?: string; pedra?: string }, toda = false) =>
  m === 'obj:madeira' || m === 'obj:realista/madeira_obj'
    ? c?.madeira
      ? m + '~v' + c.madeira
      : m
    : m === 'obj:liso'
      ? c?.pedra
        ? m + '~v' + c.pedra
        : m
      : m === 'obj:realista/cantaria' || (toda && !m.startsWith('obj:'))
        ? m + til(c?.pedra)
        : m;
/** Material da ponte `c`. */
export const daPonte = (m: string, c: { mat: string; cor?: string }) =>
  tinta(m, c.mat === 'ponte_pedra' ? { pedra: c.cor } : { madeira: c.cor }, true);

export interface Opcoes {
  /** Altura visível de cada parede (corte em planta, ou parede rebaixada na vista inclinada). */
  alturaParede: (nx: number, nz: number, a?: string, b?: string) => number;
  luz: number;
  telhado: boolean;
  /** Dá espessura ao piso, para a vista de interior. */
  laje?: boolean;
  /** Janelas com luz atrás do vidro. */
  acesa?: (t: Trecho) => boolean;
  /** Altura máxima das colunas (corte em planta). */
  corte: number;
  /** Objeto que não deve ser desenhado, por estar sendo arrastado. */
  sem?: Set<string>;
}

/** Recorta o polígono por cada quadrado que ele toca. */
function porQuadrado(f: Forma, faz: (pts: Ponto[], x: number, y: number) => void) {
  const xs = f.pontos.map((p) => p.x),
    ys = f.pontos.map((p) => p.y);
  for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x < Math.max(...xs); x++) {
      let v = f.pontos;
      for (const [e, l, s] of [
        ['x', x, 1],
        ['x', x + 1, -1],
        ['y', y, 1],
        ['y', y + 1, -1],
      ] as ['x' | 'y', number, number][]) {
        const r: Ponto[] = [];
        for (let i = 0; i < v.length; i++) {
          const a = v[i],
            b = v[(i + 1) % v.length],
            da = (a[e] - l) * s,
            db = (b[e] - l) * s;
          if (da >= 0) r.push(a);
          if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
            const t = da / (da - db);
            r.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
          }
        }
        v = r;
        if (v.length < 3) break;
      }
      if (v.length < 3) continue;
      const u = v.filter((p, i) => {
        const q = v[(i + 1) % v.length];
        return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 1e-7;
      });
      let ar = 0;
      u.forEach((p, i) => {
        const q = u[(i + 1) % u.length];
        ar += p.x * q.y - q.x * p.y;
      });
      if (u.length > 2 && Math.abs(ar) > 1e-5) faz(u, x, y);
    }
}

/** O caminho continua por dentro da muralha: pedaços da faixa dele recortados pelo piso (convexo) da galeria. */
function passagem(p: Projeto, piso: Ponto[], faz: (c: Caminho, v: Ponto[]) => void) {
  const s = Math.sign(
    piso.reduce((a, q, i) => {
      const r = piso[(i + 1) % piso.length];
      return a + q.x * r.y - r.x * q.y;
    }, 0),
  );
  for (const c of p.caminhos ?? []) {
    if (ehPonte(c) || c.redondo || c.mat === 'agua') continue;
    const v = suave(c.pontos, c.reto),
      w = c.largura / 2;
    for (let i = 1; i < v.length; i++) {
      const a = v[i - 1],
        b = v[i],
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        dx = (b.x - a.x) / l,
        dy = (b.y - a.y) / l,
        k = 0.06;
      let q: Ponto[] = [
        [-k, -w],
        [l + k, -w],
        [l + k, w],
        [-k, w],
      ].map(([t, n]) => ({ x: a.x + dx * t - dy * n, y: a.y + dy * t + dx * n }));
      for (let j = 0; j < piso.length && q.length; j++) {
        const e = piso[j],
          f = piso[(j + 1) % piso.length],
          d = (m: Ponto) => ((f.x - e.x) * (m.y - e.y) - (f.y - e.y) * (m.x - e.x)) * s,
          r: Ponto[] = [];
        q.forEach((m, z) => {
          const n = q[(z + 1) % q.length],
            u = d(m),
            o = d(n);
          if (u >= 0) r.push(m);
          if ((u > 0 && o < 0) || (u < 0 && o > 0)) {
            const t = u / (u - o);
            r.push({ x: m.x + (n.x - m.x) * t, y: m.y + (n.y - m.y) * t });
          }
        });
        q = r;
      }
      if (q.length > 2) faz(c, q);
    }
  }
}
const MATERIAIS: Record<string, string> = {
    copa: 'obj:copa',
    madeira: 'obj:madeira',
    tecido: 'obj:tecido',
    liso: 'obj:liso',
    fogo: 'obj:fogo',
    pedra: 'parede:pedra',
  },
  REAIS: Record<string, string> = {
    ...MATERIAIS,
    madeira: 'obj:realista/madeira_obj',
    tecido: 'obj:realista/tecido',
    pedra: 'parede:realista/castelo',
  },
  linear = new Map<string, [number, number, number]>();
const tomDe = (c: string) => {
  let r = linear.get(c);
  if (!r) {
    const k = new THREE.Color(c);
    linear.set(c, (r = [k.r, k.g, k.b]));
  }
  return r;
};
/** Troca a cor da madeira, mantendo as peças mais claras e mais escuras do móvel. */
const naMadeira = (c: [number, number, number], m: [number, number, number]) => {
  const k = Math.max(0.5, Math.min(1.7, Math.sqrt((c[0] + c[1] + c[2]) / 0.33)));
  return m.map((v) => Math.min(1, v * k)) as [number, number, number];
};
/** As folhas claras e escuras continuam diferentes entre si. */
const naFolha = (c: [number, number, number], m: [number, number, number]) => {
  const k = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 0.13;
  return m.map((v) => Math.min(1, v * k)) as [number, number, number];
};
/** Malhas de um objeto, em volta da origem. */
export function montarObjeto(
  o: Pick<Objeto, 'tipo' | 'medida' | 'cor' | 'madeira'>,
  altura: number,
  estilo?: Estilo,
  /** cor das folhas das plantas do jardim */ folha?: string,
): Baldes {
  const d = def(o);
  if (d.malhas) return d.malhas;
  const B: Baldes = new Map(),
    b = (m: string, c: string) => {
      const g = pega(B, ((estilo ?? d.estilo) === 'realista' ? REAIS : MATERIAIS)[m]);
      g.tom =
        m === 'madeira' && o.madeira
          ? naMadeira(tomDe(c), tomDe(o.madeira))
          : folha && d.grupo === 'jardim' && FOLHAS.includes(c)
            ? naFolha(tomDe(c), tomDe(folha))
            : tomDe(c);
      return g;
    };
  const pena: Pena = {
    cor: o.cor ?? d.cor ?? '#888888',
    alturaAndar: altura,
    larg: d.larg,
    prof: d.prof,
    cx: (m, c, x0, y0, z0, x1, y1, z1) => b(m, c).caixa(x0, y0, z0, x1, y1, z1),
    roda: (m, c, r, y, n) => {
      b(m, c).roda(r, y, n);
    },
    torno: (m, c, x, z, p, n = 14) => b(m, c).torno(x, z, p, n),
    disco: (m, c, x, z, r, y0, y1, n = 16) =>
      b(m, c).torno(
        x,
        z,
        [
          [0, y0],
          [r, y0],
          [r, y1],
          [0, y1],
        ],
        n,
      ),
  };
  d.montar(pena);
  return B;
}

/** Malhas de um andar. Cada casa é montada à parte, no próprio nível do terreno. */
export function montarAndar(p: Projeto, i: number, o: Opcoes): Baldes {
  return montarObjetos(p, i, o, montarEstrutura(p, i, o));
}
/** Tudo menos os objetos: não depende deles. */
export function montarEstrutura(p: Projeto, i: number, o: Opcoes): Baldes {
  const cs = casas(p);
  if (!cs) return montarParte(p, i, o);
  const B: Baldes = new Map();
  for (const c of cs) for (const [k, g] of montarParte(c.p, i, o)) pega(B, k).subir(g, c.y);
  return B;
}
export function montarObjetos(p: Projeto, i: number, o: Opcoes, B: Baldes = new Map()): Baldes {
  const an = p.andares[i],
    y0 = base(p, i) + 0.02;
  for (const q of an.objetos) {
    const d = def(q);
    if (!d || d.malhas || o.sem?.has(q.id) || (p.onde === 'mar' && ehPlanta(q))) continue; // as importadas são instâncias, no motor
    if (o.telhado && coberto(p, an, q.x, q.y)) continue; // sob o telhado ninguém vê
    const h = d.grupo === 'estrutura' ? Math.min(peDireito(p, i, q.x, q.y), o.corte) : an.altura;
    for (const [k, g] of montarObjeto(
      q,
      h / (d.grupo === 'estrutura' ? q.escala : 1),
      undefined,
      p.vida?.neve && ehPlanta(q) ? '#c9d2d6' : p.cores?.arvores,
    ))
      pega(B, k).juntar(
        g,
        q.x * Q,
        y0 + apoio(an, q, p.caminhos),
        q.y * Q,
        q.giro,
        q.escala,
        o.luz,
      );
  }
  return B;
}
function montarParte(p: Projeto, i: number, o: Opcoes): Baldes {
  const real = estiloDe(p) === 'realista',
    an = p.andares[i],
    y0 = base(p, i) + 0.02,
    B: Baldes = new Map(),
    amb = new Map(p.ambientes.map((a) => [a.id, a])),
    H = an.altura,
    e0 = ESP / 2,
    fura = vaos(p, i),
    teto = tetos(p, i),
    L = o.luz,
    piso = (id: string) =>
      pega(B, 'piso:' + (amb.get(id)?.piso ?? 'pedra') + til(amb.get(id)?.tomPiso));
  const nivel = (k: string) =>
      k in an.celulas ? Math.max(0, Math.min(an.niveis?.[k] ?? 0, H - 2)) : 0,
    face = (id: string) =>
      pega(B, 'parede:' + (amb.get(id)?.parede ?? 'pedra') + til(amb.get(id)?.tomParede)),
    sob = i ? p.andares[i - 1] : undefined;
  if (!i)
    sustentar(
      an,
      y0,
      real,
      L,
      (m) => pega(B, tinta(m, { madeira: an.tomSustento, pedra: an.tomSustento })),
      face,
    );
  // entre o último degrau e a borda da abertura continua o piso
  for (const v of fura.patamar) {
    const c = v.reduce((s, q) => ({ x: s.x + q.x / v.length, y: s.y + q.y / v.length }), {
        x: 0,
        y: 0,
      }),
      a = ambienteEm(an, c.x, c.y);
    if (a === undefined) continue;
    const t = y0 + nivelEm(an, c.x, c.y) + 0.002;
    piso(a).chapa(v, t, true, L);
    face(a).prisma(v, y0 - 0.2, t - 0.006, L);
  }
  for (const k in an.celulas) {
    const [x, y] = lerChave(k),
      h = nivel(k),
      a = an.celulas[k],
      x0 = x * Q,
      x1 = x0 + Q,
      z0 = y * Q,
      z1 = z0 + Q,
      t = y0 + h;
    if (fura.cel.has(k))
      for (const v of subtrai(
        [
          { x, y },
          { x: x + 1, y },
          { x: x + 1, y: y + 1 },
          { x, y: y + 1 },
        ],
        fura.furos,
      ))
        piso(a).chapa(v, t, true, L);
    else
      piso(a).quad(
        [
          [x0, t, z1],
          [x1, t, z1],
          [x1, t, z0],
          [x0, t, z0],
        ],
        [0, 1, 0],
        L,
      );
    // lados dos degraus entre pisos de alturas diferentes
    if (h)
      for (const [dx, dy, u, v] of [
        [0, 1, [x0, z1], [x1, z1]],
        [0, -1, [x1, z0], [x0, z0]],
        [1, 0, [x1, z1], [x1, z0]],
        [-1, 0, [x0, z0], [x0, z1]],
      ] as [number, number, number[], number[]][]) {
        const m = nivel(chave(x + dx, y + dy));
        if (m < h)
          face(a).quad(
            [
              [u[0], y0 + m, u[1]],
              [v[0], y0 + m, v[1]],
              [v[0], t, v[1]],
              [u[0], t, u[1]],
            ],
            [dx, 0, dy],
            L,
          );
        if (m < h && chave(x + dx, y + dy) in an.celulas) {
          const [q, tom] = capa(real),
            g = pega(B, q),
            r = 0.17,
            s = 0.025,
            a = [Math.min(u[0], v[0]), Math.min(u[1], v[1])],
            b = [Math.max(u[0], v[0]), Math.max(u[1], v[1])];
          if (dx) {
            a[0] += dx > 0 ? -r : -s;
            b[0] += dx > 0 ? s : r;
          } else {
            a[1] += dy > 0 ? -r : -s;
            b[1] += dy > 0 ? s : r;
          }
          g.tom = tom;
          g.caixa(a[0], t - 0.06, a[1], b[0], t + 0.006, b[1], 1, L);
        }
      }
    // laje do que fica no ar, como uma varanda
    if (o.laje && i && fura.cel.has(k))
      for (const v of subtrai(
        [
          { x, y },
          { x: x + 1, y },
          { x: x + 1, y: y + 1 },
          { x, y: y + 1 },
        ],
        fura.furos,
      ))
        face(a).prisma(v, y0 - 0.2, y0 - 0.004, L);
    else if (
      sob &&
      !fura.cel.has(k) &&
      (o.laje || (!(k in sob.celulas) && dentroDeForma(sob, x + 0.5, y + 0.5) === undefined))
    ) {
      const s = (dx: number, dy: number) => {
        const q = chave(x + dx, y + dy);
        return q in an.celulas || (!o.laje && q in sob.celulas) ? 0 : e0;
      };
      face(a).caixa(
        x0 - s(-1, 0),
        y0 - 0.2,
        z0 - s(0, -1),
        x1 + s(1, 0),
        y0 - 0.004,
        z1 + s(0, 1),
        1,
        L,
      );
    }
  }
  an.formas.forEach((f, j) => {
    if (!f.amb) return;
    const fn = Math.max(0, Math.min(f.nivel ?? 0, H - 2)),
      dy = 0.003 * (j + 1);
    porQuadrado(f, (v, x, y) => {
      const k = chave(x, y),
        t = y0 + Math.max(nivel(k), fn) + dy;
      for (const u of fura.cel.has(k) ? subtrai(v, fura.furos) : [v])
        piso(f.amb!).chapa(u, t, true, L);
    });
    if (!i && !fn && amb.get(f.amb)?.muralha === f.amb)
      passagem(p, f.pontos, (c, v) => {
        const g = pega(B, 'terreno:' + c.mat + til(c.cor));
        g.tom = !c.cor && c.mat === 'realista/terra' ? tomDe('#99aab2') : [1, 1, 1];
        g.chapa(v, y0 + dy + 0.008, true, L);
      });
    /* a mesma cor do caminho lá fora */ if (fn) face(f.amb).prisma(f.pontos, y0, y0 + fn, L);
    if (i && o.laje && !fura.cel.size) face(f.amb).prisma(f.pontos, y0 - 0.2, y0 - 0.004, L);
  });
  const mat = (a?: Ambiente, b?: Ambiente) =>
      'parede:' + ((a ?? b)?.parede ?? 'pedra') + til((a ?? b)?.tomParede),
    pilar = new Map<
      string,
      {
        h: number;
        pe: number;
        m: string;
        redondo: boolean;
        x: number;
        y: number;
        capa: boolean;
        pedra?: string;
      }
    >(),
    e = ESP / 2,
    rochas = new Map<string, Beira[]>();
  const todosT = trechos(an),
    daRocha = todosT.filter(
      (t) => (t.a === undefined) !== (t.b === undefined) && amb.get((t.a ?? t.b)!)?.caverna,
    ),
    ehRocha = new Set(daRocha),
    coberta = (t: Trecho) =>
      o.telhado &&
      !(
        p.andares[i + 1] &&
        ambienteEm(p.andares[i + 1], (t.p.x + t.q.x) / 2, (t.p.y + t.q.y) / 2) !== undefined
      );
  for (const t of todosT) {
    // do lado de fora, cercas e muros sobem e descem com o terreno
    const l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y),
      [na, nb] = niveis(an, t),
      nv = Math.max(na, nb),
      fora = !!an.relevo && !t.a && !t.b,
      sobe = t.a || t.b ? Math.max(t.a ? teto(t.a) : 0, t.b ? teto(t.b) : 0) : an.altura,
      H =
        sobe -
        (i + 1 < p.andares.length && sobe === an.altura ? 0.03 : 0) +
        (fora ? nv : 0) /* a parede não chega ao piso de cima, para não aparecer nele */,
      pe = !fora
        ? i
          ? -0.04
          : an.relevo
            ? -0.1
            : 0
        : Math.min(0, na, nb, nivelEm(an, t.p.x, t.p.y), nivelEm(an, t.q.x, t.q.y)),
      solto = fora ? Math.min(nv, nivelEm(an, t.p.x, t.p.y), nivelEm(an, t.q.x, t.q.y)) : nv,
      baixa = t.tipo === 'baixa',
      hv = baixa
        ? Math.min(nv + (t.modelo?.tipo === 'ameia' ? 0.77 : ALTURA_BAIXA), H)
        : Math.min(
            o.alturaParede(
              ...(ehRocha.has(t)
                ? rumo(daRocha, t)
                : ([-(t.q.y - t.p.y) / l, (t.q.x - t.p.x) / l] as [number, number])),
              t.a,
              t.b,
            ) + nv,
            H,
          ),
      A = t.a ? amb.get(t.a) : undefined,
      C = t.b ? amb.get(t.b) : undefined,
      ma = mat(A, C),
      mb = mat(C, A);
    if (ehRocha.has(t)) {
      const teto = coberta(t),
        q = { t, topo: teto ? y0 + sobe + 0.024 : y0 + hv, pe: y0 + pe, teto };
      rochas.get(ma)?.push(q) ?? rochas.set(ma, [q]);
    }
    const cx = (
      m: string,
      s0: number,
      s1: number,
      d0: number,
      d1: number,
      b0: number,
      b1: number,
      topo: number,
    ) => {
      const u = Math.min(b1, hv);
      if (u > b0 && s1 > s0)
        pega(B, m).parede(
          t.p,
          t.q,
          s0,
          s1,
          d0,
          d1,
          y0 + b0,
          y0 + u,
          b1 >= hv - 0.001 ? topo : 1,
          L,
        );
    };
    const bloco = (s0: number, s1: number, b0: number, b1: number) => {
      if (ma === mb) cx(ma, s0, s1, -e, e, b0, b1, 0.5);
      else {
        cx(ma, s0, s1, -e, 0, b0, b1, 0.5);
        cx(mb, s0, s1, 0, e, b0, b1, 0.5);
      }
    };
    const peca = (a: number, b: number, de: number, ate: number, porta: boolean, vidro = 'vidro') =>
      abertura(
        {
          p: t.p,
          q: t.q,
          a,
          b,
          y0: y0 + nv,
          de,
          ate,
          corte: hv >= H - 0.001 ? Infinity : hv - nv,
          e,
          ma,
          mb,
          luz: L,
          vidro,
          real,
          modelo: t.modelo,
          lado: ladoDe(t),
          balde: (m) => pega(B, tinta(m, t.modelo)),
        },
        porta,
      );
    const v0 = t.malha ? e : 0,
      v1 = l * Q - v0;
    if (baixa) {
      cerca({
        p: t.p,
        q: t.q,
        y: y0 + nv,
        pe: y0 + (vazada(t.modelo) ? solto : pe),
        d: fora || na === nb || !vazada(t.modelo) ? 0 : na > nb ? -0.07 : 0.07,
        e,
        ma,
        mb,
        luz: L,
        real,
        modelo: t.modelo,
        malha: t.malha,
        balde: (m) => pega(B, tinta(m, t.modelo)),
      });
      if (vazada(t.modelo)) continue;
    } else if (t.tipo === 'parede') bloco(v0, v1, pe, H);
    else if (t.tipo === 'porta') {
      const hp = Math.min(nv + (l > 1.5 ? 2.7 : 2.15), H - 0.3),
        j = 0.1;
      if (nv > pe) bloco(v0 + j, v1 - j, pe, nv);
      bloco(v0, v0 + j, pe, H);
      bloco(v1 - j, v1, pe, H);
      bloco(v0 + j, v1 - j, hp, H);
      if (real || t.modelo?.tipo || t.modelo?.aberta) peca(v0 + j, v1 - j, 0, hp - nv, true);
      else cx('porta' + til(t.modelo?.madeira), v0 + j, v1 - j, -0.05, 0.05, nv, hp, 1);
    } else {
      const fina = t.modelo?.tipo === 'seteira',
        s = nv + (fina ? 0.75 : 0.95),
        u = Math.min(nv + (fina ? 2.2 : 2.05), H - 0.3),
        j = fina ? (v1 - v0) / 2 - 0.14 : 0.12;
      bloco(v0, v0 + j, pe, H);
      bloco(v1 - j, v1, pe, H);
      bloco(v0 + j, v1 - j, pe, s);
      bloco(v0 + j, v1 - j, u, H);
      if (real || t.modelo)
        peca(v0 + j, v1 - j, s - nv, u - nv, false, o.acesa?.(t) ? 'vidro:aceso' : 'vidro');
      else cx(o.acesa?.(t) ? 'vidro:aceso' : 'vidro', v0 + j, v1 - j, -0.03, 0.03, s, u, 1);
    }
    for (const q of [t.p, t.q]) {
      const k = `${q.x.toFixed(3)},${q.y.toFixed(3)}`,
        u = pilar.get(k);
      if (!u)
        pilar.set(k, {
          h: hv,
          pe,
          m: ma,
          redondo: !t.malha,
          x: q.x,
          y: q.y,
          capa: baixa,
          pedra: t.modelo?.pedra,
        });
      else {
        u.pe = Math.min(u.pe, pe);
        if (hv > u.h) {
          u.h = hv;
          u.m = ma;
          u.capa = baixa;
          u.pedra = t.modelo?.pedra;
        }
        u.redondo &&= !t.malha;
      }
    }
  }
  for (const [m, l] of rochas) encosta(pega(B, m), an, l, e, L);
  for (const u of pilar.values()) {
    const g = pega(B, u.m);
    if (!u.redondo)
      g.caixa(u.x * Q - e, y0 + u.pe, u.y * Q - e, u.x * Q + e, y0 + u.h, u.y * Q + e, 0.5, L);
    else {
      g.torno(
        u.x * Q,
        u.y * Q,
        [
          [e, y0 + u.pe],
          [e, y0 + u.h],
        ],
        10,
        L,
      );
      g.chapa(
        Array.from({ length: 10 }, (_, j) => ({
          x: u.x + (e / Q) * Math.cos((j * Math.PI) / 5),
          y: u.y + (e / Q) * Math.sin((j * Math.PI) / 5),
        })),
        y0 + u.h,
        true,
        0.5 * L,
      );
    }
    if (u.capa) {
      const [m, tom] = capa(real),
        c = pega(B, tinta(m, u)),
        r = e + 0.036,
        t = y0 + u.h;
      c.tom = tom;
      u.redondo
        ? c.torno(
            u.x * Q,
            u.y * Q,
            [
              [r, t - 0.071],
              [r, t + 0.001],
              [0, t + 0.001],
            ],
            14,
            L,
          )
        : c.caixa(u.x * Q - r, t - 0.071, u.y * Q - r, u.x * Q + r, t + 0.001, u.y * Q + r, 1, L);
    }
  }
  for (const s of an.escadas) {
    const v = lance(s, an),
      mad = real ? 'obj:realista/madeira_obj' : 'obj:madeira',
      corMad = s.madeira ? { madeira: s.cor } : undefined,
      g = pega(
        B,
        s.madeira ? tinta(mad, corMad) : (real ? 'escada:realista/degrau' : 'escada') + til(s.cor),
      ),
      R = v.topo - v.base || 1;
    v.degraus.forEach((d, j) => {
      const l = L * (0.5 + (0.5 * (d.ate - v.base)) / R) * (j % 2 ? 0.82 : 1.06);
      g.tom = s.madeira ? (real ? [0.42, 0.27, 0.17] : [0.45, 0.27, 0.14]) : [1, 1, 1];
      g.prisma(d.pol, y0 + d.de, y0 + d.ate - (v.chega && d.ate > v.topo - 0.01 ? 0.03 : 0), l);
      if (d.beira)
        g.chapa(
          d.beira,
          y0 + d.ate - (v.chega && d.ate > v.topo - 0.01 ? 0.03 : 0) + 0.004,
          true,
          l * 0.45,
        );
    });
    if (s.caracol)
      pega(B, s.madeira ? tinta(mad, corMad) : 'obj:liso').torno(
        s.pontos[0].x * Q,
        s.pontos[0].y * Q,
        [
          [0.09, y0 + v.base],
          [0.09, y0 + v.topo + (s.corrimao ? 0.95 : 0)],
          [0, y0 + v.topo + (s.corrimao ? 0.95 : 0)],
        ],
        12,
        0.3 * L,
      );
    if (s.corrimao) {
      const c = pega(B, s.madeira ? tinta(mad, corMad) : 'obj:liso');
      c.tom = s.madeira ? (real ? [0.26, 0.16, 0.1] : [0.33, 0.18, 0.09]) : [0.05, 0.051, 0.057];
      for (const t of v.trilhos)
        t.forEach((q, j) => {
          const P = (k: number): number[] => [t[k].x * Q, y0 + t[k].h + 0.9, t[k].y * Q],
            r = s.madeira ? 0.03 : 0.015;
          if (j) c.barra(P(j - 1), P(j), s.madeira ? 0.04 : 0.025, L);
          if (j % 2 === 0 || j === t.length - 1)
            c.caixa(
              q.x * Q - r,
              y0 + q.h - 0.03,
              q.y * Q - r,
              q.x * Q + r,
              y0 + q.h + 0.9,
              q.y * Q + r,
              1,
              L,
            );
        });
    }
  }
  if (o.telhado) {
    const an2: Andar | undefined = p.andares[i + 1],
      cima = an2?.celulas ?? {},
      chega = vaos(p, i + 1),
      tDe = (a: string) => y0 + teto(a),
      t = y0 + H,
      b = e + 0.06,
      lt = L * (0.72 + (0.33 * (i + 1)) / p.andares.length),
      g = pega(B, 'telhado:' + telhadoDe(p) + til(p.tomTelhado));
    // onde uma forma livre do andar de cima passa, o telhado fica rente, para não furar o piso dela
    const toca = (x: number, y: number) =>
        !!an2?.formas.some(
          (f) =>
            f.amb &&
            Math.min(...f.pontos.map((q) => q.x)) < x + 1 &&
            Math.max(...f.pontos.map((q) => q.x)) > x &&
            Math.min(...f.pontos.map((q) => q.y)) < y + 1 &&
            Math.max(...f.pontos.map((q) => q.y)) > y,
        ),
      vazado = (x: number, y: number) =>
        chega.cel.has(chave(x, y)) && !!an2 && dentroDeForma(an2, x + 0.5, y + 0.5) !== undefined;
    let borda: Trecho[] | undefined;
    const feito = telhados(p, i, { telha: g, parede: (a) => face(a), t, tDe, luz: lt }, vazado);
    for (const k in an.celulas)
      if (!(k in cima) && !feito.celulas.has(k) && !amb.get(an.celulas[k])?.aberto) {
        const [x, y] = lerChave(k);
        if (vazado(x, y)) continue;
        const t = tDe(an.celulas[k]),
          rente = toca(x, y),
          viz = (dx: number, dy: number) =>
            (chave(x + dx, y + dy) in an.celulas &&
              !amb.get(an.celulas[chave(x + dx, y + dy)])?.aberto) ||
            chave(x + dx, y + dy) in cima ||
            dentroDeForma(an, x + dx + 0.5, y + dy + 0.5)
              ? 0
              : b;
        g.caixa(
          x * Q - viz(-1, 0),
          t - 0.02,
          y * Q - viz(0, -1),
          (x + 1) * Q + viz(1, 0),
          t + (rente ? 0.002 : LAJE),
          (y + 1) * Q + viz(0, 1),
          1,
          lt,
        );
      }
    for (const f of an.formas)
      if (f.amb && !feito.formas.has(f.id) && !amb.get(f.amb)?.aberto) {
        const t = tDe(f.amb);
        if (amb.get(f.amb)?.caverna) {
          borda ??= trechos(an).filter((q) => q.a === undefined || q.b === undefined);
          porQuadrado(f, (v, x, y) => {
            if (!(chave(x, y) in cima || vazado(x, y))) cupula(face(f.amb!), borda!, v, t, lt);
          });
          continue;
        }
        porQuadrado(f, (v, x, y) => {
          if (chave(x, y) in cima || vazado(x, y)) return;
          g.chapa(v, t + (toca(x, y) ? 0.002 : LAJE), true, lt);
          g.chapa(v, t - 0.02, false, lt);
        });
        for (const [j, q] of f.pontos.entries())
          for (const [u, v] of beiradas(q, f.pontos[(j + 1) % f.pontos.length], b, an2))
            g.parede(
              u,
              v,
              0,
              Math.hypot(v.x - u.x, v.y - u.y) * Q,
              -b,
              b,
              t - 0.02,
              t + LAJE,
              1,
              lt,
            );
      }
    // forro: fecha o cômodo por baixo do telhado, para quem olha de baixo ou pela janela
    const forro = pega(B, real ? 'obj:realista/madeira_obj' : 'obj:madeira');
    forro.tom = [0.8, 0.74, 0.68];
    const cobre = (a: string) => !amb.get(a)?.aberto;
    for (const k in an.celulas) {
      const a = an.celulas[k],
        [x, y] = lerChave(k);
      if (k in cima || !cobre(a) || vazado(x, y)) continue;
      const h = tDe(a) - 0.024;
      forro.quad(
        [
          [x * Q, h, y * Q],
          [(x + 1) * Q, h, y * Q],
          [(x + 1) * Q, h, (y + 1) * Q],
          [x * Q, h, (y + 1) * Q],
        ],
        [0, -1, 0],
        lt,
      );
    }
    for (const f of an.formas)
      if (f.amb && cobre(f.amb))
        porQuadrado(f, (v, x, y) => {
          if (!(chave(x, y) in cima) && !vazado(x, y))
            forro.chapa(v, tDe(f.amb!) - 0.024, false, lt);
        });
    const s = superficie(g);
    lembra(p, i, s);
    if (p.noTelhado?.some((q) => andarDoTelhado(p, q.x, q.y) === i))
      desenhaNoTelhado(p, i, s, {
        telha: g,
        parede: (a) => face(a),
        liso: (tom) => {
          const c = pega(B, 'obj:liso');
          c.tom = tom;
          return c;
        },
        vidro: pega(B, 'vidro:aceso'),
        luz: lt,
        noite: !!o.acesa,
      });
  }
  return B;
}

/** Sombreado suave no pé das paredes, do lado de dentro. */
export function rodape(p: Projeto, i: number): THREE.BufferGeometry {
  const P: number[] = [],
    C: number[] = [],
    I: number[] = [];
  for (const c of casas(p) ?? [{ p, y: 0 }]) pes(c.p, i, c.y, P, C, I);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
  g.setIndex(I);
  return g;
}
function pes(p: Projeto, i: number, sobe: number, P: number[], C: number[], I: number[]) {
  const an: Andar = p.andares[i],
    y = base(p, i) + 0.045 + sobe,
    y0 = y,
    larg = 0.55 / Q,
    e = ESP / 2 / Q,
    fura = vaos(p, i);
  const faixa = (v: Ponto[], h: number, a: number, a2: number) => {
    const b = P.length / 3;
    v.forEach((q, j) => {
      P.push(q.x * Q, h, q.y * Q);
      C.push(0, 0, 0, j < 2 ? a : a2);
    });
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // em curvas, a sombra de trechos vizinhos se encontra na bissetriz, sem frestas
  const juntas = new Map<string, Trecho[]>(),
    ponta = (q: Ponto) => `${q.x.toFixed(3)},${q.y.toFixed(3)}`;
  const lado = (t: Trecho, s: number) => {
    const l = Math.hypot(t.q.x - t.p.x, t.q.y - t.p.y),
      nx = (-(t.q.y - t.p.y) / l) * s,
      ny = ((t.q.x - t.p.x) / l) * s,
      m = { x: (t.p.x + t.q.x) / 2 + nx * 0.3, y: (t.p.y + t.q.y) / 2 + ny * 0.3 },
      sobe = nivelEm(an, m.x, m.y);
    if (fura.cel.has(chave(Math.floor(m.x), Math.floor(m.y)))) return;
    const f = (q: Ponto, d: number) => {
      let mx = nx,
        my = ny;
      if (!t.malha)
        for (const u of juntas.get(ponta(q)) ?? []) {
          if (u === t) continue;
          const k = Math.hypot(u.q.x - u.p.x, u.q.y - u.p.y),
            ux = (-(u.q.y - u.p.y) / k) * s,
            uy = ((u.q.x - u.p.x) / k) * s,
            c = nx * ux + ny * uy;
          if (c > 0.5) {
            mx = (nx + ux) / (1 + c);
            my = (ny + uy) / (1 + c);
          }
        }
      return { x: q.x + mx * d, y: q.y + my * d };
    };
    faixa([f(t.p, e), f(t.q, e), f(t.q, e + larg), f(t.p, e + larg)], y + sobe, 0.42, 0);
  };
  const ts = trechos(an);
  for (const t of ts)
    if (!t.malha)
      for (const q of [t.p, t.q]) {
        const k = ponta(q);
        juntas.set(k, [...(juntas.get(k) ?? []), t]);
      }
  for (const t of ts) {
    if (t.a) lado(t, -1);
    if (t.b) lado(t, 1);
  }
  // de cima, é esta sombra que mostra onde o piso muda de altura
  for (const k in an.niveis) {
    const [x, y] = lerChave(k),
      h = nivelEm(an, x + 0.5, y + 0.5);
    for (const [dx, dy, u, v] of [
      [0, 1, [0, 1], [1, 1]],
      [0, -1, [1, 0], [0, 0]],
      [1, 0, [1, 1], [1, 0]],
      [-1, 0, [0, 0], [0, 1]],
    ] as [number, number, number[], number[]][]) {
      const m = nivelEm(an, x + dx + 0.5, y + dy + 0.5);
      if (h <= m || !(chave(x + dx, y + dy) in an.celulas)) continue;
      const P = (c: number[], d: number): Ponto => ({ x: x + c[0] + dx * d, y: y + c[1] + dy * d });
      faixa([P(u, 0), P(v, 0), P(v, 0.3), P(u, 0.3)], y0 + m, 0.75, 0);
    }
  }
}
