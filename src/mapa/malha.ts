/** A malha do chão: uma grade unitária, esticada e levantada na placa de vídeo. */
import * as THREE from 'three';

/** pontos de cada lado da grade: um por ponto de altura do mapa */ const PONTOS = 513;

/** Dois triângulos por quadrado, saltando `passo` pontos da grade. */
function quadrados(n: number, passo: number) {
  const lado = (n - 1) / passo,
    ix = new Uint32Array(lado * lado * 6);
  for (let c = 0; c < lado * lado; c++) {
    const o = Math.floor(c / lado) * passo * n + (c % lado) * passo,
      baixo = o + passo * n;
    ix.set([o, baixo, o + passo, o + passo, baixo, baixo + passo], c * 6);
  }
  return new THREE.BufferAttribute(ix, 1);
}
/** abaixo disto, em pixels por quadrado da grade, metade dos pontos basta */ const MIUDO = 3;

export class Malha {
  readonly g = new THREE.BufferGeometry();
  private fina: THREE.BufferAttribute;
  private grossa: THREE.BufferAttribute;
  constructor(private n = PONTOS) {
    const v = new Float32Array(n * n * 3);
    for (let i = 0; i < n * n; i++)
      v.set([(i % n) / (n - 1), 0, Math.floor(i / n) / (n - 1)], i * 3);
    this.fina = quadrados(n, 1);
    this.grossa = quadrados(n, 2);
    this.g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    this.g.setIndex(this.fina);
  }
  /** Escolhe a malha pelo tamanho do chão na tela. Devolve se ela mudou: a sombra precisa sair da mesma malha. */
  ajustar(ladoPx: number): boolean {
    const usa = ladoPx / (this.n - 1) < MIUDO ? this.grossa : this.fina;
    if (this.g.index === usa) return false;
    this.g.setIndex(usa);
    return true;
  }
}
