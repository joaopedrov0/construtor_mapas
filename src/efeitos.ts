/** Efeitos de ambientação: névoa em volta das construções, grama com altura e o acabamento da imagem (cor, granulado e bordas). */
import * as THREE from 'three';
import { beiras } from './caminhos';
import { ehPonte } from './pontes';
import {
  lerChave,
  limites,
  QUADRADO as Q,
  type Andar,
  type Efeitos,
  type FiltroCor,
  type Projeto,
} from './modelo';
import { comLuz, comSolta, comTempo, ESCALA, SOLTA } from './texturas';

export const FILTROS: [FiltroCor, string][] = [
  ['quente', 'Quente'],
  ['frio', 'Frio'],
  ['sombrio', 'Sombrio'],
  ['encantado', 'Encantado'],
  ['sepia', 'Sépia'],
  ['pb', 'Preto e branco'],
  ['antigo', 'Mapa antigo'],
];
export const temAcabamento = (e?: Efeitos) => !!e && !!(e.filtro || e.grao || e.vinheta);
/** Só terrenos de grama ganham folhas. */
export const temGrama = (p: Projeto) => /grama/.test(p.terreno);

// ---- onde há construção e caminho
export const ALCANCE = 3; // quadrados até onde a distância é guardada
export interface Mascara {
  x: number;
  y: number;
  w: number;
  h: number;
  W: number;
  H: number;
  /** por ponto, de 0 a 255 (= ALCANCE): distância às construções, aos caminhos, aos cômodos cobertos e à água */ d: Uint8Array;
}
/** Distância de cada ponto ao mais próximo marcado, em pontos. */
export function distancias(m: Uint8Array, W: number, H: number): Float32Array {
  const d = new Float32Array(W * H),
    D = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : 1e6;
  const v = (i: number, x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < W && y < H) d[i] = Math.min(d[i], d[y * W + x] + c);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      v(i, x - 1, y, 1);
      v(i, x, y - 1, 1);
      v(i, x - 1, y - 1, D);
      v(i, x + 1, y - 1, D);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      v(i, x + 1, y, 1);
      v(i, x, y + 1, 1);
      v(i, x + 1, y + 1, D);
      v(i, x - 1, y + 1, D);
    }
  return d;
}
/** Preenche um polígono (em quadrados) na grade de pontos. Onde o contorno passa por cima de si mesmo também conta como dentro. */
function preenche(m: Uint8Array, W: number, H: number, ps: { x: number; y: number }[]) {
  for (let y = 0; y < H; y++) {
    const c = y + 0.5,
      xs: [number, number][] = [];
    ps.forEach((a, i) => {
      const b = ps[(i + 1) % ps.length];
      if (a.y <= c !== b.y <= c)
        xs.push([a.x + ((c - a.y) / (b.y - a.y)) * (b.x - a.x), a.y <= c ? 1 : -1]);
    });
    xs.sort((a, b) => a[0] - b[0]);
    let voltas = 0;
    for (let i = 1; i < xs.length; i++) {
      voltas += xs[i - 1][1];
      if (voltas)
        for (
          let x = Math.max(0, Math.ceil(xs[i - 1][0] - 0.5));
          x < Math.min(W, xs[i][0] - 0.5);
          x++
        )
          m[y * W + x] = 1;
    }
  }
}
export function mascaraDe(p: Projeto, andares: Andar[], cobertos = andares): Mascara {
  const vias = (p.caminhos ?? [])
      .filter((c) => !ehPonte(c))
      .map((c) => ({ b: beiras(c), agua: c.mat === 'agua' }))
      .filter((c) => c.b.length > 2),
    cs = vias.map((c) => c.b),
    abertos = new Set(p.ambientes.filter((a) => a.aberto).map((a) => a.id)),
    l = limites(andares),
    xs = cs.flatMap((b) => b.map((q) => q.x)),
    ys = cs.flatMap((b) => b.map((q) => q.y));
  if (l) {
    xs.push(l.x, l.x + l.w);
    ys.push(l.y, l.y + l.h);
  }
  if (!xs.length) (xs.push(0), ys.push(0));
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const v of xs) {
    x0 = Math.min(x0, v);
    x1 = Math.max(x1, v);
  }
  for (const v of ys) {
    y0 = Math.min(y0, v);
    y1 = Math.max(y1, v);
  }
  const m = ALCANCE + 1,
    x = Math.floor(x0 - m),
    y = Math.floor(y0 - m),
    w = Math.ceil(x1 + m) - x,
    h = Math.ceil(y1 + m) - y,
    k = Math.min(8, 1024 / Math.max(w, h)),
    W = Math.ceil(w * k),
    H = Math.ceil(h * k),
    casa = new Uint8Array(W * H),
    via = new Uint8Array(W * H),
    teto = new Uint8Array(W * H),
    agua = new Uint8Array(W * H),
    pol = (b: { x: number; y: number }[]) => b.map((q) => ({ x: (q.x - x) * k, y: (q.y - y) * k }));
  const marca = (casa: Uint8Array, as: Andar[], vale: (id: string) => boolean) => {
    for (const a of as) {
      for (const c in a.celulas) {
        if (!vale(a.celulas[c])) continue;
        const [i, j] = lerChave(c);
        for (let v = Math.floor((j - y) * k); v < Math.ceil((j + 1 - y) * k); v++)
          casa.fill(1, v * W + Math.floor((i - x) * k), v * W + Math.ceil((i + 1 - x) * k));
      }
      for (const f of a.formas)
        if (f.amb && f.fechada && vale(f.amb)) preenche(casa, W, H, pol(f.pontos));
    }
  };
  marca(casa, andares, () => true);
  marca(teto, cobertos, (id) => !abertos.has(id));
  for (const c of vias) {
    preenche(via, W, H, pol(c.b));
    if (c.agua) preenche(agua, W, H, pol(c.b));
  }
  const d = new Uint8Array(W * H * 4);
  [casa, via, teto, agua].forEach((m, j) => {
    const v = distancias(m, W, H);
    for (let i = 0; i < v.length; i++) d[i * 4 + j] = Math.min(255, (v[i] / k / ALCANCE) * 255);
  });
  return { x, y, w: W / k, h: H / k, W, H, d };
}

// ---- camadas sobre o terreno
const NEVOA = 7,
  /** alturas em que cada folha é procurada; na de cima nenhuma chega */ GRAMA = 12,
  DECLARA =
    'uniform sampler2D uOnde; uniform vec4 uOndeArea; uniform float uCamada; uniform float uQuanto; vec4 longe() { return texture2D(uOnde, (vLuzP.xz - uOndeArea.xy) / uOndeArea.zw); }\n';
const GOTAS = 9000;
function gotas() {
  const g = new THREE.InstancedBufferGeometry(),
    d = new Float32Array(GOTAS * 4);
  let s = 12345;
  for (let i = 0; i < d.length; i++) {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    d[i] = (s >> 8) / 0x7fffff;
  }
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('gota', new THREE.InstancedBufferAttribute(d, 4));
  return g;
}
const TOPO = String(GRAMA - 1);
/** Procura a folha: `gP` é o ponto dela no mundo, `gD` a distância até a malha e `gT` a altura, de 0 a 1. */
const FOLHA = /* glsl */ `
        vec3 gn = normalize(vLuzN), gv = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - vLuzP);
        float gp = max(length(dFdx(vLuzP.xz)), length(dFdy(vLuzP.xz))), gc = .085 * exp2(max(0., ceil(log2(gp * 2.2 / .085)))); // de longe, folhas maiores, para não cintilar
        vec3 gk = gv * gn.y / max(dot(gn, gv), .05) * uAltura; float plano = 1. - smoothstep(.16, .26, 1. - gn.y); vec2 gs = vec2(0.); bool folha = false;
        if (plano > 0.) for (int i = ${TOPO}; i > 0; i--) {
          gT = float(i) / ${String(GRAMA)}.; gD = gk * (gT - ${TOPO}. / ${String(GRAMA)}.); gP = vLuzP + gD;
          vec2 gb = mat2(.8, .6, -.6, .8) * gP.xz / gc; gb += sin(gb.yx * vec2(.83, .71) + 2. * sin(gb.x * .37)) * .55; gb += gT * gT * vec2(.5, .3);
          vec2 gi = floor(gb); gs = sorte(gi); float gh = .4 + .6 * gs.x; if (gT > gh) continue;
          float gr = length(fract(gb) - .5 - (sorte(gi + 77.) - .5) * .72); if (gr > .5 * (1. - gT / gh) + .1) continue;
          vec2 gl = longe(gP.xz).rg * ${String(ALCANCE)}.; gh *= smoothstep(.16, .5, gl.x) * smoothstep(.02, .4, gl.y) * plano; if (gT > gh) continue;
          gh *= mix(.5, 1., smoothstep(.25, .7, onda(gP.xz / 1.9) * .6 + onda(gP.xz / .7 + 5.) * .4));
          if (gT <= gh && gr <= .5 * (1. - gT / gh) + .1) { folha = true; break; }
        }
        if (!folha) discard;
        vec4 gz = projectionMatrix * viewMatrix * vec4(gP, 1.); gl_FragDepth = gz.z / gz.w * .5 + .5;`;
/** Leva para a folha achada tudo o que o material do chão calcula na malha: textura, luz e sombra. */
const comFolhas = (f: string) =>
  f
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin)
    .replaceAll(
      'vDirectionalShadowCoord[ i ]',
      '(vDirectionalShadowCoord[ i ] + directionalShadowMatrix[ i ] * vec4(gD, 0.))',
    )
    .replace(/(map, vMapUv)(?=[,)])/, `$1 + vec2(gD.x, -gD.z) / ${ESCALA.toFixed(1)}`)
    .replaceAll('vLuzP', 'gP')
    .replace('varying vec3 gP;', 'varying vec3 vLuzP; vec3 gP, gD; float gT;')
    .replace(
      'void main() {',
      `uniform sampler2D uOnde; uniform vec4 uOndeArea; uniform float uQuanto, uAltura, uGrade, uChuva; uniform mat4 projectionMatrix;
#if NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif
vec4 longe(vec2 p) { return texture2D(uOnde, (p - uOndeArea.xy) / uOndeArea.zw); }
void main() {`,
    )
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + FOLHA)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
diffuseColor.rgb *= mix(.62, 1.55, gT) * (.85 + .3 * gs.y) * (1. - .3 * uChuva); if (uGrade > 0.) { vec2 gq = abs(fract(gP.xz / 1.5 + .5) - .5) * 1.5 / gp; if (min(gq.x, gq.y) < .6) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6), .3); }`,
    );
/** Folhas e bruma de uma vista: usam a mesma malha do terreno, então acompanham o relevo. */
export class Mantos {
  grupo = new THREE.Group();
  private uOnde = { value: null as THREE.Texture | null };
  private uOndeArea = { value: new THREE.Vector4(0, 0, 1, 1) };
  private feito: unknown[] = [];
  private nevoa: THREE.Mesh[] = [];
  private grama = new Map<string, THREE.Mesh>();
  private uNevoa = { value: 0 };
  private uGrama = { value: 0 };
  private uAltura = { value: 0 };
  private uChuva = { value: 0 };
  private poca: THREE.Mesh | null = null;
  private riscos: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  /** a grade do editor aparece sobre as folhas */ uGrade = { value: 0 };
  get teto() {
    return this.uOnde.value;
  }
  get areaDoTeto() {
    return this.uOndeArea.value;
  }
  /** Refaz a máscara de construções, caminhos, tetos e água, se algo dela mudou. */
  mapear(p: Projeto, andares: Andar[], cobertos = andares) {
    const de = [
      p.caminhos,
      p.ambientes,
      cobertos.length,
      ...andares.flatMap((a) => [a.celulas, a.formas]),
    ];
    if (de.length === this.feito.length && de.every((v, i) => v === this.feito[i])) return;
    this.feito = de;
    const m = mascaraDe(p, andares, cobertos),
      t = new THREE.DataTexture(m.d, m.W, m.H);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.uOnde.value?.dispose();
    this.uOnde.value = t;
    this.uOndeArea.value.set(m.x * Q, m.y * Q, m.w * Q, m.h * Q);
  }
  /** `chao` já está com a malha e a posição certas. */
  por(
    p: Projeto,
    chao: THREE.Mesh,
    base: THREE.MeshLambertMaterial | null,
    chave: string,
    andares: Andar[],
    escuro: boolean,
    noite = false,
    cobertos = andares,
  ) {
    const e = p.efeitos,
      n = e?.nevoa ?? 0,
      c = e?.chuva ?? 0,
      g = temGrama(p) && base ? (e?.grama ?? 0) : 0;
    this.grupo.clear();
    this.uChuva.value = c;
    if (!n && !g && !c) return;
    this.mapear(p, andares, cobertos);
    const poe = (l: THREE.Mesh[], alt: number) =>
      l.forEach((m, i) => {
        m.geometry = chao.geometry;
        m.rotation.copy(chao.rotation);
        m.position.y = (alt * (i + 1)) / l.length;
        this.grupo.add(m);
      });
    if (c) {
      const m = (this.poca ??= new THREE.Mesh(chao.geometry, this.molhado()));
      m.renderOrder = -850;
      m.name = 'chão molhado';
      (m.material as THREE.MeshLambertMaterial).color.setScalar(escuro ? 0.54 : 1);
      poe([m], 0.014);
      const r = (this.riscos ??= new THREE.Mesh(gotas(), this.queda()));
      r.frustumCulled = false;
      r.renderOrder = 950;
      r.name = 'chuva';
      r.geometry.instanceCount = Math.round(GOTAS * (0.12 + 0.88 * c));
      r.material.uniforms.uCor.value.set(
        ...((noite ? [0.42, 0.5, 0.66, 0.42] : [0.86, 0.91, 0.97, 0.5]) as [
          number,
          number,
          number,
          number,
        ]),
      );
      this.grupo.add(r);
    }
    if (g) {
      this.uGrama.value = g;
      this.uAltura.value = 0.08 + g * 0.5;
      let m = this.grama.get(chave);
      if (!m) {
        m = new THREE.Mesh(chao.geometry, this.folhas(base!));
        m.receiveShadow = true;
        m.renderOrder = -900;
        m.name = 'grama';
        this.grama.set(chave, m);
      }
      poe([m], (this.uAltura.value * (GRAMA - 1)) / GRAMA);
    }
    if (n) {
      this.uNevoa.value = n;
      if (!this.nevoa.length)
        this.nevoa = Array.from({ length: NEVOA }, (_, i) => {
          const m = new THREE.Mesh(chao.geometry, this.bruma((i + 0.5) / NEVOA));
          m.renderOrder = 800 + i;
          m.name = 'névoa';
          return m;
        });
      for (const m of this.nevoa)
        (m.material as THREE.MeshLambertMaterial).color.setScalar(
          (escuro ? 0.5 : 0.95) * (noite ? 0.55 : 1),
        );
      poe(this.nevoa, 0.5 + n * 2);
    }
  }
  /** Ajusta os riscos de chuva à parte da cena que vai ser desenhada. `alcance`: metros de chão à vista; `corta`: não chove nos cômodos cobertos (telhado escondido). */
  chover(
    centro: THREE.Vector3,
    alcance: number,
    alto: number,
    tela: [number, number],
    px: number,
    cima: boolean,
    corta: boolean,
  ) {
    if (!this.riscos || !this.uChuva.value) return;
    const s = 2 ** Math.ceil(Math.log2(Math.max(32, alcance) / 32)),
      u = this.riscos.material.uniforms;
    u.uCentro.value.copy(centro);
    u.uCaixa.value.set(32 * s, corta ? Math.min(5, 5 * s) + centro.y : 9 * s + alto);
    u.uRisco.value = 1.5 * s ** 0.8 * (cima ? 1.9 : 1);
    u.uTela.value.set(...tela);
    u.uPx.value = px;
    u.uCorta.value = +corta;
  }
  /** Um risco por gota: a caixa de gotas se repete no mundo, então elas não andam junto com a câmera. */
  private queda() {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uOnde: this.uOnde,
        uOndeArea: this.uOndeArea,
        uCentro: { value: new THREE.Vector3() },
        uCaixa: { value: new THREE.Vector2(32, 5) },
        uRisco: { value: 1.5 },
        uTela: { value: new THREE.Vector2(1, 1) },
        uPx: { value: 1 },
        uCorta: { value: 1 },
        uCor: { value: new THREE.Vector4() },
      },
      vertexShader: `attribute vec4 gota; uniform sampler2D uOnde; uniform vec4 uOndeArea; uniform vec3 uCentro; uniform vec2 uCaixa, uTela; uniform float uRisco, uPx, uCorta; varying float vA;
void main() { vec2 g = gota.xz * uCaixa.x; g += uCaixa.x * floor((uCentro.xz - g) / uCaixa.x + .5); vec3 a = vec3(g.x, gota.y * uCaixa.y, g.y), b = a + vec3(.30, -1., .17) * uRisco * (.5 + gota.w); vec2 meio = (a.xz + b.xz) * .5;
  float teto = min(texture2D(uOnde, (a.xz - uOndeArea.xy) / uOndeArea.zw).b, min(texture2D(uOnde, (b.xz - uOndeArea.xy) / uOndeArea.zw).b, texture2D(uOnde, (meio - uOndeArea.xy) / uOndeArea.zw).b)); vec4 A = projectionMatrix * viewMatrix * vec4(a, 1.), B = projectionMatrix * viewMatrix * vec4(b, 1.); vec2 d = normalize((B.xy - A.xy) * uTela + 1e-5);
  gl_Position = mix(A, B, position.y); gl_Position.xy += vec2(-d.y, d.x) * position.x * uPx * (.55 + .5 * gota.w) * 2. / uTela; vA = position.y * (.45 + .55 * gota.w); if (uCorta > .5 && teto < .07) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader:
        'uniform vec4 uCor; varying float vA; void main() { gl_FragColor = vec4(uCor.rgb, uCor.a * vA); }',
    });
  }
  /** Chão escurecido pela água, poças nas partes planas e anéis dos respingos. */
  private molhado() {
    const m = comLuz(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false })),
      antes = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r);
      Object.assign(s.uniforms, {
        uOnde: this.uOnde,
        uOndeArea: this.uOndeArea,
        uCamada: { value: 0 },
        uQuanto: this.uChuva,
      });
      s.fragmentShader = s.fragmentShader
        .replace('uniform sampler2D uLuz;', SOLTA + 'uniform sampler2D uLuz;')
        .replace(
          'void main() {',
          DECLARA +
            `float anel(vec2 p, float px) { vec2 i = floor(p), s = sorte(i), t = sorte(i + 53.); if (t.y > .25 + uQuanto * .6) return 0.; float r = .06 + .30 * t.x, d = abs(length(fract(p) - .5 - (s - .5) * .3) - r); return (1. - smoothstep(0., .03 + px, d)) * (1. - t.x * .7); }
void main() {`,
        )
        .replace(
          '#include <color_fragment>',
          `vec4 ml = longe(); float mp = max(length(dFdx(vLuzP.xz)), length(dFdy(vLuzP.xz))), rio = 1. - smoothstep(0., .03, ml.a), plano = smoothstep(.975, .995, normalize(vLuzN).y), mf = onda(vLuzP.xz / 1.7 + 70.) * .66 + onda(vLuzP.xz / .7 + 11.) * .28 + onda(vLuzP.xz / .25) * .06, corte = .84 - uQuanto * .20;
        float poca = smoothstep(corte, corte + .07, mf) * plano * (1. - rio), beira = smoothstep(corte - .10, corte + .02, mf) * plano * (1. - rio) - poca, ag = max(poca, rio * .8), an = (anel(vLuzP.xz / .42, mp / .42) + anel(vLuzP.xz / .57 + 7.3, mp / .57)) * ag * (1. - smoothstep(.03, .09, mp));
        vec3 ceu = mix(vec3(.03, .042, .052), vec3(.10, .13, .155), smoothstep(.35, .8, onda(vLuzP.xz / vec2(2.9, 1.1) + 40.))); diffuseColor.rgb *= mix(vec3(.02, .022, .026), ceu, poca) + an * .2; diffuseColor.a = clamp(max(mix(.18 + uQuanto * .22 + beira * .22, .66, poca) * (1. - rio * .7), an * .6), 0., 1.);`,
        );
    };
    m.customProgramCacheKey = () => 'molhado';
    return comTempo(m, 'agua');
  }
  /** A luz do dia, do luar e das tochas pinta a névoa. */
  private bruma(t: number) {
    const m = comLuz(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false })),
      antes = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r);
      Object.assign(s.uniforms, {
        uOnde: this.uOnde,
        uOndeArea: this.uOndeArea,
        uCamada: { value: t },
        uQuanto: this.uNevoa,
      });
      s.fragmentShader = s.fragmentShader
        .replace('uniform sampler2D uLuz;', SOLTA + 'uniform sampler2D uLuz;')
        .replace('void main() {', DECLARA + 'void main() {')
        .replace(
          '#include <color_fragment>',
          `vec2 np = vLuzP.xz + vec2(uCamada * 1.7, uCamada * -1.1); np += 2.2 * vec2(onda(np / 5.), onda(np / 5. + 31.));
        float nf = onda(np / 7.) * .5 + onda(np / 3.1 + 9.) * .3 + onda(np / 1.3 + 23.) * .2, nd = smoothstep(.06, .42, longe().r), na = clamp(uQuanto * 1.15 + (nf - .5) * 1.5 * (1.1 - uQuanto * .6), 0., .97) * nd * (1. - uCamada * .35);
        diffuseColor.a = 1. - pow(1. - na, ${(1.6 / NEVOA).toFixed(4)}); diffuseColor.rgb *= mix(.82, 1.05, uCamada);`,
        );
    };
    m.customProgramCacheKey = () => 'bruma';
    return comTempo(m, 'agua');
  }
  /** Uma passada só: do topo da grama para baixo, cada ponto da tela procura a primeira folha no caminho do olhar. */
  private folhas(base: THREE.MeshLambertMaterial) {
    const m = base.clone(),
      antes = base.onBeforeCompile,
      chave = base.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r);
      Object.assign(s.uniforms, {
        uOnde: this.uOnde,
        uOndeArea: this.uOndeArea,
        uQuanto: this.uGrama,
        uAltura: this.uAltura,
        uGrade: this.uGrade,
        uChuva: this.uChuva,
      });
      s.fragmentShader = comFolhas(s.fragmentShader);
    };
    m.customProgramCacheKey = () => chave + 'folhas';
    return m;
  }
  descartar() {
    this.grupo.clear();
    this.uOnde.value?.dispose();
    for (const m of [
      ...this.nevoa,
      ...this.grama.values(),
      ...(this.poca ? [this.poca] : []),
      ...(this.riscos ? [this.riscos] : []),
    ])
      (m.material as THREE.Material).dispose();
    this.riscos?.geometry.dispose();
  }
}
/** Material de base das folhas: o do chão, sem as rochas do relevo. */
export const baseGrama = (
  m: THREE.MeshLambertMaterial,
  tinge: (m: THREE.MeshLambertMaterial) => THREE.MeshLambertMaterial,
  nome: string,
) => comSolta(tinge(new THREE.MeshLambertMaterial({ map: m.map, color: m.color })), nome);

// ---- acabamento da imagem pronta
export class Acabamento {
  private copia: THREE.FramebufferTexture | null = null;
  private cena = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private m = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tela: { value: null },
      uCanto: { value: new THREE.Vector2() },
      uTam: { value: new THREE.Vector2() },
      uDe: { value: new THREE.Vector2() },
      uTotal: { value: new THREE.Vector2() },
      uFiltro: { value: 0 },
      uForca: { value: 1 },
      uGrao: { value: 0 },
      uVinheta: { value: 0 },
      uPx: { value: 1 },
    },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `${SOLTA.slice(0, SOLTA.indexOf('void cantos'))}
uniform sampler2D tela; uniform vec2 uCanto, uTam, uDe, uTotal; uniform int uFiltro; uniform float uForca, uGrao, uVinheta, uPx;
float clar(vec3 c) { return dot(c, vec3(.3, .59, .11)); } vec3 em(vec2 p) { return texture2D(tela, p / uTam).rgb; }
void main() { vec2 p = gl_FragCoord.xy - uCanto, q = vec2(p.x, uTam.y - p.y) + uDe; vec3 c = em(p), f = c; float l = clar(c);
  if (uFiltro == 1) f = c * vec3(1.13, 1.01, .78) + vec3(.02, .008, 0.);
  else if (uFiltro == 2) f = mix(vec3(l), c, .8) * vec3(.84, .98, 1.18);
  else if (uFiltro == 3) f = pow(mix(vec3(l), c, .42) * vec3(.83, .92, 1.), vec3(1.22));
  else if (uFiltro == 4) f = mix(vec3(l), c, 1.3) * .95 + mix(vec3(.10, .01, .16), vec3(-.02, .08, .06), smoothstep(.1, .65, l));
  else if (uFiltro == 5) f = vec3(l) * vec3(1.14, .95, .70) + vec3(.03, .015, 0.);
  else if (uFiltro == 6) f = vec3(smoothstep(-.02, 1., l) * 1.04);
  else if (uFiltro == 7) { float d = uPx * 1.2, a = clar(em(p + vec2(d, 0.))), b = clar(em(p - vec2(d, 0.))), e = clar(em(p + vec2(0., d))), g = clar(em(p - vec2(0., d))), traco = smoothstep(.07, .30, length(vec2(a - b, e - g))); vec3 papel = vec3(.91, .82, .63) * (.93 + .1 * (sorte(floor(q / uPx / 1.5)).x)); f = mix(papel * mix(.42, 1.06, smoothstep(.02, .62, l)), papel * c / max(l, .05), .22); f = mix(f, vec3(.20, .12, .07), traco * .85); }
  c = mix(c, f, uForca); if (uGrao > 0.) { vec2 r = sorte(floor(q / uPx) + 311.); c += (r.x + r.y - 1.) * uGrao * .30 * (.35 + .65 * (1. - abs(clar(c) * 2. - 1.))); }
  if (uVinheta > 0.) c *= 1. - uVinheta * .85 * smoothstep(.32, .78, length(q / uTotal - .5)); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`,
  });
  constructor() {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m);
    o.frustumCulled = false;
    this.cena.add(o);
  }
  /** Repinta uma parte do que acabou de ser desenhado. Medidas em pixels da tela; `de` e `total` situam a parte na imagem inteira; `px` é o tamanho de um grão. */
  aplicar(
    r: THREE.WebGLRenderer,
    e: Efeitos,
    x: number,
    y: number,
    w: number,
    h: number,
    de: [number, number],
    total: [number, number],
    px: number,
  ) {
    if (!this.copia || this.copia.image.width !== w || this.copia.image.height !== h) {
      this.copia?.dispose();
      this.copia = new THREE.FramebufferTexture(w, h);
      this.copia.minFilter = this.copia.magFilter = THREE.LinearFilter;
    }
    r.copyFramebufferToTexture(this.copia, new THREE.Vector2(x, y));
    const u = this.m.uniforms;
    u.tela.value = this.copia;
    u.uCanto.value.set(x, y);
    u.uTam.value.set(w, h);
    u.uDe.value.set(...de);
    u.uTotal.value.set(...total);
    u.uFiltro.value = e.filtro ? FILTROS.findIndex((q) => q[0] === e.filtro) + 1 : 0;
    u.uForca.value = e.forca ?? 1;
    u.uGrao.value = e.grao ?? 0;
    u.uVinheta.value = e.vinheta ?? 0;
    u.uPx.value = Math.max(1, px);
    const auto = r.autoClear,
      s = r.shadowMap.needsUpdate;
    r.autoClear = false;
    r.shadowMap.needsUpdate = false;
    r.render(this.cena, this.cam);
    r.autoClear = auto;
    r.shadowMap.needsUpdate = s;
  }
  descartar() {
    this.copia?.dispose();
    this.m.dispose();
  }
}
