/** Desenha a cidade: chão, água, casas, lugares, gente e luz da hora; nomes e traços vão em uma tela 2D por cima. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POS_F, POS_V } from '../regiao/sombreado';
import { MOV, movimentar, noTabuleiro, RAIO, type Casa, type Obra } from './casario';
import { aoTrecho, N, type Chao } from './chao';
import { DANO, pintarDanos } from './danos';
import { algaECoral, BORDA, Lugar } from '../onde';
import { Ruina } from './ruina';
import { lugar, pedreira } from './lugares';
import {
  anda,
  atividade,
  claridade,
  COR_BAIRRO,
  COR_NATURAL,
  TINTAS,
  foraDaIlha,
  nivel,
  pesos,
  ritmoDe,
  traco,
  type Cidade,
  type Marco,
  type Ponto,
  type TipoBairro,
  type Via,
} from './modelo';
import { Cenario } from '../vida';
import { iguais, soma, variada, type Tons } from '../tons';
import {
  CASA_V,
  COMUM,
  FURO_CASA,
  FURO_PECA,
  COR_AGUA,
  COR_CHAO,
  COR_GENTE,
  COR_PAREDE,
  COR_TELHADO,
  FRAG_CASA,
  FRAG_GENTE,
  GENTE_V,
  LADO_F,
  VERT_CHAO,
} from './sombreado';
const TEX = import.meta.glob(
  '../../conjuntos/Realista/materiais/{rocha,grama,terra,calcamento}.jpg',
  { eager: true, query: '?url', import: 'default' },
) as Record<string, string>;
const TRACOS = 4096,
  LUZES = 1024,
  PONTE = 1024,
  FOV = 32,
  ANIS = 8,
  FONTE = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  rad = Math.PI / 180;
export interface Camera {
  x: number;
  y: number;
  dist: number;
  rumo: number;
  queda: number;
  planta: boolean;
}
export interface Extras {
  selecao?: string | null;
  alvo?: number;
  bairros?: boolean;
  tracado?: {
    pontos: Ponto[];
    rotulo?: string;
    regua?: boolean;
    /** ponte à parte: as pontas aparecem na altura de onde encostam */ ponte?: boolean;
  } | null;
  pincel?: { p: Ponto; raio: number } | null;
  nomes?: boolean;
  grade?: boolean;
  calor?: boolean;
  gente?: boolean;
}
export type Achado = { tipo: 'marco' | 'via' | 'bairro' | 'casa'; id: string } | null;
const PAREDES: Record<TipoBairro, string[]> = {
    comum: ['#dccfb4', '#cfbf9f', '#d8c4a0', '#c9b596'],
    comercial: ['#e0d2b2', '#d2b98f', '#c8a487', '#d9cbb8'],
    nobre: ['#d9d2c4', '#cbc3b4', '#e3d9c6'],
    pobre: ['#8f7455', '#a08763', '#7f6a52', '#a99772'],
    porto: ['#94765a', '#a5634b', '#8a7a66'],
    militar: ['#a39c90', '#979084'],
    sagrado: ['#ddd5c5', '#d2c9b8'],
    praca: [],
    jardim: [],
  },
  TELHAS: Record<TipoBairro, string[]> = {
    comum: ['#a4523a', '#93472f', '#b06340', '#84503c'],
    comercial: ['#a4523a', '#9a4a34', '#6d4a3e', '#b5673f'],
    nobre: ['#4f5d70', '#5b6673', '#47566a'],
    pobre: ['#8a7550', '#7a6545', '#6b5038', '#94804f'],
    porto: ['#6e4a3a', '#7d5540', '#5d4a40'],
    militar: ['#6e3f32', '#5f4238'],
    sagrado: ['#5a6472', '#6a5a50'],
    praca: [],
    jardim: [],
  },
  ORDEM: TipoBairro[] = ['comum', 'comercial', 'nobre', 'pobre', 'porto', 'militar', 'sagrado'],
  PAREDES_ORI = ['#e4dccb', '#d9cfba', '#e9e2d4', '#cfc2a8', '#e0d6c0', '#d5c9b2', '#8f4a3a'],
  TELHAS_ORI = ['#3d4a55', '#46565c', '#34423f', '#4b4a52', '#5a3b35'];

/** O sombreador das telhas apaga um pouco a cor; aqui a escolhida é reforçada, para chegar igual à tela. */
const viva = (c: THREE.Color) => {
  const m = (c.r + c.g + c.b) / 3,
    f = (v: number) => Math.max(0, m + (v - m) / 0.85);
  return c.setRGB(f(c.r), f(c.g), f(c.b));
};
/** Telhado oriental repetido: x e z de -1 a 1 em volta do beiral, y de 0 no beiral a 1 na cumeeira. O tamanho e a curva saem no sombreador. */
function tetoCurvo(): THREE.BufferGeometry {
  const T = [0, 0.22, 0.5, 0.78, 1],
    X = [-1, -0.7, 0.7, 1],
    p: number[] = [],
    n: number[] = [],
    c: number[] = [];
  for (const lado of [false, true])
    for (const s of [1, -1])
      for (let i = 1; i < T.length; i++)
        for (let j = 1; j < X.length; j++)
          for (const [a, b] of [
            [j - 1, i - 1],
            [j, i - 1],
            [j, i],
            [j - 1, i - 1],
            [j, i],
            [j - 1, i],
          ]) {
            const x = X[a],
              t = T[b];
            p.push(...(lado ? [s, t, -s * x] : [s * x, t, s]));
            n.push(...(lado ? [s, 0, 0] : [0, 0.7, s * 0.7]));
            c.push(Math.abs(x) === 1 ? (1 - t) ** 4 : 0);
          }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('aTopo', new THREE.Float32BufferAttribute(c, 1));
  return g;
}

export class Motor {
  r: THREE.WebGLRenderer;
  cena = new THREE.Scene();
  cam: Camera = { x: 600, y: 600, dist: 1800, rumo: 0, queda: 50, planta: false };
  extras: Extras = {};
  larg = 1;
  altu = 1;
  quadros = 0;
  aoDesenhar: (() => void) | null = null;
  obra: Obra | null = null;
  /** avisa quando as casas ficam prontas */ aoErguer: ((ocupado: boolean) => void) | null = null;
  private persp = new THREE.PerspectiveCamera(FOV, 1, 1, 9000);
  private orto = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 9000);
  private sol = new THREE.DirectionalLight('#fff1d8', 3.2);
  private ceu = new THREE.HemisphereLight('#cfe0f2', '#6d6552', 1.3);
  private u: Record<string, THREE.IUniform>;
  private alt: THREE.DataTexture;
  private tb: THREE.DataTexture;
  private dados = new Uint8Array(N * N * 4);
  private td: THREE.DataTexture;
  private tm: THREE.DataTexture;
  private tela2 = document.createElement('canvas');
  private telaL = document.createElement('canvas');
  private tr: THREE.CanvasTexture;
  private tl: THREE.CanvasTexture;
  private casas: THREE.InstancedMesh[] = [];
  private arvores: THREE.InstancedMesh[] = [];
  private gente: THREE.InstancedMesh | null = null;
  private pedras: THREE.Mesh | null = null;
  private marcos = new Map<
    string,
    { m: Marco; malha: THREE.Mesh | null; ori: boolean; tons?: Tons; fora: boolean }
  >();
  private matPeca: THREE.MeshStandardMaterial;
  private alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  private pos: THREE.ShaderMaterial;
  private quadro: THREE.Mesh;
  private camPos = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private c: Cidade | null = null;
  private pedido = 0;
  private obreiro: Worker;
  private vez = 0;
  private ocupado = false;
  private sujo = false;
  private espera = 0;
  private anima = false;
  private antesT = 0;
  private centros: { n: number; x: number; y: number }[] = [];
  vida: Cenario;
  ruina: Ruina;
  lugar: Lugar;
  private danos = new Uint8Array(DANO * DANO * 4);
  private tdano: THREE.DataTexture;
  private matSombra: THREE.MeshDepthMaterial;
  private copas: THREE.BufferGeometry[] = [];
  private corais: THREE.BufferGeometry[] | null = null;
  private andando = false;
  private sombra: [number, number] = [0, 0];
  private luz = new THREE.Color(1, 1, 1);

  constructor(
    tela: HTMLCanvasElement,
    private cima: HTMLCanvasElement,
    public t: Chao,
  ) {
    const r = (this.r = new THREE.WebGLRenderer({
      canvas: tela,
      antialias: false,
      powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setClearColor(0, 0);
    this.tela2.width = this.tela2.height = TRACOS;
    this.telaL.width = this.telaL.height = LUZES;
    this.tr = new THREE.CanvasTexture(this.tela2);
    this.tr.anisotropy = ANIS;
    this.tl = new THREE.CanvasTexture(this.telaL);
    const dado = (
        d: Uint8Array | Float32Array,
        n: number,
        f: THREE.PixelFormat,
        tp: THREE.TextureDataType,
        l: THREE.MagnificationTextureFilter,
      ) => {
        const x = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n, f, tp);
        x.magFilter = x.minFilter = l;
        x.unpackAlignment = 1;
        x.needsUpdate = true;
        return x;
      },
      foto = (n: string) => {
        const x = new THREE.TextureLoader().load(
          TEX[`../../conjuntos/Realista/materiais/${n}.jpg`],
          () => this.pedir(),
        );
        x.wrapS = x.wrapT = THREE.RepeatWrapping;
        x.colorSpace = THREE.SRGBColorSpace;
        x.anisotropy = ANIS;
        return x;
      };
    this.alt = dado(t.e, N, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter);
    this.tb = dado(t.b, N, THREE.RedFormat, THREE.UnsignedByteType, THREE.NearestFilter);
    this.td = dado(this.dados, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter);
    this.tm = dado(
      new Uint8Array(MOV * MOV * 4),
      MOV,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
      THREE.LinearFilter,
    );
    this.u = {
      uAlt: { value: this.alt },
      uB: { value: this.tb },
      uDados: { value: this.td },
      uMov: { value: this.tm },
      uRuas: { value: this.tr },
      uLuzes: { value: this.tl },
      uGrama: { value: foto('grama') },
      uTerra: { value: foto('terra') },
      uCalca: { value: foto('calcamento') },
      uRocha: { value: foto('rocha') },
      uPesos: { value: new THREE.Vector4(0, 1, 0, 0) },
      uPincel: { value: new THREE.Vector4() },
      uCores: { value: Array.from({ length: 41 }, () => new THREE.Color()) },
      uLado: { value: 1200 },
      uNoite: { value: 0 },
      uCalor: { value: 0 },
      uAcesas: { value: 0 },
      uTempo: { value: 0 },
      uTraco: { value: 1 },
      uMostra: { value: 0 },
      uAlvo: { value: 0 },
      uPessoa: { value: 1.75 },
      uGrade: { value: new THREE.Vector2() },
      uTom: {
        value: TINTAS.map((t) => {
          const c = new THREE.Color(COR_NATURAL[t]);
          return new THREE.Vector4(c.r, c.g, c.b, 0);
        }),
      },
      uBrilho: { value: 0 },
      uPonte: {
        value: dado(
          new Float32Array(PONTE * PONTE * 2).fill(-99),
          PONTE,
          THREE.RGFormat,
          THREE.FloatType,
          THREE.NearestFilter,
        ),
      },
      uBase: { value: -26 },
      uLuzLado: { value: new THREE.Color() },
    };
    this.vida = new Cenario(this.u.uTempo);
    this.tdano = dado(
      this.danos,
      DANO,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
      THREE.LinearFilter,
    );
    Object.assign(this.u, {
      uDano: { value: this.tdano },
      uOnde: { value: 0 },
      uIlha: { value: BORDA() },
      uMpx: this.vida.u.uMpx,
      uFoto: this.vida.u.uFoto,
      uK: this.vida.u.uK,
      uLuz: this.vida.u.uLuz,
      uVista: this.vida.u.uVista,
    });
    this.ruina = new Ruina(this.u);
    this.lugar = new Lugar(this.u);
    Object.assign(this.u, {
      uNuv: this.vida.u.uNuv,
      uNuvA: this.vida.u.uNuvA,
      uNuvS: this.vida.u.uNuvS,
      uNeva: this.vida.u.uNeva,
    });
    const g = new THREE.BufferGeometry(),
      v = new Float32Array(N * N * 3),
      ix = new Uint32Array((N - 1) * (N - 1) * 6);
    for (let j = 0, k = 0; j < N; j++)
      for (let i = 0; i < N; i++, k += 3) {
        v[k] = i / (N - 1);
        v[k + 2] = j / (N - 1);
      }
    for (let j = 0, k = 0; j < N - 1; j++)
      for (let i = 0; i < N - 1; i++) {
        const o = j * N + i;
        ix.set([o, o + N, o + 1, o + 1, o + N, o + N + 1], k);
        k += 6;
      }
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    const brilha = '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brilho;',
      mt = new THREE.MeshStandardMaterial({ roughness: 0.95 }),
      md = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
      ma = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.28 });
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        VERT_CHAO.cabeca +
        s.vertexShader
          .replace('#include <beginnormal_vertex>', VERT_CHAO.normal)
          .replace('#include <begin_vertex>', VERT_CHAO.corpo);
      s.fragmentShader =
        COMUM +
        'varying vec2 vP; varying float vH; varying vec3 vNm;\n' +
        s.fragmentShader
          .replace('#include <color_fragment>', COR_CHAO + 'diffuseColor.rgb = cor;')
          .replace('#include <emissivemap_fragment>', brilha);
    };
    md.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        VERT_CHAO.cabeca + s.vertexShader.replace('#include <begin_vertex>', VERT_CHAO.corpo);
    };
    ma.onBeforeCompile = (s) => {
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
          .replace('#include <color_fragment>', COR_AGUA + 'diffuseColor = vec4(cor, veu);')
          .replace('#include <emissivemap_fragment>', brilha)
          .replace(
            '#include <normal_fragment_maps>',
            'normal = normalize(normal+mat3(viewMatrix)*vec3(vn(p*.35+uTempo*.25)-.5, 0., vn(p*.35+40.-uTempo*.2)-.5)*.09);',
          );
    };
    const terra = new THREE.Mesh(g, mt);
    terra.frustumCulled = false;
    terra.castShadow = terra.receiveShadow = true;
    terra.customDepthMaterial = md;
    const agua = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5),
      ma,
    );
    agua.frustumCulled = false;
    agua.receiveShadow = true;
    agua.renderOrder = 1;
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
    const lados = new THREE.Mesh(
      gl,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: this.u,
        vertexShader: `uniform highp sampler2D uAlt; uniform float uLado, uBase; varying vec3 vQ; varying float vT; void main(){ float h = texelFetch(uAlt, ivec2(position.xz*512.+.5), 0).r; vT = h; vQ = vec3(position.x*uLado, mix(uBase, max(h, 0.), position.y), position.z*uLado); gl_Position = projectionMatrix*viewMatrix*vec4(vQ, 1.); }`,
        fragmentShader: LADO_F,
      }),
    );
    lados.frustumCulled = false;
    this.matPeca = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      flatShading: true,
      side: THREE.DoubleSide,
      shadowSide: THREE.FrontSide,
    });
    const pecaV = (s: string) =>
      'attribute float aLuz; varying float vLuz, vAlto; varying vec2 vQ;\nuniform highp sampler2D uAlt; uniform float uLado;\n' +
      COMUM.slice(COMUM.indexOf('float alturaEm'), COMUM.indexOf('float movimento')) +
      s.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 noMundo = modelMatrix*vec4(position, 1.); vLuz = aLuz; vQ = noMundo.xz; vAlto = noMundo.y-max(0., alturaEm(vQ));',
      );
    this.matSombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.matSombra.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = pecaV(s.vertexShader);
      s.fragmentShader =
        COMUM +
        'varying float vLuz, vAlto; varying vec2 vQ;\n' +
        s.fragmentShader.replace('#include <map_fragment>', FURO_PECA);
    };
    this.matPeca.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = pecaV(s.vertexShader);
      s.fragmentShader =
        COMUM +
        'varying float vLuz, vAlto; varying vec2 vQ;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            FURO_PECA +
              'vec3 bruta = vLuz < -.5 ? tom(vColor.rgb, uTom[2], .36) : vColor.rgb; vec3 cor = vLuz > 0. ? mix(C(54.,60.,64.), vColor.rgb, uNoite*step(.5, vLuz)) : bruta*(.88+.2*vn(vQ*1.7)); { vec2 dn = dano(vQ); cor *= mix(1., .17, smoothstep(.12, .8, dn.y+(vn(vQ*.4+vAlto*.3)-.5)*.7))*(gl_FrontFacing ? 1. : .5); if(uOnde > 1.5) cor *= banho(vQ+vAlto*.5); } cor = calor(cor, vQ, .22); vec3 brilho = lampiao(vQ)*cor*.8+step(.5, vLuz)*vColor.rgb*uNoite*1.5*step(max(dano(vQ).x, dano(vQ).y), .12); diffuseColor.rgb = cor;',
          )
          .replace('#include <emissivemap_fragment>', brilha);
    };
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(4096, 4096);
    this.cena.add(
      terra,
      agua,
      lados,
      this.sol,
      this.sol.target,
      this.ceu,
      this.vida.grupo,
      this.ruina.grupo,
      this.lugar.grupo,
    );
    this.agua = agua;
    this.lados = lados;
    const copa = (cone: boolean) => {
      let q: THREE.BufferGeometry;
      if (cone)
        q = mergeGeometries([
          new THREE.ConeGeometry(2, 5.2, 7).translate(0, 3.8, 0),
          new THREE.ConeGeometry(1.4, 3.8, 7).translate(0, 6.6, 0),
        ]);
      else {
        q = new THREE.IcosahedronGeometry(2.5, 1).scale(1, 0.9, 1).translate(0, 3.6, 0);
        const p = q.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = 1 + Math.sin(p.getX(i) * 3.7 + p.getY(i) * 2.9 + p.getZ(i) * 5.1) * 0.13;
          p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
        }
        q.computeVertexNormals();
      }
      const t2 = new THREE.CylinderGeometry(0.22, 0.3, 2.6, 5).translate(0, 1.2, 0).toNonIndexed();
      q = mergeGeometries([q.index ? q.toNonIndexed() : q, t2]);
      return q;
    };
    const folha = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    folha.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        'varying vec2 vQ; varying float vCima;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvQ = (instanceMatrix*vec4(position, 1.)).xz; vCima = normal.y;',
        );
      s.fragmentShader =
        COMUM +
        'varying vec2 vQ; varying float vCima;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\nnaIlha(vQ); diffuseColor.rgb = mix(tom(diffuseColor.rgb, uTom[1], .1), NEVE, uNeva*.7*smoothstep(.1, .8, vCima))*banho(vQ); { vec2 dn = dano(vQ); diffuseColor.rgb = mix(diffuseColor.rgb, C(46.,38.,33.), smoothstep(.15,.6,max(dn.g, dn.r*.7))*.9); } vec3 brilho = lampiao(vQ)*diffuseColor.rgb*.7;',
          )
          .replace('#include <emissivemap_fragment>', brilha);
    };
    for (const k of [true, false]) {
      const m = new THREE.InstancedMesh(copa(k), folha, 24000);
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.copas.push(m.geometry);
      this.arvores.push(m);
      this.cena.add(m);
    }
    this.pos = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: POS_V,
      fragmentShader: POS_F,
      uniforms: {
        uImg: { value: null },
        uPx: { value: new THREE.Vector2() },
        uParte: { value: new THREE.Vector4(0, 0, 1, 1) },
        uFiltro: { value: 0 },
        uFundo: { value: 1 },
      },
    });
    this.quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pos);
    this.quadro.frustumCulled = false;
    this.obreiro = new Worker(new URL('./obreiro.ts', import.meta.url), { type: 'module' });
    this.obreiro.onmessage = (e: MessageEvent<{ n: number; o: Obra }>) => {
      this.ocupado = false;
      if (e.data.n === this.vez) this.receber(e.data.o);
      if (this.sujo) this.erguer();
      else this.aoErguer?.(false);
    };
  }
  private agua!: THREE.Mesh;
  private lados!: THREE.Mesh;
  descartar() {
    cancelAnimationFrame(this.pedido);
    clearTimeout(this.espera);
    this.obreiro.terminate();
    this.r.dispose();
    this.alvo.dispose();
  }
  medir(w: number, h: number) {
    if (!w || !h) return;
    const k = Math.min(devicePixelRatio, 2);
    this.larg = w;
    this.altu = h;
    this.r.setPixelRatio(k);
    this.r.setSize(w, h, false);
    this.cima.width = w * k;
    this.cima.height = h * k;
    this.alvo.setSize(w * k, h * k);
    this.pedir();
  }
  pedir() {
    if (!this.pedido)
      this.pedido = requestAnimationFrame((t) => {
        this.pedido = 0;
        if (this.anima) {
          if (t - this.antesT < 30) {
            this.pedir();
            return;
          }
          this.u.uTempo.value += Math.min(0.1, (t - this.antesT) / 1000);
          this.antesT = t;
        }
        this.desenhar();
        if (this.anima) this.pedir();
      });
  }
  /** Gente andando, água mexendo e a vida do mapa: só assim a tela é redesenhada o tempo todo. */
  animar(gente: boolean, vida = gente) {
    this.comGente = gente;
    this.andando = vida;
    this.anima = gente || (vida && (this.vida.vivo || this.ruina.vivo || this.lugar.vivo));
    this.antesT = performance.now();
    this.pedir();
  }
  private comGente = false;
  /** Ruínas e incêndios; a gente que estava ali vai embora. */
  private danificar() {
    const c = this.c!,
      { t } = this;
    pintarDanos(c.danos, c.lado, this.danos);
    this.tdano.needsUpdate = true;
    this.ruina.montar(
      c.danos,
      this.danos,
      c.lado,
      this.obra,
      c.marcos.filter((m) => !foraDaIlha(c.onde, c.lado, m.x, m.y)),
      (x, y) => t.em(x, y),
    );
    this.r.shadowMap.needsUpdate = true;
    this.animar(this.comGente, this.andando);
  }
  private situar() {
    const c = this.c!,
      mar = c.onde === 'mar';
    this.u.uOnde.value = mar ? 2 : c.onde === 'ceu' ? 1 : 0;
    this.agua.visible = !mar;
    this.lados.visible = c.onde !== 'ceu';
    this.lugar.montar(c.onde, c.lado, (x, y) => this.t.em(x, y));
    if (mar) this.corais ??= algaECoral();
    this.arvores.forEach((m, i) => {
      m.geometry = mar ? this.corais![i] : this.copas[i];
    });
    this.animar(this.comGente, this.andando);
  }
  private viver() {
    const c = this.c!,
      { t } = this,
      mar = c.onde === 'mar';
    this.vida.montar(c.vida, {
      lado: c.lado,
      fundo: mar,
      em: (x, y) => t.em(x, y),
      agua: (x, y) => mar || (t.em(x, y) < -0.7 && !foraDaIlha(c.onde, c.lado, x, y)),
      mata: (x, y) => (t.em(x, y) < 0.5 || foraDaIlha(c.onde, c.lado, x, y) ? 0 : t.mata(x, y)),
    });
    this.animar(this.comGente, this.andando);
  }

  // ---- conteúdo
  chaoMudou(fim = true) {
    const { t } = this,
      c = this.c;
    if (c) t.cavar(c);
    const ligar = (x: THREE.DataTexture, d: ArrayBufferView) => {
      if (x.image.data !== d) x.image.data = d as Uint8Array<ArrayBuffer>;
      x.needsUpdate = true;
    };
    ligar(this.alt, t.e);
    ligar(this.tb, t.b);
    this.pintarDados();
    if (fim) {
      this.centrar();
      this.povoar(true);
      this.erguer();
      if (c) {
        this.situar();
        this.viver();
      }
    }
    this.r.shadowMap.needsUpdate = true;
    this.pedir();
  }
  private pintarDados() {
    const { t, dados: d } = this,
      tp = new Map(this.c?.bairros.map((b) => [b.n, b.tipo])),
      pav: Record<TipoBairro, [number, number]> = {
        comum: [225, 30],
        comercial: [255, 95],
        nobre: [110, 90],
        pobre: [255, 0],
        porto: [255, 190],
        militar: [235, 160],
        sagrado: [150, 110],
        praca: [255, 255],
        jardim: [30, 0],
      };
    for (let i = 0; i < N * N; i++) {
      const q = t.b[i] ? pav[tp.get(t.b[i])!] : undefined;
      d[i * 4] = t.f[i];
      d[i * 4 + 1] = t.l[i];
      d[i * 4 + 2] = q?.[0] ?? 0;
      d[i * 4 + 3] = q?.[1] ?? 0;
    }
    this.td.needsUpdate = true;
  }
  /** O ponto de cada bairro onde o nome cabe: o mais perto do meio que ainda é dele. */
  private centrar() {
    const { b } = this.t,
      s = new Map<number, [number, number, number]>();
    for (let j = 0; j < N; j += 4)
      for (let i = 0; i < N; i += 4) {
        const n = b[j * N + i];
        if (!n) continue;
        const q = s.get(n) ?? [0, 0, 0];
        q[0] += i;
        q[1] += j;
        q[2]++;
        s.set(n, q);
      }
    this.centros = [...s]
      .filter(([, q]) => q[2] > 5)
      .map(([n, [x, y, k]]) => {
        let m = Infinity,
          a = 0,
          c = 0;
        for (let j = 0; j < N; j += 4)
          for (let i = 0; i < N; i += 4)
            if (b[j * N + i] === n) {
              const d = Math.hypot(i - x / k, j - y / k);
              if (d < m) {
                m = d;
                a = i;
                c = j;
              }
            }
        return { n, x: this.t.m(a), y: this.t.m(c) };
      });
  }
  mostrar(c: Cidade) {
    const a = this.c;
    this.c = c;
    const novo = a?.lado !== c.lado;
    if (novo) {
      this.u.uLado.value = c.lado;
      this.u.uBase.value = -c.lado * 0.022;
    }
    if (novo || a?.hora !== c.hora || a?.onde !== c.onde) this.iluminar();
    if (novo || a?.onde !== c.onde) this.situar();
    const danos = novo || a?.danos !== c.danos,
      telhas =
        a?.telhado !== c.telhado ||
        (a?.bairros !== c.bairros &&
          JSON.stringify(a?.bairros.map((b) => [b.telhado, b.tons])) !==
            JSON.stringify(c.bairros.map((b) => [b.telhado, b.tons]))) ||
        a?.tons !== c.tons;
    this.pos.uniforms.uFiltro.value = { '': 0, pergaminho: 1, pb: 2 }[c.filtro];
    if (novo || a?.vida !== c.vida || a?.onde !== c.onde) this.viver();
    if (a?.cores !== c.cores) {
      const q = c.cores ?? {};
      TINTAS.forEach((t, i) => {
        const k = new THREE.Color(q[t] ?? COR_NATURAL[t]);
        (this.u.uTom.value as THREE.Vector4[])[i].set(k.r, k.g, k.b, q[t] ? 1 : 0);
      });
      this.u.uBrilho.value = q.brilho ?? 0;
      if (a && !q.brilho !== !a.cores?.brilho) this.riscar();
    }
    if (a?.bairros !== c.bairros) {
      const k = this.u.uCores.value as THREE.Color[];
      c.bairros.forEach((b) => k[b.n].set(COR_BAIRRO[b.tipo]));
      this.pintarDados();
    }
    if (!novo && a?.arvores !== c.arvores && this.obra) {
      this.arborizar(this.obra);
      this.r.shadowMap.needsUpdate = true;
      this.pedir();
    }
    if (novo || a?.vias !== c.vias) {
      const rio = (l?: Via[]) => JSON.stringify(l?.filter((v) => v.tipo === 'rio') ?? []);
      if (novo || rio(a?.vias) !== rio(c.vias)) this.chaoMudou(false);
      this.riscar();
    }
    if (
      novo ||
      a?.marcos !== c.marcos ||
      a?.telhado !== c.telhado ||
      a?.tons !== c.tons ||
      a?.onde !== c.onde
    )
      this.povoar(novo);
    if (danos || (a?.marcos !== c.marcos && c.danos)) this.danificar();
    if (danos && this.obra && !novo) {
      this.obra.movimento = movimentar(c, this.t);
      this.tm.image.data = this.obra.movimento as Uint8Array<ArrayBuffer>;
      this.tm.needsUpdate = true;
    }
    if (this.obra && !novo && (telhas || (danos && !a?.danos !== !c.danos)))
      this.casario(this.obra);
    if (this.obra && a?.telhado !== c.telhado) this.pedrar(this.obra);
    const forma = (q?: Cidade | null) =>
      q &&
      JSON.stringify([
        q.lado,
        q.onde,
        q.vias.map((v) => ({ ...v, nome: 0 })),
        q.vazios,
        q.bairros.map((b) => [b.n, b.tipo, b.ritmo]),
        q.marcos.map((m) => [m.tipo, m.x, m.y, m.tamanho, m.ritmo]),
      ]);
    const so =
      a &&
      a.vias === c.vias &&
      a.bairros === c.bairros &&
      a.marcos === c.marcos &&
      a.vazios === c.vazios &&
      a.lado === c.lado &&
      a.onde === c.onde;
    if (!so && forma(a) !== forma(c)) {
      this.tm.image.data = movimentar(c, this.t) as Uint8Array<ArrayBuffer>;
      this.tm.needsUpdate = true;
      clearTimeout(this.espera);
      this.espera = window.setTimeout(() => this.erguer(), 140);
    }
    this.pedir();
  }
  get erguendo() {
    return this.ocupado || this.sujo;
  }
  erguer() {
    if (!this.c) return;
    clearTimeout(this.espera);
    if (this.ocupado) {
      this.sujo = true;
      return;
    }
    this.sujo = false;
    this.ocupado = true;
    this.aoErguer?.(true);
    const c = this.c;
    this.obreiro.postMessage({
      n: ++this.vez,
      c: {
        ...c,
        marcos: c.marcos.map((m) => ({
          ...m,
          mapa: undefined,
          notas: undefined,
          avisos: undefined,
        })),
      },
      t: { h: this.t.h, b: this.t.b, f: this.t.f, l: this.t.l },
    });
  }
  private casario(o: Obra) {
    for (const m of this.casas) {
      this.cena.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
    this.casas = [];
    const n = o.casas.length,
      cor = new THREE.Color(),
      m4 = new THREE.Matrix4(),
      q4 = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      P = new THREE.Vector3(),
      S = new THREE.Vector3(),
      de = (l: string[], s: number) => l[Math.floor(s * 997) % l.length],
      cid = this.c!,
      ob = new Map(cid.bairros.map((b) => [b.n, (b.telhado ?? cid.telhado) === 'oriental'])),
      tb = new Map(cid.bairros.map((b) => [b.n, soma(cid.tons, b.tons)])),
      ehOri = new Map(o.casas.map((c) => [c, !!ob.get(this.t.bairro(c.x, c.y))])),
      fura = !!cid.danos;
    if (n) {
      const caixa = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
        teto = new THREE.BufferGeometry(),
        A = [-0.55, 0, 0.56],
        B = [0.55, 0, 0.56],
        C = [0.55, 0, -0.56],
        D = [-0.55, 0, -0.56],
        E = [-0.55, 1, 0],
        F = [0.55, 1, 0],
        tri = [A, B, F, A, F, E, C, D, E, C, E, F, B, C, F, D, A, E];
      teto.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
      teto.setAttribute(
        'aTopo',
        new THREE.Float32BufferAttribute(
          tri.map((q) => (q === E ? -1 : q === F ? 1 : 0)),
          1,
        ),
      );
      teto.computeVertexNormals();
      caixa.setAttribute(
        'aTopo',
        new THREE.Float32BufferAttribute(new Float32Array(caixa.attributes.position.count), 1),
      );
      const faz = (
        g: THREE.BufferGeometry,
        l: Casa[],
        tetos: boolean,
        frag: string,
        ori = false,
      ) => {
        const k = l.length;
        if (!k) {
          g.dispose();
          return;
        }
        const a = new Float32Array(k * 4),
          b = new Float32Array(k * 4),
          p = new Float32Array(k * 3),
          mat = new THREE.MeshStandardMaterial({
            roughness: 0.9,
            flatShading: true,
            side: fura || ori ? THREE.DoubleSide : THREE.FrontSide,
          }),
          m = new THREE.InstancedMesh(g, mat, k),
          furo = fura ? FURO_CASA(!tetos) : '';
        if (ori) mat.defines = { ...mat.defines, ORIENTAL: '' };
        l.forEach((c, i) => {
          const s = c.sorte,
            quatro =
              c.tipo === 'nobre' || c.tipo === 'militar' || (c.tipo === 'comum' && s > 0.85)
                ? 0.9
                : 0,
            vira = tetos && c.vira,
            w = vira ? c.d : c.w,
            d = vira ? c.w : c.d,
            ht =
              (vira ? Math.min(d, w) : Math.min(d, w * 1.2)) *
              (ori ? 0.46 + s * 0.08 : c.tipo === 'nobre' ? 0.42 : 0.5 + s * 0.12),
            alto = tetos ? ht : c.h + c.pe;
          q4.setFromAxisAngle(Y, c.giro + (vira ? Math.PI / 2 : 0));
          P.set(c.x, tetos ? c.y0 + c.h - 0.05 : c.y0 - c.pe, c.y);
          S.set(w, alto, d);
          m.setMatrixAt(i, m4.compose(P, q4, S));
          a.set([w, alto, d, tetos ? 0 : c.pe], i * 4);
          const o2 = ehOri.get(c);
          b.set([s, ORDEM.indexOf(c.tipo), c.andares, ori ? 0.9 : tetos ? quatro : 0], i * 4);
          const tom = tb.get(this.t.bairro(c.x, c.y)) ?? cid.tons;
          (tom?.parede
            ? variada(tom.parede, s, cor, tom.varia)
            : cor.set(de(o2 && c.tipo !== 'pobre' ? PAREDES_ORI : PAREDES[c.tipo], s))
          ).multiplyScalar(0.9 + ((s * 53) % 1) * 0.16);
          cor.toArray(p, i * 3);
          m.setColorAt(
            i,
            (tom?.telhado
              ? viva(variada(tom.telhado, (s * 3.1) % 1, cor, tom.varia))
              : cor.set(de(ori ? TELHAS_ORI : TELHAS[c.tipo], (s * 3.1) % 1))
            ).multiplyScalar(0.85 + ((s * 91) % 1) * 0.3),
          );
        });
        g.setAttribute('iTam', new THREE.InstancedBufferAttribute(a, 4));
        g.setAttribute('iSor', new THREE.InstancedBufferAttribute(b, 4));
        g.setAttribute('iPar', new THREE.InstancedBufferAttribute(p, 3));
        mat.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, this.u);
          s.vertexShader =
            CASA_V.cabeca + s.vertexShader.replace('#include <begin_vertex>', CASA_V.corpo);
          s.fragmentShader =
            FRAG_CASA +
            s.fragmentShader
              .replace('#include <color_fragment>', furo + frag + 'diffuseColor.rgb = cor;')
              .replace(
                '#include <emissivemap_fragment>',
                '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brilho;',
              );
        };
        mat.customProgramCacheKey = () => 'casa' + tetos + ori + fura;
        const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        if (ori) sombra.defines = { ...sombra.defines, ORIENTAL: '' };
        sombra.customProgramCacheKey = () => 'sombra' + tetos + ori + fura;
        if (fura || ori) sombra.side = THREE.DoubleSide;
        sombra.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, this.u);
          if (furo)
            s.fragmentShader =
              FRAG_CASA + s.fragmentShader.replace('#include <map_fragment>', furo);
          s.vertexShader =
            CASA_V.cabeca + s.vertexShader.replace('#include <begin_vertex>', CASA_V.corpo);
        };
        m.customDepthMaterial = sombra;
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        this.casas.push(m);
        this.cena.add(m);
      };
      faz(caixa, o.casas, false, COR_PAREDE);
      faz(
        teto,
        o.casas.filter((c) => !ehOri.get(c)),
        true,
        COR_TELHADO,
      );
      faz(
        tetoCurvo(),
        o.casas.filter((c) => ehOri.get(c)),
        true,
        COR_TELHADO,
        true,
      );
      const comCha = o.casas.filter((c) => {
          if (c.sorte <= 0.35 || c.tipo === 'militar' || ehOri.get(c)) return false;
          const i =
            Math.min(DANO - 1, Math.floor((c.y / cid.lado) * DANO)) * DANO +
            Math.min(DANO - 1, Math.floor((c.x / cid.lado) * DANO));
          return !(this.danos[i * 4] > 40);
        }),
        ch = new THREE.InstancedMesh(
          new THREE.BoxGeometry(0.8, 3, 0.8),
          new THREE.MeshStandardMaterial({ color: '#6d655c', roughness: 1 }),
          Math.max(1, comCha.length),
        );
      ch.count = comCha.length;
      comCha.forEach((c, i) => {
        const s = Math.sin(c.giro),
          k = Math.cos(c.giro),
          u = (c.sorte > 0.7 ? 0.28 : -0.28) * c.w,
          v = -0.16 * c.d,
          ht = Math.min(c.d, c.w) * 0.5;
        q4.setFromAxisAngle(Y, c.giro);
        ch.setMatrixAt(
          i,
          m4.compose(
            P.set(c.x + k * u + s * v, c.y0 + c.h + ht * 0.75, c.y - s * u + k * v),
            q4,
            S.set(1, 1, 1),
          ),
        );
      });
      ch.castShadow = ch.receiveShadow = true;
      ch.frustumCulled = false;
      this.casas.push(ch);
      this.cena.add(ch);
    }
  }
  /** Muralhas, portões, pontes e lampiões. */
  private pedrar(o: Obra) {
    if (this.pedras) {
      this.cena.remove(this.pedras);
      this.pedras.geometry.dispose();
    }
    const g = pedreira(o, (x, z) => this.t.em(x, z), this.c!.telhado === 'oriental');
    this.pedras = g && new THREE.Mesh(g, this.matPeca);
    if (this.pedras) {
      this.pedras.castShadow = this.pedras.receiveShadow = true;
      this.pedras.frustumCulled = false;
      this.pedras.customDepthMaterial = this.matSombra;
      this.cena.add(this.pedras);
    }
  }
  private receber(o: Obra) {
    this.obra = o;
    this.casario(o);
    this.pedrar(o);
    this.danificar();
    this.arborizar(o);
    this.assentar(o);
    this.povoarRuas(o);
    this.tm.image.data = o.movimento as Uint8Array<ArrayBuffer>;
    this.tm.needsUpdate = true;
    this.riscar();
    this.r.shadowMap.needsUpdate = true;
    this.pedir();
  }
  private arborizar(o: Obra) {
    const so = this.c!.arvores,
      cor = new THREE.Color(),
      m4 = new THREE.Matrix4(),
      q4 = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      P = new THREE.Vector3(),
      S = new THREE.Vector3(),
      mar = this.c!.onde === 'mar';
    const q = [0, 0];
    for (const a0 of o.arvores) {
      const a = so && !mar ? { ...a0, cone: so === 'pinheiro' } : a0,
        i = a.cone ? 0 : 1,
        l = this.arvores[i],
        s = (a.x * 13.7) % 1;
      if (q[i] >= 24000) continue;
      l.setMatrixAt(
        q[i],
        m4.compose(
          P.set(a.x, this.t.em(a.x, a.y) - 0.2, a.y),
          q4.setFromAxisAngle(Y, s * 6.28),
          S.set(a.t, a.t * (0.85 + s * 0.35), a.t),
        ),
      );
      l.setColorAt(
        q[i]++,
        mar
          ? cor
              .set(
                a.cone
                  ? ['#3f6b3a', '#2f6a52', '#5a7a34'][Math.floor(s * 3)]
                  : ['#c4566a', '#d98a4a', '#8a5ab0', '#c9b06a', '#b8484a'][Math.floor(s * 5)],
              )
              .multiplyScalar(0.7 + s * 0.4)
          : a.cone
            ? cor.setRGB(0.028 + s * 0.02, 0.075 + s * 0.035, 0.035)
            : cor.setRGB(0.06 + s * 0.05, 0.1 + s * 0.045, 0.034),
      );
    }
    this.arvores.forEach((l, i) => {
      l.count = q[i];
      l.instanceMatrix.needsUpdate = true;
      if (l.instanceColor) l.instanceColor.needsUpdate = true;
    });
  }
  /** Altura das pontes em uma textura, para as pessoas passarem por cima delas; as livres vão no segundo canal, porque pode haver gente embaixo. */
  private assentar(o: Obra) {
    const x = this.u.uPonte.value as THREE.DataTexture,
      d = x.image.data as unknown as Float32Array,
      k = this.c!.lado / PONTE;
    d.fill(-99);
    for (const q of o.pontes)
      q.p.forEach((p, n) => {
        if (n % 4 && n < q.p.length - 1) return;
        const so = [
            {
              ...q,
              p: q.p.slice(Math.max(0, n - 6), n + 7),
              z: q.z.slice(Math.max(0, n - 6), n + 7),
            },
          ],
          r = q.w / 2 + 7;
        for (
          let j = Math.max(0, Math.floor((p.y - r) / k));
          j < Math.min(PONTE, (p.y + r) / k);
          j++
        )
          for (
            let i = Math.max(0, Math.floor((p.x - r) / k));
            i < Math.min(PONTE, (p.x + r) / k);
            i++
          ) {
            const z = noTabuleiro(so, (i + 0.5) * k, (j + 0.5) * k);
            const o = (j * PONTE + i) * 2 + +!!q.livre;
            if (z > d[o]) d[o] = z;
          }
      });
    x.needsUpdate = true;
  }
  private povoarRuas(o: Obra) {
    if (this.gente) {
      this.cena.remove(this.gente);
      this.gente.geometry.dispose();
      (this.gente.material as THREE.Material).dispose();
      this.gente.dispose();
      this.gente = null;
    }
    const n = o.gente.length / 6;
    if (!n) return;
    const luz = (g: THREE.BufferGeometry, v: number) => {
        const q = g.index ? g.toNonIndexed() : g;
        q.deleteAttribute('uv');
        q.setAttribute(
          'aLuz',
          new THREE.Float32BufferAttribute(
            new Float32Array(q.attributes.position.count).fill(v),
            1,
          ),
        );
        return q;
      },
      g = mergeGeometries([
        luz(new THREE.CylinderGeometry(0.11, 0.19, 0.8, 6).translate(0, 0.4, 0), 0),
        luz(new THREE.IcosahedronGeometry(0.1, 0).translate(0, 0.9, 0), 0),
        luz(new THREE.IcosahedronGeometry(0.09, 0).translate(0.24, 0.5, 0.1), 1),
      ]),
      a = new Float32Array(n * 4),
      b = new Float32Array(n * 2),
      mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
      m = new THREE.InstancedMesh(g, mat, n),
      k = new THREE.Color(),
      id = new THREE.Matrix4(),
      roupas = [
        '#7d4a3a',
        '#4a5a6e',
        '#6b6a45',
        '#8c7a5c',
        '#5a4458',
        '#9a8f7c',
        '#3f4a44',
        '#a0623c',
      ];
    for (let i = 0; i < n; i++) {
      const q = i * 6;
      a.set(o.gente.subarray(q, q + 4), i * 4);
      b[i * 2] = o.gente[q + 4];
      b[i * 2 + 1] = o.gente[q + 5];
      m.setMatrixAt(i, id);
      m.setColorAt(i, k.set(roupas[Math.floor(o.gente[q + 5] * 8) % 8]));
    }
    g.setAttribute('iAnda', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('iQuem', new THREE.InstancedBufferAttribute(b, 2));
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        GENTE_V.cabeca + s.vertexShader.replace('#include <begin_vertex>', GENTE_V.corpo);
      s.fragmentShader =
        FRAG_GENTE +
        s.fragmentShader
          .replace('#include <color_fragment>', COR_GENTE + 'diffuseColor.rgb = cor;')
          .replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brilho;',
          );
    };
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.gente = m;
    this.cena.add(m);
  }
  /** Quantas pessoas estão na rua nesta hora. */
  get nGente() {
    const o = this.obra,
      c = this.c;
    if (!o || !c) return 0;
    const p = pesos(c.hora),
      k = MOV / c.lado;
    let n = 0;
    for (let i = 0; i < o.gente.length; i += 6) {
      const q =
        (Math.min(MOV - 1, Math.max(0, Math.floor(o.gente[i + 1] * k))) * MOV +
          Math.min(MOV - 1, Math.max(0, Math.floor(o.gente[i] * k)))) *
        4;
      let v = 0;
      for (let j = 0; j < 4; j++) v += (o.movimento[q + j] / 255) * p[j];
      if (o.gente[i + 4] % 10 <= v * 1.04) n++;
    }
    return n;
  }
  /** Ruas calçadas (vermelho) e de terra (verde), sombra ao pé delas (azul), e a luz dos lampiões em outra tela. */
  private riscar() {
    const c = this.tela2.getContext('2d')!,
      d = this.c!,
      k = TRACOS / d.lado,
      tp = new Map(d.bairros.map((b) => [b.n, b.tipo])),
      calcada = (p: Ponto[], v: Via) => {
        if (v.tipo === 'avenida') return true;
        if (v.tipo === 'estrada') return false;
        const q = p[Math.floor(p.length / 2)],
          b = tp.get(this.t.bairro(q.x, q.y));
        return v.tipo === 'rua' ? b !== 'pobre' : !!b && b !== 'pobre' && b !== 'comum';
      },
      risca = (p: Ponto[], w: number, cor: string) => {
        c.strokeStyle = cor;
        c.lineWidth = w * k;
        c.beginPath();
        p.forEach((q) => c.lineTo(q.x * k, q.y * k));
        c.stroke();
      };
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, TRACOS, TRACOS);
    c.lineCap = c.lineJoin = 'round';
    const l = [
      ...(this.obra?.vielas ?? []).map((v) => ({ v, p: v.pontos })),
      ...d.vias.filter((v) => anda(v.tipo)).map((v) => ({ v, p: traco(v) })),
    ];
    c.globalCompositeOperation = 'lighten';
    for (const q of l) risca(q.p, q.v.largura + 1.2, '#000070');
    c.globalCompositeOperation = 'source-over';
    for (const q of l) if (!calcada(q.p, q.v)) risca(q.p, q.v.largura, '#00ff00');
    for (const q of l) if (calcada(q.p, q.v)) risca(q.p, q.v.largura, '#ff0000');
    this.tr.needsUpdate = true;
    const e = this.telaL.getContext('2d')!,
      z = LUZES / d.lado;
    e.globalCompositeOperation = 'source-over';
    e.fillStyle = '#000';
    e.fillRect(0, 0, LUZES, LUZES);
    e.globalCompositeOperation = 'lighter';
    const luz = (p: Ponto, r: number, f: number) => {
      const g = e.createRadialGradient(p.x * z, p.y * z, 0, p.x * z, p.y * z, r * z);
      g.addColorStop(0, `rgb(255 0 0 / ${f})`);
      g.addColorStop(0.35, `rgb(255 0 0 / ${f * 0.42})`);
      g.addColorStop(1, 'rgb(255 0 0 / 0)');
      e.fillStyle = g;
      e.fillRect((p.x - r) * z, (p.y - r) * z, r * 2 * z, r * 2 * z);
    };
    for (const p of this.obra?.postes ?? []) luz(p, 17, 0.62);
    for (const p of this.obra?.portoes ?? []) luz(p, 20, 0.7);
    for (const m of d.marcos)
      if (m.tipo !== 'area' && m.tipo !== 'cemiterio' && m.tipo !== 'moinho')
        luz(m, RAIO[m.tipo] * (m.tamanho ?? 1) + 15, 0.5);
    if (d.cores?.brilho) {
      const q = document.createElement('canvas');
      q.width = q.height = N;
      const f = q.getContext('2d')!,
        im = f.createImageData(N, N);
      for (let i = 0; i < N * N; i++)
        if (this.t.e[i] < 0) {
          im.data[i * 4 + 1] = 255;
          im.data[i * 4 + 3] = 255;
        }
      f.putImageData(im, 0, 0);
      e.filter = `blur(${11 * z}px)`;
      e.drawImage(q, 0, 0, LUZES, LUZES);
      e.filter = 'none';
    }
    this.tl.needsUpdate = true;
  }
  private povoar(tudo: boolean) {
    const cid = this.c!,
      l = cid.marcos,
      ori = (m: Marco) => (m.telhado ?? cid.telhado) === 'oriental',
      fora = (m: Marco) => foraDaIlha(cid.onde, cid.lado, m.x, m.y),
      vivos = new Set(l.map((m) => m.id));
    for (const [id, v] of this.marcos)
      if (!vivos.has(id)) {
        this.tirar(v.malha);
        this.marcos.delete(id);
      }
    for (const m of l) {
      const a = this.marcos.get(m.id),
        igual =
          a &&
          a.m.tipo === m.tipo &&
          a.m.x === m.x &&
          a.m.y === m.y &&
          a.m.tamanho === m.tamanho &&
          a.m.giro === m.giro &&
          a.ori === ori(m) &&
          iguais(a.tons, soma(cid.tons, m.tons)) &&
          a.fora === fora(m);
      if (igual && !tudo) {
        a.m = m;
        continue;
      }
      if (a) this.tirar(a.malha);
      const e = m.tamanho ?? 1,
        g = -(m.giro ?? 0) * rad,
        c = Math.cos(g),
        s = Math.sin(g),
        h0 = Math.max(0.6, this.t.em(m.x, m.y)),
        geo = fora(m)
          ? null
          : lugar(
              m.tipo,
              m.id,
              (x, w) =>
                (Math.max(-3, this.t.em(m.x + (x * c + w * s) * e, m.y + (w * c - x * s) * e)) -
                  h0) /
                e,
              -h0 / e,
              ori(m),
              soma(cid.tons, m.tons),
            ),
        malha = geo && new THREE.Mesh(geo, this.matPeca);
      if (malha) {
        malha.position.set(m.x, h0, m.y);
        malha.rotation.y = g;
        malha.scale.setScalar(e);
        malha.castShadow = malha.receiveShadow = true;
        malha.customDepthMaterial = this.matSombra;
        this.cena.add(malha);
        this.r.shadowMap.needsUpdate = true;
      }
      this.marcos.set(m.id, { m, malha, ori: ori(m), tons: soma(cid.tons, m.tons), fora: fora(m) });
    }
  }
  private tirar(m: THREE.Mesh | null) {
    if (m) {
      this.cena.remove(m);
      m.geometry.dispose();
      this.r.shadowMap.needsUpdate = true;
    }
  }
  /** Sol, lua, céu e janelas acesas para a hora do mapa. */
  private iluminar() {
    const { hora: h, lado: l } = this.c!,
      dia = claridade(h),
      solar = h > 5.6 && h < 18.8,
      s = this.sol,
      w = pesos(h);
    (this.u.uPesos.value as THREE.Vector4).set(...w);
    this.u.uNoite.value = 1 - dia;
    const v = (h - 5.6) / 13.2,
      el = solar ? Math.max(5, Math.sin(v * Math.PI) * 58) * rad : 48 * rad,
      az = solar ? (92 + v * 176) * rad : (130 + (((h + 5.2) % 24) / 10.8) * 70) * rad,
      d = new THREE.Vector3(
        Math.sin(az) * Math.cos(el),
        Math.sin(el),
        -Math.cos(az) * Math.cos(el),
      ),
      baixo = solar ? Math.max(0, 1 - el / (26 * rad)) : 0,
      k = s.shadow.camera,
      a = l * 0.76;
    s.target.position.set(l / 2, 0, l / 2);
    s.position.copy(d.multiplyScalar(l * 1.4)).add(s.target.position);
    if (solar) {
      s.color.set('#fff3de').lerp(new THREE.Color('#ff8f48'), baixo);
      s.intensity = (3.3 - baixo * 1.2) * Math.min(1, 0.12 + dia);
    } else {
      s.color.set('#8fa9dc');
      s.intensity = 1.25;
    }
    this.ceu.color.set('#2b3b63').lerp(new THREE.Color('#cfe0f2'), dia);
    this.ceu.groundColor.set('#14161f').lerp(new THREE.Color('#6d6552'), dia);
    this.ceu.intensity = 1.9 - dia * 0.6;
    (this.u.uLuzLado.value as THREE.Color)
      .set('#3d4a72')
      .multiplyScalar(0.6)
      .lerp(new THREE.Color('#cccccc'), dia);
    this.luz
      .set('#4a5880')
      .lerp(new THREE.Color('#ffffff').lerp(new THREE.Color('#ffb27a'), baixo * 0.6), dia);
    this.sombra = [
      -Math.sin(az) / Math.tan(Math.max(0.5, el)),
      Math.cos(az) / Math.tan(Math.max(0.5, el)),
    ];
    const mar = this.c!.onde === 'mar';
    if (mar) {
      s.color.lerp(new THREE.Color('#5fc3d0'), 0.62);
      s.intensity *= 0.62;
      this.ceu.color.lerp(new THREE.Color('#3f9fb2'), 0.75);
      this.ceu.groundColor.lerp(new THREE.Color('#0f4650'), 0.7);
      this.ceu.intensity *= 0.72;
      this.luz.multiply(new THREE.Color('#8fd4dd'));
      (this.u.uLuzLado.value as THREE.Color).multiply(new THREE.Color('#6fb4be'));
      this.cena.fog = new THREE.FogExp2(
        new THREE.Color('#04141c').lerp(new THREE.Color('#11495a'), dia),
        0.0001,
      );
    } else this.cena.fog = null;
    this.cena.background = mar
      ? (this.cena.fog as unknown as THREE.FogExp2).color.clone().multiplyScalar(0.7)
      : this.c!.onde === 'ceu'
        ? new THREE.Color('#0b1226').lerp(
            new THREE.Color('#5f93c4').lerp(new THREE.Color('#c98a62'), baixo * 0.5),
            dia,
          )
        : null;
    const curva: [number, number][] = [
      [0, 0.13],
      [2, 0.05],
      [4, 0.05],
      [6, 0.34],
      [7, 0.2],
      [16, 0.15],
      [18.5, 0.62],
      [21, 0.66],
      [22.5, 0.4],
      [24, 0.13],
    ];
    const i = curva.findIndex((q) => q[0] >= h),
      [b, c] = [curva[Math.max(0, i - 1)], curva[Math.max(0, i)]];
    this.u.uAcesas.value = b[1] + (c[1] - b[1]) * (c[0] > b[0] ? (h - b[0]) / (c[0] - b[0]) : 0);
    Object.assign(k, { left: -a, right: a, top: a, bottom: -a, near: l * 0.3, far: l * 2.6 });
    k.updateProjectionMatrix();
    s.shadow.normalBias = l / 2600;
    this.r.shadowMap.needsUpdate = true;
  }

  // ---- câmera
  enquadrar() {
    const l = this.t.lado,
      a = this.larg / this.altu;
    Object.assign(this.cam, {
      x: l / 2,
      y: l / 2 + (this.cam.planta ? l * 0.02 : l * 0.05),
      dist: l * (this.cam.planta ? 2.1 : 1.62) * Math.max(1, 1.25 / a),
    });
    this.pedir();
  }
  private camera(w: number, h: number): THREE.PerspectiveCamera | THREE.OrthographicCamera {
    const { cam: c, t } = this,
      a = w / h,
      g = c.rumo * rad,
      q = (c.planta ? 89.99 : c.queda) * rad,
      y0 = c.planta ? 0 : Math.max(0, t.em(c.x, c.y)),
      d = new THREE.Vector3(Math.sin(g) * Math.cos(q), Math.sin(q), Math.cos(g) * Math.cos(q)),
      alvo = new THREE.Vector3(c.x, y0, c.y),
      k = c.planta ? this.orto : this.persp,
      dist = c.planta ? Math.max(1200, t.lado * 2) : c.dist;
    if (k instanceof THREE.OrthographicCamera) {
      const m = c.dist * Math.tan((FOV / 2) * rad);
      Object.assign(k, { left: -m * a, right: m * a, top: m, bottom: -m, near: 10, far: dist * 2 });
    } else Object.assign(k, { aspect: a, near: Math.max(1, dist * 0.04), far: dist + t.lado * 3 });
    if (this.cena.fog instanceof THREE.FogExp2) this.cena.fog.density = 0.4 / dist;
    k.up.set(-Math.sin(g), 0, -Math.cos(g));
    if (!c.planta) k.up.set(0, 1, 0);
    k.position.copy(alvo).addScaledVector(d, dist);
    k.lookAt(alvo);
    k.updateProjectionMatrix();
    k.updateMatrixWorld();
    return k;
  }
  tocar(px: number, py: number): Ponto | null {
    const k = this.camera(this.larg, this.altu),
      rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2((px / this.larg) * 2 - 1, 1 - (py / this.altu) * 2), k);
    const { origin: o, direction: d } = rc.ray,
      { t } = this,
      l = t.lado;
    if (d.y > -1e-4) return null;
    const alto = (s: number) => o.y + d.y * s - Math.max(0, t.em(o.x + d.x * s, o.z + d.z * s)),
      a = Math.max(0, (o.y - 165) / -d.y),
      fim = o.y / -d.y,
      n = 260;
    let ant = a;
    for (let i = 0; i <= n; i++) {
      const s = a + ((fim - a) * i) / n,
        x = o.x + d.x * s,
        z = o.z + d.z * s;
      if (alto(s) <= 1e-3 && x >= 0 && z >= 0 && x <= l && z <= l) {
        let u = ant,
          v = s;
        for (let q = 0; q < 14; q++) {
          const m = (u + v) / 2;
          if (alto(m) > 0) u = m;
          else v = m;
        }
        return { x: o.x + d.x * v, y: o.z + d.z * v };
      }
      ant = s;
    }
    return null;
  }
  naTela(
    p: Ponto,
    sobe = 0,
    w = this.larg,
    h = this.altu,
    k: THREE.Camera = this.camera(w, h),
  ): Ponto {
    const v = new THREE.Vector3(p.x, Math.max(0, this.t.em(p.x, p.y)) + sobe, p.y).project(k);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }
  mover(dx: number, dy: number) {
    const { cam: c } = this,
      k = (2 * c.dist * Math.tan((FOV / 2) * rad)) / this.altu,
      g = c.rumo * rad,
      f = c.planta ? 1 : 1 / Math.sin(c.queda * rad),
      u = -dx * k,
      v = -dy * k * f,
      l = this.t.lado;
    c.x = Math.max(0, Math.min(l, c.x + u * Math.cos(g) + v * Math.sin(g)));
    c.y = Math.max(0, Math.min(l, c.y - u * Math.sin(g) + v * Math.cos(g)));
    this.pedir();
  }
  /** Quanto o tabuleiro de uma ponte livre fica acima do chão neste ponto. */
  subida(l: Via, p: Ponto): number {
    if (l.tipo !== 'ponte') return 0;
    const z = noTabuleiro(
      (this.obra?.pontes ?? []).filter((q) => q.via === l.id),
      p.x,
      p.y,
    );
    return z > -1e6 ? z - Math.max(0, this.t.em(p.x, p.y)) : (l.alta ?? 0);
  }
  /** Ponto da ponte que aparece embaixo do cursor, mesmo no alto. `menos` é a via que está sendo mexida. */
  naPonte(px: number, py: number, menos?: string): Ponto | null {
    const k = this.camera(this.larg, this.altu),
      um = 1 / ((2 * this.cam.dist * Math.tan((FOV / 2) * rad)) / this.altu);
    let r: Ponto | null = null,
      m = Infinity;
    for (const q of this.obra?.pontes ?? []) {
      if (q.via && q.via === menos) continue;
      const l = q.p.map((p, i) => {
        const v = new THREE.Vector3(p.x, q.z[i], p.y).project(k);
        return { x: ((v.x + 1) / 2) * this.larg, y: ((1 - v.y) / 2) * this.altu };
      });
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1],
          b = l[i],
          d = aoTrecho(px, py, a, b);
        if (d >= m || d > Math.max(8, (q.w / 2) * um)) continue;
        m = d;
        const dx = b.x - a.x,
          dy = b.y - a.y,
          u = Math.max(
            0,
            Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)),
          );
        r = {
          x: q.p[i - 1].x + (q.p[i].x - q.p[i - 1].x) * u,
          y: q.p[i - 1].y + (q.p[i].y - q.p[i - 1].y) * u,
        };
      }
    }
    return r;
  }
  /** Diz se cada ponta desta ponte está apoiada em outra, e quantos metros ela sobe para cada metro andado. */
  apoio(l: Via): { pontas: [boolean, boolean]; rampa: number } | null {
    const q = this.obra?.pontes.find((o) => o.via === l.id);
    if (!q) return null;
    const n = q.p.length - 1,
      outras = this.obra!.pontes.filter((o) => o !== q),
      em = (i: number) => Math.abs(noTabuleiro(outras, q.p[i].x, q.p[i].y) - q.z[i]) < 0.6;
    let c = 0;
    for (let i = 1; i <= n; i++) c += Math.hypot(q.p[i].x - q.p[i - 1].x, q.p[i].y - q.p[i - 1].y);
    return { pontas: [em(0), em(n)], rampa: Math.abs(q.z[n] - q.z[0]) / (c || 1) };
  }
  /** Quanto o tabuleiro neste ponto fica acima do chão; zero se não houver ponte. */
  tabuleiro(p: Ponto): number {
    const z = noTabuleiro(this.obra?.pontes ?? [], p.x, p.y);
    return z > -1e6 ? Math.max(0, z - Math.max(0, this.t.em(p.x, p.y))) : 0;
  }
  zoom(f: number, px: number, py: number) {
    const a = this.tocar(px, py),
      l = this.t.lado;
    this.cam.dist = Math.max(70, Math.min(l * 4, this.cam.dist * f));
    if (a) {
      const b = this.naTela(a);
      this.mover(px - b.x, py - b.y);
    }
    this.pedir();
  }
  girar(g: number, q = 0) {
    this.cam.rumo = (this.cam.rumo + g) % 360;
    this.cam.queda = Math.max(14, Math.min(85, this.cam.queda + q));
    this.pedir();
  }
  casaEm(p: Ponto): Casa | null {
    for (const c of this.obra?.casas ?? []) {
      const x = p.x - c.x,
        y = p.y - c.y,
        k = Math.cos(c.giro),
        s = Math.sin(c.giro);
      if (Math.abs(x * k - y * s) < c.w / 2 + 0.5 && Math.abs(x * s + y * k) < c.d / 2 + 0.5)
        return c;
    }
    return null;
  }
  achar(px: number, py: number): Achado {
    const c = this.c!,
      k = this.camera(this.larg, this.altu),
      um = 1 / ((2 * this.cam.dist * Math.tan((FOV / 2) * rad)) / this.altu);
    let m = Infinity,
      id = '';
    for (const q of c.marcos) {
      const b = this.caixas.find((z) => z.id === q.id),
        t = this.naTela(q, 2, this.larg, this.altu, k),
        d =
          b && px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1
            ? 4
            : Math.hypot(t.x - px, t.y - py),
        r = Math.max(13, RAIO[q.tipo] * um * (q.tamanho ?? 1));
      if (d < r && d < m) {
        m = d;
        id = q.id;
      }
    }
    if (id) return { tipo: 'marco', id };
    // uma ponte no alto é clicada onde aparece, não no chão embaixo dela
    for (const q of this.obra?.pontes ?? [])
      if (q.via && c.vias.some((l) => l.id === q.via)) {
        let a: Ponto | null = null;
        for (let i = 0; i < q.p.length; i++) {
          const v = new THREE.Vector3(q.p[i].x, q.z[i], q.p[i].y).project(k),
            b = { x: ((v.x + 1) / 2) * this.larg, y: ((1 - v.y) / 2) * this.altu };
          if (a && aoTrecho(px, py, a, b) < Math.max(6, (q.w / 2) * um))
            return { tipo: 'via', id: q.via };
          a = b;
        }
      }
    const p = this.tocar(px, py);
    if (!p) return null;
    let v = Infinity;
    for (const l of c.vias) {
      if (l.tipo === 'ponte' && this.obra?.pontes.some((q) => q.via === l.id)) continue;
      const t = traco(l);
      for (let i = 1; i < t.length; i++) {
        const d = aoTrecho(p.x, p.y, t[i - 1], t[i]) - l.largura / 2;
        if (d < v) {
          v = d;
          id = l.id;
        }
      }
    }
    if (v < Math.max(0, 5 / um - 1)) return { tipo: 'via', id };
    const n = this.t.bairro(p.x, p.y);
    return n && c.bairros.some((b) => b.n === n) ? { tipo: 'bairro', id: String(n) } : null;
  }

  // ---- quadro
  private pintar(
    k: THREE.Camera,
    alvo: THREE.WebGLRenderTarget,
    saida: THREE.WebGLRenderTarget | null,
    parte: [number, number, number, number],
  ) {
    const { r, pos } = this;
    r.setRenderTarget(alvo);
    r.clear();
    r.render(this.cena, k);
    pos.uniforms.uImg.value = alvo.texture;
    pos.uniforms.uPx.value.set(1 / alvo.width, 1 / alvo.height);
    pos.uniforms.uParte.value.set(...parte);
    r.setRenderTarget(saida);
    r.render(this.quadro, this.camPos);
  }
  private ajustar(e: Extras, alturaPx: number) {
    const g = this.c!.grade,
      p = e.pincel,
      u = this.u,
      mpx = (2 * this.cam.dist * Math.tan((FOV / 2) * rad)) / alturaPx;
    u.uGrade.value.set(e.grade === false ? 0 : { nenhuma: 0, hex: 1, quadrado: 2 }[g.tipo], g.m);
    u.uPincel.value.set(p?.p.x ?? 0, p?.p.y ?? 0, p?.raio ?? 0, p ? 1 : 0);
    u.uCalor.value = e.calor ? 1 : 0;
    u.uMostra.value = e.bairros ? 1 : 0;
    u.uAlvo.value = e.alvo ?? 0;
    u.uPessoa.value = Math.max(1.8, Math.min(4.4, mpx * 5));
    if (this.gente) this.gente.visible = e.gente !== false;
  }
  private olhar(w: number, h: number, esc = 1, foto = false) {
    const { cam: c, t } = this;
    this.vida.olhar(
      {
        x: c.x,
        y: Math.max(0, t.em(c.x, c.y)),
        z: c.y,
        dist: c.dist,
        mpx: ((2 * c.dist * Math.tan((FOV / 2) * rad)) / h) * esc,
        vista: [w / esc, h / esc],
        foto,
      },
      1 - claridade(this.c!.hora),
      this.luz,
      this.sombra,
    );
  }
  desenhar() {
    if (!this.c) return;
    const k = this.camera(this.larg, this.altu);
    this.ajustar(this.extras, this.altu);
    this.olhar(this.larg, this.altu);
    this.pintar(k, this.alvo, null, [0, 0, 1, 1]);
    const c = this.cima.getContext('2d')!,
      e = this.cima.width / this.larg;
    c.setTransform(e, 0, 0, e, 0, 0);
    c.clearRect(0, 0, this.larg, this.altu);
    this.caixas = this.escrever(c, k, this.larg, this.altu, 1, this.extras);
    this.quadros++;
    this.aoDesenhar?.();
  }
  private caixas: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
  private escrever(
    c: CanvasRenderingContext2D,
    k: THREE.Camera,
    w: number,
    h: number,
    u: number,
    e: Extras,
  ) {
    const r = this.c!,
      em = (p: Ponto, s = 0) => this.naTela(p, s, w, h, k),
      claro = r.filtro === 'pergaminho',
      caixas: typeof this.caixas = [],
      texto = (
        t: string,
        x: number,
        y: number,
        tam: number,
        o: { italico?: boolean; giro?: number; largo?: number; on?: boolean; cor?: string } = {},
      ) => {
        c.save();
        c.translate(x, y);
        if (o.giro) c.rotate(o.giro);
        c.font = `${o.italico ? 'italic ' : ''}600 ${tam * u}px ${FONTE}`;
        c.letterSpacing = `${(o.largo ?? 0) * u}px`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = tam * 0.24 * u;
        c.strokeStyle = o.on ? '#ffc247' : claro ? 'rgb(240 222 182 / .85)' : 'rgb(16 20 22 / .8)';
        c.fillStyle = o.on ? '#1f1608' : (o.cor ?? (claro ? '#3a2614' : '#fbf7ec'));
        c.strokeText(t, 0, 0);
        c.fillText(t, 0, 0);
        c.restore();
      };
    const cabe = (
      id: string,
      t: string,
      x: number,
      y: number,
      tam: number,
      largo: number,
      forca: boolean,
      linhas = 1,
    ) => {
      c.font = `600 ${tam * u}px ${FONTE}`;
      const l = c.measureText(t).width + largo * t.length * u,
        b = {
          id,
          x0: x - l / 2 - 4 * u,
          x1: x + l / 2 + 4 * u,
          y0: y - tam * 0.62 * u,
          y1: y + tam * (linhas * 1.15 - 0.5) * u,
        };
      if (
        b.x1 < 0 ||
        b.x0 > w ||
        b.y1 < 0 ||
        b.y0 > h ||
        (!forca && caixas.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0))
      )
        return false;
      caixas.push(b);
      return true;
    };
    if (e.nomes !== false) {
      const s = r.marcos.find((m) => m.id === e.selecao),
        peso = (m: Marco) => (m.id === e.selecao ? 1e9 : m.tipo === 'area' ? 60 : RAIO[m.tipo]);
      for (const m of [...r.marcos].filter((q) => q.nome).sort((a, b) => peso(b) - peso(a))) {
        const area = m.tipo === 'area',
          tam = area ? 21 * (m.tamanho ?? 1) : m.tipo === 'castelo' ? 17 : 13.5,
          p = em(m),
          y = area
            ? p.y
            : p.y +
              Math.min(
                46 * u,
                Math.abs(em({ x: m.x, y: m.y + RAIO[m.tipo] * (m.tamanho ?? 1) * 0.8 }).y - p.y),
              ) +
              tam * 0.7 * u;
        if (cabe(m.id, m.nome, p.x, y, tam, area ? 3 : 0, m === s))
          texto(m.nome, p.x, y, tam, { italico: area, largo: area ? 3 : 0, on: m === s });
      }
      for (const b of r.bairros) {
        const q = this.centros.find((z) => z.n === b.n);
        if (!q || !b.nome) continue;
        const p = em(q),
          t = b.nome.toUpperCase(),
          on = e.alvo === b.n;
        if (!cabe('', t, p.x, p.y, 13, 1.6, on, e.calor ? 2 : 1)) continue;
        texto(t, p.x, p.y, 13, { largo: 1.6, on, cor: claro ? undefined : '#f1e3bd' });
        if (e.calor)
          texto(nivel(atividade(ritmoDe(b), r.hora)), p.x, p.y + 16 * u, 13, { italico: true });
      }
      for (const l of r.vias)
        if (l.nome) {
          const p = traco(l),
            i = Math.floor(p.length / 2),
            n = Math.max(2, Math.floor(p.length * 0.08)),
            a = em(p[Math.max(0, i - n)]),
            b = em(p[Math.min(p.length - 1, i + n)]),
            m = em(p[i]);
          if (
            caixas.some(
              (q) =>
                m.x > q.x0 - 30 * u &&
                m.x < q.x1 + 30 * u &&
                m.y > q.y0 - 12 * u &&
                m.y < q.y1 + 12 * u,
            )
          )
            continue;
          let g = Math.atan2(b.y - a.y, b.x - a.x);
          if (Math.abs(g) > Math.PI / 2) g += Math.PI;
          texto(l.nome, m.x, m.y, 12.5, {
            italico: true,
            giro: g,
            cor: l.tipo === 'rio' && !claro ? '#d5eef6' : undefined,
          });
        }
    }
    const fio = (p: Ponto[], tr: number[] = [], sobe = (_: Ponto) => 0) => {
        c.beginPath();
        p.forEach((q) => {
          const t = em(q, 1 + sobe(q));
          c.lineTo(t.x, t.y);
        });
        c.lineJoin = c.lineCap = 'round';
        c.setLineDash([]);
        c.strokeStyle = 'rgb(16 20 22 / .7)';
        c.lineWidth = 5 * u;
        c.stroke();
        c.setLineDash(tr);
        c.strokeStyle = '#ffc247';
        c.lineWidth = 2.5 * u;
        c.stroke();
        c.setLineDash([]);
      },
      pontos = (l: Ponto[], sobe = (_: Ponto) => 0) => {
        for (const q of l) {
          const t = em(q, 1 + sobe(q));
          c.beginPath();
          c.arc(t.x, t.y, 5 * u, 0, 7);
          c.fillStyle = '#ffc247';
          c.fill();
          c.lineWidth = 2 * u;
          c.strokeStyle = '#1f2426';
          c.stroke();
        }
      };
    const s = r.vias.find((l) => l.id === e.selecao);
    if (s) {
      const sobe = (q: Ponto) => this.subida(s, q);
      fio(traco(s), [], sobe);
      pontos(s.pontos, sobe);
    }
    const t = e.tracado;
    if (t?.pontos.length) {
      const p0 = t.pontos[0],
        p1 = t.pontos[t.pontos.length - 1],
        ha = t.ponte ? this.tabuleiro(p0) : 0,
        hb = t.ponte ? this.tabuleiro(p1) : 0,
        sobe = (q: Ponto) => {
          const a = Math.hypot(q.x - p0.x, q.y - p0.y),
            b = Math.hypot(q.x - p1.x, q.y - p1.y);
          return ha + (hb - ha) * (a + b ? a / (a + b) : 0);
        };
      fio(t.regua ? t.pontos : traco(t), t.regua ? [9, 7] : [], sobe);
      pontos(t.pontos, sobe);
      if (t.rotulo) {
        const f = em(p1, hb);
        texto(t.rotulo, f.x, f.y - 22, 16, { on: true });
      }
    }
    const m = r.marcos.find((q) => q.id === e.selecao);
    if (m && m.tipo !== 'area') {
      const R = RAIO[m.tipo] * (m.tamanho ?? 1),
        y = Math.max(0, this.t.em(m.x, m.y));
      c.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2,
          v = new THREE.Vector3(m.x + Math.cos(a) * R, y + 0.5, m.y + Math.sin(a) * R).project(k);
        c.lineTo(((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h);
      }
      c.lineWidth = 2.5;
      c.strokeStyle = '#ffc247';
      c.stroke();
    }
    return caixas;
  }
  /** Imagem pronta: o mapa todo visto de cima, ou a vista da tela. Em ladrilhos, para caber na memória da placa. */
  fotografar(w: number, inteiro: boolean, e: Extras, hora?: number): HTMLCanvasElement {
    const h = inteiro ? w : Math.round((w * this.altu) / this.larg),
      guarda = { ...this.cam },
      L = 1024,
      c0 = this.c!;
    if (inteiro)
      Object.assign(this.cam, {
        x: this.t.lado / 2,
        y: this.t.lado / 2,
        rumo: 0,
        planta: true,
        dist: this.t.lado / 2 / Math.tan((FOV / 2) * rad),
      });
    if (hora !== undefined) {
      this.c = { ...c0, hora };
      this.iluminar();
    }
    const s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const c = s.getContext('2d')!,
      alvo = new THREE.WebGLRenderTarget(L, L, { type: THREE.HalfFloatType, samples: 4 }),
      fora = new THREE.WebGLRenderTarget(L, L),
      dados = new Uint8Array(L * L * 4),
      im = new ImageData(L, L),
      x1 = { ...e, pincel: null, alvo: 0, bairros: false };
    try {
      const k = this.camera(w, h),
        esc = Math.max(1, inteiro ? w / 1100 : w / this.larg);
      this.ajustar(x1, h);
      this.olhar(w, h, esc, true);
      this.vida.u.uVista.value.set(L / esc, L / esc);
      this.u.uTraco.value = Math.max(1, (inteiro ? w / 1100 : w / this.larg) * 0.8);
      for (let y = 0; y < h; y += L)
        for (let x = 0; x < w; x += L) {
          k.setViewOffset(w, h, x, y, L, L);
          this.pintar(k, alvo, fora, [x / w, 1 - (y + L) / h, L / w, L / h]);
          this.r.readRenderTargetPixels(fora, 0, 0, L, L, dados);
          for (let j = 0; j < L; j++)
            im.data.set(dados.subarray((L - 1 - j) * L * 4, (L - j) * L * 4), j * L * 4);
          c.putImageData(im, x, y);
        }
      k.clearViewOffset();
      this.escrever(
        c,
        this.camera(w, h),
        w,
        h,
        Math.max(1.001, inteiro ? w / 1100 : w / this.larg),
        { ...x1, selecao: null, tracado: null },
      );
    } finally {
      this.cam = guarda;
      this.u.uTraco.value = 1;
      if (hora !== undefined) {
        this.c = c0;
        this.iluminar();
      }
      this.r.setRenderTarget(null);
      alvo.dispose();
      fora.dispose();
      this.pedir();
    }
    return s;
  }
}
