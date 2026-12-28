import { ate, comprimento, escala, tracado, viagem, type Ponto } from './modelo';
import { Motor } from './motor';
import {
  colocar,
  comecar,
  concluirLinha,
  muda,
  terreno,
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

/** Encosta a ponta de um traço no lugar ou na linha mais próxima. */
export function ima(p: Ponto, tipo: string): Ponto {
  const { r } = usar.getState(),
    z = escala(r.lado);
  const nela = (tipos: string[], alcance: number) => {
    const l = r.linhas.filter((q) => tipos.includes(q.tipo)).map((q) => tracado(q, z)),
      v = l.find((q) => ate(p, q) < alcance * z);
    return v && naLinha(p, v);
  };
  if (tipo === 'rio') return nela(['rio'], 0.5) ?? p;
  const areas = r.marcos.filter((q) => q.tipo !== 'area'),
    m = maisPerto(p, areas, 1.1 * z);
  if (m) return { x: m.x, y: m.y };
  return (tipo === 'rota' ? undefined : nela(['estrada', 'trilha'], 0.6)) ?? p;
}

interface Toque {
  m: Motor;
  s: ReturnType<typeof usar.getState>;
  p: Ponto;
  x: number;
  y: number;
}
const CONTINUAS = ['subir', 'descer', 'suavizar'];
function comPincel({ m, s, p }: Toque): Gesto {
  const antes = terreno.copia(),
    alvo = terreno.em(p.x, p.y);
  return pintar({
    p,
    passo: () => usar.getState().pincel.raio * 0.28,
    carimbar: (q) => {
      const { op, pincel } = usar.getState();
      return m.pincelEm({ op, ...pincel }, q, alvo, antes.h);
    },
    mudou: () => {
      m.terrenoMudou(false);
      m.plantarLogo();
    },
    repete: CONTINUAS.includes(s.op) ? 70 : undefined,
    fim: (area) => {
      usar.getState().pintou(area, antes);
      m.terrenoMudou();
    },
  });
}
function comLinha({ s, p }: Toque): undefined {
  const q = ima(p, s.linha),
    u = s.traco.at(-1),
    longe = !u || Math.hypot(u.x - q.x, u.y - q.y) > (0.02 * s.r.lado) / 60;
  if (longe) s.por({ traco: [...s.traco, q] });
}
function comMarco({ m, s, p, x, y }: Toque): undefined {
  const a = m.achar(x, y);
  if (a?.tipo === 'marco') s.por({ sel: a });
  else colocar(p);
}
function comRegua({ s, p }: Toque): undefined {
  s.por({ traco: [...s.traco, p] });
}
/** Puxa um ponto da linha selecionada. As pontas encostam nos lugares. */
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
function selecionar(m: Motor, p: Ponto | null, x: number, y: number): Gesto | undefined {
  const { r, sel, por } = usar.getState(),
    l = sel?.tipo === 'linha' && r.linhas.find((q) => q.id === sel.id),
    i = l ? pontoEm(l.pontos, (q) => m.naTela(q), x, y) : -1;
  if (l && i >= 0) return puxarPonto(l.id, i);
  const a = m.achar(x, y);
  por({ sel: a });
  const q = a?.tipo === 'marco' && r.marcos.find((k) => k.id === a.id);
  if (!q || !p) return;
  const { lado } = terreno;
  return arrastar(p, q, 0.004 * lado, { x: lado, y: lado }, (d) => {
    muda.marco(q.id, d, 'arrasta');
  });
}
const FERRAMENTAS: Partial<Record<Ferramenta, (t: Toque) => Gesto | undefined>> = {
  pincel: comPincel,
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
  const medida = () => comprimento(regua ? pontos : tracado({ tipo: 'estrada', pontos })),
    rotulo = pontos.length > 1 ? viagem(medida(), s.r.kmDia) : undefined;
  m.extras = {
    selecao: s.sel?.id,
    tracado: pontos.length ? { pontos, regua, rotulo } : null,
    pincel: s.f === 'pincel' && mouse.p ? { p: mouse.p, raio: s.pincel.raio } : null,
  };
  m.pedir();
}
const VISIVEL = ['r', 'sel', 'traco', 'f', 'pincel'] as const;
/** Leva as mudanças do estado para a cena. */
function seguirEstado(m: Motor, extras: () => void) {
  let { r } = usar.getState();
  m.mostrar(r);
  return usar.subscribe((s, a) => {
    if (s.r !== r) m.mostrar((r = s.r));
    if (s.andando !== a.andando) m.animar(s.andando);
    if (s.planta !== a.planta) {
      m.cam.planta = s.planta;
      m.pedir();
    }
    if (VISIVEL.some((k) => s[k] !== a[k])) extras();
  });
}
function ligar(gl: HTMLCanvasElement, cima: HTMLCanvasElement) {
  const m = new Motor(gl, cima, terreno),
    mouse: Mouse = { p: null, gesto: null };
  vista.motor = m;
  Object.assign(window, { motorRegiao: m, usarRegiao: usar, terreno });
  const extras = () => {
    marcas(m, mouse);
  };
  const soltaTela = acompanhar(gl, m),
    soltaEstado = seguirEstado(m, extras);
  void comecar().then(() => {
    m.enquadrar();
    m.animar(usar.getState().andando);
  });
  ouvir(gl, {
    motor: m,
    mouse,
    ocupada: () => !!usar.getState().carregando,
    girar: (dx, dy) => {
      m.girar(-dx * 0.35, usar.getState().planta ? 0 : dy * 0.25);
      usar.setState({ rumo: m.cam.rumo });
    },
    apertar: (p, x, y) => apertar(m, p, x, y),
    seguir: () => {
      const s = usar.getState();
      if (s.f === 'pincel' || s.traco.length) extras();
    },
    sair: extras,
    estilo: (x, y) => {
      if (usar.getState().f !== 'selecionar') return 'crosshair';
      return m.achar(x, y) ? 'pointer' : 'default';
    },
    duplo: concluirLinha,
  });
  return () => {
    soltaEstado();
    soltaTela();
    m.descartar();
    vista.motor = null;
  };
}
export const Tela = () => <Palco rotulo="Mapa da região" ligar={ligar} />;
