/** Vida e clima dos mapas de cidades, regiões e construções: pássaros, peixes, vagalumes, nuvens, raios, vórtices, neve e folhas. Tudo se move na placa de vídeo; aqui só se decide onde cada coisa fica. */
import * as THREE from 'three';
import { fumegar, type Fumaca } from './mapa/fumaca';

export type Efeito = 'passaros' | 'peixes' | 'vagalumes' | 'nuvens' | 'trovoes' | 'neve' | 'folhas';
/** Só os ligados, de 0 a 1. */
export type Vida = Partial<Record<Efeito, number>>;
export const EFEITOS: [Efeito, string][] = [
  ['passaros', 'Pássaros'],
  ['peixes', 'Peixes'],
  ['vagalumes', 'Vagalumes'],
  ['nuvens', 'Nuvens'],
  ['trovoes', 'Trovões'],
  ['neve', 'Neve caindo'],
  ['folhas', 'Folhas ao vento'],
];
/** Lê os efeitos de um arquivo; sem nenhum ligado, devolve nada. */
export function vidaDe(v: unknown): Vida | undefined {
  const q = (v ?? {}) as Record<string, unknown>,
    r: Vida = {};
  for (const [k] of EFEITOS) {
    const n = q[k];
    if (typeof n === 'number' && n > 0) r[k] = Math.min(1, n);
  }
  return Object.keys(r).length ? r : undefined;
}

export interface Vortice {
  x: number;
  y: number;
  raio: number;
  cor: string;
}
/** O que a vida precisa saber do mapa. Alturas na medida da cena. */
export interface Mapa {
  lado: number;
  em: (x: number, y: number) => number;
  agua: (x: number, y: number) => boolean;
  mata: (x: number, y: number) => number;
  vortices?: Vortice[];
  fumacas?: Fumaca[];
  /** altura livre de telhados, quando o chão não basta para saber por onde os pássaros passam */ alto?: number;
  /** retângulos onde há água, para achar lagos pequenos: x, y, largura, altura */ aguas?: [
    number,
    number,
    number,
    number,
  ][];
  /** tudo fica embaixo da água: os peixes nadam por cima das casas */ fundo?: boolean;
}
export interface Olhar {
  x: number;
  y: number;
  z: number;
  dist: number;
  /** medida do mapa que cabe em um pixel da tela */ mpx: number;
  /** pixels à vista */ vista: [number, number];
  foto?: boolean;
}

const NUV = 22,
  SOMB = 28,
  RAIOS = 40,
  GOTAS = 3200,
  LUMES = 1100;
/** Sombra das nuvens e vórtices no chão. Pede os uniformes de `Vida.u`. */
export const NUBLADO = /* glsl */ `uniform vec4 uNuv[${SOMB}]; uniform float uNuvA[${SOMB}]; uniform vec3 uNuvS; uniform float uNeva;
float nublado(vec2 p){ if(uNuvS.z < .5) return 1.; float s = 0.; for(int i=0;i<${SOMB};i++){ if(uNuvA[i] <= 0.) continue; vec2 d = (p-uNuv[i].xz-uNuvS.xy)/uNuv[i].w; float l = length(d); if(l < 1.3) s = max(s, uNuvA[i]*(1.-smoothstep(.45, 1.1, l+.1*sin(d.x*7.+float(i))+.1*sin(d.y*6.+float(i)*2.)))); } return 1.-.42*s; }
`;
const BASE = /* glsl */ `uniform float uTempo, uMpx, uFoto, uK, uNoite; uniform vec2 uVista; uniform vec3 uLuz;
float h11(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
/* clarão de um raio: um pulso curto de vez em quando; na foto, metade deles fica acesa */
float clarao(float n){ if(uFoto > .5) return step(.45, h11(n*3.1)); float q = uTempo*.22+h11(n)*9., c = floor(q), f = fract(q); return step(h11(n+c*1.7), .55)*exp(-f*11.)*(.75+.25*sin(f*70.)); }
`;
export const RUIDO = /* glsl */ `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += vn(p)*a; a *= .5; p = mat2(1.62,1.18,-1.18,1.62)*p + 7.3; } return s/.94; }
`;
/** Cores certas tanto no quadro intermediário (cidade e região) quanto direto na tela (construção). */
export const SAIDA = '#include <colorspace_fragment>\n';
const FIM = 'gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(w, 1.);',
  NA_TELA = 'gl_Position.xy += q*px*2./uVista*gl_Position.w;';

export class Cenario {
  grupo = new THREE.Group();
  u: Record<string, THREE.IUniform>;
  private v: Vida = {};
  private m: Mapa | null = null;
  private pecas = new Map<string, THREE.Mesh>();
  private nuvens: { x: number; y: number; z: number; r: number }[] = [];
  private raios: { n: number; x: number; y: number; r: number }[] = [];
  constructor(tempo: THREE.IUniform) {
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 1));
    this.u = {
      uTempo: tempo,
      uMpx: { value: 1 },
      uFoto: { value: 0 },
      uK: { value: 1 },
      uNoite: { value: 0 },
      uVista: { value: new THREE.Vector2(1, 1) },
      uLuz: { value: new THREE.Color(1, 1, 1) },
      uNuv: { value: v4(SOMB) },
      uNuvA: { value: new Float32Array(SOMB) },
      uNuvS: { value: new THREE.Vector3() },
      uNeva: { value: 0 },
      uRaio: { value: v4(RAIOS) },
      uRaioY: { value: new Float32Array(RAIOS) },
      uCarga: { value: 0 },
      uCentro: { value: new THREE.Vector3() },
      uCaixa: { value: new THREE.Vector3(1, 1, 1) },
      /** onde há teto, para neve e folhas não caírem dentro dos cômodos */ uTeto: { value: null },
      uTetoA: { value: new THREE.Vector4(0, 0, 1, 1) },
      uCorta: { value: 0 },
    };
  }
  /** Há algo que se mexe? */
  get vivo() {
    return this.pecas.size > 0;
  }
  get contagem() {
    return Object.fromEntries(
      [...this.pecas].map(([k, m]) => [
        k,
        (m.geometry as THREE.InstancedBufferGeometry).instanceCount,
      ]),
    );
  }
  /** Espalha tudo de novo; chamar quando muda o mapa ou o que está ligado. */
  montar(v: Vida | undefined, m: Mapa) {
    this.v = v ?? {};
    this.m = m;
    for (const p of this.pecas.values()) {
      this.grupo.remove(p);
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    }
    this.pecas.clear();
    this.nuvens = [];
    this.raios = [];
    const k = m.lado / 1200,
      l = m.lado,
      q = this.v;
    this.u.uK.value = k;
    this.u.uNeva.value = q.neve ?? 0;
    this.u.uCarga.value = q.trovoes ?? 0;
    (this.u.uNuvA.value as Float32Array).fill(0);
    (this.u.uNuvS.value as THREE.Vector3).z = 0;
    let s = 7;
    const ac = () => {
        let t = (s += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      roda = (x: number, y: number, r: number, n = 8) =>
        Array.from(
          { length: n },
          (_, i) => [x + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * r] as const,
        ),
      dentro = (x: number, y: number) => x > 0 && y > 0 && x < l && y < l;
    if (q.passaros) {
      s = 11;
      const a: number[] = [],
        b: number[] = [];
      for (let i = 0, n = Math.round(2 + q.passaros * 14); i < n; i++) {
        const r = (45 + ac() * 110) * k,
          x = r + ac() * (l - 2 * r),
          y = r + ac() * (l - 2 * r),
          volta = roda(x, y, r, 12),
          z =
            Math.max(m.alto ?? 0, ...volta.map((p) => m.em(...p)), m.em(x, y)) +
            (26 + ac() * 34) * k,
          branco = volta.some((p) => m.agua(...p)) ? 1 : 0,
          fase = ac() * 6.28,
          lado = ac() < 0.5 ? -1 : 1,
          g = 5 + Math.floor(ac() * 9),
          v = ac() < 0.45;
        for (let j = 0; j < g; j++) {
          const c = Math.ceil(j / 2) * (j % 2 ? 1 : -1);
          a.push(x, z, y, r);
          b.push(
            v ? c * 2.1 : (ac() - 0.5) * 13,
            v ? -Math.abs(c) * 1.9 : (ac() - 0.5) * 13,
            fase * lado,
            branco ? 2 + ac() * 0.9 : ac() * 0.9,
          );
        }
      }
      this.por('passaros', this.passaro(), { iA: [a, 4], iB: [b, 4] }, PASSARO, 7);
    }
    if (q.peixes) {
      s = 23;
      const a: number[] = [],
        b: number[] = [],
        c: number[] = [],
        lagos = m.aguas,
        areas = lagos?.map((r) => r[2] * r[3]) ?? [],
        total = areas.reduce((a, b) => a + b, 0),
        alvo = Math.round(
          Math.min(6 + q.peixes * 74, lagos ? 1 + (q.peixes * total) / (700 * k * k) : 1e9),
        ),
        acha = (): [number, number] => {
          if (!lagos) return [ac() * l, ac() * l];
          let v = ac() * total,
            i = 0;
          while (i < areas.length - 1 && v > areas[i]) v -= areas[i++];
          const r = lagos[i];
          return r ? [r[0] + ac() * r[2], r[1] + ac() * r[3]] : [-1, -1];
        };
      for (let i = 0, n = 0; i < 6000 && n < alvo; i++) {
        const [x, y] = acha();
        if (!dentro(x, y) || !m.agua(x, y)) continue;
        const r = [17, 11, 7, 4.5, 3]
          .map((v) => v * k)
          .find((r) => roda(x, y, r * 1.5).every((p) => dentro(...p) && m.agua(...p)));
        if (!r) continue;
        n++;
        const z =
            Math.max(0, ...roda(x, y, r).map((p) => m.em(...p))) +
            (m.fundo ? 9 + ac() ** 2 * 55 : 0.12) * k,
          f = ac() * 6.28,
          d = ac() < 0.5 ? -1 : 1,
          cor = ac();
        for (let j = 0, g = 3 + Math.floor(ac() * 5); j < g; j++) {
          a.push(x, z, y, r * (0.45 + ac() * 0.55));
          b.push(f + j * (0.35 + ac() * 0.3), d, ac(), cor < (m.fundo ? 0.6 : 0.2) ? 1 : 0);
        }
        for (let j = 0; j < 2 && !m.fundo; j++) {
          const t = ac() * 6.28;
          c.push(x + Math.cos(t) * r * 0.7, z, y + Math.sin(t) * r * 0.7, r);
        }
      }
      if (a.length) {
        this.por('peixes', this.peixe(), { iA: [a, 4], iB: [b, 4] }, PEIXE, 2);
        if (c.length) this.por('ondas', quad(), { iA: [c, 4] }, ONDA, 3);
      }
    }
    if (q.vagalumes) {
      s = 31;
      const a: number[] = [];
      for (
        let i = 0, n = Math.round(80 + q.vagalumes * (LUMES - 80));
        i < 26000 && a.length < n * 4;
        i++
      ) {
        const x = ac() * l,
          y = ac() * l;
        if (m.mata(x, y) < 0.35 || m.agua(x, y)) continue;
        a.push(x, Math.max(0, m.em(x, y)) + (1.5 + ac() * 9) * k, y, ac() * 100);
      }
      if (a.length) this.por('vagalumes', quad(), { iA: [a, 4] }, VAGALUME, 8, true);
    }
    const fumo = fumegar(this.u, m.fumacas ?? [], m.em);
    if (fumo) {
      this.pecas.set(fumo.name, fumo);
      this.grupo.add(fumo);
    }
    const vs = m.vortices ?? [],
      nn = Math.max(q.nuvens ? 3 + q.nuvens * 19 : 0, q.trovoes ? 3 + q.trovoes * 9 : 0),
      alto =
        m.alto !== undefined
          ? m.alto + 48 * k
          : Math.max(
              105 * k,
              ...Array.from(
                { length: 900 },
                (_, i) =>
                  m.em((((i % 30) + 0.5) / 30) * l, ((Math.floor(i / 30) + 0.5) / 30) * l) + 26 * k,
              ),
            );
    if (nn) {
      s = 43;
      const a: number[] = [],
        b: number[] = [];
      for (let i = 0; i < Math.min(NUV, Math.round(nn)); i++) {
        const r = (60 + ac() * 80) * k;
        this.nuvens.push({ x: ac() * l, y: ac() * l, z: alto + ac() * 26 * k, r });
        for (let j = 0; j < 20; j++) {
          const t = ac() * 6.28,
            d = Math.sqrt(ac()) * 0.72;
          a.push(i, Math.cos(t) * d, (1 - d) * (0.06 + ac() * 0.3), Math.sin(t) * d * 0.72);
          b.push(0.26 + (1 - d) * 0.3 + ac() * 0.1, ac() * 50);
        }
      }
      this.por('nuvens', quad(), { iA: [a, 4], iB: [b, 2] }, NUVEM, 10);
    }
    if (q.trovoes) {
      s = 59;
      const n = Math.round(4 + q.trovoes * 20);
      for (let i = 0; i < n; i++) {
        const c = i % this.nuvens.length,
          t = ac() * 6.28,
          d = ac() * 0.5;
        this.raios.push({ n: c, x: Math.cos(t) * d, y: Math.sin(t) * d * 0.7, r: 0 });
      }
    }
    if (vs.length) {
      s = 71;
      const a: number[] = [],
        b: number[] = [],
        c: number[] = [],
        cor = new THREE.Color();
      vs.forEach((o, i) => {
        cor.set(o.cor);
        const y = Math.max(0, m.em(o.x, o.y)),
          h = o.raio * 1.5;
        for (let j = 0; j < 14; j++) {
          const t = j / 13;
          a.push(o.x, y + h * (0.02 + 0.98 * t), o.y, o.raio * (0.1 + 0.9 * t ** 2.1));
          b.push(t, i * 3.7 + 1);
          c.push(cor.r, cor.g, cor.b);
        }
        for (let j = 0; j < 4 && this.raios.length < RAIOS; j++) {
          const t = ac() * 6.28,
            d = (0.35 + ac() * 0.5) * o.raio;
          this.raios.push({
            n: -1,
            x: o.x + Math.cos(t) * d,
            y: o.y + Math.sin(t) * d,
            r: y + h * 0.97,
          });
        }
      });
      this.por('vortices', quad(), { iA: [a, 4], iB: [b, 2], iC: [c, 3] }, VORTICE, 11);
    }
    if (this.raios.length) {
      this.raios.length = Math.min(RAIOS, this.raios.length);
      const a = this.raios.map((_, i) => i);
      this.por('raios', faisca(), { iN: [a, 1] }, RAIO, 12, true);
      this.por('clarao', quad(), { iN: [a, 1] }, CLARAO, 13, true);
    }
    for (const [e, frag, ordem] of [
      ['neve', FLOCO, 20],
      ['folhas', FOLHA, 21],
    ] as const)
      if (q[e]) {
        s = 83;
        const a: number[] = [];
        for (
          let i = 0,
            n = Math.round(GOTAS * (e === 'neve' ? 0.15 + 0.85 * q[e]! : 0.06 + 0.3 * q[e]!));
          i < n;
          i++
        )
          a.push(ac(), ac(), ac(), ac());
        this.por(e, quad(), { iA: [a, 4] }, frag, ordem);
      }
  }
  private por(
    nome: string,
    g: THREE.InstancedBufferGeometry,
    at: Record<string, [number[], number]>,
    [v, f]: readonly [string, string],
    ordem: number,
    soma = false,
  ) {
    const m = particulas(this.u, g, at, [v, f], ordem, soma);
    m.name = nome;
    this.pecas.set(nome, m);
    this.grupo.add(m);
  }
  /** Põe tudo no lugar para este quadro. `sol`: para onde a sombra das nuvens cai, por medida de altura. */
  olhar(o: Olhar, noite: number, luz: THREE.Color, sol: [number, number]) {
    if (!this.m) return;
    const { u, m } = this,
      l = m.lado,
      k = l / 1200,
      t = u.uTempo.value as number;
    u.uMpx.value = o.mpx;
    u.uFoto.value = o.foto ? 1 : 0;
    u.uNoite.value = noite;
    u.uVista.value.set(...o.vista);
    u.uLuz.value.copy(luz);
    u.uCaixa.value.set(o.dist * 1.7, o.dist * 0.75, o.dist * 1.7);
    u.uCentro.value.set(o.x, o.y + o.dist * 0.22, o.z);
    const N = u.uNuv.value as THREE.Vector4[],
      A = u.uNuvA.value as Float32Array,
      perto = Math.min(1, Math.max(0, (o.dist / l - 0.3) / 0.35));
    let alt = 0;
    this.nuvens.forEach((c, i) => {
      const larg = l + 2 * c.r,
        x = ((((c.x + c.r + t * 5 * k * (0.8 + (i % 5) * 0.1)) % larg) + larg) % larg) - c.r,
        beira =
          Math.min(1, Math.max(0, (Math.min(x, l - x) / c.r) * 1.3)) *
          Math.min(1, Math.max(0, (Math.min(c.y, l - c.y) / c.r) * 1.3));
      N[i].set(x, c.z, c.y, c.r);
      A[i] = beira * (0.35 + 0.65 * perto);
      alt = c.z;
    });
    (m.vortices ?? []).slice(0, SOMB - NUV).forEach((v, i) => {
      N[NUV + i].set(v.x, 0, v.y, v.raio * 1.05);
      A[NUV + i] = 1.3;
    });
    (u.uNuvS.value as THREE.Vector3).set(
      sol[0] * alt,
      sol[1] * alt,
      this.nuvens.length || m.vortices?.length ? 1 : 0,
    );
    const R = u.uRaio.value as THREE.Vector4[],
      Y = u.uRaioY.value as Float32Array;
    this.raios.forEach((r, i) => {
      const c = r.n < 0 ? null : N[r.n],
        x = c ? c.x + r.x * c.w : r.x,
        y = c ? c.z + r.y * c.w : r.y;
      R[i].set(
        x,
        Math.max(0, m.em(Math.max(0, Math.min(l, x)), Math.max(0, Math.min(l, y)))),
        y,
        c && A[r.n] < 0.3 ? -1 : 1,
      );
      Y[i] = c ? c.y : r.r;
    });
  }
  private passaro() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0, 0.3, 0.55, 0, 0.12, 0, 0, -0.2, 0.55, 0, 0.12, 1, 0, -0.22, 0, 0, -0.2, 0, 0, 0.3,
          0, 0, -0.2, -0.55, 0, 0.12, -0.55, 0, 0.12, 0, 0, -0.2, -1, 0, -0.22, 0, 0.02, 0.55, 0.1,
          0.02, 0.1, -0.1, 0.02, 0.1, 0.1, 0.02, 0.1, 0, 0.02, -0.55, -0.1, 0.02, 0.1,
        ],
        3,
      ),
    );
    return g;
  }
  private peixe() {
    const g = new THREE.InstancedBufferGeometry(),
      p: number[] = [],
      w = (z: number) => 0.2 * Math.sqrt(Math.max(0, 1 - ((z - 0.15) / 0.85) ** 2)),
      n = 7;
    for (let i = 0; i < n; i++) {
      const a = -0.7 + (1.7 * i) / n,
        b = -0.7 + (1.7 * (i + 1)) / n,
        u = w(a),
        v = w(b);
      p.push(-u, 0, a, u, 0, a, v, 0, b, -u, 0, a, v, 0, b, -v, 0, b);
    }
    p.push(0, 0, -0.55, 0.24, 0, -1.05, -0.24, 0, -1.05);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return g;
  }
}
/** Peça repetida e animada na placa de vídeo. `soma` é para o que brilha. */
export function particulas(
  u: Record<string, THREE.IUniform>,
  g: THREE.InstancedBufferGeometry,
  at: Record<string, [number[], number]>,
  [v, f]: readonly [string, string],
  ordem: number,
  soma = false,
) {
  let n = Infinity;
  for (const [k, [d, t]] of Object.entries(at)) {
    g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(d), t));
    n = Math.min(n, d.length / t);
  }
  g.instanceCount = n;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: BASE + v,
      fragmentShader: BASE + RUIDO + f.replace(/}\s*$/, '\n' + SAIDA + '}'),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...(soma
        ? {
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneFactor,
            blendSrcAlpha: THREE.ZeroFactor,
            blendDstAlpha: THREE.OneFactor,
          }
        : {}),
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = ordem;
  return m;
}
export function quad() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
/** Fitas de um raio: tronco e dois galhos. x é o lado da fita, y a descida, z o galho. */
function faisca() {
  const g = new THREE.InstancedBufferGeometry(),
    p: number[] = [],
    ix: number[] = [],
    n = 12;
  for (let b = 0; b < 3; b++)
    for (let i = 0; i <= n; i++) {
      const o = p.length / 3;
      p.push(-1, i / n, b, 1, i / n, b);
      if (i) ix.push(o - 2, o - 1, o, o - 1, o + 1, o);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
}

const PASSARO = [
  /* glsl */ `attribute vec4 iA, iB; varying float vC, vL; void main(){ float d = iB.z < 0. ? -1. : 1., tam = max(1.5*uK, uMpx*7.), a = abs(iB.z)*3.+d*uTempo*9.*uK/iA.w*1.4, bate = sin(uTempo*8.+iB.w*40.)*smoothstep(-.3, .4, sin(uTempo*.7+iB.w*17.)); vec2 dir = vec2(-sin(a), cos(a))*d, lad = vec2(dir.y, -dir.x), c = iA.xz+vec2(cos(a), sin(a))*iA.w*(.85+.15*sin(uTempo*.13+iB.z)); vec3 p = position; c += (lad*(iB.x+p.x)+dir*(iB.y+p.z))*tam;
vec3 w = vec3(c.x, iA.y+(p.y+abs(p.x)*(bate*.6+.12)+sin(uTempo*.9+iB.w*30.)*.8)*tam, c.y); vC = iB.w; vL = .75+.35*bate*(abs(p.x) > .3 ? 1. : 0.); ${FIM} }`,
  `varying float vC, vL; void main(){ vec3 c = vC > 1.5 ? vec3(.92,.94,.95) : mix(vec3(.035,.032,.035), vec3(.10,.075,.055), step(.6, vC)); gl_FragColor = vec4(c*vL*uLuz, 1.); }`,
] as const;
const PEIXE = [
  /* glsl */ `attribute vec4 iA, iB; varying vec2 vC; varying float vZ; void main(){ float a = iB.x*iB.y+iB.y*uTempo*(.10+.08*iB.z)*(uK*8./max(iA.w, uK))*2., tam = min(iA.w*.55, max(1.5*uK, uMpx*4.6))*(.7+.5*iB.z); vec2 dir = vec2(-sin(a), cos(a))*iB.y, lad = vec2(dir.y, -dir.x), c = iA.xz+vec2(cos(a), sin(a))*iA.w; vec3 p = position; p.x += sin(uTempo*5.+iB.z*20.-p.z*2.6)*.13*(1.-p.z)*.7; c += (lad*p.x+dir*p.z)*tam; vec3 w = vec3(c.x, iA.y, c.y); vC = vec2(iB.w, iB.z); vZ = p.z; ${FIM} }`,
  `varying vec2 vC; varying float vZ; void main(){ vec3 c = vC.x > .5 ? mix(vec3(.85,.22,.04), vec3(.9,.8,.7), step(.62, fract(vC.y*3.+vZ*.6))) : vec3(.012,.03,.04); gl_FragColor = vec4(c*uLuz, vC.x > .5 ? .8 : .6); }`,
] as const;
const ONDA = [
  /* glsl */ `attribute vec4 iA; varying vec2 vU; varying float vF; void main(){ float n = h11(iA.x*.37+iA.z*.71), q = uTempo*.16+n*5.; vF = uFoto > .5 ? n : fract(q); float r = min(iA.w*.6, max(4.*uK, uMpx*14.)); vU = position.xy; vec3 w = vec3(iA.x+position.x*r, iA.y, iA.z+position.y*r); ${FIM} }`,
  `varying vec2 vU; varying float vF; void main(){ float d = length(vU), a = 0.; for(int i=0;i<3;i++){ float r = vF*1.5-float(i)*.2; if(r > 0.) a += (1.-smoothstep(0., .045+.03*vF, abs(d-r)))*(1.-smoothstep(.5, 1., r)); } gl_FragColor = vec4(vec3(.85,.93,.95)*uLuz, a*.45); }`,
] as const;
const VAGALUME = [
  /* glsl */ `attribute vec4 iA; varying vec2 vU; varying float vB; void main(){ vec2 q = vU = position.xy; float s = iA.w, t = uTempo*.35; vec3 w = iA.xyz+vec3(sin(t+s)+.6*sin(t*2.3+s*3.), .5*sin(t*1.7+s*2.), cos(t*1.1+s*1.7))*4.*uK; vB = uFoto > .5 ? .35+.65*h11(s) : pow(.5+.5*sin(uTempo*(1.1+h11(s))+s*9.), 3.); float px = clamp(1.1*uK/uMpx, 4.5, 16.); ${FIM} ${NA_TELA} }`,
  `varying vec2 vU; varying float vB; void main(){ float d = length(vU); if(d > 1.) discard; float n = exp(-d*d*26.)*2.6+exp(-d*d*4.)*.38*(1.-d); gl_FragColor = vec4(mix(vec3(.55,1.,.16), vec3(1.,.95,.5), exp(-d*d*20.))*n*vB*(.45+.9*uNoite), 1.); }`,
] as const;
const NUVEM = [
  /* glsl */ `uniform vec4 uNuv[${SOMB}]; uniform float uNuvA[${SOMB}], uCarga; attribute vec4 iA; attribute vec2 iB; varying vec2 vU; varying float vA, vS, vL, vF; void main(){ int i = int(iA.x+.5); vec4 c = uNuv[i]; vec3 o = c.xyz+iA.yzw*c.w; vU = position.xy; vA = uNuvA[i]; vS = iB.y; vL = .5+iA.z*1.6; vF = uCarga > 0. ? clarao(float(i)) : 0.; vec4 e = viewMatrix*modelMatrix*vec4(o, 1.); e.xy += position.xy*iB.x*c.w*vec2(1.15, 1.); gl_Position = projectionMatrix*e; }`,
  `uniform float uCarga; varying vec2 vU; varying float vA, vS, vL, vF; void main(){ float d = length(vU); if(d > 1.) discard; float n = fb(vU*1.7+vS+uTempo*.02), m = fb(vU*4.3+vS*2.+uTempo*.03), a = smoothstep(.92, .15, d+(n-.5)*1.3+(m-.5)*.5), l = smoothstep(.12, .95, vL+.42*vU.y-.12*vU.x+(n-.5)*.7+(m-.5)*.45); vec3 c = mix(mix(vec3(.27,.33,.43), vec3(.022,.026,.036), min(1., uCarga*1.6)), mix(vec3(.92,.93,.95), vec3(.115,.125,.15), min(1., uCarga*1.6)), l)*uLuz+vec3(.55,.6,1.)*vF*(.35+.8*n)*1.6; gl_FragColor = vec4(c, a*vA*.5); }`,
] as const;
const VORTICE = [
  /* glsl */ `attribute vec4 iA; attribute vec2 iB; attribute vec3 iC; varying vec2 vU, vQ; varying vec3 vC; void main(){ vU = position.xy; vQ = iB; vC = iC; float o = (1.-iB.x)*iA.w*.5; vec3 w = vec3(iA.x+position.x*iA.w+sin(uTempo*.8+iB.x*5.)*o, iA.y, iA.z+position.y*iA.w+cos(uTempo*.7+iB.x*5.)*o); ${FIM} }`,
  `varying vec2 vU, vQ; varying vec3 vC; void main(){ float r = length(vU); if(r > 1.) discard; float g = -uTempo*(.5+.5*(1.-vQ.x))-3.1*log(r+.06)+vQ.y+vQ.x*1.6, c = cos(g), s = sin(g); vec2 p = mat2(c, s, -s, c)*vU; float n = fb(p*2.6+vQ.y), arm = smoothstep(.32, .75, n+.16*cos(atan(p.y, p.x)*3.)), a = smoothstep(1., .55, r+(n-.5)*.75), olho = exp(-r*r*(vQ.x > .9 ? 26. : 9.));
vec3 cor = mix(vC*.10, mix(vC, vec3(dot(vC, vec3(.33))), .35)*1.15+.05, arm)*mix(uLuz, vec3(1.), .4); cor += vC*olho*(1.6+.4*sin(uTempo*2.))+vC*arm*.25; gl_FragColor = vec4(cor, a*mix(.5, .62, vQ.x)*(.45+.55*arm+olho)); }`,
] as const;
const RAIO = [
  /* glsl */ `uniform vec4 uRaio[${RAIOS}]; uniform float uRaioY[${RAIOS}]; attribute float iN; varying float vF, vX; void main(){ int i = int(iN+.5); vec4 r = uRaio[i]; float s = iN*13.7+floor(uTempo*.22+h11(iN)*9.)*5.3, b = position.z, h = uRaioY[i]-r.y, y = position.y, ini = b < .5 ? 0. : .25+.3*h11(s+b), yy = b < .5 ? y : ini+y*.38, amp = h*.13, x = 0.; float seg = floor(yy*14.+.5); x = (h11(seg+s)-.5)*amp*smoothstep(0., .1, yy)+(h11(floor(seg/4.)+s*2.)-.5)*amp*1.6*smoothstep(0., .2, yy); if(b > .5) x += (b > 1.5 ? 1. : -1.)*y*h*.24+(h11(y*12.+s+b*9.)-.5)*amp*.6; vF = r.w > 0. ? clarao(iN) : 0.; vX = position.x; vec3 dir = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); float larg = max(1.1*uK, uMpx*3.2)*(b > .5 ? .55*(1.-y*.7) : 1.); vec3 w = vec3(r.x, uRaioY[i]-yy*h, r.z)+normalize(dir)*(x+position.x*larg); ${FIM} }`,
  `varying float vF, vX; void main(){ if(vF < .02) discard; float a = abs(vX); gl_FragColor = vec4((vec3(1.)*(1.-smoothstep(.12,.4,a))*3.+vec3(.45,.5,1.)*(1.-a)*.9)*vF, 1.); }`,
] as const;
const CLARAO = [
  /* glsl */ `uniform vec4 uRaio[${RAIOS}]; attribute float iN; varying vec2 vU; varying float vF; void main(){ int i = int(iN+.5); vec4 r = uRaio[i]; vF = r.w > 0. ? clarao(iN) : 0.; vU = position.xy; vec4 e = viewMatrix*modelMatrix*vec4(r.xyz, 1.); e.xy += position.xy*46.*uK; e.z += 20.*uK; gl_Position = projectionMatrix*e; }`,
  `varying vec2 vU; varying float vF; void main(){ float d = length(vU); if(d > 1. || vF < .02) discard; gl_FragColor = vec4(vec3(.5,.56,1.)*(exp(-d*d*60.)*2.5+exp(-d*d*7.)*.4*(1.-d))*vF, 1.); }`,
] as const;
const SECO =
  'vec2 wt = (modelMatrix*vec4(w, 1.)).xz; if(uCorta > .5 && texture2D(uTeto, (wt-uTetoA.xy)/uTetoA.zw).b < .07) gl_Position = vec4(2., 2., 2., 1.);';
const CAI =
  'uniform sampler2D uTeto; uniform vec4 uTetoA; uniform float uCorta; uniform vec3 uCentro, uCaixa; attribute vec4 iA; varying vec2 vU; varying float vS; void main(){ vec2 q = vU = position.xy; float s = vS = iA.w;';
const FLOCO = [
  `${CAI} vec3 w = (fract(iA.xyz+vec3(.012, -.045, .006)*uTempo*(.7+.6*s)+vec3(sin(uTempo*.6+s*40.)*.006, 0., 0.)-uCentro/uCaixa)-.5)*uCaixa+uCentro; float px = 1.6+2.6*s*s; ${FIM} ${NA_TELA} ${SECO} }`,
  'varying vec2 vU; varying float vS; void main(){ float d = length(vU); gl_FragColor = vec4(vec3(1.05)*max(uLuz, vec3(.45)), (1.-smoothstep(.45, 1., d))*(.55+.4*vS)); }',
] as const;
const FOLHA = [
  `${CAI} vec3 w = (fract(iA.xyz+vec3(.05, -.03, .02)*uTempo*(.6+.7*s)+vec3(sin(uTempo*.9+s*40.)*.012, sin(uTempo*1.3+s*20.)*.01, 0.)-uCentro/uCaixa)-.5)*uCaixa+uCentro; float g = uTempo*(1.+s)*(s > .5 ? 1. : -1.)+s*60., px = 3.6+2.6*fract(s*7.); q = vec2(q.x*(.35+.65*abs(sin(g*.8))), q.y); q = mat2(cos(g), sin(g), -sin(g), cos(g))*q; ${FIM} ${NA_TELA} ${SECO} }`,
  'varying vec2 vU; varying float vS; void main(){ float w = .62*(1.-vU.y*vU.y); if(abs(vU.x) > w) discard; float k = fract(vS*13.); vec3 c = k < .35 ? vec3(.62,.16,.03) : k < .7 ? vec3(.75,.34,.04) : k < .9 ? vec3(.8,.55,.1) : vec3(.35,.1,.03); gl_FragColor = vec4(c*uLuz*(abs(vU.x) < .08 ? .7 : 1.), .95); }',
] as const;
