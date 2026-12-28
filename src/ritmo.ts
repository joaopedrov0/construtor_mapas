/** Mantém o mapa fluido em placas de vídeo fracas: mede quanto cada quadro demora e, se preciso, desenha com menos pontos enquanto há movimento. Parado, a imagem volta a ficar inteira. */

/** parte da resolução em cada nível */ export const NIVEIS = [1, 0.7, 0.5];
const LENTO = 28,
  SOBRA = 18,
  /** quadros seguidos para piorar e para melhorar */ PIORA = 4,
  MELHORA = 20,
  /** ms sem desenhar para o mapa contar como parado */ PARADO = 220,
  /** intervalo entre as consultas à placa, e o maior atraso aceito nelas */ OLHA = 3,
  ATRASO = 14;

/** Decide o nível a partir do tempo de cada quadro, em ms. */
export class Medidor {
  nivel = 0;
  private ruins = 0;
  private bons = 0;
  anotar(ms: number) {
    const cima = NIVEIS[this.nivel - 1],
      /* quanto o mesmo quadro levaria no nível de cima */ seria = cima
        ? ms * (cima / NIVEIS[this.nivel]) ** 2
        : Infinity;
    this.ruins = ms > LENTO ? this.ruins + 1 : 0;
    this.bons = seria < SOBRA ? this.bons + 1 : 0;
    if (this.ruins >= PIORA) this.mudar(Math.min(NIVEIS.length - 1, this.nivel + 1));
    else if (this.bons >= MELHORA) this.mudar(this.nivel - 1);
  }
  private mudar(n: number) {
    this.nivel = n;
    this.ruins = this.bons = 0;
  }
}

export class Ritmo {
  medidor = new Medidor();
  /** nível escolhido à mão, para os testes */ fixo: number | null = null;
  private ultimo = -Infinity;
  private volta = 0;
  private olho = 0;
  private repouso = false;
  constructor(
    private gl: WebGL2RenderingContext,
    /** pede um quadro inteiro, depois que o movimento acaba */ private pedir: () => void,
  ) {}
  /** Parte da resolução a usar no quadro que vai ser desenhado agora. */
  comecar(): number {
    const agora = performance.now(),
      parado = this.repouso || agora - this.ultimo > PARADO;
    this.repouso = false;
    this.ultimo = agora;
    const e = parado ? 1 : NIVEIS[this.fixo ?? this.medidor.nivel];
    clearTimeout(this.volta);
    if (e < 1)
      this.volta = window.setTimeout(() => {
        this.repouso = true;
        this.pedir();
      }, PARADO);
    return e;
  }
  /** O quadro foi mandado para a placa: espera ela terminar e anota o tempo. */
  terminar() {
    const { gl } = this,
      de = this.ultimo;
    if (this.olho) return;
    const marca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!marca) return;
    gl.flush();
    let antes = performance.now();
    const olhar = () => {
      const agora = performance.now(),
        /* a página estava ocupada com outra coisa: o tempo medido não é da placa */ ocupada =
          agora - antes > ATRASO;
      antes = agora;
      if (!ocupada && gl.getSyncParameter(marca, gl.SYNC_STATUS) !== gl.SIGNALED) {
        this.olho = window.setTimeout(olhar, OLHA);
        return;
      }
      this.olho = 0;
      gl.deleteSync(marca);
      if (!ocupada) this.medidor.anotar(agora - de);
    };
    this.olho = window.setTimeout(olhar, OLHA);
  }
  descartar() {
    clearTimeout(this.volta);
    clearTimeout(this.olho);
  }
}
