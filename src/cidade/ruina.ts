/** Entulho, labaredas e fumaça sobre as partes destruídas da cidade. */
import * as THREE from 'three';
import { particulas, quad } from '../vida';
import { RAIO, type Obra } from './casario';
import { daCasa, lerDano, type Dano } from './danos';
import { construido, type Marco } from './modelo';
const CHAMAS = 3400,
  PUFES = 1500,
  PEDRAS = 9000;
const ac = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

export class Ruina {
  grupo = new THREE.Group();
  private pedra: THREE.InstancedMesh;
  private fogo: THREE.Mesh[] = [];
  focos = 0;
  constructor(private u: Record<string, THREE.IUniform>) {
    const g = new THREE.DodecahedronGeometry(1, 0);
    this.pedra = new THREE.InstancedMesh(
      g,
      new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
      PEDRAS,
    );
    this.pedra.count = 0;
    this.pedra.castShadow = this.pedra.receiveShadow = true;
    this.pedra.frustumCulled = false;
    this.grupo.add(this.pedra);
  }
  get vivo() {
    return this.fogo.length > 0;
  }
  get contagem() {
    return { pedras: this.pedra.count, focos: this.focos };
  }
  montar(
    l: Dano[] | undefined,
    d: Uint8Array,
    lado: number,
    o: Obra | null,
    marcos: Marco[],
    em: (x: number, y: number) => number,
  ) {
    for (const m of this.fogo) {
      this.grupo.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.fogo = [];
    this.pedra.count = 0;
    this.focos = 0;
    if (!l?.length || !o) return;
    const le = (x: number, y: number) => lerDano(d, lado, x, y),
      M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(),
      P = new THREE.Vector3(),
      S = new THREE.Vector3(),
      C = new THREE.Color();
    let n = 0;
    const pedra = (
      x: number,
      y: number,
      t: number,
      cor: string,
      preto: number,
      k: number,
      viga = false,
    ) => {
      if (n >= PEDRAS) return;
      Q.setFromEuler(
        E.set(
          viga ? ac(x, y, k + 9) * 0.5 : ac(x, y, k + 1) * 3,
          ac(x, y, k + 2) * 6,
          viga ? (ac(x, y, k + 3) - 0.5) * 0.8 : ac(x, y, k + 3) * 3,
        ),
      );
      S.set(viga ? t * 3.4 : t, viga ? 0.13 : t * 0.7, viga ? 0.15 : t * 0.9);
      this.pedra.setMatrixAt(
        n,
        M.compose(P.set(x, Math.max(-0.4, em(x, y)) + t * (viga ? 0.5 : 0.18), y), Q, S),
      );
      this.pedra.setColorAt(
        n++,
        C.set(cor).multiplyScalar((0.55 + ac(x, y, k + 5) * 0.5) * (1 - preto * 0.75)),
      );
    };
    const chamas: number[] = [],
      fontes: [number, number, number, number][] = [],
      chama = (x: number, h: number, y: number, t: number, s: number) => {
        if (chamas.length < CHAMAS * 5) chamas.push(x, h, y, t, s);
      };
    for (const c of o.casas) {
      const [q0, f] = le(c.x, c.y),
        q = daCasa(q0, c.sorte),
        co = Math.cos(c.giro),
        si = Math.sin(c.giro),
        em2 = (u: number, v: number): [number, number] => [
          c.x + u * co + v * si,
          c.y - u * si + v * co,
        ];
      if (q > 0.12)
        for (let i = 0, m = Math.round(q * 9); i < m; i++) {
          const [x, y] = em2(
            (ac(c.x, c.y, i) - 0.5) * (c.w + 3),
            (ac(c.y, c.x, i) - 0.5) * (c.d + 3),
          );
          pedra(
            x,
            y,
            0.35 + ac(x, y, 4) * 0.85 * (0.5 + q * 0.5),
            i % 3 === 0 ? '#5a3f28' : i % 3 === 1 ? '#a89a84' : '#8a5a44',
            f,
            i,
            i % 3 === 0,
          );
        }
      if (f > 0.1 && c.sorte < f * 1.25) {
        const m = 1 + Math.round(f * 2 + (c.w * c.d > 80 ? 1 : 0) + ac(c.x, c.y, 60)),
          topo = c.y0 + c.h * (1 - q * 0.7);
        for (let i = 0; i < m; i++) {
          const [x, y] = em2(
            (ac(c.x, c.y, i + 20) - 0.5) * c.w * 0.8,
            (ac(c.y, c.x, i + 20) - 0.5) * c.d * 0.8,
          );
          chama(
            x,
            topo - 0.6 + ac(x, y, 7) * c.w * 0.22 * (1 - q),
            y,
            (1.8 + ac(x, y, 6) ** 2 * 5.2) * (0.6 + f * 0.6),
            ac(x, y, 8),
          );
        }
        fontes.push([c.x, topo + 2, c.y, f]);
      }
    }
    for (const m of marcos) {
      if (!construido(m)) continue;
      const R = RAIO[m.tipo] * (m.tamanho ?? 1) * 0.85,
        z = em(m.x, m.y);
      for (let i = 0, k = Math.round(8 + R * 2.4); i < k; i++) {
        const a = ac(m.x + i, m.y, 1) * 6.283,
          r = R * Math.sqrt(ac(m.x, m.y + i, 2)),
          x = m.x + Math.cos(a) * r,
          y = m.y + Math.sin(a) * r,
          [q, f] = le(x, y);
        if (q > 0.15 && ac(x, y, 3) < q)
          pedra(x, y, 0.5 + ac(x, y, 4) * 1.3, i % 4 ? '#9d9688' : '#5a3f28', f, i, i % 4 === 0);
        if (f > 0.12 && i % 2 && ac(x, y, 5) < f) {
          const h = z + ac(x, y, 6) * Math.min(14, R * 0.7);
          chama(x, h, y, 2.6 + ac(x, y, 7) * 3.2, ac(x, y, 8));
          if (i % 5 === 1) fontes.push([x, h + 2, y, f]);
        }
      }
    }
    let arde = 0;
    for (const a of o.arvores) {
      const f = le(a.x, a.y)[1];
      if (f > 0.3 && ac(a.x, a.y, 1) < f * 0.55 && arde < 700) {
        arde++;
        chama(a.x, em(a.x, a.y) + 2.5 * a.t, a.y, 2.4 + a.t * 1.6, ac(a.x, a.y, 2));
        if (arde % 9 === 0) fontes.push([a.x, em(a.x, a.y) + 5, a.y, f * 0.7]);
      }
    }
    // fogo no chão, onde não há mais nada para queimar
    l.forEach((m, j) => {
      if (m.cura || m.f < 0.1) return;
      for (let i = 0, k = Math.min(40, Math.round((m.r * m.r * m.f) / 260)); i < k; i++) {
        const a = ac(j, i, 11) * 6.283,
          r = m.r * 0.85 * Math.sqrt(ac(i, j, 12)),
          x = m.x + Math.cos(a) * r,
          y = m.y + Math.sin(a) * r,
          h = em(x, y);
        if (x < 0 || y < 0 || x > lado || y > lado || h < 0.2 || le(x, y)[1] < 0.15) continue;
        chama(x, h - 0.2, y, 1.2 + ac(x, y, 13) * 1.6, ac(x, y, 14));
        if (i % 12 === 0) fontes.push([x, h + 1, y, m.f * 0.6]);
      }
    });
    this.pedra.count = n;
    this.pedra.instanceMatrix.needsUpdate = true;
    if (this.pedra.instanceColor) this.pedra.instanceColor.needsUpdate = true;
    this.focos = chamas.length / 5;
    if (!chamas.length) return;
    const a: number[] = [],
      b: number[] = [];
    for (let i = 0; i < chamas.length; i += 5) {
      a.push(chamas[i], chamas[i + 1], chamas[i + 2], chamas[i + 3]);
      b.push(chamas[i + 4]);
    }
    const max = PUFES / 9,
      salto = Math.max(1, fontes.length / max),
      p: number[] = [],
      s: number[] = [];
    for (let i = 0; i < fontes.length; i += salto) {
      const f = fontes[Math.floor(i)],
        forca = Math.min(1.6, 0.75 + Math.sqrt(salto) * 0.25);
      for (let k = 0; k < 9; k++) {
        p.push(f[0], f[1], f[2], (k + ac(f[0], f[2], k) * 0.7) / 9);
        s.push(ac(f[0], f[2], k + 30), f[3] * forca);
      }
    }
    this.fogo = [
      particulas(this.u, quad(), { iA: [p, 4], iB: [s, 2] }, FUMACA, 7),
      particulas(this.u, quad(), { iA: [a, 4], iB: [b, 1] }, CHAMA, 6, true),
    ];
    this.fogo[0].name = 'fumaca';
    this.fogo[1].name = 'chamas';
    this.grupo.add(...this.fogo);
  }
}
const CHAMA = [
  /* glsl */ `attribute vec4 iA; attribute float iB; varying vec2 vU; varying float vS; void main(){ vU = position.xy; vS = iB; float t = max(iA.w*1.15, uMpx*3.4)*(1.+.12*sin(uTempo*6.+iB*50.)); vec3 lado = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cima = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); cima = normalize(mix(vec3(0.,1.,0.), cima, smoothstep(.75, .98, abs(viewMatrix[1][2])))); vec3 w = iA.xyz+lado*position.x*t*.62+cima*(position.y*.95+.8)*t; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`,
  /* glsl */ `varying vec2 vU; varying float vS; void main(){ float y = vU.y*.5+.5, t = uTempo*1.5+vS*30.; vec2 p = vec2(vU.x*1.3, y*1.5); float n = fb(vec2(p.x*1.6+vS*9., p.y*1.7-t)), m = fb(vec2(p.x*3.6-vS*5., p.y*3.-t*1.6)), larg = .66*sqrt(max(0., 1.-y))*smoothstep(-.02, .16, y); float f = smoothstep(0., .42, larg-abs(vU.x+(n-.5)*.75*y)+(m-.5)*.5*(.3+y)-y*.12); if(f < .01) discard; vec3 c = mix(vec3(.85,.09,.01), vec3(1.7,.55,.06), smoothstep(.1,.65,f)); c = mix(c, vec3(2.3,1.55,.6), smoothstep(.6,1.,f)*(1.-y*.8)); gl_FragColor = vec4(c*f*(1.-y*.55)*(.55+.6*uNoite), 1.); }`,
] as const;
const FUMACA = [
  /* glsl */ `attribute vec4 iA; attribute vec2 iB; varying vec2 vU; varying float vA, vS, vV; void main(){ vU = position.xy; float t = fract(iA.w+uTempo*.055*(.8+.4*iB.x)), alto = (46.+44.*iB.x)*iB.y; vV = t; vS = iB.x*60.+iA.w*17.; float r = (3.+21.*t)*(.7+.5*iB.y); vec4 e = viewMatrix*vec4(iA.x+t*t*alto*.55+sin(vS+t*4.)*2.*t, iA.y+pow(t, .8)*alto, iA.z+t*t*alto*.2+cos(vS*1.3+t*3.)*2.*t, 1.); vA = smoothstep(.02, .22, t)*(1.-smoothstep(.45, 1., t))*min(1., iB.y*1.2); e.xy += position.xy*r; gl_Position = projectionMatrix*e; }`,
  /* glsl */ `varying vec2 vU; varying float vA, vS, vV; void main(){ float d = length(vU); if(d > 1.) discard; float n = fb(vU*1.5+vS+uTempo*.05), a = smoothstep(.95, .1, d+(n-.5)*1.1); vec3 c = mix(vec3(.028,.026,.026), vec3(.15,.145,.14), vV*.8+(n-.5)*.7+vU.y*.12)*max(uLuz, vec3(.28))+vec3(.9,.25,.04)*exp(-vV*13.)*(.25+.6*uNoite); gl_FragColor = vec4(c, a*vA*.62); }`,
] as const;
