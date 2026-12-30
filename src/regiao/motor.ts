/** Desenha a região: terreno, água, árvores, miniaturas e, por cima, nomes e traços em uma tela 2D. */
import { iguais, soma, type Tons } from '../tons';
import * as THREE from 'three';
import { TINTAS, TOM } from '../cores';
import { Cenario, NUBLADO } from '../vida';
import { algaECoral, BORDA, Lugar } from '../onde';
import { foraDaIlha } from '../ilha';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ate, escala, tracado, type Linha, type Marco, type Ponto, type Regiao } from './modelo';
import { fbm, N, type Pincel, type Terreno } from './terreno';
import { MINI, miniatura, RAIO } from './miniaturas';
import { CRATERA } from '../mapa/fogo';
import { Nevoeiro } from '../mapa/nevoa';
import { COMUM, LUGAR, COR_MAR, COR_TERRENO, NORMAL_TERRENO, VERT_TERRENO } from './sombreado';

import { Maquete, materialDe, texturaDe, type Caixa, type ExtrasComuns } from '../mapa/Maquete';
const TEX = import.meta.glob('../../conjuntos/Realista/materiais/{rocha,grama,areia}.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const ACESOS: Marco['tipo'][] = [
  'capital',
  'cidade',
  'vila',
  'porto',
  'acampamento',
  'castelo',
  'farol',
  'templo',
];
const TRACOS = 4096,
  MASCARA = 1024,
  ANIS = 8;
export interface Extras extends ExtrasComuns {
  nomes?: boolean;
  grade?: boolean;
}
const FONTE = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  TAM: Partial<Record<Marco['tipo'], number>> = {
    area: 23,
    capital: 21,
    cidade: 18,
    porto: 16,
    castelo: 16,
  };

/** Cor das árvores na terra queimada. */
const CARVAO = new THREE.Color(0.035, 0.03, 0.026);
export class Motor extends Maquete<Extras> {
  private sol = new THREE.DirectionalLight('#fff1d8', 3.4);
  private ceu = new THREE.HemisphereLight('#cfe0f2', '#6d6552', 1.35);
  private u: Record<string, THREE.IUniform>;
  private alt: THREE.DataTexture;
  private ca: THREE.DataTexture;
  private cb: THREE.DataTexture;
  private cc: THREE.DataTexture;
  private tela2 = document.createElement('canvas');
  private tracos: THREE.CanvasTexture;
  private masc = document.createElement('canvas');
  private livre = new Uint8ClampedArray(0);
  private lados: THREE.Mesh;
  private arvores: THREE.InstancedMesh[] = [];
  private marcos = new Map<
    string,
    { m: Marco; malha: THREE.Mesh | null; ori: boolean; tons?: Tons; fora: boolean }
  >();
  private lugar: Lugar;
  private mar: THREE.Mesh;
  private copas: THREE.BufferGeometry[] = [];
  private corais: THREE.BufferGeometry[] | null = null;
  private matMarco = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    flatShading: true,
  });
  /** povoados e casas de gente: ficam acesos à noite */ private matAceso =
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      flatShading: true,
      emissive: '#ff9436',
      emissiveIntensity: 0,
    });
  private reg: Regiao | null = null;
  private riscos: Linha[] | null = null;
  vida: Cenario;
  nevoa: Nevoeiro;
  private andando = true;

  constructor(
    tela: HTMLCanvasElement,
    cima: HTMLCanvasElement,
    public t: Terreno,
  ) {
    super(
      tela,
      cima,
      t,
      { x: 30, y: 30, dist: 100, rumo: 0, queda: 48, planta: false },
      {
        enquadra: [2.35, 1.95],
        perto: [0.05, 0.03],
        planta: [1, 60],
        minimo: (lado) => lado * 0.08,
        quedaMinima: 18,
      },
    );
    this.tela2.width = this.tela2.height = TRACOS;
    this.masc.width = this.masc.height = MASCARA;
    this.tracos = new THREE.CanvasTexture(this.tela2);
    this.tracos.anisotropy = ANIS;
    this.alt = texturaDe(t.h, N, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter);
    this.ca = texturaDe(t.a, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter);
    this.cb = texturaDe(t.b, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter);
    this.cc = texturaDe(t.c, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter);
    const foto = (n: string) =>
      materialDe(TEX[`../../conjuntos/Realista/materiais/${n}.jpg`], ANIS, () => {
        this.pedir();
      });
    this.u = {
      uAlt: { value: this.alt },
      uCa: { value: this.ca },
      uCb: { value: this.cb },
      uFogo: { value: this.cc },
      uTracos: { value: this.tracos },
      uRocha: { value: foto('rocha') },
      uGrama: { value: foto('grama') },
      uAreia: { value: foto('areia') },
      uLado: { value: 60 },
      uY: { value: 0.001 },
      uNeve: { value: 0 },
      uGrade: { value: new THREE.Vector2() },
      uPincel: { value: new THREE.Vector4() },
      uTraco: { value: 1 },
      uTom: {
        value: TINTAS.map(
          () => new THREE.Vector4(0, 0, 0, 0),
        ) /* o quarto valor liga a tinta; o do three nasce 1 */,
      },
      uBrilho: { value: 0 },
      uTempo: { value: 0 },
      uDia: { value: 1 },
    };
    this.vida = new Cenario(this.u.uTempo);
    Object.assign(this.u, {
      uNuv: this.vida.u.uNuv,
      uNuvA: this.vida.u.uNuvA,
      uNuvS: this.vida.u.uNuvS,
      uNeva: this.vida.u.uNeva,
      uOnde: { value: 0 },
      uIlha: { value: BORDA() },
    });
    this.lugar = new Lugar({ ...this.vida.u, uLado: this.u.uLado });
    this.nevoa = new Nevoeiro(
      { ...this.vida.u, uLado: this.u.uLado, uAlt: this.u.uAlt },
      this.u.uY,
    );
    // terreno: grade unitária, esticada e levantada no shader
    const { g } = this.malha;
    const mt = new THREE.MeshStandardMaterial(),
      mm = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.3, metalness: 0 }),
      md = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        COMUM.replace(/float h21[\s\S]*/, '') +
        'varying vec2 vP; varying float vH; varying vec3 vNm;\n' +
        s.vertexShader
          .replace('#include <beginnormal_vertex>', NORMAL_TERRENO + 'vNm = objectNormal;')
          .replace('#include <begin_vertex>', VERT_TERRENO + 'vP = transformed.xz; vH = hv;');
      s.fragmentShader =
        COMUM +
        'varying vec2 vP; varying float vH; varying vec3 vNm;\n' +
        s.fragmentShader
          .replace('#include <color_fragment>', COR_TERRENO + 'diffuseColor.rgb = cor;')
          .replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brilho;',
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = aspero;')
          .replace(
            '#include <normal_fragment_maps>',
            'normal = normalize(normal+mat3(viewMatrix)*vec3(vn(u*11.)-.5, 0., vn(u*11.+40.)-.5)*mix(.35, .05, max(agua, ws)));',
          );
    };
    md.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        COMUM.replace(/float h21[\s\S]*/, '') +
        'varying vec2 vP;\n' +
        s.vertexShader.replace('#include <begin_vertex>', VERT_TERRENO + 'vP = transformed.xz;');
      s.fragmentShader =
        COMUM +
        'varying vec2 vP;\n' +
        s.fragmentShader.replace('#include <map_fragment>', 'naIlha(vP);');
    };
    mm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        'uniform float uLado; varying vec2 vP;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          'vec3 transformed = vec3(position.x*uLado, 0., position.z*uLado); vP = transformed.xz;',
        );
      s.fragmentShader =
        COMUM +
        'varying vec2 vP;\n' +
        s.fragmentShader
          .replace('#include <color_fragment>', COR_MAR + 'diffuseColor = vec4(cor, veu);')
          .replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brilho;',
          )
          .replace(
            '#include <normal_fragment_maps>',
            'normal = normalize(normal+mat3(viewMatrix)*vec3(vn(u*5.)-.5, 0., vn(u*5.+40.)-.5)*.07);',
          );
    };
    const terra = new THREE.Mesh(g, mt);
    terra.frustumCulled = false;
    terra.castShadow = terra.receiveShadow = true;
    terra.customDepthMaterial = md;
    const gm = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5),
      mar = new THREE.Mesh(gm, mm);
    mar.frustumCulled = false;
    mar.receiveShadow = true;
    mar.renderOrder = 1;
    this.mar = mar;
    // laterais da maquete: terra cortada, com água onde há mar
    const b: number[] = [],
      bi: number[] = [];
    for (let q = 0; q < 4; q++)
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1),
          [x, z] = [
            [s, 0],
            [1, s],
            [1 - s, 1],
            [0, 1 - s],
          ][q],
          o = b.length / 3;
        b.push(x, 1, z, x, 0, z);
        if (i) bi.push(o - 2, o, o - 1, o, o + 1, o - 1);
      }
    const gl = new THREE.BufferGeometry();
    gl.setAttribute('position', new THREE.Float32BufferAttribute(b, 3));
    gl.setIndex(bi);
    this.u.uBase = { value: -2.6 };
    this.lados = new THREE.Mesh(
      gl,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: this.u,
        vertexShader: `uniform highp sampler2D uAlt; uniform float uLado, uY, uBase, uOnde; varying vec3 vQ; varying float vT; void main(){ float h = texelFetch(uAlt, ivec2(position.xz*512.+.5), 0).r*uY; vT = h; vQ = vec3(position.x*uLado, mix(uBase, uOnde > 1.5 ? h : max(h, 0.), position.y), position.z*uLado); gl_Position = projectionMatrix*viewMatrix*vec4(vQ, 1.); }`,
        fragmentShader:
          COMUM +
          `varying vec3 vQ; varying float vT; uniform float uDia; void main(){ float z = 60./uLado, s = (vQ.x+vQ.z)*z, y = vQ.y*z, f = fb(vec2(s*.5, y*3.)); vec3 c = mix(C(92.,72.,54.), C(58.,50.,45.), smoothstep(-.1, -1.6, y-vT*z+f*.6)); c *= .75+.45*fb(vec2(s*1.5, y*14.+f*3.)); c = tom(c, uTom[3], .07); if(vQ.y > vT) c = tom(mix(C(24.,58.,80.), C(60.,120.,134.), smoothstep(-1.4, 0., y)), uTom[4], .11)*(1.+uBrilho); gl_FragColor = vec4(c*mix(.2, .8, uDia), 1.); }`,
      }),
    );
    this.lados.frustumCulled = false;
    const folha = (cone: boolean) => {
      let q: THREE.BufferGeometry;
      if (cone) {
        const a = new THREE.ConeGeometry(0.115, 0.3, 7).translate(0, 0.2, 0),
          c = new THREE.ConeGeometry(0.08, 0.22, 7).translate(0, 0.36, 0);
        q = mergeGeometries([a, c]);
      } else {
        q = new THREE.IcosahedronGeometry(0.15, 1).scale(1, 0.86, 1).translate(0, 0.15, 0);
        const p = q.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = 1 + Math.sin(p.getX(i) * 61 + p.getY(i) * 47 + p.getZ(i) * 83) * 0.14;
          p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
        }
        q.computeVertexNormals();
      }
      return q;
    };
    const verde = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    verde.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        'varying vec3 vOnde;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvOnde = vec3((instanceMatrix*vec4(position, 1.)).xz, normal.y);',
        );
      s.fragmentShader =
        'varying vec3 vOnde; uniform vec4 uTom[7]; uniform float uLado;\n' +
        TOM +
        '\n' +
        NUBLADO +
        COMUM.slice(COMUM.indexOf('float h21'), COMUM.indexOf('uniform float uOnde')) +
        LUGAR +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nnaIlha(vOnde.xy); diffuseColor.rgb = mix(tom(diffuseColor.rgb, uTom[1], .1), vec3(.78, .83, .9), uNeva*.75*smoothstep(-.1, .7, vOnde.z))*banho(vOnde.xy);',
        );
    };
    for (const c of [true, false]) {
      const m = new THREE.InstancedMesh(folha(c), verde, 42000);
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.arvores.push(m);
      this.copas.push(m.geometry);
    }
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(4096, 4096);
    this.sol.shadow.normalBias = 0.05;
    this.cena.add(
      terra,
      mar,
      this.lados,
      ...this.arvores,
      this.sol,
      this.sol.target,
      this.ceu,
      this.vida.grupo,
      this.nevoa.grupo,
      this.lugar.grupo,
    );
  }
  animar(v: boolean) {
    this.andando = v;
    this.antesT = performance.now();
    this.pedir();
  }
  /** Espalha pássaros, nuvens e o resto pelo mapa. */
  private viver() {
    const r = this.reg!,
      { t } = this,
      y = this.u.uY.value as number,
      z = escala(r.lado),
      mar = r.onde === 'mar',
      fora = (a: number, b: number) => foraDaIlha(r.onde, r.lado, a, b);
    this.vida.montar(r.vida, {
      lado: r.lado,
      fundo: mar,
      em: (a, b) => t.em(a, b) * y,
      agua: (a, b) => mar || ((t.em(a, b) < -12 || t.clima('lago', a, b) > 0.6) && !fora(a, b)),
      mata: (a, b) => ((t.em(a, b) < 14 && !mar) || fora(a, b) ? 0 : t.clima('floresta', a, b)),
      vortices: r.marcos
        .filter((m) => m.tipo === 'vortice' && !fora(m.x, m.y))
        .map((m) => ({
          x: m.x,
          y: m.y,
          raio: RAIO.vortice * z * (m.tamanho ?? 1),
          cor: m.cor ?? '#8a5cf0',
        })),
      fumacas: r.marcos
        .filter((m) => m.tipo === 'vulcao' && !fora(m.x, m.y))
        .map((m) => ({
          x: m.x,
          y: m.y,
          raio: RAIO.vulcao * z * (m.tamanho ?? 1) * CRATERA,
          forca: m.fumaca ?? 1,
        })),
    });
    this.nevoa.assentar(
      { lado: r.lado, em: (a, b) => t.em(a, b) * y, fora, fundo: mar, espessura: [0.006, 0.04] },
      r.nevoa,
    );
  }

  /** Em terra, no céu ou no fundo do mar: o que aparece em volta, as plantas e a borda da maquete. */
  private situar() {
    const r = this.reg!,
      mar = r.onde === 'mar',
      y = this.u.uY.value as number;
    this.u.uOnde.value = mar ? 2 : r.onde === 'ceu' ? 1 : 0;
    this.mar.visible = !mar;
    this.lados.visible = r.onde !== 'ceu';
    this.lugar.montar(r.onde, r.lado, (a, b) => this.t.em(a, b) * y, {
      um: r.lado / 1200,
      fundo: -(this.u.uBase.value as number),
    });
    if (mar && !this.corais)
      this.corais = algaECoral().map((g, i) =>
        g
          .clone()
          .scale(
            ...((i ? [0.075, 0.075, 0.075] : [0.05, 0.045, 0.05]) as [number, number, number]),
          ),
      );
    this.arvores.forEach((m, i) => {
      m.geometry = mar ? this.corais![i] : this.copas[i];
    });
    this.u.uNeve.value = mar ? 0 : r.cena.neve;
  }
  /** Altura do que se vê: o fundo, se o mapa está embaixo do mar; a tona da água, nos outros. */
  protected pronta() {
    return !!this.reg;
  }
  protected viva() {
    return this.andando && (this.vida.vivo || this.lugar.vivo || this.nevoa.vivo);
  }
  protected nivel(x: number, y: number) {
    return this.solo(x, y) * (this.u.uY.value as number);
  }
  protected mira(x: number, y: number) {
    return this.nivel(x, y) * 0.5;
  }
  protected faixa(): [number, number] {
    const alto = 6000 * (this.u.uY.value as number);
    return [alto, this.reg?.onde === 'mar' ? -alto : 0];
  }
  protected noite() {
    return this.reg?.cena.noite ? 1 : 0;
  }
  protected engrossar(v: number) {
    this.u.uTraco.value = v;
  }
  private solo(x: number, y: number) {
    const h = this.t.em(x, y);
    return this.reg?.onde === 'mar' ? h : Math.max(0, h);
  }

  // ---- conteúdo
  /** Avisa que alturas ou climas mudaram. `fim`: o traço acabou, refaz também o que é mais demorado. */
  terrenoMudou(fim = true) {
    const ligar = (x: THREE.DataTexture, d: ArrayBufferView) => {
      if (x.image.data !== d) x.image.data = d as Uint8Array<ArrayBuffer>;
      x.needsUpdate = true;
    };
    ligar(this.alt, this.t.h);
    ligar(this.ca, this.t.a);
    ligar(this.cb, this.t.b);
    ligar(this.cc, this.t.c);
    if (fim) {
      this.plantar();
      this.povoar(true);
      if (this.reg) this.situar();
      this.viver();
    }
    this.r.shadowMap.needsUpdate = true;
    this.pedir();
  }
  mostrar(r: Regiao) {
    const a = this.reg;
    this.reg = r;
    const novo = a?.lado !== r.lado,
      muda = a?.onde !== r.onde,
      relevo = novo || muda || a?.cena.exagero !== r.cena.exagero,
      z = escala(r.lado);
    this.u.uLado.value = r.lado;
    this.u.uY.value = (r.cena.exagero * z) / 1000;
    this.u.uNeve.value = r.cena.neve;
    this.u.uBase.value = -Math.max(2.2, 1.6 * r.cena.exagero) * z;
    if (relevo) this.situar();
    else if (r.onde === 'mar') this.u.uNeve.value = 0;
    if (novo || muda || a?.cena !== r.cena) {
      const { azimute, elevacao } = r.cena,
        e = (elevacao * Math.PI) / 180,
        q = (azimute * Math.PI) / 180,
        m = r.lado / 2,
        d = new THREE.Vector3(Math.sin(q) * Math.cos(e), Math.sin(e), -Math.cos(q) * Math.cos(e)),
        baixo = Math.max(0, 1 - elevacao / 32),
        s = this.sol.shadow.camera,
        l = r.lado * 0.76;
      this.sol.target.position.set(m, 0, m);
      this.sol.position.copy(d.multiplyScalar(r.lado * 1.4)).add(this.sol.target.position);
      this.sol.color.set('#fff4e0').lerp(new THREE.Color('#ff9a52'), baixo);
      this.sol.intensity = 3.4 - baixo * 0.7;
      this.ceu.intensity = 1.35 - baixo * 0.35;
      const noite = !!r.cena.noite;
      this.ceu.color.set(noite ? '#46557c' : '#cfe0f2');
      this.ceu.groundColor.set(noite ? '#14161f' : '#6d6552');
      if (noite) {
        this.sol.color.set('#8fa9dc');
        this.sol.intensity = 1.1;
        this.ceu.intensity = 1.5;
      }
      this.u.uDia.value = noite ? 0 : 1;
      this.matAceso.emissiveIntensity = noite ? 0.075 : 0;
      this.luz
        .set(noite ? '#5a6a94' : '#ffffff')
        .lerp(new THREE.Color('#ffc89a'), noite ? 0 : baixo * 0.7);
      this.sombra = [
        -Math.sin(q) / Math.tan(Math.max(0.45, e)),
        Math.cos(q) / Math.tan(Math.max(0.45, e)),
      ];
      const mar = r.onde === 'mar';
      if (mar) {
        this.sol.color.lerp(new THREE.Color('#5fc3d0'), 0.62);
        this.sol.intensity *= 0.62;
        this.ceu.color.lerp(new THREE.Color('#3f9fb2'), 0.75);
        this.ceu.groundColor.lerp(new THREE.Color('#0f4650'), 0.7);
        this.ceu.intensity *= 0.8;
        this.luz.multiply(new THREE.Color('#8fd4dd'));
        this.cena.fog = new THREE.FogExp2(noite ? '#04141c' : '#11495a', 0.12 / r.lado);
      } else this.cena.fog = null;
      this.cena.background = mar
        ? new THREE.Color(noite ? '#030e14' : '#0c3340')
        : r.onde === 'ceu'
          ? new THREE.Color(noite ? '#0b1226' : '#5f93c4').lerp(
              new THREE.Color('#c98a62'),
              noite ? 0 : baixo * 0.5,
            )
          : null;
      Object.assign(s, {
        left: -l,
        right: l,
        top: l,
        bottom: -l,
        near: r.lado * 0.3,
        far: r.lado * 2.6,
      });
      s.updateProjectionMatrix();
      this.sol.shadow.normalBias = 0.05 * z;
      this.pos.uniforms.uFiltro.value = { '': 0, pergaminho: 1, pb: 2 }[r.cena.filtro];
      this.r.shadowMap.needsUpdate = true;
    }
    if (a?.cores !== r.cores) {
      const q = r.cores ?? {};
      TINTAS.forEach((t, i) => {
        const k = new THREE.Color(q[t] ?? '#000000');
        (this.u.uTom.value as THREE.Vector4[])[i].set(k.r, k.g, k.b, q[t] ? 1 : 0);
      });
      this.u.uBrilho.value = q.brilho ?? 0;
    }
    const linhas = novo || this.riscos !== r.linhas,
      vort = (l?: Marco[]) =>
        JSON.stringify(l?.filter((m) => m.tipo === 'vortice' || m.tipo === 'vulcao'));
    if (
      relevo ||
      a?.vida !== r.vida ||
      (a?.marcos !== r.marcos && vort(a?.marcos) !== vort(r.marcos))
    )
      this.viver();
    this.nevoa.mostrar(r.nevoa);
    if (linhas) this.riscar();
    if (
      linhas ||
      relevo ||
      a?.marcos !== r.marcos ||
      a?.telhado !== r.telhado ||
      a?.tons !== r.tons ||
      a?.arvores !== r.arvores
    ) {
      this.mascarar();
      this.plantar();
      this.povoar(relevo);
      this.r.shadowMap.needsUpdate = true;
    }
    this.pedir();
  }
  private linha(
    c: CanvasRenderingContext2D,
    l: Linha,
    k: number,
    cor: string,
    folga = 0,
    minimo = 0,
  ) {
    const p = tracado(l, escala(this.t.lado));
    if (p.length < 2) return;
    c.strokeStyle = cor;
    c.lineCap = c.lineJoin = 'round';
    const z = escala(this.t.lado);
    if (l.tipo === 'rio') {
      const total = p.length;
      for (let i = 1; i < total; i += 3) {
        c.lineWidth = Math.max(minimo, (l.largura * (0.28 + (0.72 * i) / total) + folga) * k);
        c.beginPath();
        c.moveTo(p[i - 1].x * k, p[i - 1].y * k);
        for (let j = i; j < Math.min(total, i + 4); j++) c.lineTo(p[j].x * k, p[j].y * k);
        c.stroke();
      }
      return;
    }
    c.lineWidth = Math.max(minimo, (l.largura + folga) * k);
    c.setLineDash(
      folga || l.tipo === 'estrada'
        ? []
        : l.tipo === 'rota'
          ? [0.5 * z * k, 0.55 * z * k]
          : [0.28 * z * k, 0.4 * z * k],
    );
    c.beginPath();
    p.forEach((q) => c.lineTo(q.x * k, q.y * k));
    c.stroke();
    c.setLineDash([]);
  }
  /** Rios (vermelho), estradas (verde), trilhas e rotas (azul), que o shader pinta sobre o terreno. */
  private riscar() {
    const c = this.tela2.getContext('2d')!,
      k = TRACOS / this.t.lado,
      l = (this.riscos = this.reg!.linhas);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, TRACOS, TRACOS);
    c.globalCompositeOperation = 'lighter';
    for (const q of l)
      this.linha(c, q, k, q.tipo === 'rio' ? '#f00' : q.tipo === 'estrada' ? '#0f0' : '#00f');
    this.tracos.needsUpdate = true;
  }
  /** Onde árvores não nascem: linhas e lugares. */
  private mascarar() {
    const c = this.masc.getContext('2d', { willReadFrequently: true })!,
      k = MASCARA / this.t.lado,
      z = escala(this.t.lado);
    c.fillStyle = '#000';
    c.fillRect(0, 0, MASCARA, MASCARA);
    for (const l of this.reg!.linhas)
      if (l.tipo !== 'rota') this.linha(c, l, k, '#fff', 0.22 * z, 3);
    c.fillStyle = '#fff';
    for (const m of this.reg!.marcos) {
      if (m.tipo === 'vortice' || m.tipo === 'vulcao') continue;
      const r = RAIO[m.tipo] * z * (m.tamanho ?? 1);
      if (r) {
        c.beginPath();
        c.arc(m.x * k, m.y * k, r * k, 0, 7);
        c.fill();
      }
    }
    this.livre = c.getImageData(0, 0, MASCARA, MASCARA).data;
  }
  private ultimo = 0;
  private espera = 0;
  /** Durante o traço, refaz as árvores de tempos em tempos. */
  plantarLogo() {
    const agora = performance.now();
    if (agora - this.ultimo > 110) {
      this.plantar();
      this.pedir();
    } else if (!this.espera)
      this.espera = window.setTimeout(() => {
        this.espera = 0;
        this.plantar();
        this.pedir();
      }, 110);
  }
  plantar() {
    clearTimeout(this.espera);
    this.espera = 0;
    const { t } = this,
      z = escala(t.lado),
      d = 0.37 * z,
      n = Math.floor(t.lado / d),
      mar = this.reg?.onde === 'mar',
      y = this.u.uY.value,
      m = new THREE.Matrix4(),
      cor = new THREE.Color(),
      q = [0, 0],
      neve = mar ? 0 : (this.reg?.cena.neve ?? 0),
      max = 42000,
      k = MASCARA / t.lado;
    let s = 1;
    const ac = () => {
      s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0;
      return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
    };
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        s = (i * 73856093) ^ (j * 19349663);
        ac();
        const x = (i + 0.15 + ac() * 0.7) * d,
          w = (j + 0.15 + ac() * 0.7) * d,
          f = t.clima('floresta', x, w),
          sorte = ac();
        if (f < 0.3 || sorte > f * 1.5 - 0.1) continue;
        const h = t.em(x, w);
        if (
          (h < 14 && !mar) ||
          foraDaIlha(this.reg?.onde, t.lado, x, w, 0.1 * z) ||
          h > 2500 ||
          t.clima('lago', x, w) > 0.3 ||
          this.livre[
            (Math.min(MASCARA - 1, Math.floor(w * k)) * MASCARA +
              Math.min(MASCARA - 1, Math.floor(x * k))) *
              4
          ] > 60
        )
          continue;
        const e = 0.12 * z,
          dec = (Math.hypot(t.em(x + e, w) - h, t.em(x, w + e) - h) / 1000 / e) * z;
        if (dec > 1.15) continue;
        const seco = Math.max(t.clima('deserto', x, w), t.clima('estepe', x, w)),
          frio = Math.max(
            t.clima('neve', x, w),
            neve ? Math.min(1, Math.max(0, (h - neve + 500) / 700)) : 0,
          ),
          brejo = t.clima('pantano', x, w),
          queimada = t.clima('vulcanica', x, w);
        if ((seco > 0.5 && sorte > 0.4) || (queimada > 0.5 && sorte > 0.3)) continue;
        const so = this.reg?.arvores,
          cone =
            so && !mar
              ? so === 'copa'
                ? 1
                : 0
              : h > 750 + fbm(x / z / 3, w / z / 3, 2) * 900 ||
                  frio > 0.5 ||
                  fbm(x / z / 4 + 50, w / z / 4, 3) > 0.56
                ? 0
                : 1,
          o = q[cone];
        if (o >= max) continue;
        const v = (0.75 + ac() * 0.55) * z * (seco > 0.5 ? 0.7 : 1),
          a = ac() * 6.28,
          l = this.arvores[cone];
        m.makeRotationY(a)
          .scale(new THREE.Vector3(v, v * (0.85 + ac() * 0.35), v))
          .setPosition(x, h * y - 0.03 * z, w);
        l.setMatrixAt(o, m);
        const tom = ac();
        if (cone) cor.setRGB(0.05 + tom * 0.06, 0.115 + tom * 0.06, 0.026);
        else cor.setRGB(0.025 + tom * 0.02, 0.068 + tom * 0.035, 0.033);
        if (mar) {
          if (cone) cor.setRGB(0.42 + tom * 0.25, 0.1 + tom * 0.16, 0.12 + ac() * 0.16);
          else cor.setRGB(0.03, 0.12 + tom * 0.08, 0.06 + tom * 0.03);
        } else if (seco > 0.3) cor.lerp(new THREE.Color(0.2, 0.17, 0.06), seco * 0.6);
        if (brejo > 0.3) cor.lerp(new THREE.Color(0.06, 0.07, 0.035), brejo * 0.7);
        if (frio > 0.1) cor.lerp(new THREE.Color(0.62, 0.68, 0.74), frio * 0.62);
        cor.lerp(CARVAO, queimada * 0.85);
        l.setColorAt(o, cor);
        q[cone]++;
      }
    this.arvores.forEach((l, i) => {
      l.count = q[i];
      l.instanceMatrix.needsUpdate = true;
      if (l.instanceColor) l.instanceColor.needsUpdate = true;
    });
    this.r.shadowMap.needsUpdate = true;
    this.ultimo = performance.now();
  }
  get nArvores() {
    return this.arvores[0].count + this.arvores[1].count;
  }
  private povoar(tudo: boolean) {
    const reg = this.reg!,
      l = reg.marcos,
      y = this.u.uY.value,
      z = escala(this.t.lado),
      vivos = new Set(l.map((m) => m.id));
    for (const [id, v] of this.marcos)
      if (!vivos.has(id)) {
        this.tirar(v.malha);
        this.marcos.delete(id);
      }
    for (const m of l) {
      const a = this.marcos.get(m.id),
        ori = (m.telhado ?? reg.telhado) === 'oriental',
        fora = foraDaIlha(reg.onde, reg.lado, m.x, m.y),
        tons = soma(reg.tons, m.tons),
        igual =
          a &&
          a.ori === ori &&
          a.fora === fora &&
          iguais(a.tons, tons) &&
          a.m.tipo === m.tipo &&
          a.m.x === m.x &&
          a.m.y === m.y &&
          a.m.tamanho === m.tamanho &&
          a.m.giro === m.giro;
      if (igual && !tudo) {
        a.m = m;
        continue;
      }
      if (a) this.tirar(a.malha);
      const e = z * MINI * (m.tamanho ?? 1),
        g = (-(m.giro ?? 0) * Math.PI) / 180,
        c = Math.cos(g),
        s = Math.sin(g),
        h0 = this.solo(m.x, m.y) * y,
        geo = fora
          ? null
          : miniatura(
              m.tipo,
              m.id,
              (x, w) =>
                (this.solo(m.x + (x * c + w * s) * e, m.y + (w * c - x * s) * e) * y - h0) / e,
              -h0 / e,
              ori,
              tons,
            ),
        malha = geo && new THREE.Mesh(geo, ACESOS.includes(m.tipo) ? this.matAceso : this.matMarco);
      if (malha) {
        malha.position.set(m.x, h0, m.y);
        malha.rotation.y = g;
        malha.scale.setScalar(e);
        malha.castShadow = malha.receiveShadow = true;
        this.cena.add(malha);
      }
      this.marcos.set(m.id, { m, malha, ori, tons, fora });
    }
  }
  private tirar(m: THREE.Mesh | null) {
    if (m) {
      this.cena.remove(m);
      m.geometry.dispose();
    }
  }

  // ---- câmera

  /** Lugar ou linha embaixo do cursor. */
  achar(px: number, py: number): { tipo: 'marco' | 'linha'; id: string } | null {
    const r = this.reg!,
      k = this.camera(this.larg, this.altu),
      z = escala(r.lado),
      um =
        this.larg &&
        Math.hypot(
          this.naTela({ x: this.cam.x + z, y: this.cam.y }, 0, this.larg, this.altu, k).x -
            this.naTela(this.cam, 0, this.larg, this.altu, k).x,
        );
    let m = Infinity,
      id = '';
    for (const q of r.marcos) {
      const c = this.caixas.find((b) => b.id === q.id),
        t = this.naTela(q, 0.15 * z, this.larg, this.altu, k),
        d =
          c && px > c.x0 && px < c.x1 && py > c.y0 && py < c.y1
            ? 5
            : Math.hypot(t.x - px, t.y - py),
        raio = Math.max(18, RAIO[q.tipo] * um * (q.tamanho ?? 1));
      if (d < raio && d < m) {
        m = d;
        id = q.id;
      }
    }
    if (id) return { tipo: 'marco', id };
    const p = this.tocar(px, py);
    if (!p) return null;
    let v = Infinity;
    for (const l of r.linhas) {
      const d = ate(p, tracado(l, z)) - l.largura / 2;
      if (d < v) {
        v = d;
        id = l.id;
      }
    }
    return v < Math.max(0.15 * z, 8 / Math.max(1, um / z)) ? { tipo: 'linha', id } : null;
  }

  // ---- quadro
  protected ajustar(e: Extras) {
    const g = this.reg!.grade,
      p = e.pincel;
    this.u.uGrade.value.set(
      e.grade === false ? 0 : { nenhuma: 0, hex: 1, quadrado: 2 }[g.tipo],
      g.km,
    );
    this.u.uPincel.value.set(p?.p.x ?? 0, p?.p.y ?? 0, p?.raio ?? 0, p ? 1 : 0);
  }
  /** Nomes, linha selecionada, traço em andamento e régua. */
  protected escrever(
    c: CanvasRenderingContext2D,
    k: THREE.Camera,
    w: number,
    h: number,
    u: number,
    e: Extras,
  ) {
    const r = this.reg!,
      z = escala(r.lado),
      em = (p: Ponto, s = 0) => this.naTela(p, s, w, h, k),
      claro = r.cena.filtro === 'pergaminho',
      caixas: Caixa[] = [];
    const texto = (
      t: string,
      x: number,
      y: number,
      tam: number,
      o: { italico?: boolean; giro?: number; largo?: number; on?: boolean; cor?: string } = {},
    ) => {
      c.save();
      c.translate(x, y);
      if (o.giro) c.rotate(o.giro);
      c.font = `${o.italico ? 'italic ' : ''}${o.largo ? 400 : 600} ${tam * u}px ${FONTE}`;
      c.letterSpacing = `${(o.largo ?? 0) * u}px`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = tam * 0.24 * u;
      c.strokeStyle = o.on ? '#ffc247' : claro ? 'rgb(240 222 182 / .85)' : 'rgb(16 20 22 / .78)';
      c.fillStyle = o.on ? '#1f1608' : (o.cor ?? (claro ? '#3a2614' : '#fbf7ec'));
      c.strokeText(t, 0, 0);
      c.fillText(t, 0, 0);
      const l = c.measureText(t).width;
      c.restore();
      return l;
    };
    if (e.nomes !== false) {
      const ordem = [...r.marcos]
        .filter((m) => m.nome && !foraDaIlha(r.onde, r.lado, m.x, m.y))
        .sort(
          (a, b) =>
            +(b.id === e.selecao) - +(a.id === e.selecao) ||
            (TAM[b.tipo] ?? 14) - (TAM[a.tipo] ?? 14),
        );
      for (const m of ordem) {
        const area = m.tipo === 'area',
          tam = (TAM[m.tipo] ?? 14) * (area ? (m.tamanho ?? 1) : 1),
          p = em(m),
          raio = area
            ? 0
            : Math.abs(em({ x: m.x, y: m.y + RAIO[m.tipo] * z * (m.tamanho ?? 1) * 0.8 }).y - p.y),
          y = area ? p.y : p.y + Math.min(raio, 60 * u) + tam * 0.75 * u;
        c.font = `600 ${tam * u}px ${FONTE}`;
        const l = c.measureText(m.nome).width * (area ? 1.35 : 1),
          b = {
            id: m.id,
            x0: p.x - l / 2 - 3 * u,
            x1: p.x + l / 2 + 3 * u,
            y0: y - tam * 0.6 * u,
            y1: y + tam * 0.6 * u,
          };
        if (
          b.x1 < 0 ||
          b.x0 > w ||
          b.y1 < 0 ||
          b.y0 > h ||
          (caixas.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0) &&
            m.id !== e.selecao)
        )
          continue;
        caixas.push(b);
        texto(m.nome, p.x, y, tam, {
          italico: area,
          largo: area ? tam * 0.16 : 0,
          on: m.id === e.selecao,
          cor: area && !claro ? '#f0ead8' : undefined,
        });
      }
      for (const l of r.linhas)
        if (l.nome) {
          const p = tracado(l, z),
            i = Math.floor(p.length / 2);
          if (p[i] && foraDaIlha(r.onde, r.lado, p[i].x, p[i].y)) continue;
          const n = Math.max(2, Math.floor(p.length * 0.08)),
            a = em(p[Math.max(0, i - n)]),
            b = em(p[Math.min(p.length - 1, i + n)]),
            m = em(p[i]);
          let g = Math.atan2(b.y - a.y, b.x - a.x);
          if (Math.abs(g) > Math.PI / 2) g += Math.PI;
          const f = 13 * u;
          texto(l.nome, m.x + Math.sin(g) * f, m.y - Math.cos(g) * f, 14, {
            italico: true,
            giro: g,
            cor: l.tipo === 'rio' && !claro ? '#d5eef6' : undefined,
          });
        }
    }
    const fio = (p: Ponto[], cor: string, larg: number, tr: number[] = []) => {
        c.beginPath();
        p.forEach((q) => {
          const t = em(q);
          c.lineTo(t.x, t.y);
        });
        c.lineJoin = c.lineCap = 'round';
        c.setLineDash([]);
        c.strokeStyle = 'rgb(16 20 22 / .7)';
        c.lineWidth = (larg + 2.5) * u;
        c.stroke();
        c.setLineDash(tr);
        c.strokeStyle = cor;
        c.lineWidth = larg * u;
        c.stroke();
        c.setLineDash([]);
      },
      pontos = (l: Ponto[]) => {
        for (const q of l) {
          const t = em(q);
          c.beginPath();
          c.arc(t.x, t.y, 5 * u, 0, 7);
          c.fillStyle = '#ffc247';
          c.fill();
          c.lineWidth = 2 * u;
          c.strokeStyle = '#1f2426';
          c.stroke();
        }
      };
    const s = r.linhas.find((l) => l.id === e.selecao);
    if (s) {
      fio(tracado(s, z), '#ffc247', 2.5);
      pontos(s.pontos);
    }
    const t = e.tracado;
    if (t?.pontos.length) {
      fio(
        t.regua ? t.pontos : tracado({ tipo: 'estrada', pontos: t.pontos }),
        '#ffc247',
        2.5,
        t.regua ? [9, 7] : [],
      );
      pontos(t.pontos);
      if (t.rotulo) {
        const f = em(t.pontos[t.pontos.length - 1]);
        texto(t.rotulo, f.x, f.y - 22, 16, { on: true });
      }
    }
    const m = r.marcos.find((q) => q.id === e.selecao);
    if (m && m.tipo !== 'area') {
      const p = em(m),
        a = em({ x: m.x + RAIO[m.tipo] * z * (m.tamanho ?? 1), y: m.y }),
        b = em({ x: m.x, y: m.y + RAIO[m.tipo] * z * (m.tamanho ?? 1) }),
        rx = Math.max(12, Math.hypot(a.x - p.x, a.y - p.y));
      c.beginPath();
      c.ellipse(p.x, p.y, rx, Math.max(7, Math.min(rx, Math.hypot(b.x - p.x, b.y - p.y))), 0, 0, 7);
      c.lineWidth = 2.5;
      c.strokeStyle = '#ffc247';
      c.stroke();
    }
    return caixas;
  }
  pincelEm(p: Pincel, a: Ponto, alvo: number, antes: Float32Array) {
    return this.t.pintar(p, a.x, a.y, alvo, antes);
  }
}
