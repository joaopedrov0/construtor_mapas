import { useEffect, useRef } from 'react';
import { ate, comprimento, tracado, type Ponto } from '../regiao/modelo';
import { ALTU, LARG, TEXTO, ENFEITE, viagem, type Marco } from './modelo';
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
} from './estado';
import { TUDO, unir, type Area, type Copia } from './papel';
function naLinha(p: Ponto, v: Ponto[]): Ponto {
  let m = Infinity,
    r = p;
  for (let i = 1; i < v.length; i++) {
    const a = v[i - 1],
      dx = v[i].x - a.x,
      dy = v[i].y - a.y,
      t = Math.max(
        0,
        Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
      ),
      q = { x: a.x + dx * t, y: a.y + dy * t },
      d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < m) {
      m = d;
      r = q;
    }
  }
  return r;
}
/** Encosta a ponta de um traço na cidade ou na linha mais próxima. */
export function ima(p: Ponto, tipo: string): Ponto {
  const { r } = usar.getState(),
    mt = vista.motor!;
  if (tipo !== 'rio') {
    let m: Ponto | null = null,
      d = 17;
    for (const q of r.marcos) {
      const k = Math.hypot(q.x - p.x, q.y - p.y);
      if (!TEXTO.includes(q.tipo) && !ENFEITE.includes(q.tipo) && k < d) {
        d = k;
        m = { x: q.x, y: q.y };
      }
    }
    if (m) return m;
  }
  if (tipo === 'rio' || tipo === 'estrada')
    for (const l of r.linhas)
      if (l.tipo === tipo && ate(p, mt.caminho(l)) < 9) return naLinha(p, mt.caminho(l));
  return p;
}
type Gesto =
  | { tipo: 'mover'; x: number; y: number }
  | { tipo: 'pintar'; antes: Copia; area: Area | null; ult: Ponto }
  | { tipo: 'arrastar'; m: Marco; de: Ponto; andou: boolean }
  | { tipo: 'ponto'; id: string; i: number };
export function Tela() {
  const gl = useRef<HTMLCanvasElement>(null),
    cima = useRef<HTMLCanvasElement>(null),
    cursor = useRef<Ponto | null>(null),
    gesto = useRef<Gesto | null>(null);
  useEffect(() => {
    let m: Motor;
    try {
      m = vista.motor = new Motor(gl.current!, cima.current!, papel);
    } catch (e) {
      usar.setState({ carregando: '', aviso: (e as Error).message });
      return;
    }
    Object.assign(window, { motorMundo: m, usarMundo: usar, papel, sortearMundo: sortear });
    const extras = () => {
      const s = usar.getState(),
        p = cursor.current,
        pts = s.traco.length
          ? [...s.traco, ...(p && !gesto.current ? [s.f === 'linha' ? ima(p, s.linha) : p] : [])]
          : [];
      m.extras = {
        selecao: s.sel?.id,
        tracado: pts.length
          ? {
              pontos: pts,
              regua: s.f === 'regua',
              rotulo:
                pts.length > 1
                  ? viagem(
                      comprimento(
                        s.f === 'regua' ? pts : tracado({ tipo: 'estrada', pontos: pts }),
                      ),
                      s.r,
                      s.f === 'regua' ? undefined : s.linha === 'rota' ? 'mar' : 'terra',
                    )
                  : undefined,
            }
          : null,
        pincel: s.f === 'pincel' && p ? { p, raio: s.pincel.raio } : null,
      };
      m.pedir();
    };
    const medir = () => {
        const c = gl.current!;
        m.medir(c.clientWidth, c.clientHeight);
      },
      ro = new ResizeObserver(medir);
    ro.observe(gl.current!);
    medir();
    let r0 = usar.getState().r;
    m.mostrar(r0);
    m.papelMudou();
    const solta = usar.subscribe((s, a) => {
      if (s.globo !== a.globo) {
        m.verGlobo(s.globo);
        c.style.cursor = s.globo ? 'grab' : 'default';
      }
      if (s.r !== r0) m.mostrar((r0 = s.r));
      if (
        s.r !== a.r ||
        s.sel !== a.sel ||
        s.traco !== a.traco ||
        s.f !== a.f ||
        s.pincel !== a.pincel
      )
        extras();
    });
    requestAnimationFrame(() => setTimeout(() => comecar().then(() => m.enquadrar())));
    const c = gl.current!,
      onde = (e: MouseEvent): [number, number] => {
        const b = c.getBoundingClientRect();
        return [e.clientX - b.left, e.clientY - b.top];
      },
      carimbar = (g: Extract<Gesto, { tipo: 'pintar' }>, p: Ponto) => {
        const s = usar.getState();
        g.area = unir(g.area, papel.pintar(s.op, p.x, p.y, s.pincel.raio, s.pincel.forca, s.pais));
      };
    const baixa = (e: PointerEvent) => {
      const s = usar.getState(),
        [x, y] = onde(e);
      if (s.carregando || gesto.current) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      c.setPointerCapture(e.pointerId);
      if (e.button || s.globo) {
        gesto.current = { tipo: 'mover', x: e.clientX, y: e.clientY };
        return;
      }
      const p = m.tocar(x, y);
      if (s.f === 'pincel' && p) {
        if (s.op === 'pais' && !s.pais) {
          s.por({ aviso: 'Crie um país antes de pintar.' });
          return;
        }
        const g: Gesto = { tipo: 'pintar', antes: papel.copia(), area: null, ult: p };
        gesto.current = g;
        carimbar(g, p);
        m.papelMudou(false);
      } else if (s.f === 'balde' && p) {
        if (!s.pais) {
          s.por({ aviso: 'Crie um país antes de preencher.' });
          return;
        }
        const antes = papel.copia(),
          a = papel.preencher(p.x, p.y, s.pais);
        if (a) {
          s.pintou(a, antes);
          m.papelMudou();
        }
      } else if (s.f === 'linha' && p) {
        const q = ima(p, s.linha),
          u = s.traco[s.traco.length - 1];
        if (!u || Math.hypot(u.x - q.x, u.y - q.y) > 0.5) s.por({ traco: [...s.traco, q] });
      } else if (s.f === 'regua' && p) s.por({ traco: [...s.traco, p] });
      else if (s.f === 'marco' && p) {
        const a = m.achar(x, y),
          q = a?.tipo === 'marco' && s.r.marcos.find((k) => k.id === a.id);
        if (q && !TEXTO.includes(q.tipo)) s.por({ sel: a });
        else colocar(p);
      } else if (s.f === 'apagar') tirar(m.achar(x, y));
      else if (['selecionar', 'exportar', 'cena', 'grade'].includes(s.f)) {
        const l = s.sel?.tipo === 'linha' ? s.r.linhas.find((q) => q.id === s.sel!.id) : null,
          i = l
            ? l.pontos.findIndex((q) => {
                const t = m.naTela(q);
                return Math.hypot(t.x - x, t.y - y) < 11;
              })
            : -1;
        if (l && i >= 0) {
          gesto.current = { tipo: 'ponto', id: l.id, i };
          return;
        }
        const a = m.achar(x, y);
        s.por({ sel: a });
        const q = a?.tipo === 'marco' && s.r.marcos.find((k) => k.id === a.id);
        if (q && p) gesto.current = { tipo: 'arrastar', m: q, de: p, andou: false };
      }
    };
    const move = (e: PointerEvent) => {
      const g = gesto.current,
        [x, y] = onde(e);
      if (g?.tipo === 'mover') {
        m.mover(e.clientX - g.x, e.clientY - g.y);
        g.x = e.clientX;
        g.y = e.clientY;
        return;
      }
      if (m.globo) return;
      const p = (cursor.current = m.tocar(x, y)),
        s = usar.getState(),
        f = (v: number, t: number) => Math.max(0, Math.min(t, v));
      if (g?.tipo === 'pintar' && p) {
        const d = Math.hypot(p.x - g.ult.x, p.y - g.ult.y),
          k = s.pincel.raio * 0.3;
        if (d >= k) {
          const n = Math.min(24, Math.floor(d / k));
          for (let i = 1; i <= n; i++)
            carimbar(g, {
              x: g.ult.x + ((p.x - g.ult.x) * i) / n,
              y: g.ult.y + ((p.y - g.ult.y) * i) / n,
            });
          g.ult = p;
          m.papelMudou(false);
        }
      } else if (g?.tipo === 'arrastar' && p) {
        const dx = p.x - g.de.x,
          dy = p.y - g.de.y;
        if (!g.andou && Math.hypot(dx, dy) * m.v.z < 4) return;
        g.andou = true;
        muda.marco(g.m.id, { x: f(g.m.x + dx, LARG), y: f(g.m.y + dy, ALTU) }, 'arrasta');
      } else if (g?.tipo === 'ponto' && p) {
        const l = s.r.linhas.find((q) => q.id === g.id)!,
          u = g.i === 0 || g.i === l.pontos.length - 1;
        muda.linha(
          g.id,
          {
            pontos: l.pontos.map((q, i) =>
              i === g.i ? (u && l.tipo !== 'rio' ? ima(p, l.tipo) : p) : q,
            ),
          },
          'ponto' + g.i,
        );
      }
      if (s.f === 'pincel' || s.traco.length) extras();
      if (!g)
        c.style.cursor =
          s.f === 'selecionar' ? (m.achar(x, y) ? 'pointer' : 'default') : 'crosshair';
    };
    const sobe = (e: PointerEvent) => {
        const g = gesto.current;
        gesto.current = null;
        if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
        if (g?.tipo === 'pintar') {
          usar.getState().pintou(g.area ?? TUDO, g.antes);
          m.papelMudou();
        }
      },
      sai = () => {
        if (gesto.current?.tipo === 'pintar') return;
        cursor.current = null;
        extras();
      },
      roda = (e: WheelEvent) => {
        e.preventDefault();
        m.zoom(Math.exp(e.deltaY * 0.0011), ...onde(e));
      },
      menu = (e: Event) => e.preventDefault();
    c.addEventListener('pointerdown', baixa);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', sobe);
    c.addEventListener('pointercancel', sobe);
    c.addEventListener('pointerleave', sai);
    c.addEventListener('wheel', roda, { passive: false });
    const duplo = (e: MouseEvent) => {
      if (!m.globo) return concluirLinha();
      const p = m.tocar(...onde(e));
      if (p) {
        m.verGlobo(false, p);
        usar.setState({ globo: false });
      }
    };
    c.addEventListener('dblclick', duplo);
    c.addEventListener('contextmenu', menu);
    return () => {
      solta();
      ro.disconnect();
      m.descartar();
      vista.motor = null;
    };
  }, []);
  return (
    <div className="palco">
      <canvas ref={gl} aria-label="Mapa do mundo" style={{ touchAction: 'none' }} />
      <canvas ref={cima} className="cima" aria-hidden="true" style={{ pointerEvents: 'none' }} />
    </div>
  );
}
