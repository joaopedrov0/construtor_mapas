import { comprimento } from '../regiao/modelo';
import { RAIO } from './casario';
import {
  apagarCasa,
  chao,
  colocar,
  comecar,
  concluirVia,
  estragar,
  muda,
  porHora,
  sortear,
  tirar,
  usar,
  vista,
  type Ferramenta,
} from './estado';
import { caminhada, traco, type Ponto, type TipoVia, type Via } from './modelo';
import { Motor } from './motor';
import {
  aoLongo,
  arrastar,
  comPonto,
  dentro,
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

/** Rio encosta em rio, muralha em muralha, e o resto entre si. */
const familia = (t: TipoVia) => (t === 'rio' || t === 'muralha' ? t : 'rua');
/** Encosta a ponta de um traço na via mais próxima do mesmo tipo de coisa. */
export function ima(p: Ponto, tipo: TipoVia): Ponto {
  const pontos = usar
    .getState()
    .r.vias.filter((v) => familia(v.tipo) === familia(tipo))
    .map((v) => naLinha(p, traco(v)));
  return maisPerto(p, pontos, 9) ?? p;
}

interface Toque {
  m: Motor;
  s: ReturnType<typeof usar.getState>;
  p: Ponto;
  x: number;
  y: number;
}
const CONTINUAS = ['subir', 'descer', 'suavizar'];
function comPincel({ m, s, p }: Toque): Gesto | undefined {
  if (s.op === 'bairro' && !s.bairro) {
    s.por({ aviso: 'Escolha um tipo de bairro antes de pintar.' });
    return;
  }
  const antes = chao.copia(),
    alvo = chao.em(p.x, p.y, chao.h);
  return pintar({
    p,
    passo: () => usar.getState().pincel.raio * 0.25,
    carimbar: (q) => {
      const { op, pincel, bairro } = usar.getState();
      return chao.pintar({ op, ...pincel, bairro }, q.x, q.y, alvo);
    },
    mudou: () => {
      m.chaoMudou(false);
    },
    repete: CONTINUAS.includes(s.op) ? 60 : undefined,
    fim: (area) => {
      usar.getState().pintou(area, antes);
      m.chaoMudou();
    },
  });
}
/** Um arrasto inteiro de destruição é um passo só do desfazer. */
function comDano({ p }: Toque): Gesto {
  const id = `dano${String(Date.now())}`;
  estragar([p], id);
  const passo = () => usar.getState().pincel.raio * 0.5;
  return aoLongo(p, passo, (l) => {
    estragar(l, id);
  });
}
function comVia({ m, s, p, x, y }: Toque): undefined {
  const q = (s.via === 'ponte' && m.naPonte(x, y)) || ima(p, s.via),
    u = s.traco.at(-1);
  if (!u || Math.hypot(u.x - q.x, u.y - q.y) > 1) s.por({ traco: [...s.traco, q] });
}
function comMarco({ s, p }: Toque): undefined {
  const q = s.r.marcos.find(
    (k) =>
      k.tipo !== 'area' && Math.hypot(k.x - p.x, k.y - p.y) < RAIO[k.tipo] * (k.tamanho ?? 1) * 0.7,
  );
  if (q) s.por({ sel: { tipo: 'marco', id: q.id } });
  else colocar(p);
}
function comRegua({ s, p }: Toque): undefined {
  s.por({ traco: [...s.traco, p] });
}
function apagar(m: Motor, p: Ponto | null, x: number, y: number) {
  const a = m.achar(x, y);
  if (a?.tipo === 'marco' || a?.tipo === 'via') tirar({ tipo: a.tipo, id: a.id });
  else if (p) apagarCasa(p);
}
/** Puxa um ponto da via. Em pontes, ele pode estar no alto, longe do chão embaixo do mouse. */
function puxarPonto(m: Motor, l: Via, i: number, p: Ponto | null): Gesto {
  const q = l.pontos[i],
    alto = l.tipo === 'ponte' && p,
    dx = alto ? q.x - p.x : 0,
    dy = alto ? q.y - p.y : 0;
  return {
    mover: (d, x, y) => {
      const v = usar.getState().r.vias.find((k) => k.id === l.id);
      if (!v) return;
      const ponta = i === 0 || i === v.pontos.length - 1,
        preso = ponta && v.tipo === 'ponte' ? m.naPonte(x, y, v.id) : null,
        novo = preso ?? dentro({ x: d.x + dx, y: d.y + dy }, { x: chao.lado, y: chao.lado });
      const pontos = comPonto(v.pontos, i, novo);
      muda.via(l.id, { pontos }, `ponto${String(i)}${ponta ? 'u' : ''}`);
    },
  };
}
/** O ponto da via selecionada que está embaixo do mouse. */
function pontoDaVia(m: Motor, p: Ponto | null, x: number, y: number): Gesto | undefined {
  const { r, sel } = usar.getState(),
    l = sel?.tipo === 'via' && r.vias.find((q) => q.id === sel.id);
  if (!l) return;
  const i = pontoEm(l.pontos, (q) => m.naTela(q, m.subida(l, q)), x, y);
  return i < 0 ? undefined : puxarPonto(m, l, i, p);
}
function selecionar(m: Motor, p: Ponto | null, x: number, y: number): Gesto | undefined {
  const g = pontoDaVia(m, p, x, y);
  if (g) return g;
  const { r, por } = usar.getState(),
    a = m.achar(x, y);
  por({ sel: a && a.tipo !== 'casa' ? { tipo: a.tipo, id: a.id } : null });
  const q = a?.tipo === 'marco' && r.marcos.find((k) => k.id === a.id);
  if (!q || !p) return;
  const { lado } = chao;
  return arrastar(p, q, 0.003 * lado, { x: lado, y: lado }, (d) => {
    muda.marco(q.id, d, 'arrasta');
  });
}
const FERRAMENTAS: Partial<Record<Ferramenta, (t: Toque) => Gesto | undefined>> = {
  pincel: comPincel,
  dano: comDano,
  via: comVia,
  marco: comMarco,
  regua: comRegua,
};
function apertar(m: Motor, p: Ponto | null, x: number, y: number): Gesto | undefined {
  const s = usar.getState(),
    f = FERRAMENTAS[s.f];
  if (f) return p ? f({ m, s, p, x, y }) : undefined;
  if (s.f !== 'apagar') return selecionar(m, p, x, y);
  apagar(m, p, x, y);
}

type Estado = Toque['s'];
/** `noAlto`: ponto no tabuleiro de uma ponte, embaixo do mouse. */
function tracoEm(s: Estado, mouse: Mouse, noAlto: Ponto | null) {
  const regua = s.f === 'regua',
    naVia = s.f === 'via',
    pontos = emTraco(s.traco, mouse, (p) => (naVia ? (noAlto ?? ima(p, s.via)) : p));
  if (!pontos.length) return null;
  const medida = () => comprimento(regua ? pontos : traco({ pontos }));
  return {
    pontos,
    ponte: naVia && s.via === 'ponte',
    regua,
    rotulo: pontos.length > 1 ? caminhada(medida(), s.r.passo) : undefined,
  };
}
/** Bairro em destaque: o selecionado ou o que está sendo pintado. */
function bairroAlvo(s: Estado) {
  if (s.sel?.tipo === 'bairro') return +s.sel.id;
  return s.f === 'pincel' && s.op === 'bairro' ? s.bairro : 0;
}
/** Seleção, bairros, traço em andamento e pincel, por cima do mapa. */
function marcas(m: Motor, mouse: Mouse, noAlto: Ponto | null) {
  const s = usar.getState(),
    pinta = s.f === 'pincel';
  m.extras = {
    selecao: s.sel?.tipo === 'bairro' ? null : s.sel?.id,
    alvo: bairroAlvo(s),
    bairros: pinta && (s.op === 'bairro' || s.op === 'semBairro'),
    calor: s.calor,
    gente: s.gente,
    tracado: tracoEm(s, mouse, noAlto),
    pincel: (pinta || s.f === 'dano') && mouse.p ? { p: mouse.p, raio: s.pincel.raio } : null,
  };
  m.pedir();
}
const VISIVEL = ['r', 'sel', 'traco', 'f', 'op', 'bairro', 'pincel', 'calor', 'gente'] as const;
/** Leva as mudanças do estado para a cena. */
function seguirEstado(m: Motor, extras: () => void) {
  let { r } = usar.getState();
  m.mostrar(r);
  return usar.subscribe((s, a) => {
    if (s.r !== r) m.mostrar((r = s.r));
    if (s.planta !== a.planta) {
      m.cam.planta = s.planta;
      m.pedir();
    }
    if (s.andando !== a.andando || s.gente !== a.gente) m.animar(s.andando && s.gente, s.andando);
    if (VISIVEL.some((k) => s[k] !== a[k])) extras();
  });
}
/** O dia passando, quando ligado: pouco mais de uma hora por segundo. */
function correrODia() {
  let antes = 0,
    quadro = 0;
  const correr = (t: number) => {
    quadro = requestAnimationFrame(correr);
    const s = usar.getState();
    if (s.correndo && antes) porHora(s.r.hora + Math.min(0.1, (t - antes) / 1000) * 1.2);
    antes = t;
  };
  quadro = requestAnimationFrame(correr);
  return () => {
    cancelAnimationFrame(quadro);
  };
}
function ligar(gl: HTMLCanvasElement, cima: HTMLCanvasElement) {
  const m = new Motor(gl, cima, chao),
    mouse: Mouse = { p: null, gesto: null };
  let noAlto: Ponto | null = null;
  vista.motor = m;
  Object.assign(window, { motorCidade: m, usarCidade: usar, chao, sortearCidade: sortear });
  m.aoErguer = (erguendo) => {
    usar.setState({ erguendo });
  };
  const extras = () => {
    marcas(m, mouse, noAlto);
  };
  const solta = [acompanhar(gl, m), seguirEstado(m, extras), correrODia()];
  void comecar().then(() => {
    const s = usar.getState();
    m.enquadrar();
    m.animar(s.andando && s.gente, s.andando);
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
    passar: (x, y) => {
      const s = usar.getState();
      noAlto = s.f === 'via' && s.via === 'ponte' ? m.naPonte(x, y) : null;
    },
    seguir: () => {
      const s = usar.getState();
      if (s.f === 'pincel' || s.f === 'dano' || s.traco.length) extras();
    },
    sair: extras,
    estilo: (x, y) => {
      if (usar.getState().f !== 'selecionar') return 'crosshair';
      return m.achar(x, y) ? 'pointer' : 'default';
    },
    duplo: concluirVia,
  });
  return () => {
    solta.forEach((f) => {
      f();
    });
    m.descartar();
    vista.motor = null;
  };
}
export const Tela = () => <Palco rotulo="Mapa da cidade" ligar={ligar} />;
