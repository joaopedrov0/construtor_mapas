/** Coluna de fumaça dos vulcões: novelos que sobem, abrem e vão com o vento. */
import type * as THREE from 'three';
import { particulas, quad } from '../vida';

export interface Fumaca {
  x: number;
  y: number;
  /** raio da cratera, na medida do mapa */ raio: number;
  /** 1 é o normal */ forca: number;
}
const NOVELOS = 64;
const V = /* glsl */ `attribute vec4 iA; attribute vec3 iB; varying vec2 vU; varying vec3 vT; void main(){ float t = fract(uTempo*.028+iB.x), g = iB.y*6.28, r = iA.w; vU = position.xy; vT = vec3(t, iB.y, iB.z);
vec3 w = iA.xyz+vec3(cos(g)*r*(.35+t*1.1)+r*t*t*6., r*(.1+8.*t*(1.-.28*t))*(.6+.4*iB.z), sin(g)*r*(.35+t*1.1)-r*t*t*2.2);
vec4 e = viewMatrix*modelMatrix*vec4(w, 1.); e.xy += position.xy*r*(.75+3.1*t)*(.8+.4*iB.y); gl_Position = projectionMatrix*e; }`,
  F = /* glsl */ `varying vec2 vU; varying vec3 vT; void main(){ float d = length(vU); if(d > 1.) discard; float t = vT.x, n = fb(vU*1.9+vT.y*17.+t*1.5), a = smoothstep(.95, .2, d+(n-.5)*1.1)*smoothstep(0., .06, t)*pow(1.-t, 1.3), l = smoothstep(.1, .9, .5+.4*vU.y-.25*vU.x+(n-.5)*.9);
vec3 c = mix(vec3(.05,.045,.045), vec3(.34,.31,.29), l*(.45+.55*t))*(.25+.75*uLuz)+vec3(1.5,.35,.05)*pow(1.-t, 14.)*(1.-l*.5); gl_FragColor = vec4(c, a*.62*min(1., vT.z)); }`;

/** Monta a fumaça de todos os vulcões do mapa; sem nenhum, não há o que desenhar. */
export function fumegar(
  u: Record<string, THREE.IUniform>,
  l: readonly Fumaca[],
  em: (x: number, y: number) => number,
): THREE.Mesh | null {
  const a: number[] = [],
    b: number[] = [];
  for (const f of l) {
    if (f.forca <= 0) continue;
    const y = Math.max(0, em(f.x, f.y)),
      n = Math.round(NOVELOS * Math.min(1.5, 0.4 + 0.6 * f.forca));
    for (let i = 0; i < n; i++) {
      a.push(f.x, y, f.y, f.raio * Math.sqrt(f.forca));
      b.push(i / n, (i * 0.618) % 1, 0.45 + 0.55 * f.forca);
    }
  }
  if (!a.length) return null;
  const m = particulas(u, quad(), { iA: [a, 4], iB: [b, 3] }, [V, F], 10);
  m.name = 'fumaca';
  return m;
}
