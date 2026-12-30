/** Miniaturas dos lugares, montadas por código. Medidas em km de um mapa de 60 km; `chao` dá a altura do terreno ao redor do centro. */
import { RAIO_VULCAO } from '../mapa/fogo';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TipoMarco } from './modelo';
import { variada, type Tons } from '../tons';
type Chao = (x: number, z: number) => number;
const PEDRA = '#a39c8f',
  ESCURA = '#6f6a62',
  CAL = '#d8ccb4',
  MADEIRA = '#7a5636',
  TELHA = ['#a4523a', '#8f4632', '#b0623f', '#7d4a3a'],
  ARDOSIA = '#4f5a68',
  JADE = ['#3f5a5c', '#4a5560', '#6a4038', '#42504a'],
  FUNDO = 0.35;

class Obra {
  g: THREE.BufferGeometry[] = [];
  constructor(
    public chao: Chao,
    private semente: number,
    /** telhados curvos, de cantos erguidos */ readonly ori = false,
    private tons: Tons = {},
  ) {}
  /** Paredes e telhas na cor escolhida, com um pouco de diferença de uma casa para a outra. */
  private tom(k: 'parede' | 'telhado', cor: string, x: number, z: number) {
    const c = this.tons[k];
    return c
      ? '#' +
          variada(
            c,
            Math.abs(Math.sin(x * 91.7 + z * 47.3) * 437.5) % 1,
            undefined,
            this.tons.varia,
          ).getHexString()
      : cor;
  }
  acaso() {
    let t = (this.semente += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  entre(a: number, b: number) {
    return a + (b - a) * this.acaso();
  }
  por(g: THREE.BufferGeometry, cor: string, x: number, y: number, z: number, giro = 0, tomba = 0) {
    const s = g.index ? g.toNonIndexed() : g;
    s.deleteAttribute('uv');
    s.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(tomba, giro, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    s.computeVertexNormals();
    const c = new THREE.Color(cor),
      n = s.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    s.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.g.push(s);
  }
  /** Caixa apoiada no chão, com fundação enterrada para encostas. */
  caixa(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    cor: string,
    giro = 0,
    sobe = 0,
    y = this.chao(x, z),
  ) {
    const f = sobe ? 0 : FUNDO;
    this.por(new THREE.BoxGeometry(w, h + f, d), cor, x, y + sobe + (h - f) / 2, z, giro);
  }
  tubo(
    x: number,
    z: number,
    r: number,
    h: number,
    cor: string,
    topo = r,
    sobe = 0,
    y = this.chao(x, z),
    lados = 10,
  ) {
    const f = sobe ? 0 : FUNDO;
    this.por(new THREE.CylinderGeometry(topo, r, h + f, lados), cor, x, y + sobe + (h - f) / 2, z);
  }
  cone(
    x: number,
    z: number,
    r: number,
    h: number,
    cor: string,
    sobe: number,
    y = this.chao(x, z),
    lados = 10,
  ) {
    this.por(new THREE.ConeGeometry(r, h, lados), cor, x, y + sobe + h / 2, z, Math.PI / lados);
  }
  /** Telhado oriental: a encosta começa quase deitada, fica íngreme em cima, e os cantos se levantam. */
  curvo(x: number, y: number, z: number, w: number, d: number, h: number, cor: string, giro = 0) {
    const N = 4,
      a = (w / 2) * 1.32,
      b = (d / 2) * 1.4,
      c = Math.max(0.04 * w, a - b),
      v: number[] = [],
      P = (k: number, i: number): number[] => {
        const t = k / N,
          u = a + (c - a) * t,
          q = b * (1 - t),
          y = h * t ** 1.55,
          [sx, sz] = [
            [-1, -1],
            [0, -1],
            [1, -1],
            [1, 0],
            [1, 1],
            [0, 1],
            [-1, 1],
            [-1, 0],
          ][i % 8],
          canto = sx && sz ? (1 - t) ** 3 * h * 0.28 : 0;
        return [sx * u * (canto ? 1.05 : 0.97), y + canto, sz * q * (canto ? 1.05 : 0.97)];
      };
    for (let k = 0; k < N; k++)
      for (let i = 0; i < 8; i++) {
        const p = P(k, i),
          q = P(k, i + 1),
          r = P(k + 1, i + 1),
          s = P(k + 1, i);
        v.push(...p, ...r, ...q, ...p, ...s, ...r, ...p, ...q, ...r, ...p, ...r, ...s);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    this.por(g, cor, x, y, z, giro);
  }
  /** Chapéu de torre em dois andares, como um pagode. */
  pagode(x: number, z: number, r: number, cor: string, y: number) {
    for (const [s, sobe, a] of [
      [1.55, -0.35, 1],
      [1.15, 0.75, 1.7],
    ]) {
      const g = new THREE.LatheGeometry(
        [
          [0, a],
          [0.16, a * 0.62],
          [0.45, a * 0.26],
          [s, 0],
          [s * 1.02, 0.1],
        ]
          .map((q) => new THREE.Vector2(q[0] * r, q[1] * r))
          .reverse(),
        8,
      );
      this.por(g, cor, x, y + sobe * r, z, Math.PI / 8);
    }
    this.por(new THREE.CylinderGeometry(r * 0.5, r * 0.55, r * 0.7, 8), CAL, x, y + r * 0.6, z);
  }
  casa(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    giro: number,
    parede = CAL,
    telha = (this.ori ? JADE : TELHA)[Math.floor(this.acaso() * TELHA.length)],
  ) {
    parede = this.tom('parede', parede, x, z);
    telha = this.tom('telhado', telha, x, z);
    const y = this.chao(x, z);
    this.caixa(x, z, w, d, h, parede, giro, 0, y);
    if (this.ori) {
      this.curvo(x, y + h, z, w, d, h * 0.95, telha, giro);
      return;
    }
    const a = (w / 2) * 1.16,
      b = (d / 2) * 1.14,
      t = h * 0.85,
      v = (p: number[][]) => p.flat(),
      g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        v([
          [-a, 0, b],
          [a, 0, b],
          [a, t, 0],
          [-a, 0, b],
          [a, t, 0],
          [-a, t, 0],
          [a, 0, -b],
          [-a, 0, -b],
          [-a, t, 0],
          [a, 0, -b],
          [-a, t, 0],
          [a, t, 0],
          [a, 0, b],
          [a, 0, -b],
          [a, t, 0],
          [-a, 0, -b],
          [-a, 0, b],
          [-a, t, 0],
        ]),
        3,
      ),
    );
    this.por(g, telha, x, y + h, z, giro);
  }
  torre(x: number, z: number, r: number, h: number, telha?: string, cor = PEDRA) {
    if (telha) telha = this.tom('telhado', telha, x, z);
    const y = this.chao(x, z);
    this.tubo(x, z, r, h, cor, r * 0.92, 0, y);
    this.tubo(x, z, r * 1.18, r * 0.5, cor, r * 1.18, h, y);
    if (telha) {
      if (this.ori) this.pagode(x, z, r * 1.15, telha, y + h + r * 0.5);
      else this.cone(x, z, r * 1.3, r * 2.4, telha, h + r * 0.5, y);
    }
  }
  muro(a: [number, number], b: [number, number], h: number, e = 0.06, cor = PEDRA) {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)),
      giro = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) / n;
      this.caixa(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, l * 1.04, e, h, cor, giro);
    }
  }
  muralha(r: number, n: number, h: number) {
    const q = Array.from({ length: n }, (_, i): [number, number] => {
      const a = (i / n) * Math.PI * 2 + 0.3,
        k = r * (i % 2 ? 1.05 : 0.97);
      return [Math.cos(a) * k, Math.sin(a) * k];
    });
    q.forEach((p, i) => {
      if (i) this.muro(p, q[(i + 1) % n], h);
      this.torre(p[0], p[1], 0.085, h * 1.55);
    });
  }
  bairro(n: number, r0: number, r1: number, s = 1) {
    const l: [number, number][] = [];
    for (let k = 0; k < n * 14 && l.length < n; k++) {
      const a = this.acaso() * Math.PI * 2,
        r = r0 + (r1 - r0) * Math.sqrt(this.acaso()),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (l.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.2 * s)) continue;
      l.push([x, z]);
      this.casa(
        x,
        z,
        this.entre(0.17, 0.25) * s,
        this.entre(0.11, 0.15) * s,
        this.entre(0.09, 0.15) * s,
        -a + Math.PI / 2 + this.entre(-0.25, 0.25),
        this.acaso() < 0.75 ? CAL : '#b9a588',
      );
    }
  }
  castelo(s = 1) {
    const l = 0.36 * s,
      q: [number, number][] = [
        [-l, -l],
        [l, -l],
        [l, l],
        [-l, l],
      ];
    q.forEach((p, i) => {
      this.muro(p, q[(i + 1) % 4], 0.2 * s, 0.07 * s);
      this.torre(p[0], p[1], 0.095 * s, 0.36 * s, ARDOSIA);
    });
    this.caixa(0, -0.05 * s, 0.36 * s, 0.3 * s, 0.42 * s, '#b3ab9c');
    if (this.ori)
      this.curvo(
        0,
        this.chao(0, -0.05 * s) + 0.42 * s,
        -0.05 * s,
        0.36 * s,
        0.3 * s,
        0.2 * s,
        ARDOSIA,
      );
    this.torre(0.14 * s, -0.12 * s, 0.1 * s, 0.72 * s, ARDOSIA, '#b3ab9c');
    this.caixa(0, l, 0.16 * s, 0.13 * s, 0.28 * s, ESCURA);
  }
  pedra(x: number, z: number, r: number, cor = ESCURA, achata = 0.8, sobe = 0) {
    const g = new THREE.IcosahedronGeometry(r, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const h =
        Math.sin((p.getX(i) * 53) / r + (p.getY(i) * 91) / r + (p.getZ(i) * 37) / r + x * 9) *
          0.13 +
        1;
      p.setXYZ(i, p.getX(i) * h, p.getY(i) * h * achata, p.getZ(i) * h);
    }
    this.por(g, cor, x, this.chao(x, z) + sobe, z, this.acaso() * 6);
  }
  /** Direção em que o terreno mais desce: para o lado da água. */
  mar() {
    let m = Infinity,
      r = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        h =
          this.chao(Math.cos(a) * 1.1, Math.sin(a) * 1.1) +
          this.chao(Math.cos(a) * 0.7, Math.sin(a) * 0.7);
      if (h < m) {
        m = h;
        r = a;
      }
    }
    return r;
  }
}

const OBRAS: Record<
  Exclude<TipoMarco, 'area' | 'vortice' | 'vulcao'>,
  (o: Obra, agua: number) => void
> = {
  capital(o) {
    o.castelo(1.15);
    o.bairro(74, 0.68, 1.62, 0.95);
    o.muralha(1.8, 14, 0.16);
  },
  cidade(o) {
    o.bairro(38, 0.3, 1.08);
    o.casa(0, 0, 0.3, 0.2, 0.26, 0.3, '#c9bfa9', ARDOSIA);
    o.torre(0.2, 0.1, 0.07, 0.5, ARDOSIA, '#c9bfa9');
    o.muralha(1.25, 10, 0.13);
  },
  vila(o) {
    o.bairro(11, 0.16, 0.66, 1.1);
    o.casa(0, 0, 0.22, 0.13, 0.17, 0.4, '#d9d0bd', ARDOSIA);
    o.torre(-0.13, -0.05, 0.05, 0.32, ARDOSIA, '#d9d0bd');
  },
  porto(o, agua) {
    const a = o.mar(),
      c = Math.cos(a),
      s = Math.sin(a);
    o.bairro(14, 0.12, 0.62, 1.05);
    for (const k of [-0.3, 0.22]) {
      for (let i = 0; i < 9; i++) {
        const d = 0.45 + i * 0.13,
          x = c * d - s * k,
          z = s * d + c * k;
        o.caixa(x, z, 0.14, 0.07, 0.02, MADEIRA, -a, 0.04, agua);
        if (i % 3 === 2) o.tubo(x, z, 0.012, 0.2, '#4d3826', 0.012, 0, agua, 5);
      }
      const x = c * 1.45 - s * (k + 0.16),
        z = s * 1.45 + c * (k + 0.16);
      o.caixa(x, z, 0.26, 0.08, 0.05, '#5d4128', -a, 0.015, agua);
      o.tubo(x, z, 0.008, 0.26, '#4d3826', 0.008, 0.06, agua, 5);
      o.caixa(x, z, 0.012, 0.14, 0.15, '#e9e1cf', -a, 0.12, agua);
    }
  },
  acampamento(o) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2,
        x = Math.cos(a) * 0.34,
        z = Math.sin(a) * 0.34;
      o.cone(x, z, 0.12, 0.17, i % 3 ? '#c9b48b' : '#9a4a3c', -0.01, o.chao(x, z), 7);
    }
    o.cone(0, 0, 0.05, 0.08, '#ff9a3c', 0, o.chao(0, 0), 6);
  },
  castelo(o) {
    o.castelo(1.45);
  },
  torre(o) {
    o.torre(0, 0, 0.13, 0.85, ARDOSIA);
    o.torre(0.17, 0.06, 0.06, 0.45, ARDOSIA);
    o.caixa(0, 0.14, 0.1, 0.08, 0.12, ESCURA);
  },
  templo(o) {
    const y = Math.max(o.chao(-0.3, 0), o.chao(0.3, 0), o.chao(0, 0.2), o.chao(0, -0.2));
    o.caixa(0, 0, 0.72, 0.48, 0.05, '#cfc7b6', 0, 0, y);
    for (let i = 0; i < 6; i++)
      for (const z of [-0.17, 0.17])
        o.tubo(-0.28 + i * 0.112, z, 0.022, 0.24, '#e4ddcd', 0.02, 0.05, y, 7);
    o.caixa(0, 0, 0.44, 0.2, 0.22, '#c3baa8', 0, 0.05, y);
    o.caixa(0, 0, 0.68, 0.44, 0.035, '#d8d0bf', 0, 0.29, y);
    if (o.ori) {
      o.curvo(0, y + 0.32, 0, 0.66, 0.42, 0.2, '#4d7a68');
      return;
    }
    const g = new THREE.CylinderGeometry(0.13, 0.27, 0.12, 4, 1);
    g.rotateY(Math.PI / 4);
    g.scale(1.75, 1, 1.1);
    o.por(g, '#b56b4a', 0, y + 0.385, 0);
  },
  farol(o) {
    const y = o.chao(0, 0);
    o.tubo(0, 0, 0.13, 0.3, '#e8e2d4', 0.115, 0, y);
    o.tubo(0, 0, 0.115, 0.22, '#b1463a', 0.1, 0.3, y);
    o.tubo(0, 0, 0.1, 0.22, '#e8e2d4', 0.085, 0.52, y);
    o.tubo(0, 0, 0.12, 0.03, ESCURA, 0.12, 0.74, y);
    o.tubo(0, 0, 0.06, 0.1, '#ffdf8a', 0.06, 0.77, y);
    o.cone(0, 0, 0.1, 0.1, '#b1463a', 0.87, y);
    o.casa(0.24, 0.06, 0.2, 0.13, 0.1, 0.4);
  },
  mina(o) {
    o.pedra(0, -0.12, 0.34, '#7b736a', 0.95);
    o.pedra(-0.28, -0.02, 0.17);
    o.pedra(0.29, -0.03, 0.19);
    o.caixa(0, 0.2, 0.19, 0.1, 0.2, '#17130f');
    for (const x of [-0.11, 0.11]) o.caixa(x, 0.25, 0.035, 0.035, 0.22, MADEIRA);
    o.caixa(0, 0.25, 0.3, 0.045, 0.035, MADEIRA, 0, 0.21);
    o.caixa(0.05, 0.46, 0.11, 0.15, 0.07, '#54504b');
    o.casa(-0.38, 0.34, 0.2, 0.14, 0.12, 0.5, MADEIRA);
  },
  ruina(o) {
    const q: [number, number][] = [
      [-0.4, -0.3],
      [0.4, -0.3],
      [0.4, 0.3],
      [-0.4, 0.3],
    ];
    for (let i = 0; i < 4; i++) {
      const a = q[i],
        b = q[(i + 1) % 4];
      for (let k = 0; k < 4; k++)
        if (o.acaso() > 0.28) {
          const t = (k + 0.5) / 4;
          o.caixa(
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            i % 2 ? 0.15 : 0.2,
            0.06,
            o.entre(0.05, 0.3),
            '#9b9688',
            i % 2 ? Math.PI / 2 : 0,
          );
        }
    }
    for (let i = 0; i < 6; i++)
      o.tubo(
        -0.22 + (i % 3) * 0.22,
        i < 3 ? -0.1 : 0.12,
        0.04,
        o.entre(0.06, 0.34),
        '#b8b2a3',
        0.035,
        0,
        undefined,
        8,
      );
    for (let i = 0; i < 8; i++)
      o.pedra(o.entre(-0.6, 0.6), o.entre(-0.5, 0.5), o.entre(0.03, 0.06), '#8c877b');
    o.torre(0.4, -0.3, 0.12, 0.5, undefined, '#9b9688');
  },
  caverna(o) {
    o.pedra(0, -0.1, 0.42, '#79736b', 0.85);
    o.pedra(-0.36, 0.02, 0.2, '#6d675f');
    o.pedra(0.36, 0.04, 0.22, '#6d675f');
    const y = o.chao(0, 0.25);
    o.por(new THREE.SphereGeometry(0.17, 10, 8), '#0d0b0a', 0, y + 0.06, 0.23);
  },
  covil(o) {
    o.pedra(0, 0, 0.3, '#4a4045', 0.6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2,
        x = Math.cos(a) * 0.4,
        z = Math.sin(a) * 0.4;
      o.por(
        new THREE.ConeGeometry(0.055, o.entre(0.35, 0.6), 6),
        '#3d343a',
        x,
        o.chao(x, z) + 0.16,
        z,
        -a - Math.PI / 2,
        -0.35,
      );
    }
    o.por(new THREE.SphereGeometry(0.11, 9, 7), '#d8452e', 0, o.chao(0, 0) + 0.13, 0.2);
  },
  pedras(o) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      o.caixa(
        Math.cos(a) * 0.38,
        Math.sin(a) * 0.38,
        0.1,
        0.055,
        o.entre(0.24, 0.34),
        '#8f8c84',
        -a + Math.PI / 2,
      );
    }
    for (const i of [0, 3, 6]) {
      const a = ((i + 0.5) / 9) * Math.PI * 2;
      o.caixa(
        Math.cos(a) * 0.37,
        Math.sin(a) * 0.37,
        0.32,
        0.065,
        0.05,
        '#85827a',
        -a + Math.PI / 2,
        0.27,
      );
    }
    o.caixa(0, 0, 0.18, 0.1, 0.06, '#77746d');
  },
};
/** Raio que cada lugar ocupa, em km. */
export const RAIO: Record<TipoMarco, number> = {
  capital: 2.5,
  cidade: 1.8,
  vila: 1.1,
  porto: 1.1,
  acampamento: 0.8,
  castelo: 1.05,
  torre: 0.5,
  templo: 0.8,
  farol: 0.55,
  mina: 0.85,
  ruina: 0.95,
  caverna: 0.85,
  covil: 0.85,
  pedras: 0.8,
  vortice: 4.6,
  vulcao: RAIO_VULCAO,
  area: 0,
};
/** Quanto as miniaturas são maiores do que suas medidas. */
export const MINI = 1.35;
export function miniatura(
  tipo: TipoMarco,
  id: string,
  chao: Chao,
  agua = 0,
  oriental = false,
  tons?: Tons,
): THREE.BufferGeometry | null {
  if (tipo === 'area' || tipo === 'vortice' || tipo === 'vulcao') return null;
  const o = new Obra(
    chao,
    [...id].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) | 0, 7),
    oriental,
    tons,
  );
  OBRAS[tipo](o, agua);
  const g = mergeGeometries(o.g);
  o.g.forEach((q) => q.dispose());
  return g;
}
