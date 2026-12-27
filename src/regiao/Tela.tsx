import { useEffect, useRef } from 'react';
import { ate, comprimento, escala, tracado, viagem, type Marco, type Ponto } from './modelo';
import { Motor } from './motor';
import { colocar, comecar, concluirLinha, muda, terreno, tirar, usar, vista } from './estado';
import { TUDO, unir, type Area, type Copia } from './terreno';

/** Encosta a ponta de um traço no lugar ou na linha mais próxima. */
export function ima(p: Ponto, tipo: string): Ponto {
  const { r } = usar.getState(),
    z = escala(r.lado);
  if (tipo === 'rio') {
    for (const l of r.linhas)
      if (l.tipo === 'rio' && ate(p, tracado(l, z)) < 0.5 * z) return naLinha(p, tracado(l, z));
    return p;
  }
  let m: Ponto | null = null,
    d = 1.1 * z;
  for (const q of r.marcos) {
    const k = Math.hypot(q.x - p.x, q.y - p.y);
    if (q.tipo !== 'area' && k < d) {
      d = k;
      m = { x: q.x, y: q.y };
    }
  }
  if (m) return m;
  if (tipo !== 'rota')
    for (const l of r.linhas)
      if (l.tipo === 'estrada' || l.tipo === 'trilha') {
        const v = tracado(l, z);
        if (ate(p, v) < 0.6 * z) return naLinha(p, v);
      }
  return p;
}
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
type Gesto =
  | { tipo: 'mover' | 'girar'; x: number; y: number }
  | { tipo: 'pintar'; antes: Copia; area: Area | null; alvo: number; ult: Ponto; relogio: number }
  | { tipo: 'arrastar'; m: Marco; de: Ponto; andou: boolean }
  | { tipo: 'ponto'; id: string; i: number; andou: boolean };

export function Tela() {
  const gl = useRef<HTMLCanvasElement>(null),
    cima = useRef<HTMLCanvasElement>(null),
    cursor = useRef<Ponto | null>(null),
    gesto = useRef<Gesto | null>(null);
  useEffect(() => {
    const m = (vista.motor = new Motor(gl.current!, cima.current!, terreno));
    Object.assign(window, { motorRegiao: m, usarRegiao: usar, terreno });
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
                      s.r.kmDia,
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
    const solta = usar.subscribe((s, a) => {
      if (s.r !== r0) m.mostrar((r0 = s.r));
      if (s.andando !== a.andando) m.animar(s.andando);
      if (s.planta !== a.planta) {
        m.cam.planta = s.planta;
        m.pedir();
      }
      if (
        s.r !== a.r ||
        s.sel !== a.sel ||
        s.traco !== a.traco ||
        s.f !== a.f ||
        s.pincel !== a.pincel
      )
        extras();
    });
    comecar().then(() => {
      m.enquadrar();
      m.animar(usar.getState().andando);
    });
    const c = gl.current!,
      onde = (e: PointerEvent | WheelEvent | MouseEvent): [number, number] => {
        const b = c.getBoundingClientRect();
        return [e.clientX - b.left, e.clientY - b.top];
      };
    const carimbar = (g: Extract<Gesto, { tipo: 'pintar' }>, p: Ponto) => {
      const s = usar.getState(),
        q = { op: s.op, ...s.pincel };
      g.area = unir(g.area, m.pincelEm(q, p, g.alvo, g.antes.h));
    };
    const pintarAte = (g: Extract<Gesto, { tipo: 'pintar' }>, p: Ponto) => {
      const s = usar.getState(),
        d = Math.hypot(p.x - g.ult.x, p.y - g.ult.y),
        passo = s.pincel.raio * 0.28;
      if (d < passo) return;
      const n = Math.min(24, Math.floor(d / passo));
      for (let i = 1; i <= n; i++)
        carimbar(g, {
          x: g.ult.x + ((p.x - g.ult.x) * i) / n,
          y: g.ult.y + ((p.y - g.ult.y) * i) / n,
        });
      g.ult = p;
      m.terrenoMudou(false);
      m.plantarLogo();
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
        const g: Gesto = {
          tipo: 'pintar',
          antes: terreno.copia(),
          area: null,
          alvo: terreno.em(p.x, p.y),
          ult: p,
          relogio: 0,
        };
        gesto.current = g;
        carimbar(g, p);
        m.terrenoMudou(false);
        m.plantarLogo();
        if (s.op === 'subir' || s.op === 'descer' || s.op === 'suavizar')
          g.relogio = window.setInterval(() => {
            carimbar(g, g.ult);
            m.terrenoMudou(false);
          }, 70);
      } else if (s.f === 'linha' && p) {
        const q = ima(p, s.linha),
          u = s.traco[s.traco.length - 1];
        if (!u || Math.hypot(u.x - q.x, u.y - q.y) > (0.02 * s.r.lado) / 60)
          s.por({ traco: [...s.traco, q] });
      } else if (s.f === 'regua' && p) s.por({ traco: [...s.traco, p] });
      else if (s.f === 'marco' && p) {
        const a = m.achar(x, y);
        if (a?.tipo === 'marco') s.por({ sel: a });
        else colocar(p);
      } else if (s.f === 'apagar') tirar(m.achar(x, y));
      else if (s.f === 'selecionar' || s.f === 'exportar' || s.f === 'cena' || s.f === 'grade') {
        const l = s.sel?.tipo === 'linha' ? s.r.linhas.find((q) => q.id === s.sel!.id) : null,
          i = l
            ? l.pontos.findIndex((q) => {
                const t = m.naTela(q);
                return Math.hypot(t.x - x, t.y - y) < 11;
              })
            : -1;
        if (l && i >= 0) {
          gesto.current = { tipo: 'ponto', id: l.id, i, andou: false };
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
      if (g?.tipo === 'girar') {
        m.girar(-(e.clientX - g.x) * 0.35, usar.getState().planta ? 0 : (e.clientY - g.y) * 0.25);
        g.x = e.clientX;
        g.y = e.clientY;
        usar.setState({ rumo: m.cam.rumo });
        return;
      }
      const p = (cursor.current = m.tocar(x, y));
      if (g?.tipo === 'pintar' && p) pintarAte(g, p);
      else if (g?.tipo === 'arrastar' && p) {
        const d = { x: p.x - g.de.x, y: p.y - g.de.y };
        if (!g.andou && Math.hypot(d.x, d.y) < 0.004 * terreno.lado) return;
        g.andou = true;
        const f = (v: number) => Math.max(0, Math.min(terreno.lado, v));
        muda.marco(g.m.id, { x: f(g.m.x + d.x), y: f(g.m.y + d.y) }, 'arrasta');
      } else if (g?.tipo === 'ponto' && p) {
        const l = usar.getState().r.linhas.find((q) => q.id === g.id)!,
          u = g.i === 0 || g.i === l.pontos.length - 1;
        g.andou = true;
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
      const s = usar.getState();
      if (s.f === 'pincel' || s.traco.length) extras();
      if (s.f === 'selecionar' && !g) c.style.cursor = m.achar(x, y) ? 'pointer' : 'default';
      else if (!g) c.style.cursor = 'crosshair';
    };
    const sobe = (e: PointerEvent) => {
      const g = gesto.current;
      gesto.current = null;
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      if (g?.tipo === 'pintar') {
        clearInterval(g.relogio);
        usar.getState().pintou(g.area ?? TUDO, g.antes);
        m.terrenoMudou();
      }
    };
    const sai = () => {
        if (gesto.current?.tipo === 'pintar') return;
        cursor.current = null;
        extras();
      },
      roda = (e: WheelEvent) => {
        e.preventDefault();
        const [x, y] = onde(e);
        m.zoom(Math.exp(e.deltaY * 0.0011), x, y);
      },
      duplo = () => concluirLinha(),
      menu = (e: Event) => e.preventDefault();
    c.addEventListener('pointerdown', baixa);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', sobe);
    c.addEventListener('pointercancel', sobe);
    c.addEventListener('pointerleave', sai);
    c.addEventListener('wheel', roda, { passive: false });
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
      <canvas ref={gl} aria-label="Mapa da região" style={{ touchAction: 'none' }} />
      <canvas ref={cima} className="cima" aria-hidden="true" style={{ pointerEvents: 'none' }} />
    </div>
  );
}
