/** Desenha a cena, move a câmera e tira as fotos. Não conhece a interface: recebe o projeto e a vista. */
import * as THREE from 'three';
import {
  lerChave,
  ambienteEm,
  base,
  coberto,
  limites,
  nivelEm,
  peDireito,
  QUADRADO as Q,
  type Andar,
  type Sol,
  type Captura,
  type Escada,
  type Objeto,
  type Ponto,
  type Projeto,
  type Ret,
  type Caminho,
} from './modelo';
import { CATALOGO } from './catalogo';
import {
  montarEstrutura,
  montarObjeto,
  montarObjetos,
  rodape,
  type Baldes,
  type Opcoes,
  pega,
  daPonte,
} from './geometria';
import { lance } from './escadas';
import { acesa, barreiras, CORES_SOL, daAgua, fontes, mapaDeLuz, type Fonte } from './luzes';
import { apoio, cantos, def, ehPlanta } from './objetos';
import { Cenario } from './vida';
import { algaECoral, BORDA, Lugar } from './onde';
import { foraDaIlha } from './ilha';
import { LADO, mascara } from './sombras';
import { alturaNoTelhado } from './noTelhado';
import {
  andaresDaPonte,
  beiras,
  camadas,
  faixa,
  ligarPontes,
  perfil,
  pontoNaPonte,
} from './caminhos';
import { estiloDe } from './estilos';
import { materialPintado, pintado } from './pintura';
import { Acabamento, baseGrama, Mantos, temAcabamento, temGrama } from './efeitos';
import { daEstrutura, dosObjetos, Estoque, iguais } from './prontas';
import { Ritmo } from './ritmo';
import { ehPonte, montarPonte } from './pontes';
import { parte } from './casas';
import {
  alturaRelevo,
  areaRelevo,
  campo,
  casaPerto,
  obras,
  ocupado,
  vincular,
  malhaRelevo,
  type Campo,
  type Relevo,
} from './relevo';
import {
  comLuz,
  comNevoa,
  comRocha,
  comSolta,
  comTinta,
  curvas,
  ESCALA,
  luz,
  material,
  MAX_LUZ,
  comBrilho,
  folhagem,
  nevada,
  tempo,
} from './texturas';

/** A parede esconde algo que precisa aparecer? `tras` é o cômodo que ela tapa, e `perto`, o do lado da câmera. */
export const tapa = (tras?: string, perto?: string, atual: string[] = []) =>
  !!tras && (atual.includes(tras) || !perto || !atual.includes(perto));

export interface Vista {
  inclinada: boolean;
  isolar: boolean;
  andar: number;
  /** prédio inteiro sem telhado e sem as paredes da frente */ interior?: boolean;
  /** metros entre os andares, na vista de interior */ afasta?: number;
  /** último andar mostrado nela */ ate?: number;
  /** contorno das escadas através dos pisos */ escadas?: boolean;
  /** cômodos em jogo na mesa: as paredes do fundo deles ficam inteiras */ atual?: string[];
  /** objetos que não aparecem, mas continuam iluminando */ ocultos?: string[];
}
const junta = (a: Ret | null, b: Ret | null): Ret | null => {
  if (!a || !b) return a ?? b;
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};
/** Área do prédio mais as plantas em volta, para a sombra delas caber no sol. */
function comJardim(l: Ret | null, as: Andar[]): Ret | null {
  let [x0, y0, x1, y1] = l
    ? [l.x, l.y, l.x + l.w, l.y + l.h]
    : [Infinity, Infinity, -Infinity, -Infinity];
  for (const a of as)
    for (const o of a.objetos)
      if (def(o)?.grupo === 'jardim') {
        const r = (Math.max(def(o).larg, def(o).prof) * o.escala) / Q / 2;
        x0 = Math.min(x0, o.x - r);
        y0 = Math.min(y0, o.y - r);
        x1 = Math.max(x1, o.x + r);
        y1 = Math.max(y1, o.y + r);
      }
  return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
export interface Previa {
  /** círculo do pincel de relevo, em quadrados */ pincel?: {
    x: number;
    y: number;
    r: number;
    fora: number;
  };
  celulas?: [number, number][];
  apagar?: boolean;
  aresta?: [Ponto, Ponto];
  /** folhas de porta aberta */ folhas?: [Ponto, Ponto][];
  objetos?: Objeto[];
  selecionado?: Objeto;
  contorno?: Ponto[];
  preenche?: boolean;
  /** várias áreas cheias: muralha ou caverna sendo traçada */ areas?: Ponto[][];
  pontos?: Ponto[];
  escada?: Escada;
  /** escada que não cabe */ ruim?: boolean;
  ret?: Ret;
  quadros?: { ret: Ret; ativo: boolean }[];
  /** linha de paredes sendo arrastada */ tracos?: [Ponto, Ponto][];
  /** pontes de outros andares: só o lugar delas neste */ outras?: Caminho[];
  caminho?: Caminho;
  /** cômodo selecionado: só o contorno dele */ comodo?: string;
  /** peça de telhado: ponto na cena, em metros */ marca?: THREE.Vector3;
}
const COL = 8;
let TIPOS: string[] = [],
  LIN = 1;
/** Todas as sombras de contato em uma textura só. */
function atlas() {
  TIPOS = Object.keys(CATALOGO);
  LIN = Math.ceil(TIPOS.length / COL);
  const W = COL * LADO,
    H = LIN * LADO,
    d = new Uint8Array(W * H * 4);
  TIPOS.forEach((t, k) => {
    if (CATALOGO[t].semSombra) return;
    const m = mascara(t),
      x0 = (k % COL) * LADO,
      y0 = Math.floor(k / COL) * LADO;
    for (let y = 0; y < LADO; y++)
      for (let x = 0; x < LADO; x++) d[((y0 + y) * W + x0 + x) * 4 + 3] = m.a[y * LADO + x] * 255;
  });
  const t = new THREE.DataTexture(d, W, H);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const CORTE = 1.25;
/** Ângulo da vista inclinada, em radianos a partir da vertical: o normal e os limites. */
export const INCLINACAO = (42 * Math.PI) / 180,
  /** a vista isométrica mostra a construção de quina */ QUINA = Math.PI / 5,
  INCL_MIN = (12 * Math.PI) / 180,
  INCL_MAX = (78 * Math.PI) / 180;

/** A tela de desenho: um renderizador só, repartido entre as vistas abertas. Texturas e peças ficam uma vez na memória. */
export class Palco {
  r: THREE.WebGLRenderer;
  motores: Motor[] = [];
  geos = new Map<string, [string, THREE.BufferGeometry][]>();
  morros: { c: Campo; g: THREE.BufferGeometry } | null = null;
  acabamento = new Acabamento();
  private pedido = 0;
  /** move nuvens, pássaros e água */ relogio = { value: 0 };
  private antesT = 0;
  borda = BORDA();
  private corais: THREE.BufferGeometry[] | null = null;
  quadros = 0;
  readonly ritmo: Ritmo;
  /** parte da resolução em uso */ private parte = 1;
  private tam = [1, 1] as [number, number];
  /** chamado depois de cada quadro */ aoDesenhar = () => {};
  constructor(
    public canvas: HTMLCanvasElement,
    public andando = true,
  ) {
    // guarda o quadro anterior: só a vista que mudou é redesenhada
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.shadowMap.autoUpdate = false;
    this.r.setClearColor(0x1d2024);
    this.ritmo = new Ritmo(this.r.getContext() as WebGL2RenderingContext, () => {
      this.todos();
    });
  }
  /** Alga e coral de um metro de altura. */
  coral(alto: boolean) {
    this.corais ??= algaECoral().map((g, i) => {
      g.computeBoundingBox();
      const h = g.boundingBox!.max.y,
        p = g.attributes.position,
        c = new Float32Array(p.count * 3),
        t = new THREE.Color();
      g.scale(1 / h, 1 / h, 1 / h);
      for (let k = 0; k < p.count; k++)
        (i
          ? t.set('#b0506a').lerp(new THREE.Color('#e09a6a'), p.getY(k))
          : t.set('#23402a').lerp(new THREE.Color('#5f8a3c'), p.getY(k))
        ).toArray(c, k * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    });
    return this.corais[alto ? 0 : 1];
  }
  pedir() {
    if (!this.pedido)
      this.pedido = requestAnimationFrame((t) => {
        this.pedido = 0;
        const vivo = this.andando && this.motores.some((m) => m.vivo);
        if (vivo) {
          if (t - this.antesT < 30 && !this.motores.some((m) => m.sujo)) {
            this.pedir();
            return;
          }
          this.relogio.value += Math.min(0.1, Math.max(0, t - this.antesT) / 1000);
          this.antesT = t;
          for (const m of this.motores) if (m.vivo) m.sujo = true;
        }
        this.escalar(this.ritmo.comecar());
        for (const m of this.motores) if (m.sujo) m.quadro();
        this.quadros++;
        this.aoDesenhar();
        this.ritmo.terminar();
        if (vivo) this.pedir();
      });
  }
  todos() {
    for (const m of this.motores) m.sujo = true;
    this.pedir();
  }
  redimensionar(w: number, h: number) {
    this.tam = [w, h];
    this.medir();
    this.todos();
  }
  private medir() {
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2) * this.parte);
    this.r.setSize(...this.tam, false);
  }
  /** Mudar a resolução apaga a tela: todas as vistas precisam ser refeitas. */
  private escalar(parte: number) {
    if (parte === this.parte) return;
    this.parte = parte;
    this.medir();
    for (const m of this.motores) m.sujo = true;
  }
  /** peças montadas, das duas vistas */ readonly estoque = new Estoque();
  /** O catálogo mudou: refaz sombras e geometrias guardadas. */
  recatalogar() {
    this.estoque.limpar();
    for (const l of this.geos.values()) for (const [, g] of l) g.dispose();
    this.geos.clear();
    for (const m of this.motores) m.recatalogar();
  }
  descartar() {
    cancelAnimationFrame(this.pedido);
    this.ritmo.descartar();
    for (const m of [...this.motores]) m.descartar();
    for (const l of this.geos.values()) for (const [, g] of l) g.dispose();
    this.estoque.limpar();
    this.morros?.g.dispose();
    this.acabamento.descartar();
    this.borda.dispose();
    this.corais?.forEach((g) => g.dispose());
    this.r.dispose();
  }
}

/** Uma vista da cena, com câmera própria, desenhada na área de `tela`. */
export class Motor {
  r: THREE.WebGLRenderer;
  /** precisa redesenhar */ sujo = true;
  private sombraVelha = true;
  cena = new THREE.Scene();
  cam = new THREE.OrthographicCamera();
  conteudo = new THREE.Group();
  previa = new THREE.Group();
  grade = new THREE.Group();
  /** o que a mesa põe em cima do mapa: fichas e marcas */ extra = new THREE.Group();
  /** névoa da mesa, em metros */ nevoa: {
    mapa: THREE.Texture;
    area: [number, number, number, number];
    claro: [number, number];
  } | null = null;
  mantos = new Mantos();
  vida: Cenario;
  lugar: Lugar;
  private uLado = { value: 1 };
  private canto = new THREE.Vector3();
  private ilha = new THREE.Vector4(0, 0, 1, 0);
  private feitoAr: unknown[] = [];
  private feitoLugar: unknown[] = [];
  private corAr = new THREE.Color(1, 1, 1);
  sol = new THREE.DirectionalLight(0xfff1dc, 2.3);
  ceu = new THREE.HemisphereLight(0xf2f6ff, 0xb8ab98, 1.75);
  chao: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  alvo = new THREE.Vector3(6, 0, 5);
  zoom = 24;
  /** giro, igual em todas as vistas; em 0, a planta tem o norte para cima */ giro = 0;
  inc = INCLINACAO;
  p!: Projeto;
  v: Vista = { inclinada: false, isolar: true, andar: 0 };
  quadrante = '';
  private sem = new Set<string>();
  tempoMontagem = 0;
  private invisivel = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  private sombraPe = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  private sombraObj = new THREE.MeshBasicMaterial({
    map: atlas(),
    transparent: true,
    depthWrite: false,
  });
  // ---- mapa de luz: desenhado em planta, com as fontes somadas
  private alvoLuz = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    count: 2,
  });
  private cenaLuz = new THREE.Scene();
  private luzAtual!: Sol;
  /** A segunda saída soma de que lado a luz vem, para ela não aparecer nas costas das paredes. */
  private matLuz = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    blendEquationAlpha: THREE.MaxEquation,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { area: { value: new THREE.Vector4() } },
    vertexShader:
      'in vec2 rel; in vec3 cor; out vec2 vR; out vec3 vC; out float vA; uniform vec4 area; void main() { vR = rel; vA = position.z; vC = cor; gl_Position = vec4((position.xy - area.xy) / area.zw * 2. - 1., 0., 1.); }',
    fragmentShader:
      'in vec2 vR; in vec3 vC; in float vA; layout(location = 0) out vec4 luz; layout(location = 1) out vec4 lado; void main() { lado = vec4(0.); if (vC.r < 0.) { luz = vec4(0., 0., 0., -vC.r); return; } float d = dot(vR, vR), a = max(0., 1. - d); luz = vec4(vC * a * a / (1. + d * 9.), 0.); float f = luz.r + luz.g + luz.b; lado = vec4(-vR * vA * f, f, 0.); }',
  });
  /** Um ou mais andares; `y` é onde o piso de cada um aparece na cena. */
  private fazLuz(ls: { an: Andar; y: number }[], sem?: Set<string>) {
    const abertos = new Set(this.p.ambientes.filter((a) => a.aberto).map((a) => a.id)),
      so = this.umAndar,
      pe = (an: Andar) => (an === this.p.andares[0] ? 0.1 : -0.01); // abaixo do piso de um andar de cima já é o teto do outro
    // no relevo, cada casa tem o seu mapa, na altura dela
    const agua = daAgua(this.p),
      molha = (an: Andar, so: Andar | undefined, casa: number) => {
        const r = an === this.p.andares[0] && (!so || casa < 0) ? agua : [],
          o = so && obras(an),
          t = this.tochas.filter(
            (t) =>
              t.andar === an.id &&
              (!o || (ocupado(o, t.x, t.y) ? casaPerto(o, t.x, t.y) : -1) === casa),
          );
        return t.length ? [...r, ...t] : r;
      };
    const pedidos = ls
      .flatMap(
        ({
          an,
          y,
        }): { an: Andar; so?: Andar; casa: number; de: number; ate: number; piso?: number }[] => {
          const o = obras(an);
          if (!o) return [{ an, casa: 0, de: y - pe(an), ate: y + an.altura + 0.02 }];
          return [...o.casas.keys(), -1]
            .map((n) => {
              const k = parte(an, n, o),
                s = y + (o.casas[n]?.y ?? 0);
              return {
                an,
                so: k,
                casa: n,
                piso: s,
                de: s - (an.relevo ? (n < 0 ? 50 : 2.3) : pe(an)),
                ate: s + an.altura + (an.relevo && (so || n < 0) ? 50 : 0.02),
              };
            })
            .filter(
              (q) =>
                q.so.objetos.some((k) => def(k)?.luz) ||
                q.so.escadas.length + q.so.formas.length > 0 ||
                limites([q.so]) ||
                molha(an, q.so, q.casa).length,
            );
        },
      )
      .sort((a, b) => a.casa - b.casa || b.de - a.de); // na divisa entre dois andares vale o de cima, dono do piso
    const ms = pedidos.slice(0, MAX_LUZ).map(({ an, so, casa, de, ate, piso: s = 0 }) => {
      const l = limites([so ?? an]) ?? {
          x: (fontes(so ?? an)[0] ?? agua[0])?.x ?? 0,
          y: (fontes(so ?? an)[0] ?? agua[0])?.y ?? 0,
          w: 1,
          h: 1,
        },
        luzAgua = molha(an, so, casa),
        fs = [...fontes(so ?? an, sem), ...luzAgua];
      let x0 = l.x - 1,
        y0 = l.y - 1,
        x1 = l.x + l.w + 1,
        y1 = l.y + l.h + 1;
      for (const f of fs) {
        x0 = Math.min(x0, f.x - f.alcance);
        y0 = Math.min(y0, f.y - f.alcance);
        x1 = Math.max(x1, f.x + f.alcance);
        y1 = Math.max(y1, f.y + f.alcance);
      }
      const area = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
        m = mapaDeLuz(an, this.luzAtual, area, sem, abertos, so, luzAgua);
      // o canal alfa guarda a altura do piso: a luz de uma casa não desce através dele, e a do terreno não sobe através dos pisos de cima
      const piso = (q: Andar, y: number) => {
        const poe = (v: Ponto[], h: number) => {
          for (const c of v) {
            m.pos.push(c.x, c.y);
            m.rel.push(0, 0);
            m.raio.push(0);
            m.cor.push(-(h + 64), 0, 0);
          }
        };
        for (const k in q.celulas) {
          const [x, z] = lerChave(k),
            a = { x, y: z },
            b = { x: x + 1, y: z },
            c = { x: x + 1, y: z + 1 },
            d = { x, y: z + 1 };
          poe([a, b, c, a, c, d], y + (q.niveis?.[k] ?? 0));
        }
        for (const f of q.formas)
          if (f.amb)
            for (const t of THREE.ShapeUtils.triangulateShape(
              f.pontos.map((c) => new THREE.Vector2(c.x, c.y)),
              [],
            ))
              poe(
                t.map((i) => f.pontos[i]),
                y,
              );
      };
      if (so && an.relevo && casa >= 0) piso(so, s);
      if (so && an.relevo && casa < 0)
        for (const l of ls) {
          const o = l.an === an ? null : obras(l.an);
          if (o) o.casas.forEach((c, n) => piso(parte(l.an, n, o), l.y + c.y));
        }
      return { casa, de, ate, area, m, some: so && an.relevo && casa >= 0 ? 2 : 0 };
    });
    const W = Math.max(...ms.map((q) => q.area.w)),
      H = ms.reduce((n, q) => n + q.area.h, 0),
      ppq = Math.min(32, 4096 / Math.max(W, H)),
      alvo = this.alvoLuz,
      tw = Math.ceil(W * ppq),
      hs = ms.map((q) => Math.ceil(q.area.h * ppq)),
      th = hs.reduce((a, b) => a + b, 0);
    alvo.setSize(tw, th);
    const cor = this.r.getClearColor(new THREE.Color()),
      al = this.r.getClearAlpha();
    this.r.setClearColor(0x000000, 0);
    alvo.scissorTest = false;
    alvo.viewport.set(0, 0, tw, th);
    this.r.setRenderTarget(alvo);
    this.r.shadowMap.needsUpdate = false;
    this.r.clear();
    this.luzes = [];
    const auto = this.r.autoClear;
    this.r.autoClear = false;
    let de = 0;
    ms.forEach(({ casa, de: y0, ate, area, m, some }, i) => {
      const g = new THREE.BufferGeometry(),
        pos: number[] = [];
      for (let k = 0; k < m.pos.length; k += 2) pos.push(m.pos[k], m.pos[k + 1], m.raio[k / 2]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('rel', new THREE.Float32BufferAttribute(m.rel, 2));
      g.setAttribute('cor', new THREE.Float32BufferAttribute(m.cor, 3));
      const o = new THREE.Mesh(g, this.matLuz);
      o.frustumCulled = false;
      this.matLuz.uniforms.area.value.set(area.x, area.y, W, area.h);
      alvo.viewport.set(0, de, tw, hs[i]);
      alvo.scissor.set(0, de, tw, hs[i]);
      alvo.scissorTest = true;
      this.r.setRenderTarget(alvo);
      if (pos.length) {
        this.cenaLuz.add(o);
        this.r.render(this.cenaLuz, this.cam);
        this.cenaLuz.remove(o);
      }
      g.dispose();
      this.luzes.push([
        [area.x * Q, area.y * Q, W * Q, area.h * Q],
        [de / th, hs[i] / th, casa],
        [y0, ate, some],
      ]);
      de += hs[i];
    });
    this.r.autoClear = auto;
    this.r.setRenderTarget(null);
    this.r.setClearColor(cor, al);
  }
  private tochas: (Fonte & { andar: string })[] = [];
  private refazLuz: (() => void) | null = null;
  /** do que saiu o mapa de luz atual */ private luzDe: unknown[] = [];
  /** Luzes que não são do mapa: as que as fichas da mesa carregam. Refaz só a luz, sem montar a cena. */
  acender(l: (Fonte & { andar: string })[]) {
    if (!l.length && !this.tochas.length) return;
    this.tochas = l;
    this.refazLuz?.();
    this.desenhar();
  }
  private luzes: [
    [number, number, number, number],
    [number, number, number],
    [number, number, number],
  ][] = [];
  /** Deixa a luz e as sombras desta vista valendo para o próximo desenho: os materiais são os mesmos em todas. */
  private assume() {
    const nv = this.nevoa;
    luz.uNevoa.value = nv?.mapa ?? null;
    luz.uNevoaArea.value.set(...(nv?.area ?? ([0, 0, 0, 0] as const)));
    if (nv) luz.uNevoaClaro.value.set(...nv.claro, base(this.p, this.v.andar));
    this.luzes.forEach(([a, b, c], i) => {
      luz.uLuzArea.value[i].set(...a);
      luz.uLuzParte.value[i].set(...b);
      luz.uLuzFaixa.value[i].set(...c);
    });
    luz.uLuz.value = this.alvoLuz.textures[0];
    luz.uLuzLado.value = this.alvoLuz.textures[1];
    luz.uLuzN.value = this.luzes.length;
    luz.uTempo.value = this.palco.relogio.value;
    luz.uIlhaC.value.copy(this.ilha);
    const u = this.vida.u;
    tempo.uIlhaT.value = this.palco.borda;
    tempo.uNuv.value = u.uNuv.value;
    tempo.uNuvA.value = u.uNuvA.value;
    tempo.uNuvS.value.copy(u.uNuvS.value);
    tempo.uNuvS.value.x += this.canto.x;
    tempo.uNuvS.value.y += this.canto.z;
    tempo.uNeva.value = u.uNeva.value;
    this.r.shadowMap.needsUpdate = this.sombraVelha;
    this.sombraVelha = false;
  }
  /** Sombra de contato dos objetos, com a silhueta real de cada um. Móveis usam uma folga maior, para a sombra aparecer sobre tapetes; nos pequenos ela é rente, para não cobrir pratos e papéis. */
  private sombrasObjetos(an: Andar, y: number, sem = this.sem) {
    const P: number[] = [],
      U: number[] = [],
      I: number[] = [];
    for (const o of an.objetos) {
      const d = def(o);
      if (!d || d.semSombra || sem.has(o.id)) continue;
      const m = mascara(o.tipo),
        h = this.apoio(an, o),
        sobe =
          !!an.relevo &&
          d.grupo !== 'pequeno' &&
          ambienteEm(an, o.x, o.y) === undefined &&
          pontoNaPonte(this.p.caminhos, an, o.x, o.y) === undefined,
        k = TIPOS.indexOf(o.tipo),
        cx = k % COL,
        cy = Math.floor(k / COL),
        a = (o.giro * Math.PI) / 180,
        c = Math.cos(a) * o.escala,
        s = Math.sin(a) * o.escala,
        b = P.length / 3,
        e = 0.5 / LADO;
      for (const [i, j] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        // a silhueta é a do tamanho padrão, esticada; a folga em volta não muda
        const px = i * (m.u + (d.larg - CATALOGO[o.tipo].larg) / 2),
          pz = j * (m.v + (d.prof - CATALOGO[o.tipo].prof) / 2);
        const X = o.x * Q + px * c - pz * s,
          Z = o.y * Q + px * s + pz * c;
        P.push(
          X,
          y + (sobe ? nivelEm(an, X / Q, Z / Q) : h) + (d.grupo === 'pequeno' ? 0.024 : 0.046),
          Z,
        );
        U.push((cx + (i > 0 ? 1 - e : e)) / COL, (cy + (j > 0 ? 1 - e : e)) / LIN);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    return new THREE.Mesh(g, this.sombraObj);
  }
  constructor(
    public tela: HTMLElement,
    private palco: Palco,
  ) {
    this.r = palco.r;
    palco.motores.push(this);
    this.vida = new Cenario(palco.relogio);
    this.lugar = new Lugar({ ...this.vida.u, uLado: this.uLado });
    const T = 600;
    this.chao = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>(
      (this.plano = new THREE.PlaneGeometry(T, T)),
      comLuz(new THREE.MeshLambertMaterial()),
    );
    this.chao.rotation.x = -Math.PI / 2;
    this.chao.receiveShadow = true;
    const uv = this.chao.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * T) / ESCALA, (uv.getY(i) * T) / ESCALA);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(4096, 4096);
    this.sol.shadow.bias = -0.0006;
    this.sol.shadow.normalBias = 0.04;
    this.cena.add(
      this.sol,
      this.sol.target,
      this.ceu,
      this.chao,
      this.mantos.grupo,
      this.vida.grupo,
      this.lugar.grupo,
      this.conteudo,
      this.grade,
      this.extra,
      this.previa,
    );
    this.previa.renderOrder = 10;
  }
  descartar() {
    this.palco.motores = this.palco.motores.filter((m) => m !== this);
    this.limpar(this.conteudo);
    this.limpar(this.previa);
    this.limpar(this.grade);
    this.alvoLuz.dispose();
    this.mantos.descartar();
    this.vida.montar(undefined, { lado: 1, em: () => 0, agua: () => false, mata: () => 0 });
    this.lugar.montar(undefined, 1, () => 0);
    this.sombraObj.map?.dispose();
    this.plano.dispose();
    this.sol.dispose();
    if (luz.uLuz.value === this.alvoLuz.textures[0]) {
      luz.uLuz.value = luz.uLuzLado.value = null;
      luz.uLuzN.value = 0;
    }
  }
  private limpar(g: THREE.Group) {
    for (const o of [...g.children]) {
      g.remove(o);
      if (!o.userData.fica) (o as THREE.Mesh).geometry?.dispose();
      (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose();
    }
  }

  // ---- peças importadas: uma geometria por peça, repetida por instâncias
  private geoDe(tipo: string) {
    const geos = this.palco.geos;
    let g = geos.get(tipo);
    if (!g) geos.set(tipo, (g = [...CATALOGO[tipo].malhas!].map(([k, b]) => [k, b.geo()])));
    return g;
  }
  recatalogar() {
    this.sombraObj.map?.dispose();
    this.sombraObj.map = atlas();
    this.luzDe = [];
    if (this.p) {
      this.montar(this.v, true);
      this.desenhar();
    }
  }
  private importadas(
    i: number,
    o: { luz: number; telhado: boolean; corte: number; sem?: Set<string> },
    f: (m: THREE.Mesh, k: string) => void,
  ) {
    const an = this.p.andares[i],
      y = base(this.p, i) + 0.02,
      por = new Map<string, Objeto[]>();
    const mar = this.p.onde === 'mar',
      alga = (q: Objeto) => mar && ehPlanta(q);
    for (const q of an.objetos) {
      if (
        (!def(q)?.malhas && !alga(q)) ||
        o.sem?.has(q.id) ||
        (o.telhado && coberto(this.p, an, q.x, q.y))
      )
        continue;
      const c = pintado(q) ? `${q.tipo}|${q.cor}|${q.madeira}` : q.tipo,
        l = por.get(c);
      l ? l.push(q) : por.set(c, [q]);
    }
    const folhas = this.p.cores?.arvores,
      verde = (q: Objeto) => def(q).grupo === 'jardim' && !/flor/i.test(def(q).nome),
      M = new THREE.Matrix4(),
      R = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      tom = new THREE.Color(o.luz, o.luz, o.luz);
    for (const l of por.values())
      for (const [k0, g] of alga(l[0])
        ? ([['obj:copa', this.palco.coral(def(l[0]).alt > 2.5)]] as [
            string,
            THREE.BufferGeometry,
          ][])
        : this.geoDe(l[0].tipo)) {
        const pin = alga(l[0]) ? k0 : materialPintado(k0, l[0]),
          tinta = folhas && verde(l[0]) && !alga(l[0]) ? folhagem(pin, folhas) : pin,
          k = this.p.vida?.neve && ehPlanta(l[0]) ? nevada(tinta) : tinta,
          cresce = alga(l[0]) ? def(l[0]).alt : 1,
          m = new THREE.InstancedMesh(g, material(k), l.length);
        m.userData.fica = true;
        l.forEach((q, j) => {
          m.setMatrixAt(
            j,
            M.compose(
              new THREE.Vector3(q.x * Q, y + this.apoio(an, q), q.y * Q),
              R.setFromAxisAngle(Y, (-q.giro * Math.PI) / 180),
              new THREE.Vector3(
                q.escala * cresce,
                this.alturaDe(q, Math.min(peDireito(this.p, i, q.x, q.y), o.corte)) * cresce,
                q.escala * cresce,
              ),
            ),
          );
          if (o.luz !== 1) m.setColorAt(j, tom);
        });
        f(m, k);
        if (m.material === this.invisivel) m.customDepthMaterial = this.sombraFolhas(k);
        else if (
          def(l[0]).varia &&
          def(l[0]).alt > 2.5 &&
          (material(k) as THREE.MeshLambertMaterial).alphaTest > 0
        )
          this.vidraca(m, k);
        this.conteudo.add(m);
      }
  }
  private folhas = new Map<THREE.Material, THREE.MeshDepthMaterial>();
  /** Folhas recortadas fazem sombra recortada, mesmo quando a planta não aparece. */
  private sombraFolhas(k: string) {
    const a = material(k) as THREE.MeshLambertMaterial;
    if (!(a.alphaTest > 0) || !a.map) return undefined;
    let m = this.folhas.get(a);
    if (!m)
      this.folhas.set(
        a,
        (m = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: a.map,
          alphaTest: a.alphaTest,
        })),
      );
    return m;
  }
  /** Colunas importadas esticam até o teto (ou até o corte da planta). */
  private alturaDe(q: Objeto, h: number) {
    const d = def(q);
    return d.grupo === 'estrutura' ? h / d.alt : q.escala;
  }
  atualizar(p: Projeto, v: Vista) {
    vincular(p.andares);
    ligarPontes(p.caminhos);
    this.p = p;
    this.v = v;
    this.montar(v, true);
    this.quadrante = this.lado();
    this.desenhar();
  }
  /** Direção da câmera, em radianos. */
  get az() {
    return this.giro + (this.v.inclinada ? QUINA : 0);
  }
  private lado() {
    return this.v.inclinada && (this.v.isolar || this.v.interior)
      ? [
          Math.sign(Math.round(Math.sin(this.az) * 1e3)),
          Math.sign(Math.round(Math.cos(this.az) * 1e3)),
        ].join()
      : '';
  }

  /** Paredes cortadas em planta; na vista inclinada, as que tampariam um ambiente ficam baixas. */
  private altura(v: Vista): (nx: number, nz: number, a?: string, b?: string) => number {
    if (!v.isolar && !v.interior) return () => Infinity;
    if (!v.inclinada) return () => CORTE;
    const cx = Math.sin(this.az),
      cz = Math.cos(this.az);
    return (nx, nz, a, b) => {
      const frente = nx * cx + nz * cz;
      if (Math.abs(frente) < 0.05) return Infinity;
      return tapa(frente > 0 ? a : b, frente > 0 ? b : a, v.atual) ? 0.35 : Infinity;
    };
  }
  /** Caminhos e rios, logo acima do terreno e por baixo do piso das construções. */
  private caminhos(escuro: boolean) {
    const an = this.p.andares[0],
      morro = !!campo(an),
      t = this.p.cores,
      cs = (this.p.caminhos ?? []).filter((c) => !ehPonte(c)),
      jeito = (c: Caminho) => {
        const agua = c.mat === 'agua';
        return {
          agua,
          tinta:
            c.cor ??
            (agua
              ? t?.agua
              : /calcamento|rocha/.test(c.mat)
                ? t?.pedra
                : /grama/.test(c.mat)
                  ? this.p.tomTerreno
                  : /terra|areia/.test(c.mat)
                    ? t?.terra
                    : undefined),
          aceso: agua ? (t?.brilho ?? 0) : 0,
        };
      },
      chave = (c: Caminho) => {
        const { tinta, aceso } = jeito(c);
        return [c.mat, morro, tinta, aceso].join();
      };
    camadas(cs, chave).forEach((grupo, n) => {
      const c = grupo[0],
        { tinta, aceso } = jeito(c),
        id = chave(c),
        P: number[] = [],
        N3: number[] = [],
        uv: number[] = [],
        cor: number[] = [],
        beirada: number[] = [],
        meio: number[] = [],
        k = escuro ? 0.54 : 1;
      for (const q of grupo) {
        const f = faixa(q, morro),
          b = P.length / 3,
          N = f.p.length / 3;
        if (!f.i.length) continue;
        for (let i = 0; i < N; i++) {
          const x = f.p[i * 3],
            z = f.p[i * 3 + 2],
            u = x / Q,
            v = z / Q,
            d = 0.3;
          if (morro) {
            const a = (alturaRelevo(an, u - d, v) - alturaRelevo(an, u + d, v)) / (2 * d * Q),
              e = (alturaRelevo(an, u, v - d) - alturaRelevo(an, u, v + d)) / (2 * d * Q),
              l = Math.hypot(a, 1, e);
            P.push(x, alturaRelevo(an, u, v), z);
            N3.push(a / l, 1 / l, e / l);
          } else {
            P.push(x, 0, z);
            N3.push(0, 1, 0);
          }
          uv.push(x / ESCALA, -z / ESCALA);
          cor.push(f.tom[i] * k, f.tom[i] * k, f.tom[i] * k, f.a[i]);
        }
        for (let i = 0; i < f.i.length; i += 3) {
          const v = [f.i[i], f.i[i + 1], f.i[i + 2]];
          (v.every((q) => f.a[q] > 0.999 && f.tom[q] > 0.999) ? meio : beirada).push(
            ...v.map((q) => q + b),
          );
        }
      }
      // as beiradas de todos vêm antes dos meios: no cruzamento, o meio de um cobre a beirada do outro
      if (!P.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4));
      g.setIndex([...beirada, ...meio]);
      let m = this.trilhas.get(id);
      if (!m) {
        const b = material('terreno:' + c.mat) as THREE.MeshLambertMaterial;
        const cru = new THREE.MeshLambertMaterial({
          color: !tinta && c.mat === 'realista/terra' ? 0x99aab2 : 0xffffff,
          map: b.map,
          normalMap: b.normalMap,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
        });
        m = comSolta(tinta ? comTinta(cru, tinta) : comLuz(cru), c.mat);
        if (aceso) comBrilho(m, aceso);
        if (morro) {
          m.transparent = false;
          m.blending = THREE.CustomBlending;
          m.polygonOffset = true;
          m.polygonOffsetFactor = 0;
          m.polygonOffsetUnits = -6000;
        }
        /* pinta logo depois do terreno, com folga para não afundar nas dobras dele */ this.trilhas.set(
          id,
          m,
        );
      }
      const o = new THREE.Mesh(g, m);
      o.position.y = 0.008;
      o.receiveShadow = true;
      o.renderOrder = -1000 + Math.min(n, 90);
      o.name = 'caminho';
      this.conteudo.add(o);
    });
  }
  private trilhas = new Map<string, THREE.MeshLambertMaterial>();
  /** Copas que deixam ver o que está embaixo: a primeira passada só marca a folha mais próxima, para a transparência ficar uniforme. */
  private vidraca(m: THREE.Mesh, k: string) {
    const o = this.p.copas ?? 1;
    if (!this.umAndar || o >= 1 || m.material === this.invisivel) return;
    if (o <= 0) {
      m.visible = false;
      return;
    }
    const a = material(k) as THREE.MeshLambertMaterial;
    let q = this.copas.get(a);
    if (!q) {
      const comum = { map: a.map, alphaTest: a.alphaTest, transparent: true };
      this.copas.set(
        a,
        (q = {
          pre: new THREE.MeshBasicMaterial({
            ...comum,
            colorWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
          }),
          cor: (k.includes('^')
            ? (m: THREE.MeshLambertMaterial) => comTinta(m, k.split('^')[1])
            : comLuz)(
            new THREE.MeshLambertMaterial({ ...comum, vertexColors: true, depthWrite: false }),
          ),
        }),
      );
    }
    q.cor.opacity = o;
    q.cor.alphaTest = a.alphaTest * o;
    const c = m.clone() as THREE.Mesh;
    c.material = q.cor;
    c.userData = { fica: true };
    c.renderOrder = 901;
    m.material = q.pre;
    m.renderOrder = 900;
    this.conteudo.add(c);
  }
  private copas = new Map<
    THREE.Material,
    { pre: THREE.MeshBasicMaterial; cor: THREE.MeshLambertMaterial }
  >();
  private umAndar = false;
  /** Onde o objeto se apoia, contando as pontes. */
  apoio(an: Andar, o: Objeto) {
    return apoio(an, o, this.p.caminhos);
  }
  // ---- relevo
  private plano!: THREE.PlaneGeometry;
  private matRelevo = new Map<string, THREE.MeshLambertMaterial>();
  private riscando: Relevo | null = null;
  /** O térreo, com o relevo que está sendo pintado agora. */
  private terreo(): Andar {
    const a = this.p.andares[0];
    return this.riscando ? { ...a, relevo: this.riscando } : a;
  }
  private terreno(escuro: boolean) {
    this.assentar(escuro);
    this.cobrir(escuro);
  }
  /** Quantos andares aparecem na vista montada: é em volta deles que ficam a névoa e a grama. */
  private visiveis = 1;
  private soUm = true;
  private corta = true;
  private basesGrama = new Map<string, THREE.MeshLambertMaterial>();
  private cobrir(escuro: boolean) {
    const p = this.p,
      t = p.tomTerreno,
      k = [p.terreno, escuro, t].join();
    let b: THREE.MeshLambertMaterial | null = null;
    if (p.efeitos?.grama && temGrama(p)) {
      b = this.basesGrama.get(k) ?? null;
      if (!b)
        this.basesGrama.set(
          k,
          (b = baseGrama(this.materialChao(escuro), t ? (m) => comTinta(m, t) : comLuz, p.terreno)),
        );
    }
    this.mantos.por(
      p,
      this.chao,
      b,
      k,
      p.andares.slice(0, this.visiveis),
      escuro,
      this.luzAtual.periodo === 'noite',
      p.andares.slice(this.soUm ? this.visiveis - 1 : 0, this.visiveis),
    );
    this.grade.renderOrder = this.mantos.grupo.children.length ? 5 : 0;
  }
  private assentar(escuro: boolean) {
    const c = campo(this.terreo());
    if (!c) {
      this.chao.geometry = this.plano;
      this.chao.rotation.x = -Math.PI / 2;
      this.chao.castShadow = false;
      this.chao.renderOrder = 0;
      this.chao.material = this.materialChao(escuro);
      return;
    }
    if (this.palco.morros?.c !== c) {
      this.palco.morros?.g.dispose();
      const m = malhaRelevo(c, 300, ESCALA),
        g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m.p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(m.n, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(m.u, 2));
      g.setIndex(new THREE.BufferAttribute(m.i, 1));
      this.palco.morros = { c, g };
    }
    const real = estiloDe(this.p) === 'realista',
      k = [this.p.terreno, escuro, real, this.p.tomTerreno, this.p.cores?.pedra].join();
    let m = this.matRelevo.get(k);
    if (!m) {
      const b = this.materialChao(escuro),
        r = material('terreno:' + (real ? 'realista/rocha' : 'rocha')).map!;
      m = comSolta(
        comRocha(
          new THREE.MeshLambertMaterial({ map: b.map, normalMap: b.normalMap, color: b.color }),
          r,
          this.p.tomTerreno,
          this.p.terreno.endsWith('rocha'),
          this.p.cores?.pedra,
        ),
        this.p.terreno,
      );
      this.matRelevo.set(k, m);
    }
    curvas.uCurvas.value = this.p.curvas || this.linhasDeAltura ? 1 : 0;
    this.chao.geometry = this.palco.morros.g;
    this.chao.rotation.x = 0;
    this.chao.castShadow = true;
    this.chao.renderOrder = -2000;
    this.chao.material = m;
  }
  /** Mostra as linhas de altura enquanto se pinta o relevo. */
  linhasDeAltura = false;
  /** Mostra o relevo em andamento, sem remontar o resto. */
  riscar(r: Relevo | null) {
    this.riscando = r;
    if (r) {
      this.terreno(false);
      this.sombraVelha = true;
    }
    this.desenhar();
  }
  mostrarAlturas(v: boolean) {
    if (v === this.linhasDeAltura) return;
    this.linhasDeAltura = v;
    curvas.uCurvas.value = v || this.p.curvas ? 1 : 0;
    this.desenhar();
  }
  /** Faixa de alturas do terreno e dos pisos térreos. */
  get faixa() {
    const an = this.terreo(),
      c = campo(an),
      ys = obras(an)?.casas.map((q) => q.y) ?? [];
    return { min: Math.min(c?.min ?? 0, ...ys), max: Math.max(c?.max ?? 0, ...ys) };
  }
  /** Altura do chão sob o cursor: terreno, piso ou ponte. */
  solo(x: number, y: number) {
    if (!this.v.isolar) return 0;
    const an = this.v.andar ? this.p.andares[this.v.andar] : this.terreo(),
      h = nivelEm(an, x, y),
      ponte = pontoNaPonte(this.p.caminhos, an, x, y),
      o = this.v.andar ? obras(an) : null;
    if (ponte !== undefined)
      return this.v.andar && ambienteEm(an, x, y) === undefined ? ponte : Math.max(h, ponte);
    if (o && !ocupado(o, x, y)) return o.casas[casaPerto(o, x, y)]?.y ?? 0;
    return h;
  }
  /** Há uma ponte que chega ao andar `i` ou passa por ele? */
  temPonte(i: number) {
    return !!this.p.caminhos?.some((c) => {
      if (!ehPonte(c)) return false;
      const [a, b] = andaresDaPonte(c, this.p.andares);
      return Math.min(a, b) <= i && i <= Math.max(a, b);
    });
  }
  /** `quais` recebe o andar mais baixo e o mais alto que a ponte liga. */
  private pontes(
    luz: number,
    f: (m: THREE.Mesh, k: string) => void,
    quais: (a: number, b: number) => boolean = () => true,
    afasta = 0,
  ) {
    const B: Baldes = new Map(),
      real = estiloDe(this.p) === 'realista';
    for (const c of this.p.caminhos ?? [])
      if (ehPonte(c)) {
        const [a, b] = andaresDaPonte(c, this.p.andares);
        if (quais(Math.min(a, b), Math.max(a, b)))
          montarPonte(c, (m) => pega(B, daPonte(m, c)), real, luz, this.p.andares[0], afasta);
      }
    return [B, f] as const;
  }
  /** Ponto mais alto do que está na tela, e do prédio de verdade, com telhado. */
  private topo = 0;
  private topoReal = 0;
  private montar(v: Vista, sombraOcultos: boolean, sol = this.p.sol) {
    const t0 = performance.now(),
      p = this.p;
    this.luzAtual = sol;
    this.umAndar = v.isolar;
    const vidros = (i: number) => {
      if (sol.periodo === 'dia' || !sol.forca) return undefined;
      const an = p.andares[i],
        fs = fontes(an, this.sem),
        bs = barreiras(an, undefined, this.sem);
      return (t: Parameters<typeof acesa>[0]) => acesa(t, fs, bs);
    };
    this.limpar(this.conteudo);
    const total = p.andares.length;
    const por = (B: Baldes, f: (m: THREE.Mesh, k: string) => void) => {
      for (const [k, b] of B) if (b.i.length) poe(k, b.geo(), f);
    };
    const poe = (
        k: string,
        g: THREE.BufferGeometry,
        f: (m: THREE.Mesh, k: string) => void,
        fica = false,
      ) => {
        const m = new THREE.Mesh(g);
        m.name = k;
        m.userData.fica = fica;
        f(m, k);
        if (k === 'obj:copa') this.vidraca(m, k);
        this.conteudo.add(m);
        if (!g.boundingBox) g.computeBoundingBox();
        const y = m.geometry.boundingBox!.max.y;
        if (m.castShadow) this.topoReal = Math.max(this.topoReal, y);
        if (m.material !== this.invisivel) this.topo = Math.max(this.topo, y + m.position.y);
      },
      estrutura = daEstrutura(p),
      objetos = dosObjetos(p),
      rumo = v.inclinada && (v.isolar || v.interior) ? [this.az, ...(v.atual ?? [])].join() : null;
    /** Um andar do estoque. As paredes dependem do lado de onde se olha e dos cômodos em jogo, e as janelas acesas, das luzes. */
    const andar = (i: number, o: Opcoes, f: (m: THREE.Mesh, k: string) => void, tudo = false) => {
      const nome = [
          i,
          o.luz,
          o.telhado,
          !!o.laje,
          o.corte,
          tudo ? '' : [v.inclinada, v.isolar],
        ].join(),
        acende = o.acesa ? [...objetos, sol.forca, ...this.sem] : [],
        E = this.palco.estoque,
        faz = tudo ? [...estrutura] : [...estrutura, rumo, ...acende];
      for (const [k, g] of E.pegar('estrutura ' + nome, p, faz, () => montarEstrutura(p, i, o)))
        poe(k, g, f, true);
      const some = o.sem ? [...o.sem] : [];
      for (const [k, g] of E.pegar('objetos ' + nome, p, [...objetos, ...some], () =>
        montarObjetos(p, i, o),
      ))
        poe(k, g, f, true);
    };
    this.topo = this.topoReal = 0;
    const cheio = () => Infinity,
      sem = this.sem,
      some = (m: THREE.Mesh, k: string) => {
        m.material = this.invisivel;
        m.castShadow = !k.startsWith('vidro');
      },
      projeta = (ate: number) => {
        por(...this.pontes(1, some, (a) => a < ate));
        for (let i = 0; i < ate; i++) {
          const o = { alturaParede: cheio, luz: 1, telhado: true, corte: Infinity };
          andar(i, o, some, true);
          this.importadas(i, o, some);
        }
      };
    if (v.interior && !v.isolar) {
      const ult = Math.min(v.ate ?? total - 1, total - 1);
      for (let i = 0; i <= ult; i++) {
        const dy = i * (v.afasta ?? 0),
          corta = v.inclinada || i < ult,
          f = (m: THREE.Mesh, k: string) => {
            m.material = material(k);
            m.position.y = dy;
          },
          o = {
            alturaParede: v.inclinada || i === ult ? this.altura(v) : cheio,
            luz: 1,
            telhado: false,
            laje: true,
            corte: corta ? Infinity : CORTE,
            acesa: vidros(i),
          };
        andar(i, o, f);
        this.importadas(i, o, f);
        for (const m of [
          new THREE.Mesh(rodape(p, i), this.sombraPe),
          this.sombrasObjetos(p.andares[i], base(p, i)),
        ]) {
          m.position.y = dy;
          this.conteudo.add(m);
        }
      }
      por(
        ...this.pontes(
          1,
          (m, k) => {
            m.material = material(k);
          },
          (_, b) => b <= ult,
          v.afasta ?? 0,
        ),
      );
      if (v.escadas) this.raioX(ult, v.afasta ?? 0);
      projeta(ult + 1);
    } else if (!v.isolar)
      for (let i = -1; i < total; i++) {
        const f = (m: THREE.Mesh, k: string) => {
          m.material = material(k);
          m.castShadow = !k.startsWith('vidro');
          m.receiveShadow = true;
        };
        if (i < 0) {
          por(...this.pontes(1, f));
          continue;
        }
        const o = { alturaParede: cheio, luz: 1, telhado: true, corte: Infinity, acesa: vidros(i) };
        andar(i, o, f, !o.acesa);
        this.importadas(i, o, f);
      }
    else {
      const pinta = (m: THREE.Mesh, k: string) => {
        m.material = material(k);
      };
      por(...this.pontes(1, pinta, (a, b) => a <= v.andar && v.andar <= b));
      por(...this.pontes(0.5, pinta, (_, b) => b < v.andar));
      for (let i = 0; i < v.andar; i++) {
        const o = {
          alturaParede: cheio,
          luz: 0.5,
          telhado: true,
          corte: Infinity,
          acesa: vidros(i),
        };
        andar(i, o, pinta, !o.acesa);
        this.importadas(i, o, pinta);
      }
      const semVer = v.ocultos?.length ? new Set([...sem, ...v.ocultos]) : sem;
      const aqui = {
        alturaParede: this.altura(v),
        luz: 1,
        telhado: false,
        corte: v.inclinada ? Infinity : CORTE,
        sem: semVer,
        acesa: vidros(v.andar),
      };
      andar(v.andar, aqui, pinta);
      this.importadas(v.andar, aqui, pinta);
      this.conteudo.add(
        new THREE.Mesh(rodape(p, v.andar), this.sombraPe),
        this.sombrasObjetos(p.andares[v.andar], base(p, v.andar), semVer),
      );
      // o que faz sombra no terreno é o prédio de verdade, inteiro, mesmo o que não aparece
      const ate = sombraOcultos ? total : v.andar + 1;
      projeta(ate);
    }
    this.riscando = null;
    this.soUm = v.isolar;
    this.corta = v.isolar || !!v.interior;
    this.visiveis = v.isolar ? v.andar + 1 : v.interior ? (v.ate ?? total) + 1 : total;
    this.caminhos(v.isolar && v.andar > 0);
    this.terreno(v.isolar && v.andar > 0);
    this.ambientar(v.isolar && v.andar > 0);
    this.iluminar();
    this.refazLuz = () =>
      this.fazLuz(
        v.isolar
          ? [{ an: p.andares[v.andar], y: base(p, v.andar) }]
          : p.andares
              .slice(0, v.interior ? (v.ate ?? total) + 1 : total)
              .map((an, i) => ({ an, y: base(p, i) + (v.interior ? i * (v.afasta ?? 0) : 0) })),
        sem,
      );
    const daLuz: unknown[] = [...objetos, sol, ...sem, this.tochas].concat(
      Object.entries({ ...v, atual: 0, ocultos: 0 }).flat(),
    );
    if (!iguais(daLuz, this.luzDe)) this.refazLuz();
    this.luzDe = daLuz;
    this.sombraVelha = true;
    this.tempoMontagem = performance.now() - t0;
  }
  // ---- ar livre: vida, clima e onde o mapa fica
  get vivo() {
    return this.vida.vivo || this.lugar.vivo;
  }
  /** Espalha pássaros, nuvens e o resto em volta do prédio, e põe a ilha ou o fundo do mar embaixo dele. A ilha cresce com a construção. */
  private ambientar(escuro: boolean) {
    const p = this.p,
      noite = this.luzAtual.periodo === 'noite',
      tarde = this.luzAtual.periodo === 'tarde',
      mar = p.onde === 'mar',
      ceu = p.onde === 'ceu';
    this.corAr.set(noite ? '#5a6a94' : tarde ? '#ffd0a4' : '#ffffff');
    if (mar) this.corAr.multiply(new THREE.Color('#8fd4dd'));
    if (escuro) this.corAr.multiplyScalar(0.5);
    this.cena.background = ceu
      ? new THREE.Color(noite ? '#0b1226' : tarde ? '#a98a7c' : '#6f9fca').multiplyScalar(
          escuro ? 0.5 : 1,
        )
      : null;
    this.vida.u.uCorta.value = +this.corta;
    if (!p.vida && !p.onde) {
      if (this.feitoAr.length) {
        this.vida.montar(undefined, { lado: 1, em: () => 0, agua: () => false, mata: () => 0 });
        this.lugar.montar(undefined, 1, () => 0);
        this.feitoAr = [];
        this.feitoLugar = [];
      }
      this.ilha.w = 0;
      return;
    }
    let l = junta(comJardim(limites(p.andares), p.andares), areaRelevo(p.andares[0]));
    for (const c of p.caminhos ?? [])
      if (ehPonte(c))
        for (const q of c.pontos) l = junta(l, { x: q.x - 1, y: q.y - 1, w: 2, h: 2 });
    l ??= { x: 0, y: 0, w: 8, h: 8 };
    const lado = Math.max(30, Math.ceil(((Math.max(l.w, l.h) * Q + 7) * 1.42) / 6) * 6),
      cx = (l.x + l.w / 2) * Q,
      cz = (l.y + l.h / 2) * Q,
      L = Math.max(80, lado * 1.25),
      an = p.andares[0],
      cp = campo(an),
      solo = (x: number, z: number) => (cp ? alturaRelevo(an, x / Q, z / Q) : 0);
    this.ilha.set(cx, cz, lado, ceu ? 1 : mar ? 2 : 0);
    this.canto.set(cx - L / 2, 0, cz - L / 2);
    const some = !this.corta;
    for (const m of this.vida.grupo.children)
      if (/passaros|nuvens|raios|clarao/.test(m.name)) m.visible = some;
    const doLugar = [p.onde, lado, cx, cz, cp];
    if (doLugar.some((v, i) => v !== this.feitoLugar[i])) {
      this.feitoLugar = doLugar;
      this.uLado.value = lado;
      this.lugar.grupo.position.set(cx - lado / 2, 0, cz - lado / 2);
      this.lugar.montar(p.onde, lado, (x, y) => solo(x + cx - lado / 2, y + cz - lado / 2), {
        um: lado / 1200,
        semCaixa: true,
      });
    }
    if (this.corta && (p.vida?.neve || p.vida?.folhas)) {
      this.mantos.mapear(
        p,
        p.andares.slice(0, this.visiveis),
        p.andares.slice(this.soUm ? this.visiveis - 1 : 0, this.visiveis),
      );
      this.vida.u.uTeto.value = this.mantos.teto;
      this.vida.u.uTetoA.value = this.mantos.areaDoTeto;
    }
    const doAr = [p.vida, p.onde, p.andares, p.caminhos, this.corta, this.topoReal];
    if (doAr.length === this.feitoAr.length && doAr.every((v, i) => v === this.feitoAr[i])) return;
    this.feitoAr = doAr;
    this.vida.grupo.position.copy(this.canto);
    const X = this.canto.x,
      Z = this.canto.z,
      casa = (x: number, z: number) =>
        p.andares.some((a) => ambienteEm(a, x / Q, z / Q) !== undefined),
      fora = (x: number, z: number) =>
        foraDaIlha(p.onde, lado, x - cx + lado / 2, z - cz + lado / 2);
    const lagos = (p.caminhos ?? [])
        .filter((c) => c.mat === 'agua')
        .map((c) => beiras(c).map((q) => ({ x: q.x * Q, y: q.y * Q })))
        .filter((b) => b.length > 2),
      noLago = (x: number, z: number) =>
        lagos.some((b) => {
          let d = false;
          for (let i = 0, j = b.length - 1; i < b.length; j = i++)
            if (
              b[i].y > z !== b[j].y > z &&
              x < ((b[j].x - b[i].x) * (z - b[i].y)) / (b[j].y - b[i].y) + b[i].x
            )
              d = !d;
          return d;
        });
    // vagalumes ficam perto das plantas; sem nenhuma, em todo o terreno
    const N = Math.ceil(L),
      verde = new Uint8Array(N * N);
    let plantas = 0;
    for (const o of an.objetos)
      if (ehPlanta(o)) {
        plantas++;
        const u = o.x * Q - X,
          v = o.y * Q - Z;
        for (let j = Math.floor(v - 4); j <= v + 4; j++)
          for (let i = Math.floor(u - 4); i <= u + 4; i++)
            if (i >= 0 && j >= 0 && i < N && j < N && Math.hypot(i + 0.5 - u, j + 0.5 - v) < 4)
              verde[j * N + i] = 1;
      }
    this.vida.montar(p.vida, {
      lado: L,
      fundo: mar,
      alto: this.topoReal,
      em: (x, y) => (mar && !this.corta && casa(x + X, y + Z) ? this.topoReal : solo(x + X, y + Z)),
      agua: (x, y) =>
        mar ? !(this.corta && casa(x + X, y + Z)) : noLago(x + X, y + Z) && !fora(x + X, y + Z),
      mata: (x, y) =>
        (plantas && !verde[Math.floor(y) * N + Math.floor(x)]) ||
        fora(x + X, y + Z) ||
        casa(x + X, y + Z)
          ? 0
          : 1,
      ...(mar
        ? {}
        : {
            aguas: lagos.map((b): [number, number, number, number] => {
              const xs = b.map((q) => q.x),
                ys = b.map((q) => q.y),
                x = Math.min(...xs),
                y = Math.min(...ys);
              return [x - X, y - Z, Math.max(...xs) - x, Math.max(...ys) - y];
            }),
          }),
    });
    for (const m of this.vida.grupo.children)
      if (/passaros|nuvens|raios|clarao/.test(m.name)) m.visible = some;
  }
  /** Põe a vida no lugar para um quadro que mostra `alto` metros de cena em `h` pixels. */
  private olhar(c: THREE.Vector3, alto: number, w: number, h: number, esc = 1, foto = false) {
    if (!this.p.vida && !this.p.onde) return;
    const s = this.luzAtual,
      az = (s.azimute * Math.PI) / 180,
      t = Math.tan(Math.max(0.45, (s.elevacao * Math.PI) / 180));
    this.vida.olhar(
      {
        x: c.x - this.canto.x,
        y: c.y,
        z: c.z - this.canto.z,
        dist: alto / 0.573,
        mpx: (alto / h) * esc,
        vista: [w / esc, h / esc],
        foto,
      },
      s.periodo === 'noite' ? 1 : s.periodo === 'tarde' ? 0.35 : 0,
      this.corAr,
      [-Math.sin(az) / t, Math.cos(az) / t],
    );
  }
  /** Só pinta onde a escada está tapada: o que está na frente dela continua como está. */
  private matRaioX = new THREE.MeshBasicMaterial({
    color: 0xffd98a,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    depthFunc: THREE.GreaterDepth,
    side: THREE.DoubleSide,
  });
  private matLigacao = new THREE.LineDashedMaterial({
    color: 0xffd98a,
    transparent: true,
    opacity: 0.85,
    depthTest: false,
    dashSize: 0.22,
    gapSize: 0.16,
  });
  private raioX(ult: number, afasta: number) {
    const P: number[] = [],
      R: number[] = [];
    for (let i = 0; i <= ult; i++) {
      const an = this.p.andares[i],
        y = base(this.p, i) + 0.03 + i * afasta;
      for (const e of an.escadas) {
        const l = lance(e, an);
        for (const d of l.degraus)
          for (let j = 1; j < d.pol.length - 1; j++)
            for (const q of [d.pol[0], d.pol[j], d.pol[j + 1]]) P.push(q.x * Q, y + d.ate, q.y * Q);
        // com os andares separados, liga o topo da escada à abertura de cima
        if (l.chega && i < ult && afasta > 0)
          for (const q of l.degraus.at(-1)?.pol ?? [])
            R.push(q.x * Q, y + l.topo, q.y * Q, q.x * Q, y + l.topo + afasta, q.y * Q);
      }
    }
    const G = (v: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      return g;
    };
    if (P.length) {
      const m = new THREE.Mesh(G(P), this.matRaioX);
      m.name = 'raio-x';
      m.renderOrder = 5;
      this.conteudo.add(m);
    }
    if (R.length) {
      const m = new THREE.LineSegments(G(R), this.matLigacao);
      m.computeLineDistances();
      m.name = 'ligação';
      m.renderOrder = 6;
      this.conteudo.add(m);
    }
  }
  /** Altura do telhado em um ponto, em quadrados. */
  superficieEm(x: number, y: number) {
    return alturaNoTelhado(this.p, x, y);
  }
  /** Ponto do prédio sob o cursor, na vista de fora. `telha` diz se é telhado. */
  toque(px: number, py: number): { p: THREE.Vector3; telha: boolean } | null {
    const b = this.tela.getBoundingClientRect(),
      ray = new THREE.Raycaster();
    this.cam.updateMatrixWorld();
    ray.setFromCamera(
      new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2),
      this.cam,
    );
    const h = ray.intersectObjects(
      this.conteudo.children.filter(
        (m) =>
          /^(telhado|parede|obj:liso)/.test(m.name) &&
          (m as THREE.Mesh).material !== this.invisivel,
      ),
      false,
    )[0];
    return h ? { p: h.point, telha: h.object.name.startsWith('telhado') } : null;
  }
  /** Cômodo sob o cursor pelo que se vê: a parede, o telhado ou, com `piso`, também o chão dele. Na vista de um andar, só vale a parede que está na frente do piso. */
  comodoEm(px: number, py: number): { andar: number; amb: string } | null {
    const b = this.tela.getBoundingClientRect(),
      ray = new THREE.Raycaster();
    this.cam.updateMatrixWorld();
    ray.setFromCamera(
      new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2),
      this.cam,
    );
    const um = this.v.isolar,
      h = ray.intersectObjects(
        this.conteudo.children.filter(
          (m) =>
            (um ? /^parede/ : /^(telhado|parede|piso)/).test(m.name) &&
            (m as THREE.Mesh).material !== this.invisivel,
        ),
        false,
      )[0];
    if (!h?.face) return null;
    const { x: nx, y: ny, z: nz } = h.face.normal,
      x = h.point.x / Q,
      y = h.point.z / Q,
      deite = Math.abs(ny) < 0.5,
      l = Math.hypot(nx, nz) || 1;
    // a face de uma parede é do cômodo do lado dela; por fora, é do que está atrás
    const lugares = deite
      ? [0.35, -0.35].map((d) => [x + (nx / l) * d, y + (nz / l) * d])
      : [
          [0, 0],
          [0.6, 0],
          [-0.6, 0],
          [0, 0.6],
          [0, -0.6],
          [0.6, 0.6],
          [-0.6, -0.6],
          [0.6, -0.6],
          [-0.6, 0.6],
        ].map(([a, c]) => [x + a, y + c]);
    for (let i = um ? this.v.andar : this.p.andares.length - 1; i >= (um ? this.v.andar : 0); i--) {
      const an = this.p.andares[i],
        y0 = base(this.p, i) + (this.v.interior ? i * (this.v.afasta ?? 0) : 0);
      for (const [u, v] of lugares) {
        const amb = ambienteEm(an, u, v);
        if (amb !== undefined && h.point.y >= y0 + nivelEm(an, u, v) + (um ? 0.05 : -0.3))
          return { andar: i, amb };
      }
    }
    return null;
  }
  private bordas = new WeakMap<object, Map<string, [Ponto, Ponto][]>>();
  /** Contorno de um cômodo do andar. */
  private borda(an: Andar, amb: string): [Ponto, Ponto][] {
    let m = this.bordas.get(an.celulas);
    if (!m) this.bordas.set(an.celulas, (m = new Map()));
    let r = m.get(amb);
    if (!r) {
      r = [];
      for (const k in an.celulas) {
        if (an.celulas[k] !== amb) continue;
        const [x, y] = lerChave(k),
          a = { x, y },
          b = { x: x + 1, y },
          c = { x: x + 1, y: y + 1 },
          d = { x, y: y + 1 };
        for (const [dx, dy, p, q] of [
          [0, -1, a, b],
          [1, 0, b, c],
          [0, 1, c, d],
          [-1, 0, d, a],
        ] as [number, number, Ponto, Ponto][])
          if (an.celulas[`${x + dx},${y + dy}`] !== amb) r.push([p, q]);
      }
      m.set(amb, r);
    }
    return [
      ...r,
      ...an.formas
        .filter((f) => f.amb === amb)
        .flatMap((f) =>
          f.pontos.flatMap((p, i): [Ponto, Ponto][] => {
            const q = f.pontos[(i + 1) % f.pontos.length],
              n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 0.25)),
              e = (k: number) => ({
                x: p.x + ((q.x - p.x) * k) / n,
                y: p.y + ((q.y - p.y) * k) / n,
              });
            return Array.from({ length: n }, (_, k) => [e(k), e(k + 1)]);
          }),
        ),
    ];
  }
  private chaos = new Map<string, THREE.MeshLambertMaterial>();
  private materialChao(escuro: boolean) {
    const t = this.p.tomTerreno,
      k = this.p.terreno + escuro + (t ?? '');
    let m = this.chaos.get(k);
    if (!m) {
      m = comSolta(
        (t ? (q: THREE.MeshLambertMaterial) => comTinta(q, t) : comLuz)(
          new THREE.MeshLambertMaterial({
            map: material('terreno:' + this.p.terreno).map,
            normalMap: (material('terreno:' + this.p.terreno) as THREE.MeshLambertMaterial)
              .normalMap,
            color: escuro ? 0x8a8a8a : 0xffffff,
          }),
        ),
        this.p.terreno,
      );
      this.chaos.set(k, m);
    }
    return m;
  }
  private iluminar() {
    const s = this.luzAtual,
      L = CORES_SOL[s.periodo];
    this.sol.color.set(L.cor);
    this.sol.intensity = L.sol;
    this.ceu.color.set(L.ceu);
    this.ceu.groundColor.set(L.chao);
    this.ceu.intensity =
      s.periodo === 'dia' ? 1.75 : (s.periodo === 'tarde' ? 0.7 : 0.12) + (s.claridade / 100) * 2;
    const cr = campo(this.p.andares[0]),
      l = junta(
        comJardim(limites(this.p.andares), this.p.andares),
        areaRelevo(this.p.andares[0]),
      ) ?? { x: 0, y: 0, w: 8, h: 8 },
      H = Math.max(
        this.topoReal,
        cr?.max ?? 0,
        ...this.p.andares.flatMap((a, i) =>
          a.objetos
            .filter((o) => def(o)?.grupo === 'jardim')
            .map((o) => base(this.p, i) + this.apoio(a, o) + def(o).alt * o.escala),
        ),
      ),
      c = new THREE.Vector3((l.x + l.w / 2) * Q, H / 2, (l.y + l.h / 2) * Q),
      r = Math.hypot(l.w * Q, l.h * Q, H - (cr?.min ?? 0)) / 2 + 2 - (cr?.min ?? 0),
      el = (s.elevacao * Math.PI) / 180,
      az = (s.azimute * Math.PI) / 180;
    if (this.p.onde === 'mar') {
      this.sol.color.lerp(new THREE.Color('#5fc3d0'), 0.55);
      this.sol.intensity *= 0.72;
      this.ceu.color.lerp(new THREE.Color('#3f9fb2'), 0.65);
      this.ceu.groundColor.lerp(new THREE.Color('#0f4650'), 0.6);
    }
    const ch = Math.max(this.p.efeitos?.chuva ?? 0, (this.p.vida?.trovoes ?? 0) * 0.6);
    if (ch) {
      const f = Math.min(1, 0.35 + ch * 0.65);
      this.sol.intensity *= 1 - 0.72 * f;
      this.sol.color.lerp(new THREE.Color(0xb9c6d6), f * 0.6);
      this.ceu.color.lerp(new THREE.Color(0xb4c2d2), f * 0.6);
      this.ceu.intensity *= 1 - 0.12 * f;
    } // nublado
    // azimute: de onde vem o sol, em graus a partir do norte, no sentido horário
    this.sol.position.set(
      c.x + Math.sin(az) * Math.cos(el) * r * 3,
      c.y + Math.sin(el) * r * 3,
      c.z - Math.cos(az) * Math.cos(el) * r * 3,
    );
    this.sol.target.position.copy(c);
    this.sol.target.updateMatrixWorld();
    this.sol.castShadow = s.ligado;
    const k = this.sol.shadow.camera;
    k.left = k.bottom = -r;
    k.right = k.top = r;
    k.near = 0.1;
    k.far = r * 3 + 200 / Math.max(0.2, Math.sin(el));
    k.updateProjectionMatrix();
  }

  // ---- câmera
  /** Atualiza a câmera sem esperar o próximo desenho. */
  posicionarJa() {
    this.posicionar();
  }
  private posicionar() {
    const w = this.tela.clientWidth || 1,
      h = this.tela.clientHeight || 1,
      a = w / h,
      z = this.zoom / 2,
      t = this.v.inclinada ? this.inc : 0,
      az = this.az,
      y = this.v.isolar ? base(this.p, this.v.andar) : 0;
    this.alvo.y = y;
    const c = this.cam;
    c.left = -z * a;
    c.right = z * a;
    c.top = z;
    c.bottom = -z;
    c.near = 0.1;
    c.far = 1200;
    c.position.set(
      this.alvo.x + 500 * Math.sin(t) * Math.sin(az),
      y + 500 * Math.cos(t),
      this.alvo.z + 500 * Math.sin(t) * Math.cos(az),
    );
    c.up.set(-Math.sin(az), 0, -Math.cos(az));
    c.lookAt(this.alvo);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  desenhar() {
    this.sujo = true;
    this.palco.pedir();
  }
  /** Desenha esta vista na parte dela da tela. */
  quadro() {
    const b = this.tela.getBoundingClientRect(),
      c = this.palco.canvas.getBoundingClientRect();
    if (!this.p || b.width < 1 || b.height < 1) return;
    this.sujo = false;
    if (this.lado() !== this.quadrante) {
      this.quadrante = this.lado();
      this.montar(this.v, true);
    }
    this.posicionar();
    this.fazGrade();
    this.mantos.chover(
      this.alvo,
      this.zoom *
        Math.max(b.width / b.height, 1 / Math.cos(this.v.inclinada ? this.inc : 0)) *
        1.15,
      this.topo,
      [b.width, b.height],
      1,
      !this.v.inclinada,
      this.corta,
    );
    this.mantos.uGrade.value = +(this.v.isolar && !this.v.andar && this.zoom <= 130);
    const r = [b.left - c.left, c.bottom - b.bottom, b.width, b.height] as const;
    this.r.setViewport(...r);
    this.r.setScissor(...r);
    this.r.setScissorTest(true);
    this.olhar(this.alvo, this.zoom, b.width, b.height);
    this.assume();
    const e = this.p.efeitos;
    if (!temAcabamento(e)) this.r.render(this.cena, this.cam);
    else {
      // as marcas das ferramentas ficam por cima do filtro, com as cores delas
      const pr = this.r.getPixelRatio(),
        [x, y, w, h] = r.map((q) => Math.round(q * pr)),
        resto = [
          this.chao,
          this.conteudo,
          this.mantos.grupo,
          this.vida.grupo,
          this.lugar.grupo,
          this.grade,
          this.extra,
        ],
        fundo = this.cena.background;
      this.previa.visible = false;
      this.r.render(this.cena, this.cam);
      this.previa.visible = true;
      this.palco.acabamento.aplicar(this.r, e!, x, y, w, h, [0, 0], [w, h], pr);
      if (this.previa.children.length) {
        this.r.autoClear = false;
        for (const o of resto) o.visible = false;
        this.cena.background = null;
        this.r.render(this.cena, this.cam);
        this.cena.background = fundo;
        for (const o of resto) o.visible = true;
        this.r.autoClear = true;
      }
    }
    this.r.setScissorTest(false);
  }
  mover(dx: number, dy: number) {
    const k = this.zoom / this.tela.clientHeight,
      az = this.az,
      f = (dy * k) / (this.v.inclinada ? Math.cos(this.inc) : 1),
      l = dx * k;
    this.alvo.x -= l * Math.cos(az) + f * Math.sin(az);
    this.alvo.z -= -l * Math.sin(az) + f * Math.cos(az);
    this.desenhar();
  }
  /** Gira em torno do meio da parte livre da tela; no prédio inteiro, do meio dele, e não do chão atrás. */
  girar(dx: number) {
    const g = this.margens(),
      sx = g.dir / 2,
      sy = (g.base - g.topo) / 2;
    this.mover(sx, sy);
    const d = this.v.isolar || !this.v.inclinada ? 0 : (this.topo / 2) * Math.tan(this.inc),
      a = this.az;
    this.giro -= dx * 0.008;
    this.alvo.x += d * (Math.sin(a) - Math.sin(this.az));
    this.alvo.z += d * (Math.cos(a) - Math.cos(this.az));
    this.mover(-sx, -sy);
  }
  /** Muda o ângulo da vista inclinada, em radianos, sem sair do lugar. */
  inclinar(d: number) {
    const g = this.margens(),
      sx = g.dir / 2,
      sy = (g.base - g.topo) / 2,
      h = this.v.isolar ? 0 : this.topo / 2,
      a = this.inc;
    this.mover(sx, sy);
    this.inc = Math.max(INCL_MIN, Math.min(INCL_MAX, a + d));
    const k = this.v.inclinada ? h * (Math.tan(a) - Math.tan(this.inc)) : 0;
    this.alvo.x += k * Math.sin(this.az);
    this.alvo.z += k * Math.cos(this.az);
    this.mover(-sx, -sy);
  }
  aproximar(f: number, px: number, py: number) {
    const a = this.ponto(px, py);
    this.zoom = Math.max(4, Math.min(300, this.zoom * f));
    this.posicionar();
    const b = this.ponto(px, py);
    if (a && b) {
      this.alvo.x += (a.x - b.x) * Q;
      this.alvo.z += (a.y - b.y) * Q;
    }
    this.desenhar();
  }
  /** Partes da vista cobertas pelos painéis, em pixels. */
  margens = () => ({ topo: 0, base: 0, dir: 0 });
  enquadrar() {
    const l = limites(this.p.andares) ??
        areaRelevo(this.p.andares[0]) ?? { x: 0, y: 0, w: 12, h: 10 },
      g = this.margens(),
      LT = this.tela.clientWidth || 1,
      HT = this.tela.clientHeight || 1,
      lt = Math.max(LT * 0.3, LT - g.dir),
      ht = Math.max(HT * 0.3, HT - g.topo - g.base);
    this.alvo.x = (l.x + l.w / 2) * Q;
    this.alvo.z = (l.y + l.h / 2) * Q;
    const m = this.v.isolar || this.v.interior ? 3 : 6;
    let z = Math.max((l.h + m) * Q, ((l.w + m) * Q * ht) / lt) * (this.v.inclinada ? 1.15 : 1);
    if (this.v.inclinada && !this.v.isolar) {
      const H = this.topo,
        d = (H / 2) * Math.tan(this.inc);
      this.alvo.x -= d * Math.sin(this.az);
      this.alvo.z -= d * Math.cos(this.az);
      z += H * Math.sin(this.inc);
    } else if (this.v.inclinada) {
      const o = obras(this.p.andares[this.v.andar]);
      if (o?.casas.length) {
        const ys = o.casas.map((q) => q.y),
          d = ((Math.min(...ys) + Math.max(...ys)) / 2) * Math.tan(this.inc);
        this.alvo.x -= d * Math.sin(this.az);
        this.alvo.z -= d * Math.cos(this.az);
        z += (Math.max(...ys) - Math.min(...ys)) * Math.sin(this.inc);
      }
    }
    this.zoom = (z * HT) / ht;
    this.mover(-g.dir / 2, (g.topo - g.base) / 2);
    this.desenhar();
  }
  /** Há objetos escondidos porque estão sendo arrastados. */
  get movendo() {
    return this.sem.size > 0;
  }
  /** Esconde objetos enquanto são arrastados. */
  esconder(ids: string[]) {
    if (ids.length === this.sem.size && ids.every((i) => this.sem.has(i))) return;
    this.sem = new Set(ids);
    this.montar(this.v, true);
    this.desenhar();
  }
  /** Miniaturas de todo o catálogo, desenhadas uma vez. */
  static catalogo(tipos: string[]): Record<string, string> {
    const guarda = luz.uLuz.value,
      lado = luz.uLuzLado.value,
      quantos = luz.uLuzN.value;
    luz.uLuz.value = luz.uLuzLado.value = null;
    luz.uLuzN.value = 0;
    luz.uIlhaC.value.w = tempo.uNeva.value = tempo.uNuvS.value.z = 0; // o mapa pertence ao outro renderizador
    const N = 96,
      r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }),
      c = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(),
      s = new THREE.DirectionalLight(0xffffff, 2.2),
      sai: Record<string, string> = {};
    r.setPixelRatio(1);
    r.setSize(N, N);
    s.position.set(2, 5, 4);
    c.add(s, new THREE.HemisphereLight(0xffffff, 0x9a9184, 1.9));
    for (const t of tipos) {
      const g = new THREE.Group();
      for (const [k, b] of montarObjeto({ tipo: t }, 3))
        g.add(new THREE.Mesh(b.geo(), material(k)));
      c.add(g);
      const q = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()),
        R = q.radius * 0.92;
      Object.assign(cam, { left: -R, right: R, top: R, bottom: -R, near: 0.01, far: 50 });
      cam.position.copy(q.center).add(new THREE.Vector3(6, 11, 13));
      cam.lookAt(q.center);
      cam.updateProjectionMatrix();
      r.render(c, cam);
      sai[t] = r.domElement.toDataURL();
      c.remove(g);
      g.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    }
    r.dispose();
    r.forceContextLoss();
    luz.uLuz.value = guarda;
    luz.uLuzLado.value = lado;
    luz.uLuzN.value = quantos;
    return sai;
  }
  /** Meio e topo de um objeto, em pixels da janela. */
  naTela(an: Andar, o: Objeto): { x: number; y: number } {
    const b = this.tela.getBoundingClientRect(),
      h = this.apoio(an, o),
      alto = this.v.inclinada ? Math.min(def(o).alt || an.altura, an.altura) * o.escala : 0,
      ps = [0, alto].flatMap((a) =>
        cantos(o, 0.06).map((c) =>
          new THREE.Vector3(c.x * Q, this.alvo.y + h + a, c.y * Q).project(this.cam),
        ),
      ),
      xs = ps.map((p) => p.x);
    return {
      x: b.left + (((Math.min(...xs) + Math.max(...xs)) / 2 + 1) / 2) * b.width,
      y: b.top + ((1 - Math.max(...ps.map((p) => p.y))) / 2) * b.height,
    };
  }
  /** Ponto da tela -> posição em quadrados, no piso do andar ativo ou `h` metros acima dele. */
  ponto(px: number, py: number, h = 0): Ponto | null {
    const b = this.tela.getBoundingClientRect(),
      ray = new THREE.Raycaster();
    this.cam.updateMatrixWorld();
    ray.setFromCamera(
      new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2),
      this.cam,
    );
    const q = ray.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.alvo.y - h),
      new THREE.Vector3(),
    );
    return q && { x: q.x / Q, y: q.z / Q };
  }
  private fazGrade() {
    if (!this.v.isolar) {
      this.limpar(this.grade);
      this.feita = '';
      return;
    }
    const y = this.alvo.y + 0.05,
      n = Math.min(
        120,
        Math.ceil(
          (((this.zoom * 1.2) /
            (this.v.inclinada ? Math.max(0.4, Math.cos(this.inc) / 0.743) : 1)) *
            Math.max(1, this.tela.clientWidth / this.tela.clientHeight)) /
            Q,
        ),
      ),
      cx = Math.round(this.alvo.x / Q),
      cz = Math.round(this.alvo.z / Q),
      P: number[] = [];
    const an = this.v.andar ? this.p.andares[this.v.andar] : this.terreo(),
      c = campo(this.terreo()),
      k = [n, cx, cz, y, this.zoom > 130].join();
    if (k === this.feita && c === this.feitaCom && an.celulas === this.feitaEm) return;
    this.feitaEm = an.celulas;
    this.feita = k;
    this.feitaCom = c;
    this.limpar(this.grade);
    if (this.zoom > 130) return;
    const o = this.v.andar ? obras(an) : null;
    if (o)
      o.casas.forEach((casa, m) => {
        // nos andares de cima, a grade fica em volta de cada casa, no nível dela
        let x0 = Infinity,
          z0 = Infinity,
          x1 = -Infinity,
          z1 = -Infinity;
        for (const [k, v] of o.de)
          if (v === m) {
            const [a, b] = lerChave(k);
            x0 = Math.min(x0, a - 3);
            z0 = Math.min(z0, b - 3);
            x1 = Math.max(x1, a + 4);
            z1 = Math.max(z1, b + 4);
          }
        const h = (x: number, z: number) =>
            y + 0.03 + (ocupado(o, x, z) ? nivelEm(an, x, z) : casa.y),
          passo = (ax: number, az: number, bx: number, bz: number) =>
            P.push(ax * Q, h(ax, az), az * Q, bx * Q, h(bx, bz), bz * Q);
        for (let x = x0; x <= x1; x++)
          for (let z = z0; z <= z1; z++) {
            if (x < x1) passo(x, z, x + 1, z);
            if (z < z1) passo(x, z, x, z + 1);
          }
      });
    else if (c) {
      const L = junta(
          { x: c.x0 / 2, y: c.y0 / 2, w: (c.w - 1) / 2, h: (c.h - 1) / 2 },
          limites([an]),
        )!,
        X0 = L.x,
        X1 = L.x + L.w,
        Z0 = L.y,
        Z1 = L.y + L.h,
        f0 = y,
        h = (x: number, z: number) => y + nivelEm(an, x, z) + 0.03,
        linha = (
          f: (t: number) => [number, number],
          a: number,
          b: number,
          t0: number,
          t1: number,
        ) => {
          const ts = [a];
          for (let t = Math.max(a, t0); t <= Math.min(b, t1); t += 0.5) ts.push(t);
          ts.push(b);
          for (let i = 1; i < ts.length; i++) {
            const p = f(ts[i - 1]),
              q = f(ts[i]);
            P.push(p[0] * Q, h(...p), p[1] * Q, q[0] * Q, h(...q), q[1] * Q);
          }
        };
      for (let i = -n; i <= n; i++) {
        const x = cx + i,
          z = cz + i;
        x >= X0 && x <= X1
          ? linha((t) => [x, t], cz - n, cz + n, Z0, Z1)
          : P.push(x * Q, f0, (cz - n) * Q, x * Q, f0, (cz + n) * Q);
        z >= Z0 && z <= Z1
          ? linha((t) => [t, z], cx - n, cx + n, X0, X1)
          : P.push((cx - n) * Q, f0, z * Q, (cx + n) * Q, f0, z * Q);
      }
    } else
      for (let i = -n; i <= n; i++) {
        P.push(
          (cx + i) * Q,
          y,
          (cz - n) * Q,
          (cx + i) * Q,
          y,
          (cz + n) * Q,
          (cx - n) * Q,
          y,
          (cz + i) * Q,
          (cx + n) * Q,
          y,
          (cz + i) * Q,
        );
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    this.grade.add(new THREE.LineSegments(g, this.matGrade));
  }
  private feitaEm: unknown = null;
  private feita = '';
  private feitaCom: Campo | null = null;
  private matGrade = comNevoa(
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 }),
  );

  // ---- prévia das ferramentas
  private cores = {
    bom: new THREE.MeshBasicMaterial({
      color: 0xffc247,
      transparent: true,
      opacity: 0.45,
      depthTest: false,
    }),
    mau: new THREE.MeshBasicMaterial({
      color: 0xff5a4a,
      transparent: true,
      opacity: 0.45,
      depthTest: false,
    }),
  };
  private contorno = new THREE.MeshBasicMaterial({
    color: 0xffc247,
    transparent: true,
    opacity: 0.8,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  private linhas = {
    bom: new THREE.LineBasicMaterial({ color: 0xffc247, depthTest: false, transparent: true }),
    quadro: new THREE.LineBasicMaterial({
      color: 0x6fd3ff,
      depthTest: false,
      transparent: true,
      opacity: 0.6,
    }),
  };
  mostrar(q: Previa) {
    this.limpar(this.previa);
    const y = base(this.p, this.v.andar) + 0.08;
    const G = (P: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      return g;
    };
    const ret = (P: number[], x: number, z: number, w: number, h: number) => {
      const t = y + this.solo((x + w / 2) / Q, (z + h / 2) / Q);
      P.push(x, t, z, x, t, z + h, x + w, t, z + h, x, t, z, x + w, t, z + h, x + w, t, z);
    };
    const malha = (P: number[], m: THREE.Material) => {
        const o = new THREE.Mesh(G(P), m);
        o.renderOrder = 10;
        this.previa.add(o);
      },
      traco = (pts: Ponto[], m: THREE.Material, fecha: boolean, h?: number) => {
        const P: number[] = [];
        for (const t of fecha ? [...pts, pts[0]] : pts)
          P.push(t.x * Q, y + (h ?? this.solo(t.x, t.y)), t.y * Q);
        const o = new THREE.Line(G(P), m);
        o.renderOrder = 11;
        this.previa.add(o);
      };
    if (q.marca) {
      const { x, y: h, z } = q.marca,
        P: number[] = [];
      for (let i = 0; i < 24; i++)
        for (const j of [i, i + 1])
          P.push(
            x,
            h + 0.1,
            z,
            x + 0.55 * Math.cos((j * Math.PI) / 12),
            h + 0.1,
            z + 0.55 * Math.sin((j * Math.PI) / 12),
          );
      const T: number[] = [];
      for (let i = 0; i < P.length; i += 12)
        T.push(...P.slice(i, i + 6), ...P.slice(i + 9, i + 12));
      const o = new THREE.Mesh(G(T), (q.ruim ? this.cores.mau : this.cores.bom).clone());
      (o.material as THREE.Material).side = THREE.DoubleSide;
      o.renderOrder = 10;
      this.previa.add(o);
    }
    const cel = q.celulas ?? [];
    if (cel.length) {
      const P: number[] = [];
      for (const [cx, cy] of cel) ret(P, cx * Q, cy * Q, Q, Q);
      malha(P, q.apagar ? this.cores.mau : this.cores.bom);
    }
    if (q.escada) {
      const v = lance(q.escada, this.p.andares[this.v.andar]),
        P: number[] = [];
      for (const d of v.degraus) {
        const h = d.ate - 0.06;
        traco(d.pol, this.linhas.bom, true, h);
        for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(
          d.pol.map((t) => new THREE.Vector2(t.x, t.y)),
          [],
        )) {
          const [a, b, c] = [i, j, k].map((n) => d.pol[n]),
            s = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0 ? [a, b, c] : [a, c, b];
          P.push(...s.flatMap((t) => [t.x * Q, y + h, t.y * Q]));
        }
      }
      if (P.length) malha(P, q.ruim ? this.cores.mau : this.cores.bom);
      const u = v.degraus.at(-1),
        w = v.degraus.at(-2);
      if (u && w) {
        const c = (d: typeof u) => ({
            x: d.pol.reduce((s, p) => s + p.x, 0) / d.pol.length,
            y: d.pol.reduce((s, p) => s + p.y, 0) / d.pol.length,
          }),
          b = c(u),
          a = c(w),
          l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
          dx = ((b.x - a.x) / l) * 0.3,
          dy = ((b.y - a.y) / l) * 0.3;
        traco(
          [{ x: b.x - dx - dy, y: b.y - dy + dx }, b, { x: b.x - dx + dy, y: b.y - dy - dx }],
          this.linhas.bom,
          false,
          u.ate,
        );
      }
    }
    if (q.caminho && ehPonte(q.caminho)) {
      const { s, w, y: alto } = perfil(q.caminho, this.terreo()),
        P: number[] = [],
        ps = [...s.map((k) => [k, -w] as const), ...[...s].reverse().map((k) => [k, w] as const)];
      for (const [k, l] of [...ps, ...ps.slice(0, 1)])
        P.push(k.x - k.dz * l, 0.08 + alto(k.t), k.z + k.dx * l);
      if (P.length) {
        const o = new THREE.Line(G(P), this.linhas.bom);
        o.renderOrder = 11;
        this.previa.add(o);
      }
    } else if (q.caminho) {
      const b = beiras(q.caminho);
      if (b.length > 2) traco(b, this.linhas.bom, true);
    }
    for (const c of q.outras ?? []) {
      const { s, w } = perfil(c, this.terreo()),
        em = (l: number) => s.map((k) => ({ x: (k.x - k.dz * l) / Q, y: (k.z + k.dx * l) / Q }));
      if (s.length) traco([...em(-w), ...em(w).reverse()], this.linhas.quadro, true);
    }
    for (const t of q.tracos ?? []) {
      const [a, b] = t,
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        nx = (-(b.y - a.y) / l) * 0.15,
        ny = ((b.x - a.x) / l) * 0.15,
        c = [
          [a.x + nx, a.y + ny],
          [b.x + nx, b.y + ny],
          [b.x - nx, b.y - ny],
          [a.x - nx, a.y - ny],
        ];
      malha(
        [0, 1, 2, 0, 2, 3].flatMap((i) => [
          c[i][0] * Q,
          y + this.solo((a.x + b.x) / 2, (a.y + b.y) / 2),
          c[i][1] * Q,
        ]),
        this.cores.bom,
      );
    }
    if (q.comodo) {
      const an = this.p.andares[this.v.andar],
        P: number[] = [];
      for (const [a, b] of this.borda(an, q.comodo)) {
        {
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
            x = (a.x + b.x) / 2,
            z = (a.y + b.y) / 2,
            nx = (-(b.y - a.y) / l) * 0.02,
            nz = ((b.x - a.x) / l) * 0.02;
          if (ambienteEm(an, x + nx, z + nz) === ambienteEm(an, x - nx, z - nz))
            continue; /* emenda por dentro do mesmo cômodo */
        }
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
          nx = (-(b.y - a.y) / l) * 0.06,
          ny = ((b.x - a.x) / l) * 0.06,
          h = y + this.solo((a.x + b.x) / 2 + nx * 2, (a.y + b.y) / 2 + ny * 2);
        for (const [p, k] of [
          [a, 1],
          [b, 1],
          [b, -1],
          [a, 1],
          [b, -1],
          [a, -1],
        ] as const)
          P.push((p.x + nx * k) * Q, h, (p.y + ny * k) * Q);
      }
      if (P.length) malha(P, this.contorno);
    }
    if (q.pincel) {
      const { x, y: z, r, fora } = q.pincel;
      for (const [k, m] of [
        [r, this.linhas.bom],
        [fora, this.linhas.quadro],
      ] as const)
        traco(
          Array.from({ length: 72 }, (_, i) => ({
            x: x + k * Math.cos((i * Math.PI) / 36),
            y: z + k * Math.sin((i * Math.PI) / 36),
          })),
          m,
          true,
        );
    }
    for (const f of q.folhas ?? []) traco(f, this.linhas.bom, false);
    if (q.aresta) {
      const [a, b] = q.aresta,
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        nx = (-(b.y - a.y) / l) * 0.22,
        nz = ((b.x - a.x) / l) * 0.22,
        c = [
          [a.x * Q + nx, a.y * Q + nz],
          [b.x * Q + nx, b.y * Q + nz],
          [b.x * Q - nx, b.y * Q - nz],
          [a.x * Q - nx, a.y * Q - nz],
        ];
      malha(
        [0, 1, 2, 0, 2, 3].flatMap((i) => [
          c[i][0],
          y + this.solo((a.x + b.x) / 2, (a.y + b.y) / 2),
          c[i][1],
        ]),
        this.cores.bom,
      );
    }
    const an = this.p.andares[this.v.andar],
      cj = new Set((q.objetos ?? []).map((k) => k.id)),
      cena = { ...an, objetos: [...an.objetos.filter((k) => !cj.has(k.id)), ...(q.objetos ?? [])] };
    for (const o of q.objetos ?? []) {
      const h = this.apoio(cena, o);
      const imp = !!def(o).malhas,
        teto = this.v.inclinada ? an.altura : CORTE;
      for (const [k, g] of imp
        ? this.geoDe(o.tipo)
        : [...montarObjeto(o, teto)].map(([k, b]) => [k, b.geo()] as const)) {
        const m = new THREE.Mesh(g, material(materialPintado(k, o)));
        m.userData.fica = imp;
        m.position.set(o.x * Q, y - 0.06 + h, o.y * Q);
        m.rotation.y = (-o.giro * Math.PI) / 180;
        m.scale.set(o.escala, imp ? this.alturaDe(o, teto) : o.escala, o.escala);
        this.previa.add(m);
      }
    }
    for (const o of q.selecionado ? [q.selecionado] : (q.objetos?.slice(0, 1) ?? []))
      traco(cantos(o, 0.06), this.linhas.bom, true, this.apoio(cena, o)); // o contorno sobe junto com o objeto
    for (const a of q.areas ?? []) {
      traco([...a, a[0]], this.linhas.bom, false);
      const v = a.map((t) => new THREE.Vector2(t.x * Q, t.y * Q));
      malha(
        THREE.ShapeUtils.triangulateShape(v, []).flatMap((t) => {
          const [i, j, k] = t,
            s =
              (v[j].x - v[i].x) * (v[k].y - v[i].y) - (v[j].y - v[i].y) * (v[k].x - v[i].x) < 0
                ? [i, j, k]
                : [i, k, j];
          return s.flatMap((n) => [v[n].x, y + this.solo(v[n].x / Q, v[n].y / Q), v[n].y]);
        }),
        this.cores.bom,
      );
    }
    if (q.contorno?.length) {
      if (q.contorno.length > 1) {
        traco(q.contorno, this.linhas.bom, false);
        if (q.preenche && q.contorno.length > 2) {
          const v = q.contorno.map((t) => new THREE.Vector2(t.x * Q, t.y * Q));
          malha(
            THREE.ShapeUtils.triangulateShape(v, []).flatMap((t) => {
              const [i, j, k] = t,
                s =
                  (v[j].x - v[i].x) * (v[k].y - v[i].y) - (v[j].y - v[i].y) * (v[k].x - v[i].x) < 0
                    ? [i, j, k]
                    : [i, k, j];
              return s.flatMap((n) => [v[n].x, y + this.solo(v[n].x / Q, v[n].y / Q), v[n].y]);
            }),
            this.cores.bom,
          );
        }
      }
      const P: number[] = [];
      for (const t of q.pontos ?? q.contorno) ret(P, t.x * Q - 0.14, t.y * Q - 0.14, 0.28, 0.28);
      malha(P, this.cores.bom);
    }
    const canto = (r: Ret) => [
      { x: r.x, y: r.y },
      { x: r.x + r.w, y: r.y },
      { x: r.x + r.w, y: r.y + r.h },
      { x: r.x, y: r.y + r.h },
    ];
    for (const c of q.quadros ?? [])
      traco(canto(c.ret), c.ativo ? this.linhas.bom : this.linhas.quadro, true);
    if (q.ret) traco(canto(q.ret), this.linhas.bom, true);
    this.desenhar();
  }

  // ---- foto
  /** Desenha a imagem em partes, com uma sobra em volta de cada uma, para os traços do filtro não falharem na emenda. */
  private emPartes(
    g: CanvasRenderingContext2D,
    W: number,
    H: number,
    cam: THREE.OrthographicCamera,
    px: number,
    centro: THREE.Vector3,
    alcance: number,
    cima: boolean,
  ) {
    const e = this.p.efeitos,
      f = temAcabamento(e),
      T = 2048,
      M = f ? 8 : 0,
      esc = Math.max(1, px);
    this.r.setPixelRatio(1);
    this.olhar(centro, cam.top - cam.bottom, W, H, esc, true);
    this.mantos.uGrade.value = 0;
    for (let y = 0; y < H; y += T)
      for (let x = 0; x < W; x += T) {
        const a = Math.min(T, W - x),
          b = Math.min(T, H - y),
          w = a + 2 * M,
          h = b + 2 * M;
        this.r.setSize(w, h, false);
        cam.setViewOffset(W, H, x - M, y - M, w, h);
        cam.updateProjectionMatrix();
        this.mantos.chover(centro, alcance, this.topo, [w, h], Math.max(1, px), cima, this.corta);
        this.vida.u.uVista.value.set(w / esc, h / esc);
        this.assume();
        this.r.render(this.cena, cam);
        if (f) this.palco.acabamento.aplicar(this.r, e!, 0, 0, w, h, [x - M, y - M], [W, H], px);
        g.drawImage(this.palco.canvas, M, M, a, b, x, y, a, b);
      }
  }
  /** Imagem da vista atual, do jeito que está na tela, com `larg` pixels de largura. */
  fotografarVista(larg: number): HTMLCanvasElement {
    const w = this.tela.clientWidth,
      h = this.tela.clientHeight,
      W = larg,
      H = Math.round((larg * h) / w),
      saida = document.createElement('canvas');
    saida.width = W;
    saida.height = H;
    const g = saida.getContext('2d')!,
      pr = this.r.getPixelRatio(),
      tam = this.r.getSize(new THREE.Vector2());
    this.previa.visible = this.grade.visible = false;
    this.posicionar();
    try {
      this.emPartes(
        g,
        W,
        H,
        this.cam,
        W / Math.max(1, w),
        this.alvo,
        this.zoom * Math.max(w / h, 1 / Math.cos(this.v.inclinada ? this.inc : 0)) * 1.15,
        !this.v.inclinada,
      );
    } finally {
      this.cam.clearViewOffset();
      this.previa.visible = this.grade.visible = true;
      this.r.setPixelRatio(pr);
      this.r.setSize(tam.x, tam.y, false);
      this.palco.todos();
    }
    return saida;
  }
  /** `neutra`: luz do dia e nenhuma chama pintada, para mesas virtuais que iluminam sozinhas. */
  /** Foto de cima, sem perspectiva, com exatamente `pxPorQuadrado` pixels por quadrado. */
  fotografar(c: Captura, neutra = false): HTMLCanvasElement {
    const W = c.w * c.pxPorQuadrado,
      H = c.h * c.pxPorQuadrado;
    if (Math.max(W, H) > 16384 || W * H > 2 ** 28)
      throw new Error(
        `A imagem teria ${W} × ${H} px, grande demais para o navegador. Diminua a área ou os pixels por quadrado.`,
      );
    const i = c.andar === 'externo' ? 0 : this.p.andares.findIndex((a) => a.id === c.andar);
    if (i < 0) throw new Error('O andar desta captura não existe mais.');
    const saida = document.createElement('canvas');
    saida.width = W;
    saida.height = H;
    const g = saida.getContext('2d')!,
      pr = this.r.getPixelRatio(),
      tam = this.r.getSize(new THREE.Vector2()),
      cam = new THREE.OrthographicCamera(
        (-c.w * Q) / 2,
        (c.w * Q) / 2,
        (c.h * Q) / 2,
        (-c.h * Q) / 2,
        0.1,
        1200,
      );
    const cx = (c.x + c.w / 2) * Q,
      cz = (c.y + c.h / 2) * Q;
    cam.position.set(cx, 600, cz);
    cam.up.set(0, 0, -1);
    cam.lookAt(cx, 0, cz);
    this.previa.visible = this.grade.visible = false;
    try {
      this.montar({ inclinada: false, isolar: c.andar !== 'externo', andar: i }, c.sombraOcultos, {
        ...this.p.sol,
        periodo: neutra ? 'dia' : (c.periodo ?? this.p.sol.periodo),
        ...(neutra ? { forca: 0 } : {}),
      });
      this.emPartes(
        g,
        W,
        H,
        cam,
        c.pxPorQuadrado / 50,
        new THREE.Vector3(cx, base(this.p, i), cz),
        Math.max(c.w, c.h) * Q,
        true,
      );
    } finally {
      this.previa.visible = this.grade.visible = true;
      this.r.setPixelRatio(pr);
      this.r.setSize(tam.x, tam.y, false);
      this.montar(this.v, true);
      this.palco.todos();
    }
    if (c.grade) {
      g.strokeStyle = 'rgba(0,0,0,.45)';
      g.lineWidth = Math.max(1, Math.round(c.pxPorQuadrado / 70));
      const d = (g.lineWidth % 2) / 2;
      g.beginPath();
      for (let x = 0; x <= c.w; x++) {
        const q = Math.min(x * c.pxPorQuadrado, W - 1) + d;
        g.moveTo(q, 0);
        g.lineTo(q, H);
      }
      for (let y = 0; y <= c.h; y++) {
        const q = Math.min(y * c.pxPorQuadrado, H - 1) + d;
        g.moveTo(0, q);
        g.lineTo(W, q);
      }
      g.stroke();
    }
    return saida;
  }
}
