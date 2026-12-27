/** Onde o mapa fica: em terra, em uma ilha no céu ou no fundo do mar. Serve a cidades, regiões e construções. */
import * as THREE from 'three';
import { raioIlha, type Onde } from './ilha';
import { particulas, quad, RUIDO, SAIDA } from './vida';
export const ANGULOS = 2048;
export const BORDA = () => {
  const d = new Float32Array(ANGULOS);
  for (let i = 0; i < ANGULOS; i++) d[i] = raioIlha(((i + 0.5) / ANGULOS) * Math.PI * 2 - Math.PI);
  const t = new THREE.DataTexture(d, ANGULOS, 1, THREE.RedFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
};
const ac = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export class Lugar {
  grupo = new THREE.Group();
  onde: Onde | undefined;
  constructor(private u: Record<string, THREE.IUniform>) {}
  get vivo() {
    return !!this.onde;
  }
  /** `um`: quanto mede um metro de cidade nesta escala. `fundo`: até onde a água desce. `semCaixa`: só as bolhas, para mapas sem borda. */
  montar(
    onde: Onde | undefined,
    lado: number,
    em: (x: number, y: number) => number,
    { um = 1, fundo = lado * 0.022, semCaixa = false } = {},
  ) {
    this.onde = onde;
    for (const o of [...this.grupo.children] as THREE.Mesh[]) {
      this.grupo.remove(o);
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    if (onde === 'ceu') this.ceu(lado, em, um);
    else if (onde === 'mar') this.mar(lado, um, fundo, semCaixa);
  }
  private ceu(l: number, em: (x: number, y: number) => number, um: number) {
    const A = 180,
      K = 13,
      pos: number[] = [],
      cor: number[] = [],
      ix: number[] = [],
      c = l / 2,
      fundo = l * 0.3,
      C = new THREE.Color();
    for (let k = 0; k <= K; k++)
      for (let i = 0; i < A; i++) {
        const t = k / K,
          a = (i / A) * Math.PI * 2,
          n =
            Math.sin(a * 7 + 1) * 0.5 +
            Math.sin(a * 13 + 4) * 0.3 +
            (ac(i * 3 + k * 71) - 0.5) * 0.7,
          R = raioIlha(a) * l,
          r = k
            ? R * (1 - t ** 1.25) * (1 + n * 0.09 * Math.sin(t * Math.PI)) * (t < 0.12 ? 1.005 : 1)
            : R,
          x = c + Math.cos(a) * r,
          z = c + Math.sin(a) * r,
          y0 = em(c + Math.cos(a) * R * 0.998, c + Math.sin(a) * R * 0.998);
        pos.push(
          x,
          k ? y0 * (1 - t) - fundo * t ** 0.82 * (1 + n * 0.22 * (1 - t * 0.4)) : y0 + 0.05 * um,
          z,
        );
        C.set(k < 2 ? '#6b5238' : '#85796a')
          .lerp(new THREE.Color('#5b5650'), t * 0.8)
          .multiplyScalar(0.8 + ac(i + k * 191) * 0.4);
        cor.push(C.r, C.g, C.b);
      }
    for (let k = 0; k < K; k++)
      for (let i = 0; i < A; i++) {
        const j = (i + 1) % A,
          o = k * A;
        ix.push(o + i, o + j, o + A + i, o + j, o + A + j, o + A + i);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    const pedra = () =>
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 1,
          flatShading: true,
          side: THREE.DoubleSide,
        }),
      ilha = new THREE.Mesh(g, pedra());
    ilha.name = 'ilha';
    ilha.frustumCulled = false;
    this.grupo.add(ilha);
    // pedaços soltos em volta
    const N = 16,
      q = new THREE.ConeGeometry(1, 1.7, 9, 3)
        .rotateX(Math.PI)
        .translate(0, -0.85, 0)
        .toNonIndexed(),
      p = q.attributes.position,
      cs = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const topo = p.getY(i) > -0.01,
        k = topo
          ? 1
          : 1 + (ac(Math.round(p.getX(i) * 50) + Math.round(p.getZ(i) * 90) * 7) - 0.5) * 0.5;
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    for (let i = 0; i < p.count; i += 3) {
      const topo = [0, 1, 2].every((j) => p.getY(i + j) > -0.01);
      for (let j = 0; j < 3; j++) C.set(topo ? '#5d6d3a' : '#756a5c').toArray(cs, (i + j) * 3);
    }
    q.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    q.deleteAttribute('uv');
    q.computeVertexNormals();
    const m = new THREE.InstancedMesh(q, pedra(), N),
      M = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 6.283 + ac(i) * 0.3,
        r = (raioIlha(a) + 0.035 + ac(i + 40) * 0.13) * l,
        s = l * (0.008 + ac(i + 9) ** 2 * 0.03);
      m.setMatrixAt(
        i,
        M.makeRotationY(ac(i + 3) * 6)
          .scale(new THREE.Vector3(s, s * (0.8 + ac(i + 5) * 0.6), s))
          .setPosition(c + Math.cos(a) * r, l * (-0.08 + ac(i + 70) * 0.1), c + Math.sin(a) * r),
      );
    }
    m.frustumCulled = false;
    m.name = 'pedras';
    this.grupo.add(m);
    // a água que chega à beira cai
    const v: number[] = [],
      w: number[] = [],
      S = 720,
      cai = l * 0.24;
    for (let i = 0; i < S; i++) {
      const e = [i, i + 1].map((j) => {
        const a = (j / S) * Math.PI * 2,
          R = raioIlha(a) * l * 1.002;
        return [
          c + Math.cos(a) * R,
          c + Math.sin(a) * R,
          em(c + Math.cos(a) * R * 0.995, c + Math.sin(a) * R * 0.995),
        ];
      });
      if (e[0][2] > -0.25 * um || e[1][2] > -0.25 * um) continue;
      const P = 8;
      for (let k = 0; k < P; k++) {
        const y = (t: number) => -cai * t,
          f = (j: number, t: number) => [
            c + (e[j][0] - c) * (1 + 0.035 * Math.sqrt(t)),
            y(t),
            c + (e[j][1] - c) * (1 + 0.035 * Math.sqrt(t)),
          ];
        const a = f(0, k / P),
          b = f(1, k / P),
          d = f(1, (k + 1) / P),
          h = f(0, (k + 1) / P),
          s = ((i / S) * Math.PI * l) / um;
        v.push(...a, ...b, ...d, ...a, ...d, ...h);
        w.push(s, k / P, s, k / P, s, (k + 1) / P, s, k / P, s, (k + 1) / P, s, (k + 1) / P);
      }
    }
    if (v.length) {
      const h = new THREE.BufferGeometry();
      h.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      h.setAttribute('aQ', new THREE.Float32BufferAttribute(w, 2));
      const x = new THREE.Mesh(
        h,
        new THREE.ShaderMaterial({
          uniforms: this.u,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader:
            'attribute vec2 aQ; varying vec2 vU; void main(){ vU = aQ; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }',
          fragmentShader: `uniform float uTempo; uniform vec3 uLuz; varying vec2 vU; ${RUIDO} void main(){ float n = fb(vec2(vU.x*.35, vU.y*9.-uTempo*.55)), a = (1.-smoothstep(.35, 1., vU.y))*(.5+.5*smoothstep(.3, .7, n)); gl_FragColor = vec4(mix(vec3(.16,.36,.46), vec3(.8,.88,.92), smoothstep(.25,.75,n))*uLuz, a*.85);\n${SAIDA} }`,
        }),
      );
      x.frustumCulled = false;
      x.renderOrder = 4;
      x.name = 'cascatas';
      this.grupo.add(x);
    }
    const nuv = new THREE.Mesh(
      new THREE.PlaneGeometry(l * 5, l * 5).rotateX(-Math.PI / 2).translate(c, -l * 0.34, c),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 vU; void main(){ vU = position.xz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }',
        fragmentShader: `uniform float uTempo, uLado; uniform vec3 uLuz; varying vec2 vU; ${RUIDO} void main(){ vec2 p = vU/uLado, q = p*3.4+uTempo*.006; float n = fb(q+fb(q*1.7)*.7), m = fb(q*3.1-uTempo*.01), d = length(p-.5), s = smoothstep(.28, .72, n*.75+m*.25); gl_FragColor = vec4(mix(vec3(.30,.42,.60), vec3(.93,.95,.98), s)*uLuz, (1.-smoothstep(1.1, 2.4, d))*(.55+.45*s));\n${SAIDA} }`,
      }),
    );
    nuv.frustumCulled = false;
    nuv.renderOrder = -2;
    nuv.name = 'marDeNuvens';
    this.grupo.add(nuv);
  }
  private mar(l: number, um: number, baixo: number, semCaixa: boolean) {
    const h = l * 0.13,
      g = new THREE.BoxGeometry(l, h + baixo, l).translate(l / 2, (h - baixo) / 2, l / 2),
      agua = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: this.u,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `varying vec3 vU, vN; void main(){ vU = position/${um.toFixed(5)}; vN = normal; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }`,
          fragmentShader: `uniform float uTempo; uniform vec3 uLuz; varying vec3 vU, vN; ${RUIDO} void main(){ if(vN.y < -.5) discard; if(vN.y > .5){ float c = pow(1.-abs(vn(vU.xz*.045+uTempo*.05)-vn(vU.xz*.052-uTempo*.04+9.)), 9.); gl_FragColor = vec4(vec3(.35,.75,.8)*uLuz, .02+.05*c); } else gl_FragColor = vec4(vec3(.05,.27,.34)*uLuz, .13);\n${SAIDA} }`,
        }),
      );
    agua.frustumCulled = false;
    agua.renderOrder = 30;
    agua.name = 'volume';
    if (semCaixa) {
      g.dispose();
      (agua.material as THREE.Material).dispose();
    } else this.grupo.add(agua);
    const a: number[] = [];
    for (let i = 0; i < 1500; i++) {
      const f = Math.floor(i / 9);
      a.push(
        ac(f) * l + (ac(i + 900) - 0.5) * 5 * um,
        ac(f + 500) * l + (ac(i + 1900) - 0.5) * 5 * um,
        ac(i + 5000),
        h,
      );
    }
    const b = particulas(this.u, quad(), { iA: [a, 4] }, BOLHA, 9);
    b.name = 'bolhas';
    this.grupo.add(b);
  }
}
const BOLHA = [
  /* glsl */ `attribute vec4 iA; varying vec2 vU; varying float vA; void main(){ vec2 q = vU = position.xy; float t = fract(iA.z+uTempo*(.03+.02*h11(iA.z*50.))); vec3 w = vec3(iA.x+sin(uTempo+iA.z*40.)*1.2*uK, t*iA.w, iA.y+cos(uTempo*.8+iA.z*30.)*1.2*uK); vA = smoothstep(0., .08, t)*(1.-smoothstep(.85, 1., t)); float px = clamp((.35+.5*h11(iA.z*9.))*uK/uMpx, 1.4, 9.); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(w, 1.); gl_Position.xy += q*px*2./uVista*gl_Position.w; }`,
  `varying vec2 vU; varying float vA; void main(){ float d = length(vU); if(d > 1.) discard; gl_FragColor = vec4(vec3(.65,.9,.95)*max(uLuz, vec3(.35)), vA*(.18+.6*smoothstep(.55, .95, d)+.7*exp(-dot(vU-vec2(-.3,.35), vU-vec2(-.3,.35))*30.))); }`,
] as const;
/** Plantas do fundo do mar, no lugar das árvores: alga comprida e coral. */
export function algaECoral(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const lista: THREE.BufferGeometry[] = [];
  const junta = (l: THREE.BufferGeometry[]) => {
    const p: number[] = [];
    for (const g of l) {
      const q = g.index ? g.toNonIndexed() : g;
      p.push(...q.attributes.position.array);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
    g.computeVertexNormals();
    return g;
  };
  const alga = junta(
    Array.from({ length: 6 }, (_, i) => {
      const g = new THREE.ConeGeometry(0.5, 6 + ac(i) * 5, 4, 7),
        p = g.attributes.position,
        h = 6 + ac(i) * 5;
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k) + h / 2;
        p.setXYZ(
          k,
          p.getX(k) + Math.sin(y * 0.9 + i * 2) * 0.45 + Math.cos(i * 1.05) * 1.1,
          y,
          p.getZ(k) * 0.45 + Math.cos(y * 0.7 + i) * 0.3 + Math.sin(i * 1.05) * 1.1,
        );
      }
      return g;
    }),
  );
  lista.push(
    ...Array.from({ length: 11 }, (_, i) => {
      const a = i * 2.4,
        t = 0.25 + ac(i) * 0.75,
        h = 2 + ac(i + 9) * 2.6;
      return new THREE.CylinderGeometry(0.42, 0.24, h, 5)
        .translate(0, h / 2, 0)
        .rotateZ(t)
        .rotateY(a);
    }),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = i * 2.4,
        t = 0.25 + ac(i) * 0.75,
        h = 2 + ac(i + 9) * 2.6;
      return new THREE.IcosahedronGeometry(0.62 + ac(i + 30) * 0.3, 0)
        .translate(0, h, 0)
        .rotateZ(t)
        .rotateY(a);
    }),
  );
  return [alga, junta(lista)];
}
