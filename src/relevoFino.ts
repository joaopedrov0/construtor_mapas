/** Relevo de verdade em paredes e pisos: as juntas afundam conforme o ângulo e fazem sombra. A conta é do material, sem mais triângulos, e some de longe, onde não daria para ver. */
import type * as THREE from 'three';
import type { Material } from './estilos';
import { detalhe } from './ritmo';

/** Metros por ponto da tela: até o primeiro o relevo é inteiro, e a partir do segundo não é calculado. */
const PERTO = '0.011',
  LONGE = '0.018';

const FUNCOES = `uniform sampler2D uAltura; uniform float uFundo; uniform float uPorMetro; uniform float uRelevo;
vec2 rfDx, rfDy; float rfSol = 1.;
float rfFundo(vec2 uv) { return 1. - textureGrad(uAltura, uv, rfDx, rfDy).r; }
/** Desce o raio por dentro da superfície até encontrar a pedra; \`total\` é quanto ele anda até o fundo. Devolve o deslocamento e a profundidade. */
vec3 rfDescer(vec2 uv, vec2 total, float passos) {
  float p = 1. / passos, t = 0., f = rfFundo(uv), ta = 0., fa = f;
  for (int i = 0; i < 20; i++) { if (t >= f || t >= 1.) break; ta = t; fa = f; t += p; f = rfFundo(uv + total * t); }
  for (int i = 0; i < 2; i++) {
    float a = fa - ta, b = t - f, m = mix(ta, t, a + b > 1e-5 ? clamp(a / (a + b), .1, .9) : .5), g = rfFundo(uv + total * m);
    if (m >= g) { t = m; f = g; } else { ta = m; fa = g; }
  }
  t = min(t, 1.); return vec3(total * t, t);
}
/** Quanto do sol chega ao ponto: sobe em direção a ele e vê se há pedra no caminho. */
float rfSombra(vec2 uv, vec2 total, float f) {
  float s = 0.;
  for (int i = 1; i <= 6; i++) { float t = float(i) / 6.; s = max(s, (f * (1. - t) - rfFundo(uv - total * f * t)) / (.25 + t)); }
  return 1. - .75 * smoothstep(.02, .3, s);
}`;

/** Roda antes da cor: acha o ponto da textura que aparece de verdade neste ponto da tela. */
const ACHAR = `vec2 rfUv = vMapUv; rfDx = dFdx(vMapUv); rfDy = dFdy(vMapUv);
float rfTam = max(length(rfDx), length(rfDy)) / uPorMetro, rfK = uRelevo * (1. - smoothstep(${PERTO}, ${LONGE}, rfTam));
if (rfK > 0.) {
  vec3 n = normalize(vLuzN), px = dFdx(vLuzP), py = dFdy(vLuzP), a = cross(py, n), b = cross(n, px);
  float det = dot(px, a);
  if (abs(det) > 1e-12) {
    vec3 gu = (a * rfDx.x + b * rfDy.x) / det, gv = (a * rfDx.y + b * rfDy.y) / det;
    vec3 v = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - vLuzP);
    float vn = dot(v, n), fundo = uFundo * rfK;
    if (vn > .02) {
      vec2 anda = -vec2(dot(gu, v), dot(gv, v)) * fundo / max(vn, .3);
      vec3 r = rfDescer(vMapUv, anda, mix(18., 6., vn)); rfUv += r.xy;
      diffuseColor.rgb *= 1. - .3 * rfK * r.z;
      #if NUM_DIR_LIGHTS > 0
      vec3 l = (vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz; float ln = dot(l, n);
      if (ln > .02) rfSol = mix(1., rfSombra(rfUv, -vec2(dot(gu, l), dot(gv, l)) * fundo / max(ln, .2), r.z), rfK);
      #endif
    }
  }
}
`;

/** Vale por último, sobre `comLuz` ou `comTinta`. A textura cobre `tamanho` metros, e as juntas têm `fundo` metros. */
export function comRelevoFino(
  m: THREE.MeshLambertMaterial,
  altura: THREE.Texture,
  ficha: Required<Pick<Material, 'fundo' | 'tamanho'>>,
) {
  const antes = m.onBeforeCompile.bind(m),
    chave = m.customProgramCacheKey(),
    uPorMetro = { value: 1 / ficha.tamanho };
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    Object.assign(s.uniforms, detalhe, {
      uAltura: { value: altura },
      uFundo: { value: ficha.fundo },
      uPorMetro,
    });
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv);')
      .replace('void main() {', FUNCOES + '\nvoid main() {')
      .replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n' + ACHAR)
      .replace('texture2D(map, vMapUv)', 'textureGrad(map, rfUv, rfDx, rfDy)')
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= rfSol;',
      );
  };
  m.customProgramCacheKey = () => chave + 'fino';
  return m;
}
/** O mapa de relevo é lido no mesmo ponto que a cor. */
const NORMAL = `vec3 mapN = textureGrad(normalMap, rfUv, rfDx, rfDy).xyz * 2. - 1.; mapN.xy *= normalScale; normal = normalize(tbn * mapN);`;
