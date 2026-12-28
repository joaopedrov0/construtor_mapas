/** Aviso para quem abre um editor no celular. O editor só começa a carregar depois da resposta. */
const ACEITO = 'construtor-mapas:celular';

/** Tela pequena e dedo no lugar do mouse. */
const noCelular = () =>
  matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600;

const lembrado = () => {
  try {
    return !!localStorage.getItem(ACEITO);
  } catch {
    return false;
  }
};
const lembrar = () => {
  try {
    localStorage.setItem(ACEITO, '1');
  } catch {
    // sem espaço ou sem permissão: o aviso volta na próxima vez
  }
};

/** Espera a pessoa escolher abrir mesmo assim. Fora do celular, ou se ela já escolheu antes, segue direto. */
export function avisarCelular(): Promise<void> {
  if (!noCelular() || lembrado()) return Promise.resolve();
  const d = document.createElement('dialog');
  d.className = 'celular';
  d.setAttribute('aria-labelledby', 'celular-titulo');
  d.innerHTML = `
    <h1 id="celular-titulo">Pouco testado no celular</h1>
    <p>Esta página foi feita para computador, com mouse e teclado. No celular, alguns controles podem não funcionar bem.</p>
    <button type="button">Abrir mesmo assim</button>
    <a class="botao" href="./index.html">Voltar ao menu</a>`;
  document.body.append(d);
  d.showModal();
  return new Promise((segue) => {
    // o gesto de voltar fecharia o aviso sem resposta
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      location.href = './index.html';
    });
    d.querySelector('button')?.addEventListener('click', () => {
      lembrar();
      d.remove();
      segue();
    });
  });
}
