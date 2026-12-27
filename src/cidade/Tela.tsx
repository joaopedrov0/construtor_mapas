import { useEffect, useRef } from 'react';
import { comprimento } from '../regiao/modelo';
import { aoTrecho, TUDO, type Area, type Copia } from './chao';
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
} from './estado';
import { caminhada, traco, type Marco, type Ponto, type TipoVia } from './modelo';
import { Motor } from './motor';
const unir = (a: Area | null, b: Area): Area =>
  a
    ? {
        x0: Math.min(a.x0, b.x0),
        y0: Math.min(a.y0, b.y0),
        x1: Math.max(a.x1, b.x1),
        y1: Math.max(a.y1, b.y1),
      }
    : b;
/** Encosta a ponta de um traço na via mais próxima do mesmo tipo de coisa. */
export function ima(p: Ponto, tipo: TipoVia): Ponto {
  let m = 9,
    r = p;
  for (const v of usar.getState().r.vias) {
    if (
      tipo === 'rio'
        ? v.tipo !== 'rio'
        : tipo === 'muralha'
          ? v.tipo !== 'muralha'
          : v.tipo === 'rio' || v.tipo === 'muralha'
    )
      continue;
    const t = traco(v);
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1],
        b = t[i],
        d = aoTrecho(p.x, p.y, a, b);
      if (d < m) {
        m = d;
        const dx = b.x - a.x,
          dy = b.y - a.y,
          s = Math.max(
            0,
            Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
          );
        r = { x: a.x + dx * s, y: a.y + dy * s };
      }
    }
  }
  return r;
}
type Gesto =
  | { tipo: 'mover' | 'girar'; x: number; y: number }
  | { tipo: 'pintar'; antes: Copia; area: Area | null; alvo: number; ult: Ponto; relogio: number }
  | { tipo: 'estragar'; id: string; ult: Ponto }
  | { tipo: 'arrastar'; m: Marco; de: Ponto; andou: boolean }
  | {
      tipo: 'ponto';
      id: string;
      i: number;
      /** do cursor no chão até o ponto, que pode estar no alto de uma ponte */ dx: number;
      dy: number;
    };
export function Tela() {
  const gl = useRef<HTMLCanvasElement>(null),
    cima = useRef<HTMLCanvasElement>(null),
    cursor = useRef<Ponto | null>(null),
    noAlto = useRef<Ponto | null>(null),
    gesto = useRef<Gesto | null>(null);
  useEffect(() => {
    const m = (vista.motor = new Motor(gl.current!, cima.current!, chao));
    Object.assign(window, { motorCidade: m, usarCidade: usar, chao, sortearCidade: sortear });
    m.aoErguer = (erguendo) => usar.setState({ erguendo });
    const extras = () => {
      const s = usar.getState(),
        p = cursor.current,
        pts = s.traco.length
          ? [
              ...s.traco,
              ...(p && !gesto.current
                ? [s.f === 'via' ? (noAlto.current ?? ima(p, s.via)) : p]
                : []),
            ]
          : [],
        pinta = s.f === 'pincel',
        nele = pinta && (s.op === 'bairro' || s.op === 'semBairro');
      m.extras = {
        selecao: s.sel?.tipo === 'bairro' ? null : s.sel?.id,
        alvo: s.sel?.tipo === 'bairro' ? +s.sel.id : nele && s.op === 'bairro' ? s.bairro : 0,
        bairros: nele,
        calor: s.calor,
        gente: s.gente,
        tracado: pts.length
          ? {
              pontos: pts,
              ponte: s.f === 'via' && s.via === 'ponte',
              regua: s.f === 'regua',
              rotulo:
                pts.length > 1
                  ? caminhada(
                      comprimento(s.f === 'regua' ? pts : traco({ pontos: pts })),
                      s.r.passo,
                    )
                  : undefined,
            }
          : null,
        pincel: (pinta || s.f === 'dano') && p ? { p, raio: s.pincel.raio } : null,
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
    const solta = usar.subscribe((s, a) => {
      if (s.r !== r0) m.mostrar((r0 = s.r));
      if (s.planta !== a.planta) {
        m.cam.planta = s.planta;
        m.pedir();
      }
      if (s.andando !== a.andando || s.gente !== a.gente) m.animar(s.andando && s.gente, s.andando);
      if (
        s.r !== a.r ||
        s.sel !== a.sel ||
        s.traco !== a.traco ||
        s.f !== a.f ||
        s.op !== a.op ||
        s.bairro !== a.bairro ||
        s.pincel !== a.pincel ||
        s.calor !== a.calor ||
        s.gente !== a.gente
      )
        extras();
    });
    comecar().then(() => {
      m.enquadrar();
      const s = usar.getState();
      m.animar(s.andando && s.gente, s.andando);
    });
    let ant = 0,
      dia = 0;
    const correr = (t: number) => {
      dia = requestAnimationFrame(correr);
      const s = usar.getState();
      if (s.correndo && ant) porHora(s.r.hora + Math.min(0.1, (t - ant) / 1000) * 1.2);
      ant = t;
    };
    dia = requestAnimationFrame(correr);
    const c = gl.current!,
      onde = (e: MouseEvent): [number, number] => {
        const b = c.getBoundingClientRect();
        return [e.clientX - b.left, e.clientY - b.top];
      },
      carimbar = (g: Extract<Gesto, { tipo: 'pintar' }>, p: Ponto) => {
        const s = usar.getState();
        g.area = unir(
          g.area,
          chao.pintar({ op: s.op, ...s.pincel, bairro: s.bairro }, p.x, p.y, g.alvo),
        );
      };
    const baixa = (e: PointerEvent) => {
      const s = usar.getState(),
        [x, y] = onde(e);
      if (s.carregando || gesto.current) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      c.setPointerCapture(e.pointerId);
      if (e.button) {
        gesto.current = {
          tipo: e.shiftKey || e.button === 1 ? 'girar' : 'mover',
          x: e.clientX,
          y: e.clientY,
        };
        return;
      }
      const p = m.tocar(x, y);
      if (s.f === 'pincel' && p) {
        if (s.op === 'bairro' && !s.bairro) {
          s.por({ aviso: 'Escolha um tipo de bairro antes de pintar.' });
          return;
        }
        const g: Gesto = {
          tipo: 'pintar',
          antes: chao.copia(),
          area: null,
          alvo: chao.em(p.x, p.y, chao.h),
          ult: p,
          relogio: 0,
        };
        gesto.current = g;
        carimbar(g, p);
        m.chaoMudou(false);
        if (['subir', 'descer', 'suavizar'].includes(s.op))
          g.relogio = window.setInterval(() => {
            carimbar(g, g.ult);
            m.chaoMudou(false);
          }, 60);
      } else if (s.f === 'dano' && p) {
        gesto.current = { tipo: 'estragar', id: 'dano' + Date.now(), ult: p };
        estragar([p], gesto.current.id);
      } else if (s.f === 'via' && p) {
        const q = (s.via === 'ponte' && m.naPonte(x, y)) || ima(p, s.via),
          u = s.traco[s.traco.length - 1];
        if (!u || Math.hypot(u.x - q.x, u.y - q.y) > 1) s.por({ traco: [...s.traco, q] });
      } else if (s.f === 'regua' && p) s.por({ traco: [...s.traco, p] });
      else if (s.f === 'marco' && p) {
        const q = s.r.marcos.find(
          (k) =>
            k.tipo !== 'area' &&
            Math.hypot(k.x - p.x, k.y - p.y) < RAIO[k.tipo] * (k.tamanho ?? 1) * 0.7,
        );
        if (q) s.por({ sel: { tipo: 'marco', id: q.id } });
        else colocar(p);
      } else if (s.f === 'apagar') {
        const a = m.achar(x, y);
        if (a?.tipo === 'marco' || a?.tipo === 'via')
          tirar(a as { tipo: 'marco' | 'via'; id: string });
        else if (p) apagarCasa(p);
      } else {
        const l = s.sel?.tipo === 'via' ? s.r.vias.find((q) => q.id === s.sel!.id) : null,
          i = l
            ? l.pontos.findIndex((q) => {
                const t = m.naTela(q, m.subida(l, q));
                return Math.hypot(t.x - x, t.y - y) < 11;
              })
            : -1;
        if (l && i >= 0) {
          const q = l.pontos[i],
            alto = l.tipo === 'ponte' && p;
          gesto.current = {
            tipo: 'ponto',
            id: l.id,
            i,
            dx: alto ? q.x - p.x : 0,
            dy: alto ? q.y - p.y : 0,
          };
          return;
        }
        const a = m.achar(x, y);
        s.por({ sel: a?.tipo === 'casa' ? null : (a as typeof s.sel) });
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
      if (g?.tipo === 'girar') {
        m.girar(-(e.clientX - g.x) * 0.35, usar.getState().planta ? 0 : (e.clientY - g.y) * 0.25);
        g.x = e.clientX;
        g.y = e.clientY;
        usar.setState({ rumo: m.cam.rumo });
        return;
      }
      const p = (cursor.current = m.tocar(x, y)),
        s = usar.getState(),
        f = (v: number) => Math.max(0, Math.min(chao.lado, v));
      noAlto.current = s.f === 'via' && s.via === 'ponte' ? m.naPonte(x, y) : null;
      if (g?.tipo === 'pintar' && p) {
        const d = Math.hypot(p.x - g.ult.x, p.y - g.ult.y),
          k = s.pincel.raio * 0.25;
        if (d >= k) {
          const n = Math.min(24, Math.floor(d / k));
          for (let i = 1; i <= n; i++)
            carimbar(g, {
              x: g.ult.x + ((p.x - g.ult.x) * i) / n,
              y: g.ult.y + ((p.y - g.ult.y) * i) / n,
            });
          g.ult = p;
          m.chaoMudou(false);
        }
      } else if (g?.tipo === 'estragar' && p) {
        const d = Math.hypot(p.x - g.ult.x, p.y - g.ult.y),
          k = s.pincel.raio * 0.5,
          n = Math.min(24, Math.floor(d / k));
        if (n) {
          estragar(
            Array.from({ length: n }, (_, i) => ({
              x: g.ult.x + ((p.x - g.ult.x) * (i + 1)) / n,
              y: g.ult.y + ((p.y - g.ult.y) * (i + 1)) / n,
            })),
            g.id,
          );
          g.ult = p;
        }
      } else if (g?.tipo === 'arrastar' && p) {
        const dx = p.x - g.de.x,
          dy = p.y - g.de.y;
        if (!g.andou && Math.hypot(dx, dy) < 0.003 * chao.lado) return;
        g.andou = true;
        muda.marco(g.m.id, { x: f(g.m.x + dx), y: f(g.m.y + dy) }, 'arrasta');
      } else if (g?.tipo === 'ponto' && p) {
        const l = s.r.vias.find((q) => q.id === g.id)!,
          u = g.i === 0 || g.i === l.pontos.length - 1,
          preso = u && l.tipo === 'ponte' ? m.naPonte(x, y, l.id) : null;
        muda.via(
          g.id,
          {
            pontos: l.pontos.map((q, i) =>
              i === g.i ? (preso ?? { x: f(p.x + g.dx), y: f(p.y + g.dy) }) : q,
            ),
          },
          'ponto' + g.i + (u ? 'u' : ''),
        );
      }
      if (s.f === 'pincel' || s.f === 'dano' || s.traco.length) extras();
      if (!g)
        c.style.cursor =
          s.f === 'selecionar' ? (m.achar(x, y) ? 'pointer' : 'default') : 'crosshair';
    };
    const sobe = (e: PointerEvent) => {
        const g = gesto.current;
        gesto.current = null;
        if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
        if (g?.tipo === 'pintar') {
          clearInterval(g.relogio);
          usar.getState().pintou(g.area ?? TUDO, g.antes);
          m.chaoMudou();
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
    c.addEventListener('dblclick', concluirVia);
    c.addEventListener('contextmenu', menu);
    return () => {
      cancelAnimationFrame(dia);
      solta();
      ro.disconnect();
      m.descartar();
      vista.motor = null;
    };
  }, []);
  return (
    <div className="palco">
      <canvas ref={gl} aria-label="Mapa da cidade" style={{ touchAction: 'none' }} />
      <canvas ref={cima} className="cima" aria-hidden="true" style={{ pointerEvents: 'none' }} />
    </div>
  );
}
