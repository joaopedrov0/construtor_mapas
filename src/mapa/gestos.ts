/** Mouse sobre o mapa: câmera, pincel, arrastar lugares e pontos. Igual nos editores de regiões, cidades e mundo. */
import type { Ponto } from '../regiao/modelo';

/** Um botão apertado, até soltar. */
export interface Gesto {
  /** `p`: ponto do mapa embaixo do mouse */ mover: (p: Ponto, x: number, y: number) => void;
  soltar?: () => void;
  /** continua valendo com o mouse fora do mapa */ pinta?: boolean;
}
export interface Mouse {
  p: Ponto | null;
  gesto: Gesto | null;
}
interface Motor {
  tocar: (x: number, y: number) => Ponto | null;
  mover: (dx: number, dy: number) => void;
  zoom: (f: number, x: number, y: number) => void;
}
export interface Regras {
  motor: Motor;
  mouse: Mouse;
  ocupada: () => boolean;
  /** botão esquerdo também mexe só na câmera */ soCamera?: () => boolean;
  /** Shift + botão direito; sem isso, só move */ girar?: (dx: number, dy: number) => void;
  apertar: (p: Ponto | null, x: number, y: number) => Gesto | undefined;
  /** antes do gesto, a cada movimento */ passar?: (x: number, y: number) => void;
  /** depois do gesto: redesenha o que segue o mouse */ seguir: () => void;
  sair: () => void;
  estilo: (x: number, y: number) => string;
  duplo: (x: number, y: number) => void;
}
type Arrasto = (e: PointerEvent) => void;
/** Arrasta a câmera; devolve o que fazer a cada movimento. */
function daCamera(e: PointerEvent, r: Regras): Arrasto {
  let x = e.clientX,
    y = e.clientY;
  const gira = r.girar && (e.shiftKey || e.button === 1) ? r.girar : null;
  return (v) => {
    const dx = v.clientX - x,
      dy = v.clientY - y;
    if (gira) gira(dx, dy);
    else r.motor.mover(dx, dy);
    x = v.clientX;
    y = v.clientY;
  };
}
/** Liga o mouse à tela. Os ouvintes morrem junto com o canvas. */
export function ouvir(c: HTMLCanvasElement, r: Regras) {
  let camera: Arrasto | null = null;
  const { mouse, motor } = r;
  const onde = (e: MouseEvent): [number, number] => {
    const b = c.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  c.addEventListener('pointerdown', (e) => {
    if (r.ocupada() || mouse.gesto || camera) return;
    // tira o foco dos campos, para os atalhos valerem
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    c.setPointerCapture(e.pointerId);
    if (e.button || r.soCamera?.()) camera = daCamera(e, r);
    else {
      const [x, y] = onde(e);
      mouse.gesto = r.apertar(motor.tocar(x, y), x, y) ?? null;
    }
  });
  c.addEventListener('pointermove', (e) => {
    if (camera) {
      camera(e);
      return;
    }
    if (r.soCamera?.()) return;
    const [x, y] = onde(e),
      p = motor.tocar(x, y);
    mouse.p = p;
    r.passar?.(x, y);
    if (p) mouse.gesto?.mover(p, x, y);
    r.seguir();
    if (!mouse.gesto) c.style.cursor = r.estilo(x, y);
  });
  const sobe = (e: PointerEvent) => {
    const g = mouse.gesto;
    mouse.gesto = camera = null;
    if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
    g?.soltar?.();
  };
  c.addEventListener('pointerup', sobe);
  c.addEventListener('pointercancel', sobe);
  c.addEventListener('pointerleave', () => {
    if (mouse.gesto?.pinta) return;
    mouse.p = null;
    r.sair();
  });
  const roda = (e: WheelEvent) => {
    e.preventDefault();
    motor.zoom(Math.exp(e.deltaY * 0.0011), ...onde(e));
  };
  c.addEventListener('wheel', roda, { passive: false });
  c.addEventListener('dblclick', (e) => {
    r.duplo(...onde(e));
  });
  c.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
}

const MAX_CARIMBOS = 24;
/** Pontos igualmente separados de `a` (fora) até `b`, a cada `passo`. Vazio se ainda não andou o bastante. */
export function caminhar(a: Ponto, b: Ponto, passo: number): Ponto[] {
  const n = Math.min(MAX_CARIMBOS, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / passo));
  return Array.from({ length: n }, (_, i) => ({
    x: a.x + ((b.x - a.x) * (i + 1)) / n,
    y: a.y + ((b.y - a.y) * (i + 1)) / n,
  }));
}
/** Aplica algo ao longo do arrasto. `passo` é lido a cada vez, porque o pincel muda de tamanho. */
export function aoLongo(p: Ponto, passo: () => number, faz: (l: Ponto[]) => void): Gesto {
  let ult = p;
  return {
    mover: (q) => {
      const l = caminhar(ult, q, passo());
      if (!l.length) return;
      faz(l);
      ult = q;
    },
  };
}
export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const unir = (a: Area | null, b: Area): Area =>
  a
    ? {
        x0: Math.min(a.x0, b.x0),
        y0: Math.min(a.y0, b.y0),
        x1: Math.max(a.x1, b.x1),
        y1: Math.max(a.y1, b.y1),
      }
    : b;
/** Pincel de terreno. */
export function pintar(o: {
  p: Ponto;
  passo: () => number;
  /** pinta em volta do ponto e diz onde mexeu */ carimbar: (p: Ponto) => Area;
  /** mostra o que já foi pintado */ mudou: () => void;
  /** repete parado, a cada tantos milissegundos */ repete?: number;
  fim: (area: Area) => void;
}): Gesto {
  let area = o.carimbar(o.p),
    ult = o.p;
  o.mudou();
  const carimbar = (p: Ponto) => {
    area = unir(area, o.carimbar(p));
  };
  const relogio = o.repete
    ? setInterval(() => {
        carimbar(ult);
        o.mudou();
      }, o.repete)
    : undefined;
  const g = aoLongo(o.p, o.passo, (l) => {
    l.forEach(carimbar);
    ult = l[l.length - 1];
    o.mudou();
  });
  return {
    pinta: true,
    mover: g.mover,
    soltar: () => {
      clearInterval(relogio);
      o.fim(area);
    },
  };
}
/** Arrasta um lugar. Só começa depois de `folga`, para um clique não o tirar do lugar. */
export function arrastar(
  de: Ponto,
  m: Ponto,
  folga: number,
  limite: Ponto,
  mudar: (p: Ponto) => void,
): Gesto {
  const { x, y } = m;
  let andou = false;
  return {
    mover: (p) => {
      const dx = p.x - de.x,
        dy = p.y - de.y;
      andou ||= Math.hypot(dx, dy) >= folga;
      if (andou) mudar(dentro({ x: x + dx, y: y + dy }, limite));
    },
  };
}
export const dentro = (p: Ponto, l: Ponto): Ponto => ({
  x: Math.max(0, Math.min(l.x, p.x)),
  y: Math.max(0, Math.min(l.y, p.y)),
});
/** Ponto da linha embaixo do mouse, em pixels da tela; -1 se nenhum. */
export const pontoEm = (l: Ponto[], naTela: (p: Ponto) => Ponto, x: number, y: number) =>
  l.findIndex((q) => {
    const t = naTela(q);
    return Math.hypot(t.x - x, t.y - y) < 11;
  });
/** A lista com um ponto trocado. */
export const comPonto = (l: Ponto[], i: number, p: Ponto) => l.map((q, k) => (k === i ? p : q));

/** O ponto da linha mais próximo de `p`. */
export function naLinha(p: Ponto, v: Ponto[]): Ponto {
  let m = Infinity,
    r = p;
  for (let i = 1; i < v.length; i++) {
    const q = noTrecho(p, v[i - 1], v[i]),
      d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < m) {
      m = d;
      r = q;
    }
  }
  return r;
}
function noTrecho(p: Ponto, a: Ponto, b: Ponto): Ponto {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
    k = Math.max(0, Math.min(1, t));
  return { x: a.x + dx * k, y: a.y + dy * k };
}
/** O mais próximo de `p`, se estiver a menos de `alcance`. */
export function maisPerto<T extends Ponto>(p: Ponto, l: T[], alcance: number): T | null {
  let m: T | null = null,
    d = alcance;
  for (const q of l) {
    const k = Math.hypot(q.x - p.x, q.y - p.y);
    if (k < d) {
      d = k;
      m = q;
    }
  }
  return m;
}
/** O traço em andamento, com o ponto que segue o mouse. */
export const emTraco = (traco: Ponto[], { p, gesto }: Mouse, ima: (p: Ponto) => Ponto) =>
  traco.length && p && !gesto ? [...traco, ima(p)] : traco;
