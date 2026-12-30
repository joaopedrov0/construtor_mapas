/** Névoa baixa dos mapas de região e de cidade: camadas finas que assentam nos vales e deixam o alto de fora. */
import * as THREE from 'three';
import { particulas } from '../vida';

export interface Nevoa {
  /** 0 a 1 */ quanto: number;
  /** 0 a 1: rente ao chão ou até o alto das casas */ altura: number;
  /** vazio é o branco azulado */ cor?: string;
}
export const COR_NEVOA = '#dfe6ec';
const NORMAL = 0.35,
  /** lados da malha que segue os vales */ M = 128,
  CAMADAS = 9;
const parte = (v: unknown, padrao: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : padrao;
/** Lê a névoa de um arquivo; sem quantidade, não há névoa. */
export function nevoaDe(v: unknown): Nevoa | undefined {
  const q = (v ?? {}) as Record<string, unknown>,
    quanto = parte(q.quanto, 0);
  if (!quanto) return undefined;
  const { cor } = q;
  return {
    quanto,
    altura: parte(q.altura, NORMAL),
    ...(typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor) ? { cor } : {}),
  };
}

/** O que a névoa precisa saber do mapa. Alturas na medida da cena. */
export interface Vales {
  lado: number;
  em: (x: number, y: number) => number;
  fora: (x: number, y: number) => boolean;
  /** o mapa fica embaixo do mar: não há névoa */ fundo: boolean;
  /** espessura mínima e máxima, em partes do lado */ espessura: [number, number];
}
type Junta = (a: number, b: number) => number;
/** Passa uma janela de raio `r` nas duas direções, juntando os valores com `f`. */
function janela(v: Float32Array, n: number, r: number, f: Junta, fim: (s: number) => number) {
  const linha = (de: Float32Array, passo: number, outro: number) => {
    const s = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) {
      const o = Math.floor(i / n) * outro,
        k = i % n;
      let a = de[o + k * passo];
      for (let d = 1; d <= r; d++) {
        a = f(a, de[o + Math.min(n - 1, k + d) * passo]);
        a = f(a, de[o + Math.max(0, k - d) * passo]);
      }
      s[o + k * passo] = fim(a);
    }
    return s;
  };
  return linha(linha(v, 1, n), n, 1);
}
/** Altura do fundo dos vales em cada ponto de uma grade de `n` por `n`: um pico estreito não levanta a névoa. */
export function fundoDosVales(h: Float32Array, n: number) {
  const r = Math.max(1, Math.round(n * 0.04)),
    baixo = janela(h, n, r, Math.min, (s) => s),
    media = (v: Float32Array) =>
      janela(
        v,
        n,
        r,
        (a, b) => a + b,
        (s) => s / (2 * r + 1),
      );
  return media(media(baixo));
}
/** Malha que acompanha o fundo dos vales. `aFica`: quanto da névoa fica ali, menos no alto e nada fora da ilha. */
function malhaDos(v: Vales) {
  const n = M + 1,
    h = new Float32Array(n * n),
    p = new Float32Array(n * n * 3),
    fica = new Float32Array(n * n),
    ix: number[] = [];
  for (let i = 0; i < n * n; i++)
    h[i] = Math.max(0, v.em(((i % n) / M) * v.lado, (Math.floor(i / n) / M) * v.lado));
  const fundo = fundoDosVales(h, n);
  let menor = Infinity,
    maior = -Infinity;
  for (const y of fundo) {
    menor = Math.min(menor, y);
    maior = Math.max(maior, y);
  }
  const faixa = Math.max(maior - menor, v.lado * 0.06);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / M,
      z = Math.floor(i / n) / M;
    p.set([x, fundo[i], z], i * 3);
    fica[i] = v.fora(x * v.lado, z * v.lado) ? 0 : 1 - (0.8 * (fundo[i] - menor)) / faixa;
    if (x < 1 && z < 1) ix.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aFica', new THREE.BufferAttribute(fica, 1));
  g.setIndex(ix);
  return g;
}
const V = /* glsl */ `uniform float uLado; uniform vec2 uNevoa; attribute float aFica, iN; varying vec3 vW; varying vec2 vF; void main(){ float t = (iN+.6)/${CAMADAS.toFixed(1)}; vF = vec2(aFica, t); vec3 w = vec3(position.x*uLado, position.y+uNevoa.y*t*(.35+.65*aFica), position.z*uLado); vW = w; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(w, 1.); }`,
  F = /* glsl */ `uniform highp sampler2D uAlt; uniform float uLado, uNevoaY; uniform vec2 uNevoa; uniform vec3 uNevoaCor; varying vec3 vW; varying vec2 vF;
float solo(vec2 p){ vec2 q = clamp(p/uLado, 0., 1.)*512., f = fract(q); ivec2 i = ivec2(q), m = ivec2(512); return max(0., mix(mix(texelFetch(uAlt, i, 0).r, texelFetch(uAlt, min(i+ivec2(1,0), m), 0).r, f.x), mix(texelFetch(uAlt, min(i+ivec2(0,1), m), 0).r, texelFetch(uAlt, min(i+ivec2(1,1), m), 0).r, f.x), f.y))*uNevoaY; }
void main(){ float folga = smoothstep(0., uNevoa.y*.42, vW.y-solo(vW.xz)); if(folga*vF.x < .01) discard;
vec2 u = vW.xz/uLado, b = min(u, 1.-u); u = u*9.+vec2(uTempo*.012+vF.y*.35, vF.y*-.25-uTempo*.005); u += .8*vec2(vn(u*.7), vn(u*.7+31.));
float n = vn(u)*.5+vn(u*2.3+9.)*.3+vn(u*5.7+23.)*.2, a = clamp(uNevoa.x*.86+(n-.5)*2.1*(1.05-uNevoa.x*.55), 0., .95)*folga*vF.x*(1.-vF.y*.45)*smoothstep(0., .015, min(b.x, b.y));
gl_FragColor = vec4(uNevoaCor*mix(uLuz, vec3(.052,.066,.1), uNoite*.75)*mix(.66, .9, vF.y)*(.94+.12*n), 1.-pow(1.-a, ${(1.25 / CAMADAS).toFixed(4)})); }`;

/** Desenha a névoa de um mapa. Sem névoa, não custa nada. */
export class Nevoeiro {
  grupo = new THREE.Group();
  private malha: ReturnType<typeof particulas> | null = null;
  private vales: Vales | null = null;
  private u: Record<string, THREE.IUniform>;
  /** `u` traz a luz, o relógio, o lado e as alturas do editor; `escala` leva uma altura à medida da cena. */
  constructor(u: Record<string, THREE.IUniform>, escala: THREE.IUniform) {
    this.u = {
      ...u,
      uNevoa: { value: new THREE.Vector2() },
      uNevoaY: escala,
      uNevoaCor: { value: new THREE.Color(COR_NEVOA) },
    };
  }
  get vivo() {
    return !!this.malha;
  }
  /** O relevo mudou: a malha só é refeita se houver névoa. */
  assentar(v: Vales, n?: Nevoa) {
    this.vales = v;
    this.tirar();
    this.mostrar(n);
  }
  /** Devolve se a névoa apareceu ou sumiu. */
  mostrar(n?: Nevoa): boolean {
    if (!n || !this.vales || this.vales.fundo) return this.tirar();
    const { lado, espessura: e } = this.vales;
    (this.u.uNevoa.value as THREE.Vector2).set(n.quanto, lado * (e[0] + (e[1] - e[0]) * n.altura));
    (this.u.uNevoaCor.value as THREE.Color).set(n.cor ?? COR_NEVOA);
    if (this.malha) return false;
    const camadas = Array.from({ length: CAMADAS }, (_, i) => i),
      // depois da água e das luzes, antes dos pássaros
      m = particulas(this.u, malhaDos(this.vales), { iN: [camadas, 1] }, [V, F], 6);
    m.name = 'névoa';
    this.malha = m;
    this.grupo.add(m);
    return true;
  }
  private tirar() {
    if (!this.malha) return false;
    this.grupo.remove(this.malha);
    this.malha.geometry.dispose();
    this.malha.material.dispose();
    this.malha = null;
    return true;
  }
}
