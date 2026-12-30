/** Castelos, templos, tavernas e o resto do que não é casa comum, montados por código. Medidas em metros; a frente olha para +z. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { emCima, sobras } from '../cruzar';
import { noTabuleiro, type Obra, type Ponte } from './casario';
import type { TipoMarco } from './modelo';
import { variada, type Tons } from '../tons';
type Solo = (x: number, z: number) => number;
const PEDRA = '#a8a194',
  CLARA = '#cfc7b6',
  ESCURA = '#6f6a62',
  CAL = '#d8ccb4',
  MADEIRA = '#7a5636',
  TELHA = '#9c4e38',
  ARDOSIA = '#4f5a68',
  LUZ = '#ffb45c',
  LAJE = '#b3aa9b',
  FUNDO = 3,
  DE_PEDRA = [PEDRA, CLARA, ESCURA, LAJE];
/** Telhado curvo de quatro águas, com os cantos erguidos: `w` ao longo de x, `d` ao longo de z. */
function curvo(w: number, d: number, h: number): THREE.BufferGeometry {
  const T = [0, 0.2, 0.45, 0.72, 1],
    X = [-1, -0.72, 0.72, 1],
    a = w / 2,
    b = d / 2,
    topo = Math.max(0.12 * a, a - b * 0.85),
    canto = Math.min(1.6, h * 0.3),
    p: number[] = [],
    v = (lado: boolean, u: number, t: number, s: number) => {
      const x = a + (topo - a) * t,
        z = b * (1 - t),
        y = h * (0.4 * t + 0.6 * t * t) + (Math.abs(u) === 1 ? canto * (1 - t) ** 4 : 0);
      return lado ? [s * x, y, -s * u * z] : [s * u * x, y, s * z];
    };
  for (const lado of [false, true])
    for (const s of [1, -1])
      for (let i = 1; i < T.length; i++)
        for (let j = 1; j < X.length; j++) {
          const q = [
            v(lado, X[j - 1], T[i - 1], s),
            v(lado, X[j], T[i - 1], s),
            v(lado, X[j], T[i], s),
            v(lado, X[j - 1], T[i], s),
          ];
          p.push(...q[0], ...q[1], ...q[2]);
          if (!lado || i < T.length - 1) p.push(...q[0], ...q[2], ...q[3]);
        }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}
/** Telhado curvo em volta de uma torre de oito lados. */
function saia(r0: number, r1: number, h: number): THREE.BufferGeometry {
  const p: number[] = [],
    T = [0, 0.3, 0.65, 1],
    v = (i: number, t: number) => {
      const a = (i / 16) * Math.PI * 2,
        r = (r0 + (r1 - r0) * t) * (i % 2 ? 0.94 : 1);
      return [
        Math.cos(a) * r,
        h * (0.4 * t + 0.6 * t * t) + (i % 2 ? 0 : h * 0.28 * (1 - t) ** 4),
        Math.sin(a) * r,
      ];
    };
  for (let i = 0; i < 16; i++)
    for (let k = 1; k < 4; k++)
      p.push(
        ...v(i, T[k - 1]),
        ...v(i, T[k]),
        ...v(i + 1, T[k]),
        ...v(i, T[k - 1]),
        ...v(i + 1, T[k]),
        ...v(i + 1, T[k - 1]),
      );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}
export class Peca {
  g: THREE.BufferGeometry[] = [];
  constructor(
    public solo: Solo,
    private s = 7,
    private ori = false,
    private tons: Tons = {},
  ) {
    const k = (Math.abs(s) % 997) / 997;
    this.tons = {
      ...tons,
      ...(tons.parede && {
        parede: '#' + variada(tons.parede, k, undefined, tons.varia).getHexString(),
      }),
      ...(tons.telhado && {
        telhado:
          '#' + variada(tons.telhado, k, undefined, tons.varia).multiplyScalar(0.72).getHexString(),
      }),
    };
  }
  acaso() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  por(
    g: THREE.BufferGeometry,
    cor: string,
    x: number,
    y: number,
    z: number,
    giro = 0,
    tomba = 0,
    luz = 0,
  ) {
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
    s.setAttribute(
      'aLuz',
      new THREE.BufferAttribute(
        new Float32Array(n).fill(!luz && DE_PEDRA.includes(cor) ? -1 : luz),
        1,
      ),
    );
    this.g.push(s);
  }
  caixa(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    cor: string,
    giro = 0,
    sobe = 0,
    y = this.solo(x, z),
    luz = 0,
  ) {
    const f = sobe ? 0 : FUNDO;
    this.por(new THREE.BoxGeometry(w, h + f, d), cor, x, y + sobe + (h - f) / 2, z, giro, 0, luz);
  }
  tubo(
    x: number,
    z: number,
    r: number,
    h: number,
    cor: string,
    topo = r,
    sobe = 0,
    y = this.solo(x, z),
    lados = 12,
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
    y = this.solo(x, z),
    lados = 12,
  ) {
    if (this.ori) {
      this.por(saia(r * 1.25, 0.05, h * 0.8), cor, x, y + sobe, z);
      return;
    }
    this.por(new THREE.ConeGeometry(r, h, lados), cor, x, y + sobe + h / 2, z, Math.PI / lados);
  }
  /** Telhado de duas águas, com a cumeeira ao longo de x. */
  aguas(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    sobe: number,
    cor: string,
    giro = 0,
    y = this.solo(x, z),
  ) {
    if (this.ori) {
      const e = Math.min(2.4, d * 0.22);
      this.por(curvo(w + e, d + e, h * 1.05), cor, x, y + sobe - 0.1, z, giro);
      return;
    }
    const a = w / 2,
      b = d / 2,
      g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -a,
          0,
          b,
          a,
          0,
          b,
          a,
          h,
          0,
          -a,
          0,
          b,
          a,
          h,
          0,
          -a,
          h,
          0,
          a,
          0,
          -b,
          -a,
          0,
          -b,
          -a,
          h,
          0,
          a,
          0,
          -b,
          -a,
          h,
          0,
          a,
          h,
          0,
          a,
          0,
          b,
          a,
          0,
          -b,
          a,
          h,
          0,
          -a,
          0,
          -b,
          -a,
          0,
          b,
          -a,
          h,
          0,
        ],
        3,
      ),
    );
    this.por(g, cor, x, y + sobe, z, giro);
  }
  /** Prédio com janelas que acendem à noite. */
  predio(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    parede = CAL,
    telha = TELHA,
    o: { giro?: number; teto?: number; vira?: boolean } = {},
  ) {
    parede = this.tons.parede ?? parede;
    telha = this.tons.telhado ?? telha;
    const y = this.solo(x, z),
      g = o.giro ?? 0,
      c = Math.cos(g),
      s = Math.sin(g),
      em = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
    this.caixa(x, z, w, d, h, parede, g, 0, y);
    if (this.ori)
      for (let k = 5.8; k < h - 2; k += 4.4)
        this.por(curvo(w + 3.4, d + 3.4, 2.2), telha, x, y + k, z, g);
    if (o.vira)
      this.aguas(x, z, d * 1.1, w * 1.14, o.teto ?? w * 0.55, h, telha, g + Math.PI / 2, y);
    else this.aguas(x, z, w * 1.08, d * 1.14, o.teto ?? d * 0.55, h, telha, g, y);
    for (let a = 0; a < Math.floor(h / 2.9); a++)
      for (const [L, q, r] of [
        [w, d / 2, 0],
        [w, -d / 2, 0],
        [d, w / 2, 1],
        [d, -w / 2, 1],
      ] as const) {
        const n = Math.max(1, Math.floor(L / 3));
        for (let i = 0; i < n; i++) {
          const t = ((i + 0.5) / n - 0.5) * L,
            [u, v] = r ? em(q, t) : em(t, q);
          if (!r && q > 0 && !a && i === Math.floor(n / 2)) {
            this.caixa(u, v, 1.5, 0.3, 2.4, '#53361f', g, 0.01, y);
            continue;
          }
          this.caixa(
            u,
            v,
            r ? 0.16 : 1,
            r ? 1 : 0.16,
            1.3,
            LUZ,
            g,
            a * 2.9 + 1,
            y,
            this.acaso() < 0.65 ? 1 : 0.001,
          );
        }
      }
  }
  torre(x: number, z: number, r: number, h: number, telha?: string, cor = PEDRA) {
    if (telha) telha = this.tons.telhado ?? telha;
    const y = this.solo(x, z);
    this.tubo(x, z, r, h, cor, r * 0.93, 0, y);
    this.tubo(x, z, r * 1.16, r * 0.5, cor, r * 1.16, h, y);
    if (telha && this.ori)
      for (let k = h * 0.5; k < h - 4; k += 9)
        this.por(saia(r * 1.65, r * 0.9, r * 0.75), telha, x, y + k, z);
    if (telha) this.cone(x, z, r * 1.3, r * 2.5, telha, h + r * 0.5, y);
    else
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.caixa(
          x + Math.cos(a) * r * 1.03,
          z + Math.sin(a) * r * 1.03,
          r * 0.34,
          r * 0.34,
          0.9,
          cor,
          -a,
          h + r * 0.5,
          y,
        );
      }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + r;
      this.caixa(
        x + Math.cos(a) * r * 0.95,
        z + Math.sin(a) * r * 0.95,
        0.5,
        0.7,
        1.4,
        LUZ,
        -a,
        h * (0.45 + i * 0.16),
        y,
        1,
      );
    }
  }
  muro(a: [number, number], b: [number, number], h: number, e: number, cor = PEDRA) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(L / 6)),
      giro = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = a[0] + (b[0] - a[0]) * t,
        z = a[1] + (b[1] - a[1]) * t,
        y = this.solo(x, z);
      this.caixa(x, z, L / n + 0.2, e, h, cor, giro, 0, y);
      for (const k of [-0.25, 0.25])
        this.caixa(
          x + (Math.cos(giro) * k * L) / n,
          z - (Math.sin(giro) * k * L) / n,
          (L / n) * 0.24,
          e,
          0.9,
          cor,
          giro,
          h,
          y,
        );
    }
  }
  arvore(x: number, z: number, k = 1) {
    const y = this.solo(x, z);
    this.tubo(x, z, 0.25 * k, 2.4 * k, '#5a4029', 0.2 * k, 0, y, 6);
    this.por(new THREE.IcosahedronGeometry(2 * k, 1), '#4f6a34', x, y + 3.6 * k, z);
  }
  fim() {
    const g = mergeGeometries(this.g);
    this.g.forEach((q) => q.dispose());
    return g;
  }
}
const OBRAS: Record<Exclude<TipoMarco, 'area' | 'vulcao'>, (o: Peca, agua: number) => void> = {
  castelo(o) {
    const q: [number, number][] = [
      [-34, -32],
      [34, -32],
      [36, 28],
      [-36, 28],
    ];
    q.forEach((p, i) => {
      const b = q[(i + 1) % 4];
      if (i === 2) {
        o.muro(p, [6, 28], 10, 2.6);
        o.muro([-6, 28], b, 10, 2.6);
      } else o.muro(p, b, 10, 2.6);
      o.torre(p[0], p[1], 5.2, 16, ARDOSIA);
    });
    o.torre(-7, 29, 3.4, 13);
    o.torre(7, 29, 3.4, 13);
    o.caixa(0, 29, 12, 4, 6, PEDRA, 0, 6);
    o.predio(0, -14, 34, 17, 15, CLARA, ARDOSIA, { teto: 9 });
    o.torre(-17, -14, 5, 27, ARDOSIA, CLARA);
    o.torre(17, -20, 4.4, 33, ARDOSIA, CLARA);
    o.predio(-24, 8, 11, 22, 6, PEDRA, ARDOSIA, { vira: true });
    o.predio(24, 6, 11, 18, 6, PEDRA, ARDOSIA, { vira: true });
    o.tubo(0, 10, 1.6, 1, ESCURA);
  },
  palacio(o) {
    o.predio(0, -5, 32, 13, 9, '#e3dac6', ARDOSIA, { teto: 5 });
    o.predio(-14, 4, 9, 17, 9, '#e3dac6', ARDOSIA, { vira: true, teto: 5 });
    o.predio(14, 4, 9, 17, 9, '#e3dac6', ARDOSIA, { vira: true, teto: 5 });
    for (const x of [-4.5, -1.5, 1.5, 4.5]) o.tubo(x, 3, 0.45, 7, '#efe8d8', 0.4);
    o.caixa(0, 2.4, 12, 2.6, 0.8, '#efe8d8', 0, 7);
    o.tubo(0, 12, 2.6, 0.8, CLARA);
    for (const x of [-9, 9]) o.arvore(x, 16, 0.8);
  },
  templo(o) {
    o.predio(0, 0, 13, 32, 12, '#ddd4c1', ARDOSIA, { vira: true, teto: 9 });
    o.predio(0, -5, 27, 9, 9, '#ddd4c1', ARDOSIA, { teto: 6 });
    for (const x of [-7, 7]) o.torre(x, 15, 3, 21, ARDOSIA, '#ddd4c1');
    const y = o.solo(0, 16);
    o.por(
      new THREE.CylinderGeometry(2.1, 2.1, 0.3, 20).rotateX(Math.PI / 2),
      LUZ,
      0,
      y + 9.5,
      16.2,
      0,
      0,
      1,
    );
  },
  mercado(o) {
    const cor = ['#b5483a', '#d8a13f', '#3f7a94', '#e7dfcd', '#5d8a4a'];
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        r = 3.5 + 15 * Math.sqrt(i / 17),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        g = o.acaso() * 3,
        y = o.solo(x, z);
      o.caixa(x, z, 3, 1.2, 0.9, MADEIRA, g, 0, y);
      for (const [u, v] of [
        [-1.5, -1.1],
        [1.5, -1.1],
        [-1.5, 1.1],
        [1.5, 1.1],
      ])
        o.caixa(
          x + u * Math.cos(g) + v * Math.sin(g),
          z - u * Math.sin(g) + v * Math.cos(g),
          0.12,
          0.12,
          2.3,
          MADEIRA,
          g,
          0,
          y,
        );
      o.aguas(x, z, 3.8, 3, 0.8, 2.3, cor[i % 5], g, y);
      if (i % 3 === 0) o.caixa(x + 2.6, z, 0.9, 0.9, 0.8, '#8d6a42', g, 0, y);
    }
  },
  taverna(o) {
    o.predio(0, 0, 14, 9, 6, '#d3bd94', '#8a4632');
    o.predio(-4.5, -4, 6, 7, 6, '#d3bd94', '#8a4632', { vira: true });
    o.caixa(4, -1, 1.3, 1.3, 10.6, ESCURA);
    o.caixa(3.4, 5.4, 0.15, 1.8, 0.15, MADEIRA, 0, 3.4);
    o.caixa(3.4, 5.9, 0.12, 0.9, 0.9, LUZ, 0, 2.4, undefined, 1);
    for (const x of [-4, 5]) {
      o.caixa(x, 7.4, 2, 0.9, 0.75, MADEIRA);
      o.tubo(x + 1.6, 6.6, 0.45, 1, '#6b4a2c', 0.4, 0, undefined, 8);
    }
  },
  guilda(o) {
    o.predio(0, 0, 19, 13, 9, '#c9bfa9', ARDOSIA, { teto: 7 });
    o.torre(8, -4, 2.6, 15, ARDOSIA, '#c9bfa9');
    for (const x of [-5, 5]) {
      o.caixa(x, 6.8, 1.6, 0.1, 4.5, '#8c2f2f', 0, 3.4);
    }
  },
  quartel(o) {
    o.predio(0, -10, 32, 9, 6, '#a59d90', '#6e3f32');
    o.predio(-13, 5, 8, 18, 6, '#a59d90', '#6e3f32', { vira: true });
    o.torre(14, 8, 3.2, 14);
    o.muro([-9, 14], [-3, 14], 3, 0.8);
    o.muro([3, 14], [11, 14], 3, 0.8);
    for (let i = 0; i < 4; i++) {
      o.tubo(2 + i * 2.6, 0, 0.16, 1.9, '#8d6a42', 0.16, 0, undefined, 6);
      o.tubo(2 + i * 2.6, 0, 0.4, 0.6, '#c6a869', 0.4, 1.1, undefined, 8);
    }
  },
  torre(o) {
    o.torre(0, 0, 4.2, 25, '#47407a', '#9a94a4');
    o.torre(4.6, 1.6, 1.9, 15, '#47407a', '#9a94a4');
    const y = o.solo(0, 0);
    o.por(new THREE.SphereGeometry(0.9, 12, 10), '#8fb8ff', 0, y + 38.4, 0, 0, 0, 1);
    o.predio(-3, 5, 6, 5, 3, '#9a94a4', '#47407a');
  },
  biblioteca(o) {
    o.predio(0, 0, 24, 14, 9, '#d8cfbd', '#5f6f5a', { teto: 5 });
    for (let i = 0; i < 6; i++) o.tubo(-7.5 + i * 3, 9, 0.5, 7, '#ece5d6', 0.42);
    o.caixa(0, 8.8, 18, 3, 0.9, '#ece5d6', 0, 7);
    o.aguas(0, 8.8, 3.2, 18.4, 2.6, 7.9, '#ece5d6', Math.PI / 2);
    o.caixa(0, 11, 18, 3, 0.5, CLARA);
  },
  arena(o) {
    const y = Math.max(o.solo(0, 0), o.solo(25, 0), o.solo(-25, 0), o.solo(0, 25), o.solo(0, -25));
    o.tubo(0, 0, 16, 0.3, '#cdb283', 16, 0, y, 36);
    for (let k = 0; k < 4; k++) {
      const n = 36,
        r = 18 + k * 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        if (k < 3 && Math.abs(Math.sin((a - Math.PI / 2) / 2)) < 0.07) continue;
        o.caixa(
          Math.cos(a) * r,
          Math.sin(a) * r,
          4.1,
          (2 * Math.PI * r) / n + 0.15,
          2.2 + k * 2.6,
          k % 2 ? '#b9ad96' : '#c6bba4',
          -a,
          0,
          y,
        );
      }
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      o.caixa(
        Math.cos(a) * 32.3,
        Math.sin(a) * 32.3,
        0.4,
        2,
        3.4,
        i % 3 ? '#4a443c' : LUZ,
        -a,
        2,
        y,
        i % 3 ? 0 : 1,
      );
    }
  },
  ferreiro(o) {
    o.predio(-2, -1, 9, 8, 3.2, '#9c9284', '#5b4a3f');
    o.caixa(-5, -3, 1.8, 1.8, 8.5, ESCURA);
    for (const x of [3.4, 7]) o.caixa(x, 3, 0.25, 0.25, 2.7, MADEIRA);
    o.aguas(4.8, 0.5, 5.6, 6.6, 1.3, 2.7, '#5b4a3f');
    o.caixa(4.6, -1, 1.6, 1.4, 1, ESCURA);
    o.caixa(4.6, -1, 1, 0.9, 0.25, '#ff7a2c', 0, 1, undefined, 1);
    o.caixa(5.4, 1.4, 0.5, 1, 0.8, '#33363a');
  },
  moinho(o) {
    const y = o.solo(0, 0);
    o.tubo(0, 0, 4, 11, '#ded3bd', 3, 0, y);
    o.cone(0, 0, 3.6, 4, '#6d4a35', 11, y);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.BoxGeometry(1.7, 8, 0.12)
        .translate(0.4, 4.4, 0)
        .rotateZ((i * Math.PI) / 2 + 0.4);
      o.por(g, '#e9e1cf', 0, y + 10.6, 4);
    }
    o.tubo(0, 0, 0.3, 0.1, MADEIRA, 0.3, 10.6, y);
    o.caixa(0, 3.6, 1.4, 0.5, 2.2, '#53361f', 0, 0.01, y);
    o.caixa(0, 3.1, 0.8, 0.5, 1, LUZ, 0, 5, y, 1);
  },
  fonte(o) {
    const y = o.solo(0, 0);
    o.tubo(0, 0, 3.4, 0.8, CLARA, 3.4, 0, y, 16);
    o.tubo(0, 0, 3, 0.06, '#4f8ea0', 3, 0.8, y, 16);
    o.tubo(0, 0, 0.5, 2.4, CLARA, 0.4, 0, y);
    o.tubo(0, 0, 0.5, 0.4, CLARA, 1.5, 2.2, y);
    o.tubo(0, 0, 0.3, 1.4, CLARA, 0.1, 2.6, y);
  },
  cemiterio(o) {
    const q: [number, number][] = [
      [-18, -16],
      [18, -16],
      [18, 16],
      [-18, 16],
    ];
    q.forEach((p, i) => {
      const b = q[(i + 1) % 4];
      if (i === 2) {
        o.muro(p, [2.5, 16], 1.2, 0.5, ESCURA);
        o.muro([-2.5, 16], b, 1.2, 0.5, ESCURA);
      } else o.muro(p, b, 1.2, 0.5, ESCURA);
    });
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 9; i++)
        if (o.acaso() > 0.18 && !(i === 4))
          o.caixa(
            -14.5 + i * 3.6 + o.acaso() * 0.6,
            -8 + j * 3.8,
            0.9,
            0.25,
            1 + o.acaso() * 0.4,
            '#9d9a93',
            (o.acaso() - 0.5) * 0.3,
          );
    o.predio(0, -13, 6, 5, 4, '#8d897f', ARDOSIA);
    o.arvore(-13, -13);
    o.arvore(14, 12, 0.8);
  },
  doca(o, agua) {
    let m = Infinity,
      a = 0;
    for (let i = 0; i < 24; i++) {
      const g = (i / 24) * Math.PI * 2,
        h = o.solo(Math.cos(g) * 22, Math.sin(g) * 22) + o.solo(Math.cos(g) * 36, Math.sin(g) * 36);
      if (h < m) {
        m = h;
        a = g;
      }
    }
    const c = Math.cos(a),
      s = Math.sin(a),
      em = (d: number, k: number): [number, number] => [c * d - s * k, s * d + c * k];
    for (const k of [-11, 11]) {
      for (let d = 0; d < 48; d += 4) {
        const [x, z] = em(d, k);
        o.caixa(x, z, 4.05, 3.4, 0.35, MADEIRA, -a, 1.3, agua);
        if (d % 8 === 0)
          for (const e of [-1.5, 1.5]) {
            const [u, v] = em(d, k + e);
            o.tubo(u, v, 0.2, 2.4, '#4d3826', 0.2, 0, agua, 6);
          }
      }
      const [lx, lz] = em(46, k);
      o.tubo(lx, lz, 0.12, 3.4, '#33363a', 0.12, 1.4, agua, 5);
      o.caixa(lx, lz, 0.6, 0.6, 0.6, LUZ, 0, 4.8, agua, 1);
      const [x, z] = em(37, k + 5.6),
        casco = new THREE.CylinderGeometry(2.6, 1.7, 2.4, 12).scale(3.1, 1, 1);
      o.por(casco, '#5d4128', x, agua + 0.9, z, -a);
      o.caixa(x, z, 14.6, 4.4, 0.25, '#8a6845', -a, 2, agua);
      o.tubo(x, z, 0.22, 11, '#4d3826', 0.15, 2, agua, 6);
      o.caixa(x, z, 0.25, 7, 5.4, '#e9e1cf', -a, 5.4, agua);
    }
    const [x, z] = em(-9, 0);
    o.predio(x, z, 15, 9, 6, '#a8875f', '#6e4a38', { giro: -a - Math.PI / 2 });
    for (const k of [-7, 7, 9]) {
      const [u, v] = em(-1, k);
      o.caixa(u, v, 1.4, 1.4, 1.2, '#8d6a42', k);
    }
  },
  casa(o) {
    o.predio(0, 0, 11, 8, 6, '#d9c7a2', '#a8553b');
    o.caixa(3.4, -1, 1.1, 1.1, 10, ESCURA);
    o.caixa(0, 5, 3, 2, 0.3, CLARA);
  },
};
export function lugar(
  tipo: TipoMarco,
  id: string,
  solo: Solo,
  agua = 0,
  oriental = false,
  tons?: Tons,
): THREE.BufferGeometry | null {
  if (tipo === 'area' || tipo === 'vulcao') return null;
  const o = new Peca(
    solo,
    [...id].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) | 0, 7),
    oriental,
    tons,
  );
  OBRAS[tipo](o, agua);
  return o.fim();
}
/** Ponte de pedra em arcos, inteira ao longo da curva da rua, com mureta e pilares até o fundo. */
function ponte(o: Peca, { p, z, w, abre = [], livre }: Ponte, em: Solo, ordem = 0) {
  const aberto = (x: number, y: number, h: number) =>
      abre.some((f) => {
        const k = emCima(f, x, y, 0.001);
        return k !== undefined && Math.abs(k - h) < 1.3;
      }),
    um = (ordem % 5) * 0.012;
  const n = p.length - 1,
    f = new Map<string, number[]>(),
    V = (x: number, y: number, k: number) => new THREE.Vector3(x, y, k),
    lado = p.map((_, i) => {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(n, i + 1)],
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
    }),
    at = (i: number, d: number, y: number) => V(p[i].x + lado[i].x * d, y, p[i].y + lado[i].y * d);
  const face = (
    cor: string,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    para: THREE.Vector3,
  ) => {
    const certo = b.clone().sub(a).cross(c.clone().sub(a)).dot(para) > 0,
      l = f.get(cor) ?? [];
    for (const q of certo ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) l.push(q.x, q.y, q.z);
    f.set(cor, l);
  };
  const vaos = Math.max(1, Math.round((n * 1.5) / 13)),
    baixo = z.map((y, i) => {
      const u = i === n ? 1 : (((i / n) * vaos) % 1) * 2 - 1;
      return y - 0.9 - (1 - Math.sqrt(Math.max(0, 1 - u * u))) * Math.max(0, Math.min(5, y - 0.6));
    }),
    cima = V(0, 1, 0),
    h = w / 2,
    e = 0.35;
  for (let i = 0; i < n; i++) {
    const j = i + 1,
      fora = V(lado[i].x, 0, lado[i].y),
      q = (
        cor: string,
        a: number,
        ya: (i: number) => number,
        b: number,
        yb: (i: number) => number,
        para: THREE.Vector3,
      ) => face(cor, at(i, a, ya(i)), at(j, a, ya(j)), at(j, b, yb(j)), at(i, b, yb(i)), para),
      topo = (k: number) => z[k] - um,
      mureta = (k: number) => z[k] + 1,
      fundo = (k: number) => baixo[k];
    q(LAJE, e - h, topo, h - e, topo, cima);
    q(ESCURA, -h, fundo, h, fundo, cima.clone().negate());
    for (const s of [-1, 1]) {
      const A = at(i, s * (h - e / 2), z[i]),
        B = at(j, s * (h - e / 2), z[j]),
        livres = abre.length
          ? sobras((u) =>
              aberto(A.x + (B.x - A.x) * u, A.z + (B.z - A.z) * u, A.y + (B.y - A.y) * u),
            )
          : ([[0, 1]] as [number, number][]),
        para = fora.clone().multiplyScalar(s);
      q(PEDRA, s * h, fundo, s * h, topo, para);
      if (livres.length !== 1 || livres[0][0] || livres[0][1] < 1)
        q(LAJE, s * (h - e), topo, s * h, topo, cima);
      for (const [u, v] of livres) {
        const X = (d: number, y: (k: number) => number, t: number) =>
            at(i, d, y(i)).lerp(at(j, d, y(j)), t),
          r = (
            a: number,
            ya: (k: number) => number,
            b: number,
            yb: (k: number) => number,
            para: THREE.Vector3,
          ) => face(PEDRA, X(a, ya, u), X(a, ya, v), X(b, yb, v), X(b, yb, u), para);
        r(s * h, topo, s * h, mureta, para);
        r(s * h, mureta, s * (h - e), mureta, cima);
        r(s * (h - e), topo, s * (h - e), mureta, para.clone().negate());
        const ao = V(p[j].x - p[i].x, 0, p[j].y - p[i].y);
        for (const [t, k] of [
          [u, -1],
          [v, 1],
        ])
          if ((t > 0 && t < 1) || (!i && !t) || (j === n && t === 1))
            face(
              PEDRA,
              X(s * (h - e), topo, t),
              X(s * h, topo, t),
              X(s * h, mureta, t),
              X(s * (h - e), mureta, t),
              ao.clone().multiplyScalar(k),
            );
      }
    }
  }
  for (const [cor, l] of f) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    o.por(g, cor, 0, 0, 0);
  }
  for (let k = 0; k <= vaos; k++) {
    const i = Math.round((k / vaos) * n),
      g = -Math.atan2(-lado[i].x, lado[i].y);
    if (k && k < vaos) {
      if (
        livre &&
        abre.some((f) => {
          const c = emCima(f, p[i].x, p[i].y, 1.5);
          return c !== undefined && c < z[i] - 1.3;
        })
      )
        continue;
      /* não planta um pilar no meio da rua de baixo */ const y0 = em(p[i].x, p[i].y) - 1,
        y1 = z[i] - 0.5;
      o.por(new THREE.BoxGeometry(1.8, y1 - y0, w + 0.9), PEDRA, p[i].x, (y0 + y1) / 2, p[i].y, g);
    } else
      for (const s of [-1, 1]) {
        const q = at(i, s * (h - 0.2), z[i]);
        if (aberto(q.x, q.z, z[i])) continue;
        o.por(new THREE.BoxGeometry(0.9, 3.6, 0.9), PEDRA, q.x, q.y - 0.3, q.z, g);
      }
  }
}
/** Muralha, torres, portões e pontes, em uma malha só. */
export function pedreira(
  b: Pick<Obra, 'muros' | 'torres' | 'portoes' | 'pontes' | 'postes'>,
  em: Solo,
  oriental = false,
): THREE.BufferGeometry | null {
  const o = new Peca(em, 7, oriental);
  for (const m of b.muros) {
    o.por(
      new THREE.BoxGeometry(m.l, 7.5 + m.pe, 2.6),
      PEDRA,
      m.x,
      m.y0 + (7.5 - m.pe) / 2,
      m.y,
      m.giro,
    );
    for (const k of [-1.3, 1.3])
      for (const e of [-1.1, 1.1])
        o.por(
          new THREE.BoxGeometry(1.4, 1, 0.4),
          PEDRA,
          m.x + Math.cos(m.giro) * k + Math.sin(m.giro) * e,
          m.y0 + 8,
          m.y - Math.sin(m.giro) * k + Math.cos(m.giro) * e,
          m.giro,
        );
  }
  for (const t of b.torres) o.torre(t.x, t.y, 3.6, 11.5);
  for (const p of b.portoes) {
    const c = Math.cos(p.giro),
      s = Math.sin(p.giro),
      d = p.w / 2 + 3;
    for (const k of [-d, d]) o.torre(p.x + c * k, p.y - s * k, 3.2, 13, ARDOSIA);
    o.caixa(p.x, p.y, p.w + 3, 4.4, 4.6, PEDRA, p.giro, 6);
    for (const k of [-1.9, 1.9])
      o.caixa(
        p.x + c * (p.w / 2 - 0.2) + s * k * 1.3,
        p.y - s * (p.w / 2 - 0.2) + c * k * 1.3,
        0.5,
        0.5,
        0.6,
        LUZ,
        0,
        4.4,
        undefined,
        1,
      );
  }
  b.pontes.forEach((p, i) => ponte(o, p, em, i));
  for (const p of b.postes) {
    const y = Math.max(
      em(p.x, p.y),
      noTabuleiro(
        b.pontes.filter((q) => !q.livre),
        p.x,
        p.y,
      ),
    );
    o.tubo(p.x, p.y, 0.1, 3.2, '#33363a', 0.08, 0, y, 5);
    o.caixa(p.x, p.y, 0.5, 0.5, 0.6, LUZ, 0, 3.2, y, 1);
  }
  return o.g.length ? o.fim() : null;
}
