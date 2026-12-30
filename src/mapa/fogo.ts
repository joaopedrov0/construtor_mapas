/** Terra vulcânica, lava e vulcões dos editores de regiões e cidades. Só contas e sombreador: nada de React nem three. */
import { fbm } from '../regiao/terreno';

/** O que o painel guarda sobre o próximo vulcão. `raio` é uma parte do lado do mapa; `altura`, em metros. */
export interface Molde {
  raio: number;
  altura: number;
  lava: boolean;
}
/** Um vulcão a erguer, na medida do mapa. */
export interface Vulcao extends Molde {
  x: number;
  y: number;
  /** altura do chão no meio */ base: number;
  semente: number;
}
/** O vulcão em um ponto: altura do cone, lava e terra queimada, de 0 a 1. */
export interface Parte {
  h: number;
  lava: number;
  terra: number;
}
/** Raio da cratera, em partes do raio do vulcão. */
export const CRATERA = 0.13;
/** Raio de um vulcão comum na região, em km de um mapa de 60 km. */
export const RAIO_VULCAO = 5;
const PE = 0.85,
  FUNDO = 0.09,
  ESCORRE = 4;

const passo = (a: number, b: number, v: number) => {
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  },
  mistura = (a: number, b: number, t: number) => a + (b - a) * t,
  acaso = (s: number, i: number) => {
    const v = Math.sin(s * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  },
  encosta = (d: number) => Math.pow(Math.max(0, 1 - d / PE), 1.6);
const BORDA = encosta(CRATERA);

/** Quanto o ponto está dentro de um dos rios de lava que descem da cratera. */
function escorrida(d: number, ang: number, s: number, fino: number): number {
  let m = 0;
  for (let i = 0; i < ESCORRE; i++) {
    const desvio = (fbm(d * 5 + i * 9.3, s % 97, 3) - 0.5) * 2.4 * d,
      volta = ang - (i / ESCORRE + acaso(s, i) * 0.2) * Math.PI * 2 - desvio,
      longe = Math.abs(Math.atan2(Math.sin(volta), Math.cos(volta))) * d,
      larg = Math.max(fino, 0.022 + 0.028 * d),
      ate = 0.42 + 0.4 * acaso(s, i + 20);
    m = Math.max(m, passo(larg * 1.5, larg * 0.6, longe) * passo(ate, ate - 0.1, d));
  }
  return m;
}
/** `u` e `v`: distância até o meio, em raios. `fino`: a menor largura que a grade do mapa mostra, também em raios. */
export function forma(u: number, v: number, s: number, lava: boolean, fino = 0): Parte {
  const d = Math.hypot(u, v),
    ang = Math.atan2(v, u),
    n = fbm(u * 3 + (s % 53), v * 3 + 7, 4) - 0.5,
    e = d + n * 0.16 * passo(0.15, 0.5, d),
    sulco = 1 - Math.abs(Math.sin(ang * 7 + n * 5 + s));
  let h = encosta(e) * (1 - 0.2 * sulco * passo(0.14, 0.4, d) * passo(PE, 0.6, d));
  if (d < CRATERA) h = mistura(BORDA - FUNDO * 1.6, BORDA, passo(0.05, CRATERA, d));
  const rio = lava ? escorrida(d, ang, s, fino) : 0;
  // a lava sai por uma brecha na borda, em vez de subir por ela
  if (d < 0.22) h = Math.min(h, mistura(h, BORDA - FUNDO, rio));
  const lago = lava ? passo(0.1, 0.075, d) : 0;
  return { h, lava: Math.max(lago, rio), terra: passo(1, 0.62, d + n * 0.5) };
}

/** Grade de um mapa: alturas e a camada de fogo, com `canais` números por ponto (terra queimada e lava são os dois primeiros). */
export interface Grade {
  n: number;
  lado: number;
  h: Float32Array;
  fogo: Uint8Array;
  canais: number;
}
export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** Ergue o cone. `queimou` recebe cada ponto coberto, para o mapa tirar matas, casas e lavouras. */
export function erguerVulcao(
  g: Grade,
  v: Vulcao,
  queimou: (o: number, p: Parte) => void = () => undefined,
): Area {
  const k = (g.n - 1) / g.lado,
    r = v.raio * g.lado,
    lim = (q: number) => Math.max(0, Math.min(g.n - 1, q)),
    area = {
      x0: lim(Math.floor((v.x - r) * k)),
      y0: lim(Math.floor((v.y - r) * k)),
      x1: lim(Math.ceil((v.x + r) * k)),
      y1: lim(Math.ceil((v.y + r) * k)),
    },
    fino = 1 / (r * k);
  const erguer = (i: number, j: number) => {
    const a = (i / k - v.x) / r,
      b = (j / k - v.y) / r,
      d = Math.hypot(a, b);
    if (d >= 1) return;
    const o = j * g.n + i,
      p = forma(a, b, v.semente, v.lava, fino);
    g.h[o] = mistura(g.h[o], v.base, passo(0.95, 0.5, d)) + p.h * v.altura;
    queimar(g.fogo, o * g.canais, p.terra, p.lava);
    queimou(o, p);
  };
  for (let j = area.y0; j <= area.y1; j++) for (let i = area.x0; i <= area.x1; i++) erguer(i, j);
  return area;
}
/** Soma terra queimada e lava em um ponto. */
export function queimar(f: Uint8Array, o: number, terra: number, lava: number) {
  f[o] = Math.max(f[o], terra * 255);
  f[o + 1] = Math.max(f[o + 1] * (1 - terra * 0.8), lava * 255);
}
/** O que o pincel `op` faz com a camada de fogo, com força `q`. Mata nasce na terra queimada, mas não na lava. */
export function pincelar(f: Uint8Array, o: number, op: string, q: number) {
  f[o + 1] *= 1 - q;
  if (op === 'vulcanica' || op === 'lava') f[o] = Math.max(f[o], q * 255);
  else if (op !== 'floresta' && op !== 'mata') f[o] *= 1 - q;
  if (op === 'lava') f[o + 1] = Math.max(f[o + 1], q * 255);
}
export const temFogo = (f: Uint8Array) => f.some((v) => v > 0);

/** Basalto, cinza e lava. Pede `fb`, `vn`, `C` e `uTempo`; `q` é o lugar, com perto de um desenho por unidade. */
export const FOGO = /* glsl */ `uniform sampler2D uFogo;
vec3 basalto(vec2 q, float g1, float g3, float dr){ vec3 c = mix(C(62.,56.,54.), C(42.,38.,39.), g1); c = mix(c, C(98.,91.,86.), smoothstep(.52,.72, fb(q*.8+31.))*.6); return c*(.45+.35*dr+.4*g3); }
vec3 lavaEm(vec2 q, out vec3 b){ float n = fb(q+vec2(uTempo*.012, uTempo*.007)), v = abs(fb(q*1.9+n*1.6+5.)-.5)*2., k = pow(1.-clamp(v*1.9, 0., 1.), 2.4); k = clamp(k+.22*smoothstep(.5,.75,n), 0., 1.); b = mix(vec3(.5,.045,.004), vec3(2.3,.72,.09), k)*(.4+.6*k); return mix(C(46.,24.,18.), C(196.,74.,22.), k); }
/* pinta a lava em cor e devolve a luz dela, com um clarão na beira */
vec3 acender(inout vec3 c, float f, float g3, vec2 q){ if(f < .02) return vec3(0.); float l = smoothstep(.36,.58, f+(g3-.5)*.22); vec3 b; vec3 k = lavaEm(q, b); c = mix(c, k, l); return b*l+vec3(.8,.14,.015)*smoothstep(.02,.4,f)*(1.-l)*.3; }
`;

const NOMES = [
  'Monte da Brasa',
  'Forja do Mundo',
  'Pico da Cinza',
  'Boca do Dragão',
  'Monte Rubro',
  'Chaminé dos Deuses',
  'Garganta de Fogo',
  'Monte Tição',
];
export function nomeVulcao(usados: string[] = []): string {
  const l = NOMES.filter((n) => !usados.includes(n)),
    de = l.length ? l : NOMES;
  return de[Math.floor(Math.random() * de.length)];
}
