/** Guarda pronta a parte do atlas desenhada à pena, com uma sobra em volta: arrastar o mapa só desloca a folha. */
import type { Ponto } from '../modelo';

export interface Caixa {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Vista extends Ponto {
  /** pixels da tela por unidade do papel */ z: number;
  larg: number;
  altu: number;
  /** pontos da imagem por pixel da tela */ k: number;
}
interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
type Pena = (c: CanvasRenderingContext2D, z: number, area: Area) => Caixa[];
/** sobra de cada lado, em parte da tela */ const SOBRA = 0.15,
  /** durante o zoom, a folha pronta é esticada até ele parar por este tempo, em ms */ ESPERA = 110,
  /** desenhar mais rápido que isto, em ms, dispensa esticar */ LEVE = 5;

export class Tinta {
  private folha = document.createElement('canvas');
  private chave: unknown[] = [];
  private de = { x: 0, y: 0, z: 0, k: 0 };
  private caixas: Caixa[] = [];
  private custo = 0;
  private volta = 0;
  private firme = false;
  constructor(private pedir: () => void) {}

  /** Põe a tinta em `c`. `chave`: tudo o que, mudando, obriga a desenhar de novo. */
  passar(c: CanvasRenderingContext2D, v: Vista, chave: unknown[], pena: Pena): Caixa[] {
    if (!this.serve(v, chave)) this.desenhar(v, chave, pena);
    const { de, folha } = this,
      s = (v.z * v.k) / (de.z * de.k),
      [x, y] = this.canto(v);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (s === 1) c.drawImage(folha, Math.round(x), Math.round(y));
    else c.drawImage(folha, x, y, folha.width * s, folha.height * s);
    const dx = x / v.k,
      dy = y / v.k,
      e = v.z / de.z;
    return this.caixas.map((b) => ({
      id: b.id,
      x0: b.x0 * e + dx,
      x1: b.x1 * e + dx,
      y0: b.y0 * e + dy,
      y1: b.y1 * e + dy,
    }));
  }
  descartar() {
    clearTimeout(this.volta);
  }
  /** onde o canto da folha cai na imagem */
  private canto(v: Vista): [number, number] {
    const u = v.z * v.k;
    return [(this.de.x - v.x) * u, (this.de.y - v.y) * u];
  }
  private serve(v: Vista, chave: unknown[]) {
    const { de, folha } = this;
    if (de.k !== v.k || chave.length !== this.chave.length) return false;
    if (chave.some((q, i) => q !== this.chave[i])) return false;
    const [x, y] = this.canto(v).map(Math.round),
      s = v.z / de.z;
    if (x > 0 || y > 0) return false;
    if (x + folha.width * s < v.larg * v.k || y + folha.height * s < v.altu * v.k) return false;
    return v.z === de.z || this.esticar();
  }
  private esticar() {
    if (this.firme || this.custo < LEVE) return false;
    clearTimeout(this.volta);
    this.volta = window.setTimeout(() => {
      this.firme = true;
      this.pedir();
    }, ESPERA);
    return true;
  }
  private desenhar(v: Vista, chave: unknown[], pena: Pena) {
    const antes = performance.now(),
      { folha } = this,
      u = v.z * v.k,
      mx = Math.round(v.larg * v.k * SOBRA),
      my = Math.round(v.altu * v.k * SOBRA),
      w = Math.ceil(v.larg * v.k) + 2 * mx,
      h = Math.ceil(v.altu * v.k) + 2 * my,
      c = folha.getContext('2d');
    if (!c) return;
    clearTimeout(this.volta);
    this.firme = false;
    if (folha.width !== w || folha.height !== h) Object.assign(folha, { width: w, height: h });
    const de = (this.de = { x: v.x - mx / u, y: v.y - my / u, z: v.z, k: v.k });
    this.chave = chave;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(u, 0, 0, u, -de.x * u, -de.y * u);
    this.caixas = pena(c, v.z, { x0: de.x, y0: de.y, x1: de.x + w / u, y1: de.y + h / u });
    this.custo = performance.now() - antes;
  }
}
