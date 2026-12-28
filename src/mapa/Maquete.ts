/** A cena 3D dos editores de regiões e de cidades: câmera, ciclo de desenho e fotos. O conteúdo fica em cada editor. */
import * as THREE from 'three';
import type { Ponto } from '../regiao/modelo';
import { POS_F, POS_V } from '../regiao/sombreado';
import { Ritmo } from '../ritmo';
import type { Cenario } from '../vida';
import { Malha } from './malha';

export const FOV = 32;
const RAD = Math.PI / 180,
  ABRE = Math.tan((FOV / 2) * RAD),
  LADRILHO = 1024,
  /** entre quadros, com o mapa se mexendo */ RITMO = 30;
export interface Camera {
  x: number;
  y: number;
  /** até o centro, em unidades do mapa */ dist: number;
  rumo: number;
  /** graus acima do horizonte */ queda: number;
  planta: boolean;
}
export interface ExtrasComuns {
  selecao?: string | null;
  tracado?: { pontos: Ponto[]; rotulo?: string; regua?: boolean } | null;
  pincel?: { p: Ponto; raio: number } | null;
}
/** Onde um nome foi escrito, para ele também ser clicável. */
export interface Caixa {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
type Lente = THREE.PerspectiveCamera | THREE.OrthographicCamera;
/** O que muda com o tamanho dos mapas. */
interface Escala {
  /** distância para enquadrar, em lados do mapa: de cima e inclinada */ enquadra: [number, number];
  /** corte de perto: o menor, e em partes da distância */ perto: [number, number];
  /** de cima: corte de perto e altura mínima da câmera */ planta: [number, number];
  /** menor distância, para um mapa deste lado */ minimo: (lado: number) => number;
  quedaMinima: number;
}
interface Terreno {
  lado: number;
  em: (x: number, y: number) => number;
}
const novaTela = (canvas: HTMLCanvasElement) => {
  const r = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.shadowMap.autoUpdate = false;
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.setClearColor(0, 0);
  return r;
};
/** O acabamento da imagem: recebe a cena pronta e aplica filtro, contorno e fundo. */
const novoAcabamento = () =>
  new THREE.ShaderMaterial({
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
/** Dados do mapa como textura quadrada. */
export function texturaDe(
  d: Uint8Array | Float32Array,
  n: number,
  f: THREE.PixelFormat,
  tp: THREE.TextureDataType,
  l: THREE.MagnificationTextureFilter,
) {
  const x = new THREE.DataTexture(d, n, n, f, tp);
  x.magFilter = x.minFilter = l;
  x.unpackAlignment = 1;
  x.needsUpdate = true;
  return x;
}
/** Foto de um material, que se repete sem emenda. */
export function materialDe(url: string, anis: number, pronta: () => void) {
  const x = new THREE.TextureLoader().load(url, pronta);
  x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = anis;
  return x;
}
/** Primeiro ponto do raio que encosta no chão, entre `a` e `fim`. */
function cruzar(
  alto: (s: number) => number,
  dentro: (s: number) => boolean,
  a: number,
  fim: number,
  folga: number,
) {
  const n = 260;
  let antes = a;
  for (let i = 0; i <= n; i++) {
    const s = a + ((fim - a) * i) / n;
    if (alto(s) <= folga && dentro(s)) return afinar(alto, antes, s);
    antes = s;
  }
  return null;
}
function afinar(alto: (s: number) => number, fora: number, dentro: number) {
  let u = fora,
    v = dentro;
  for (let q = 0; q < 14; q++) {
    const m = (u + v) / 2;
    if (alto(m) > 0) u = m;
    else v = m;
  }
  return v;
}

export abstract class Maquete<E extends ExtrasComuns> {
  readonly r: THREE.WebGLRenderer;
  cena = new THREE.Scene();
  extras = {} as E;
  larg = 1;
  altu = 1;
  /** quadros já desenhados, para os testes */ quadros = 0;
  aoDesenhar: (() => void) | null = null;
  protected persp = new THREE.PerspectiveCamera(FOV, 1, 1, 500);
  protected orto = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500);
  protected alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  /** menor e sem suavização, para placas fracas em movimento */ private leve: THREE.WebGLRenderTarget | null =
    null;
  readonly ritmo: Ritmo;
  protected malha = new Malha();
  protected pos = novoAcabamento();
  protected caixas: Caixa[] = [];
  protected pedido = 0;
  protected antesT = 0;
  protected sombra: [number, number] = [0, 0];
  protected luz = new THREE.Color(1, 1, 1);
  private quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pos);
  private camPos = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(
    tela: HTMLCanvasElement,
    protected cima: HTMLCanvasElement,
    protected chao: Terreno,
    public cam: Camera,
    private escala: Escala,
  ) {
    this.r = novaTela(tela);
    this.quadro.frustumCulled = false;
    this.ritmo = new Ritmo(this.r.getContext() as WebGL2RenderingContext, () => {
      this.pedir();
    });
  }
  // ---- o que cada editor sabe
  abstract vida: Cenario;
  protected abstract pronta(): boolean;
  /** há algo se mexendo */ protected abstract viva(): boolean;
  /** altura do chão, na cena */ protected abstract nivel(x: number, y: number): number;
  /** alturas máxima e mínima do chão, na cena */ protected abstract faixa(): [number, number];
  /** 0 de dia, 1 de noite */ protected abstract noite(): number;
  protected abstract ajustar(e: E, alturaPx: number): void;
  /** `u`: tamanho das letras; devolve onde cada nome ficou */ protected abstract escrever(
    c: CanvasRenderingContext2D,
    k: THREE.Camera,
    w: number,
    h: number,
    u: number,
    e: E,
  ): Caixa[];
  protected abstract engrossar(v: number): void;
  /** altura para onde a câmera olha */ protected mira(x: number, y: number) {
    return this.nivel(x, y);
  }

  descartar() {
    cancelAnimationFrame(this.pedido);
    this.r.dispose();
    this.alvo.dispose();
    this.leve?.dispose();
    this.ritmo.descartar();
    this.malha.g.dispose();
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
  /** Pede um quadro. Com o mapa se mexendo, um puxa o outro. */
  pedir() {
    this.pedido ||= requestAnimationFrame((t) => {
      this.pedido = 0;
      const viva = this.viva();
      if (viva && t - this.antesT < RITMO) {
        this.pedir();
        return;
      }
      if (viva) {
        const { uTempo } = this.vida.u;
        uTempo.value = (uTempo.value as number) + Math.min(0.1, (t - this.antesT) / 1000);
        this.antesT = t;
      }
      this.desenhar();
      if (viva) this.pedir();
    });
  }

  // ---- câmera
  enquadrar() {
    const { cam, escala } = this,
      { lado } = this.chao,
      larga = Math.max(1, 1.25 / (this.larg / this.altu));
    cam.x = lado / 2;
    cam.y = lado / 2 + lado * (cam.planta ? 0.02 : 0.05);
    cam.dist = lado * escala.enquadra[cam.planta ? 0 : 1] * larga;
    this.pedir();
  }
  protected get distancia() {
    const { planta, dist } = this.cam;
    return planta ? Math.max(this.escala.planta[1], this.chao.lado * 2) : dist;
  }
  private lente(a: number): Lente {
    const { cam, escala, orto, persp, distancia } = this;
    if (cam.planta) {
      const m = cam.dist * ABRE;
      Object.assign(orto, { left: -m * a, right: m * a, top: m, bottom: -m });
      return Object.assign(orto, { near: escala.planta[0], far: distancia * 2 });
    }
    const [menor, parte] = escala.perto;
    return Object.assign(persp, {
      aspect: a,
      near: Math.max(menor, distancia * parte),
      far: distancia + this.chao.lado * 3,
    });
  }
  protected camera(w: number, h: number): Lente {
    const { cam: c } = this,
      g = c.rumo * RAD,
      q = (c.planta ? 89.99 : c.queda) * RAD,
      k = this.lente(w / h),
      alvo = new THREE.Vector3(c.x, c.planta ? 0 : this.mira(c.x, c.y), c.y),
      d = new THREE.Vector3(Math.sin(g) * Math.cos(q), Math.sin(q), Math.cos(g) * Math.cos(q));
    if (c.planta) k.up.set(-Math.sin(g), 0, -Math.cos(g));
    else k.up.set(0, 1, 0);
    k.position.copy(alvo).addScaledVector(d, this.distancia);
    k.lookAt(alvo);
    k.updateProjectionMatrix();
    k.updateMatrixWorld();
    return k;
  }
  /** O ponto do mapa embaixo do cursor. */
  tocar(px: number, py: number): Ponto | null {
    const rc = new THREE.Raycaster(),
      { lado } = this.chao;
    rc.setFromCamera(
      new THREE.Vector2((px / this.larg) * 2 - 1, 1 - (py / this.altu) * 2),
      this.camera(this.larg, this.altu),
    );
    const { origin: o, direction: d } = rc.ray,
      [teto, fundo] = this.faixa();
    if (d.y > -1e-4) return null;
    const em = (s: number) => ({ x: o.x + d.x * s, y: o.z + d.z * s }),
      no = (v: number) => v >= 0 && v <= lado;
    const s = cruzar(
      (v) => o.y + d.y * v - this.nivel(em(v).x, em(v).y),
      (v) => no(em(v).x) && no(em(v).y),
      Math.max(0, (o.y - teto) / -d.y),
      (o.y - fundo) / -d.y,
      lado * 1e-6,
    );
    return s === null ? null : em(s);
  }
  /** Onde um ponto do mapa aparece na tela. */
  naTela(
    p: Ponto,
    sobe = 0,
    w = this.larg,
    h = this.altu,
    k: THREE.Camera = this.camera(w, h),
  ): Ponto {
    const v = new THREE.Vector3(p.x, this.nivel(p.x, p.y) + sobe, p.y).project(k);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }
  /** Unidades do mapa em cada pixel, no centro da vista. */
  protected porPixel(h = this.altu) {
    return (2 * this.cam.dist * ABRE) / h;
  }
  mover(dx: number, dy: number) {
    const { cam: c } = this,
      k = this.porPixel(),
      g = c.rumo * RAD,
      u = -dx * k,
      v = (-dy * k) / (c.planta ? 1 : Math.sin(c.queda * RAD)),
      no = (q: number) => Math.max(0, Math.min(this.chao.lado, q));
    c.x = no(c.x + u * Math.cos(g) + v * Math.sin(g));
    c.y = no(c.y - u * Math.sin(g) + v * Math.cos(g));
    this.pedir();
  }
  /** Aproxima sem tirar do lugar o ponto embaixo do cursor. */
  zoom(f: number, px: number, py: number) {
    const a = this.tocar(px, py),
      { lado } = this.chao;
    this.cam.dist = Math.max(this.escala.minimo(lado), Math.min(lado * 4, this.cam.dist * f));
    if (a) {
      const b = this.naTela(a);
      this.mover(px - b.x, py - b.y);
    }
    this.pedir();
  }
  girar(g: number, q = 0) {
    this.cam.rumo = (this.cam.rumo + g) % 360;
    this.cam.queda = Math.max(this.escala.quedaMinima, Math.min(85, this.cam.queda + q));
    this.pedir();
  }

  // ---- quadro
  private pintar(
    k: THREE.Camera,
    alvo: THREE.WebGLRenderTarget,
    saida: THREE.WebGLRenderTarget | null,
    parte: [number, number, number, number],
  ) {
    const { r } = this,
      u = this.pos.uniforms;
    r.setRenderTarget(alvo);
    r.clear();
    r.render(this.cena, k);
    u.uImg.value = alvo.texture;
    (u.uPx.value as THREE.Vector2).set(1 / alvo.width, 1 / alvo.height);
    (u.uParte.value as THREE.Vector4).set(...parte);
    r.setRenderTarget(saida);
    r.render(this.quadro, this.camPos);
  }
  /** Conta aos efeitos de onde estão sendo vistos. */
  private olhar(w: number, h: number, esc = 1, foto = false) {
    const { x, y, dist } = this.cam;
    this.vida.olhar(
      {
        x,
        y: this.mira(x, y),
        z: y,
        dist,
        mpx: this.porPixel(h) * esc,
        vista: [w / esc, h / esc],
        foto,
      },
      this.noite(),
      this.luz,
      this.sombra,
    );
  }
  desenhar() {
    const c = this.cima.getContext('2d');
    if (!c || !this.pronta()) return;
    const k = this.camera(this.larg, this.altu),
      e = this.cima.width / this.larg;
    this.ajustar(this.extras, this.altu);
    this.olhar(this.larg, this.altu);
    this.detalhar(this.porPixel());
    this.pintar(k, this.alvoDe(this.ritmo.comecar()), null, [0, 0, 1, 1]);
    this.ritmo.terminar();
    c.setTransform(e, 0, 0, e, 0, 0);
    c.clearRect(0, 0, this.larg, this.altu);
    this.caixas = this.escrever(c, k, this.larg, this.altu, 1, this.extras);
    this.quadros++;
    this.aoDesenhar?.();
  }
  /** Troca a malha do chão conforme o tamanho dela na tela. */
  private detalhar(porPixel: number) {
    if (this.malha.ajustar(this.chao.lado / porPixel)) this.r.shadowMap.needsUpdate = true;
  }
  private alvoDe(parte: number) {
    if (parte === 1) return this.alvo;
    this.leve ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.leve.setSize(Math.ceil(this.alvo.width * parte), Math.ceil(this.alvo.height * parte));
    return this.leve;
  }
  /** Imagem pronta. `inteiro`: o mapa todo visto de cima, sem margem; senão, a vista da tela. */
  fotografar(w: number, inteiro: boolean, extras: E): HTMLCanvasElement {
    const h = inteiro ? w : Math.round((w * this.altu) / this.larg),
      grossura = inteiro ? w / 1100 : w / this.larg,
      e = { ...extras, pincel: null, selecao: null, tracado: null },
      guarda = { ...this.cam },
      s = document.createElement('canvas'),
      c = s.getContext('2d');
    if (!c) throw new Error('O navegador não conseguiu gerar a imagem.');
    s.width = w;
    s.height = h;
    if (inteiro) {
      const meio = this.chao.lado / 2;
      Object.assign(this.cam, { x: meio, y: meio, rumo: 0, planta: true, dist: meio / ABRE });
    }
    try {
      this.ajustar(e, h);
      this.olhar(w, h, Math.max(1, grossura), true);
      this.detalhar(0);
      this.engrossar(Math.max(1, grossura * 0.8));
      this.ladrilhar(c, w, h, Math.max(1, grossura));
      this.escrever(c, this.camera(w, h), w, h, Math.max(1.001, grossura), e);
    } finally {
      this.cam = guarda;
      this.engrossar(1);
      this.r.setRenderTarget(null);
      this.pedir();
    }
    return s;
  }
  /** Desenha a foto em partes, para caber na memória da placa. */
  private ladrilhar(c: CanvasRenderingContext2D, w: number, h: number, esc: number) {
    const L = LADRILHO,
      k = this.camera(w, h),
      alvo = new THREE.WebGLRenderTarget(L, L, { type: THREE.HalfFloatType, samples: 4 }),
      fora = new THREE.WebGLRenderTarget(L, L),
      dados = new Uint8Array(L * L * 4),
      im = new ImageData(L, L);
    (this.vida.u.uVista.value as THREE.Vector2).set(L / esc, L / esc);
    const parte = (x: number, y: number) => {
      k.setViewOffset(w, h, x, y, L, L);
      this.pintar(k, alvo, fora, [x / w, 1 - (y + L) / h, L / w, L / h]);
      this.r.readRenderTargetPixels(fora, 0, 0, L, L, dados);
      // a placa devolve de baixo para cima
      for (let j = 0; j < L; j++)
        im.data.set(dados.subarray((L - 1 - j) * L * 4, (L - j) * L * 4), j * L * 4);
      c.putImageData(im, x, y);
    };
    try {
      const colunas = Math.ceil(w / L),
        total = colunas * Math.ceil(h / L);
      for (let i = 0; i < total; i++) parte((i % colunas) * L, Math.floor(i / colunas) * L);
    } finally {
      k.clearViewOffset();
      alvo.dispose();
      fora.dispose();
    }
  }
}
