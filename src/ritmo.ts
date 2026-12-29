/** Mantém o mapa fluido em placas de vídeo fracas: mede quanto a placa trabalha em cada quadro e, se preciso, desenha com menos pontos enquanto há movimento. Parado, a imagem volta a ficar inteira. */

/** parte da resolução em cada nível */ export const NIVEIS = [1, 0.7, 0.5];
/** Relevo fino dos materiais: desligado enquanto a resolução está menor. */
export const detalhe = { uRelevo: { value: 1 } };
const /** ms de trabalho da placa: acima disto o movimento engasga */ LENTO = 33,
  /** um quadro inteiro assim mostra que a placa dá conta */ FOLGADO = 24,
  /** quadros seguidos para piorar e para melhorar */ PIORA = 10,
  MELHORA = 15,
  /** ms sem desenhar para o mapa contar como parado */ PARADO = 220,
  /** intervalo entre as consultas à placa */ OLHA = 4,
  /** consultas até desistir de uma resposta */ DESISTE = 500,
  /** sem cronômetro na placa: a fila do navegador entra na medida, e o que passa de tanto atraso não vale */ FILA = 12,
  ATRASO = 14;

/** Decide o nível a partir do trabalho da placa em cada quadro, em ms. */
export class Medidor {
  nivel = 0;
  private ruins = 0;
  private bons = 0;
  /** `parte`: com quanto da resolução o quadro foi desenhado. */
  anotar(ms: number, parte = NIVEIS[this.nivel]) {
    if (parte === 1 && this.nivel) {
      // o quadro inteiro, ao parar, é a prova de que não era preciso baixar
      if (ms < FOLGADO) this.mudar(0);
      return;
    }
    if (parte !== NIVEIS[this.nivel]) return;
    this.ruins = ms > LENTO ? this.ruins + 1 : 0;
    this.bons = this.noDeCima(ms) < FOLGADO ? this.bons + 1 : 0;
    if (this.ruins >= PIORA) this.mudar(Math.min(NIVEIS.length - 1, this.nivel + 1));
    else if (this.bons >= MELHORA) this.mudar(this.nivel - 1);
  }
  /** quanto o mesmo quadro levaria no nível de cima */
  private noDeCima(ms: number) {
    return this.nivel ? ms * (NIVEIS[this.nivel - 1] / NIVEIS[this.nivel]) ** 2 : Infinity;
  }
  private mudar(n: number) {
    this.nivel = n;
    this.ruins = this.bons = 0;
  }
}

interface Cronometro {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}
/** Mede um quadro. `null` é uma medida que não vale. */
type Leitura = () => number | null | 'espera';

export class Ritmo {
  medidor = new Medidor();
  /** nível escolhido à mão, para os testes */ fixo: number | null = null;
  private ultimo = -Infinity;
  private parte = 1;
  private volta = 0;
  private olho = 0;
  private repouso = false;
  private relogio: Cronometro | null;
  private consulta: WebGLQuery | null = null;
  constructor(
    private gl: WebGL2RenderingContext,
    /** pede um quadro inteiro, depois que o movimento acaba */ private pedir: () => void,
  ) {
    this.relogio = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Cronometro | null;
  }
  /** Parte da resolução a usar no quadro que vai ser desenhado agora. */
  comecar(): number {
    const agora = performance.now(),
      parado = this.repouso || agora - this.ultimo > PARADO;
    this.repouso = false;
    this.ultimo = agora;
    this.parte = parado ? 1 : NIVEIS[this.fixo ?? this.medidor.nivel];
    detalhe.uRelevo.value = +(this.parte === 1);
    clearTimeout(this.volta);
    if (this.parte < 1)
      this.volta = window.setTimeout(() => {
        this.repouso = true;
        this.pedir();
      }, PARADO);
    this.cronometrar();
    return this.parte;
  }
  /** O quadro foi mandado para a placa: espera a resposta dela e anota. */
  terminar() {
    if (this.olho) return;
    const le = this.relogio ? this.pelaPlaca(this.relogio) : this.pelaFila(),
      { parte } = this;
    if (!le) return;
    let vezes = 0;
    const olhar = () => {
      const ms = le();
      if (ms === 'espera' && ++vezes < DESISTE) {
        this.olho = window.setTimeout(olhar, OLHA);
        return;
      }
      this.olho = 0;
      if (typeof ms === 'number') this.medidor.anotar(ms, parte);
    };
    this.olho = window.setTimeout(olhar, OLHA);
  }
  descartar() {
    clearTimeout(this.volta);
    clearTimeout(this.olho);
  }
  private cronometrar() {
    const { gl, relogio } = this;
    if (!relogio || this.olho) return;
    // um desenho interrompido por erro deixa a contagem aberta
    if (this.consulta) gl.endQuery(relogio.TIME_ELAPSED_EXT);
    this.consulta = gl.createQuery();
    gl.beginQuery(relogio.TIME_ELAPSED_EXT, this.consulta);
  }
  /** Só o trabalho da placa neste quadro. */
  private pelaPlaca(relogio: Cronometro): Leitura | null {
    const { gl, consulta } = this;
    if (!consulta) return null;
    gl.endQuery(relogio.TIME_ELAPSED_EXT);
    this.consulta = null;
    return () => {
      if (!gl.getQueryParameter(consulta, gl.QUERY_RESULT_AVAILABLE)) return 'espera';
      const ns = gl.getQueryParameter(consulta, gl.QUERY_RESULT) as number;
      gl.deleteQuery(consulta);
      return gl.getParameter(relogio.GPU_DISJOINT_EXT) ? null : ns / 1e6;
    };
  }
  /** Navegadores sem cronômetro: do envio até a placa avisar que acabou. */
  private pelaFila(): Leitura | null {
    const { gl, ultimo } = this,
      marca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!marca) return null;
    gl.flush();
    let antes = performance.now();
    return () => {
      const agora = performance.now(),
        /* a página estava ocupada com outra coisa */ ocupada = agora - antes > ATRASO;
      antes = agora;
      if (!ocupada && gl.getSyncParameter(marca, gl.SYNC_STATUS) !== gl.SIGNALED) return 'espera';
      gl.deleteSync(marca);
      return ocupada ? null : Math.max(0, agora - ultimo - FILA);
    };
  }
}
