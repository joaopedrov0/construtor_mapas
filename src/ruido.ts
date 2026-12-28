/** Os sorteios do ruído de grama, chão e névoa, prontos em uma textura: a placa lê um ponto em vez de refazer a conta quatro vezes. */
import * as THREE from 'three';

/** quadrados de ruído antes de repetir */ export const RUIDO = 512;
const M = 1664525;
/** O mesmo sorteio de `sorte`, em `texturas.ts`, com inteiros sem sinal de 32 bits. */
export function sorte(x: number, y: number): [number, number] {
  let a = (Math.imul(x + 40000, M) + 1013904223) >>> 0,
    b = (Math.imul(y + 40000, M) + 1013904223) >>> 0;
  for (let i = 0; i < 2; i++) {
    a = (a + Math.imul(b, M)) >>> 0;
    b = (b + Math.imul(a, M)) >>> 0;
    a = (a ^ (a >>> 16)) >>> 0;
    b = (b ^ (b >>> 16)) >>> 0;
  }
  return [(a & 65535) / 65536, (b & 65535) / 65536];
}
let feita: THREE.DataTexture | null = null;
export function texturaDeRuido() {
  if (feita) return feita;
  const d = new Uint16Array(RUIDO * RUIDO);
  for (let i = 0; i < d.length; i++) {
    // o ponto (0, 0) do mundo fica no canto, e o lado negativo dá a volta
    const x = i % RUIDO,
      y = Math.floor(i / RUIDO),
      volta = (v: number) => (v < RUIDO / 2 ? v : v - RUIDO);
    d[i] = THREE.DataUtils.toHalfFloat(sorte(volta(x), volta(y))[0]);
  }
  const t = new THREE.DataTexture(d, RUIDO, RUIDO, THREE.RedFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 2;
  t.needsUpdate = true;
  return (feita = t);
}
/** Ruído suave, de 0 a 1. */
export const ONDA = `uniform sampler2D uRuido; float onda(vec2 p) { vec2 i = floor(p), f = p - i; return textureLod(uRuido, (i + f * f * (3. - 2. * f) + .5) / ${RUIDO.toFixed(1)}, 0.).r; }`;
