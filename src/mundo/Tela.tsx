import { ate, comprimento, tracado, type Ponto } from '../regiao/modelo';
import { medidas, naEscala } from './escala';
import { ALTU, LARG, MUDOS, SOLTOS, TEXTO, viagem } from './modelo';
import { Motor } from './motor';
import {
  colocar,
  comecar,
  concluirLinha,
  muda,
  papel,
  sortear,
  tirar,
  usar,
  vista,
  type Ferramenta,
} from './estado';
import {
  arrastar,
  comPonto,
  emTraco,
  maisPerto,
  naLinha,
  ouvir,
  pintar,
  pontoEm,
  type Gesto,
  type Mouse,
} from '../mapa/gestos';
import { acompanhar, Palco } from '../mapa/Palco';

/** Encosta a ponta de um traço na cidade ou na linha mais próxima. */
export function ima(p: Ponto, tipo: string): Ponto {
  const { marcos, linhas } = usar.getState().r;
  if (tipo !== 'rio') {
    const locais = marcos.filter((q) => !TEXTO.includes(q.tipo) && !MUDOS.includes(q.tipo)),
      m = maisPerto(p, locais, 17);
    if (m) return { x: m.x, y: m.y };
  }
  if (tipo !== 'rio' && tipo !== 'estrada') return p;
  const caminhos = linhas
      .filter((l) => l.tipo === tipo)
      .map((l) => vista.motor?.caminho(l) ?? l.pontos),
    v = caminhos.find((c) => ate(p, c) < 9);
  return v ? naLinha(p, v) : p;
}

interface Toque {
  m: Motor;
  s: ReturnType<typeof usar.getState>;
  p: Ponto;
  x: number;
  y: number;
}
function comPincel({ m, s, p }: Toque): Gesto | undefined {
  if (s.op === 'pais' && !s.pais) {
    s.por({ aviso: 'Crie um país antes de pintar.' });
    return;
  }
  const antes = papel.copia();
  return pintar({
    p,
    passo: () => usar.getState().pincel.raio * 0.3,
    carimbar: (q) => {
      const { op, pincel, pais, tinta } = usar.getState();
      return papel.pintar(op, q.x, q.y, pincel.raio, pincel.forca, pais, tinta);
    },
    mudou: () => {
      m.papelMudou(false);
    },
    fim: (area) => {
      usar.getState().pintou(area, antes);
      m.papelMudou();
    },
  });
}
function comBalde({ m, s, p }: Toque): undefined {
  if (!s.pais) {
    s.por({ aviso: 'Crie um país antes de preencher.' });
    return;
  }
  const antes = papel.copia(),
    a = papel.preencher(p.x, p.y, s.pais);
  if (!a) return;
  s.pintou(a, antes);
  m.papelMudou();
}
function comLinha({ s, p }: Toque): undefined {
  const q = ima(p, s.linha),
    u = s.traco.at(-1);
  if (!u || Math.hypot(u.x - q.x, u.y - q.y) > 0.5) s.por({ traco: [...s.traco, q] });
}
function comMarco({ m, s, p, x, y }: Toque): undefined {
  const a = m.achar(x, y),
    q = a?.tipo === 'marco' && s.r.marcos.find((k) => k.id === a.id);
  // uma serra é feita de picos encostados: colocar um não pode escolher o vizinho
  const ocupado = q && !TEXTO.includes(q.tipo) && !MUDOS.includes(q.tipo);
  if (ocupado && !SOLTOS.includes(s.marco)) s.por({ sel: a });
  else colocar(p);
}
function comRegua({ s, p }: Toque): undefined {
  s.por({ traco: [...s.traco, p] });
}
/** Puxa um ponto da linha selecionada. As pontas encostam nas cidades. */
function puxarPonto(id: string, i: number): Gesto {
  return {
    mover: (p) => {
      const l = usar.getState().r.linhas.find((q) => q.id === id);
      if (!l) return;
      const ponta = (i === 0 || i === l.pontos.length - 1) && l.tipo !== 'rio',
        q = ponta ? ima(p, l.tipo) : p;
      muda.linha(id, { pontos: comPonto(l.pontos, i, q) }, `ponto${String(i)}`);
    },
  };
}
function puxarEscala(m: Motor, p: Ponto): Gesto {
  const { r } = usar.getState(),
    { x, y, w } = medidas(r);
  usar.setState({ sel: null });
  return arrastar(p, { x, y }, 4 / m.v.z, { x: LARG - w * 4 - 30, y: ALTU - 26 }, (regua) => {
    muda.mundo({ regua });
  });
}
/** O ponto da linha selecionada que está embaixo do mouse. */
function pontoDaLinha(m: Motor, x: number, y: number) {
  const { r, sel } = usar.getState(),
    l = sel?.tipo === 'linha' && r.linhas.find((q) => q.id === sel.id),
    i = l ? pontoEm(l.pontos, (q) => m.naTela(q), x, y) : -1;
  return l && i >= 0 ? puxarPonto(l.id, i) : undefined;
}
function selecionar(m: Motor, p: Ponto | null, x: number, y: number): Gesto | undefined {
  const { r, por } = usar.getState(),
    ponto = pontoDaLinha(m, x, y);
  if (ponto) return ponto;
  if (p && naEscala(r, p)) return puxarEscala(m, p);
  const a = m.achar(x, y);
  por({ sel: a });
  const q = a?.tipo === 'marco' && r.marcos.find((k) => k.id === a.id);
  if (!q || !p) return;
  return arrastar(p, q, 4 / m.v.z, { x: LARG, y: ALTU }, (d) => {
    muda.marco(q.id, d, 'arrasta');
  });
}
const FERRAMENTAS: Partial<Record<Ferramenta, (t: Toque) => Gesto | undefined>> = {
  pincel: comPincel,
  balde: comBalde,
  linha: comLinha,
  marco: comMarco,
  regua: comRegua,
};
function apertar(m: Motor, p: Ponto | null, x: number, y: number): Gesto | undefined {
  const s = usar.getState(),
    f = FERRAMENTAS[s.f];
  if (f) return p ? f({ m, s, p, x, y }) : undefined;
  if (s.f !== 'apagar') return selecionar(m, p, x, y);
  tirar(m.achar(x, y));
}

/** Seleção, traço em andamento e pincel, por cima do mapa. */
function marcas(m: Motor, mouse: Mouse) {
  const s = usar.getState(),
    regua = s.f === 'regua',
    pontos = emTraco(s.traco, mouse, (p) => (s.f === 'linha' ? ima(p, s.linha) : p));
  const meio = s.linha === 'rota' ? 'mar' : 'terra',
    medida = () => comprimento(regua ? pontos : tracado({ tipo: 'estrada', pontos })),
    rotulo = pontos.length > 1 ? viagem(medida(), s.r, regua ? undefined : meio) : undefined;
  m.extras = {
    selecao: s.sel?.id,
    tracado: pontos.length ? { pontos, regua, rotulo } : null,
    pincel: s.f === 'pincel' && mouse.p ? { p: mouse.p, raio: s.pincel.raio } : null,
  };
  m.pedir();
}
const VISIVEL = ['r', 'sel', 'traco', 'f', 'pincel'] as const;
/** Leva as mudanças do estado para o desenho. */
function seguirEstado(m: Motor, c: HTMLCanvasElement, extras: () => void) {
  let { r } = usar.getState();
  m.mostrar(r);
  m.papelMudou();
  return usar.subscribe((s, a) => {
    if (s.globo !== a.globo) {
      m.verGlobo(s.globo);
      c.style.cursor = s.globo ? 'grab' : 'default';
    }
    if (s.r !== r) m.mostrar((r = s.r));
    if (VISIVEL.some((k) => s[k] !== a[k])) extras();
  });
}
/** Sem WebGL o editor não abre: conta o motivo. */
function criarMotor(gl: HTMLCanvasElement, cima: HTMLCanvasElement) {
  try {
    return new Motor(gl, cima, papel);
  } catch (e) {
    usar.setState({ carregando: '', aviso: e instanceof Error ? e.message : String(e) });
    return null;
  }
}
/** Volta do globo para o mapa plano, no ponto clicado. */
function voltarAoPlano(m: Motor, x: number, y: number) {
  const p = m.tocar(x, y);
  if (!p) return;
  m.verGlobo(false, p);
  usar.setState({ globo: false });
}
function ligar(gl: HTMLCanvasElement, cima: HTMLCanvasElement) {
  const m = criarMotor(gl, cima),
    mouse: Mouse = { p: null, gesto: null };
  if (!m) return () => undefined;
  vista.motor = m;
  Object.assign(window, { motorMundo: m, usarMundo: usar, papel, sortearMundo: sortear });
  const extras = () => {
    marcas(m, mouse);
  };
  const soltaTela = acompanhar(gl, m),
    soltaEstado = seguirEstado(m, gl, extras);
  // deixa a tela de espera aparecer antes do trabalho pesado
  requestAnimationFrame(() =>
    setTimeout(
      () =>
        void comecar().then(() => {
          m.enquadrar();
        }),
    ),
  );
  ouvir(gl, {
    motor: m,
    mouse,
    ocupada: () => !!usar.getState().carregando,
    soCamera: () => usar.getState().globo,
    apertar: (p, x, y) => apertar(m, p, x, y),
    seguir: () => {
      const s = usar.getState();
      if (s.f === 'pincel' || s.traco.length) extras();
    },
    sair: extras,
    estilo: (x, y) => {
      if (usar.getState().f !== 'selecionar') return 'crosshair';
      const p = m.globo ? null : m.tocar(x, y);
      if (p && naEscala(usar.getState().r, p)) return 'move';
      return m.achar(x, y) ? 'pointer' : 'default';
    },
    duplo: (x, y) => {
      if (m.globo) voltarAoPlano(m, x, y);
      else concluirLinha();
    },
  });
  return () => {
    soltaEstado();
    soltaTela();
    m.descartar();
    vista.motor = null;
  };
}
export const Tela = () => <Palco rotulo="Mapa do mundo" ligar={ligar} />;
