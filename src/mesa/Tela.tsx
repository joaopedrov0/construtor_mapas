/** O mapa em jogo: liga o motor, as fichas e o mouse. */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Motor, Palco } from '../motor';
import { aoMudar, carregar } from '../pecas';
import { aoCarregar, prontas } from '../texturas';
import { QUADRADO as Q, type Ponto } from '../modelo';
import { comodosEmJogo, nuncaVistos, pintarNevoa } from './comodos';
import { Fichas } from './fichas';
import {
  agora,
  alturaEm,
  andarCom,
  avisar,
  campo,
  desfazer,
  indice,
  novaFicha,
  passarVez,
  tirarFicha,
  tocarPorta,
  tochas,
  usar,
  viagem,
  type Ficha,
} from './estado';
import { ativas, parada, tipoDe } from './condicoes';
import {
  cabe as cabeAli,
  encaixa,
  portaEm,
  portaFechadaEntre,
  pousar,
  superficie,
  visto,
  type Passo,
} from './regras';

export let motor: Motor | null = null;
const metros = (q: number) => (q * Q).toLocaleString('pt-BR') + ' m',
  quadros = (n: number) => `${n} ${n === 1 ? 'quadrado' : 'quadrados'}`;
export const enquadrar = () => motor?.enquadrar();
export const aproximar = (f: number) => {
  const b = motor?.tela.getBoundingClientRect();
  if (b) motor!.aproximar(f, b.left + b.width / 2, b.top + b.height / 2);
};
export const centrar = (f: Ficha) => {
  const m = motor;
  if (!m) return;
  m.alvo.x = f.x * Q;
  m.alvo.z = f.y * Q;
  m.desenhar();
};

/** Leva a câmera até a ficha só quando ela está fora da parte livre da tela. */
const buscar = (f: Ficha) => {
  const m = motor;
  if (!m) return;
  m.posicionarJa();
  const b = m.tela.getBoundingClientRect(),
    g = m.margens(),
    q = new THREE.Vector3(f.x * Q, m.alvo.y, f.y * Q).project(m.cam),
    x = ((q.x + 1) / 2) * b.width,
    y = ((1 - q.y) / 2) * b.height;
  if (x < 60 || y < g.topo + 40 || x > b.width - g.dir - 40 || y > b.height - g.base - 60)
    centrar(f);
};

export function Tela() {
  const cvs = useRef<HTMLCanvasElement>(null),
    area = useRef<HTMLDivElement>(null),
    nomes = useRef<HTMLDivElement>(null),
    nota = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const S = usar.getState,
      cv = cvs.current!,
      el = area.current!,
      palco = new Palco(cv, true),
      m = (motor = new Motor(el, palco)),
      fichas = new Fichas(m),
      lado = S().espelho;
    m.zoom = 20;
    m.margens = () =>
      lado
        ? { topo: S().mesa?.combate ? 84 : 10, base: 10, dir: 0 }
        : { topo: S().mesa?.combate ? 146 : 84, base: 70, dir: el.clientWidth > 1000 ? 360 : 60 };
    if (import.meta.env.DEV)
      Object.assign(window, { usarMesa: usar, motorMesa: m, campoMesa: campo, vistoMesa: visto });
    // ---- névoa
    let tex: THREE.DataTexture | null = null,
      vendo: Uint8Array = new Uint8Array(0);
    const nevoa = () => {
      const s = S(),
        k = s.mesa;
      if (!k) return;
      const c = campo(k.p),
        an = k.p.andares[s.andar]?.id;
      if (!an) return;
      vendo = agora(k, an);
      const so = s.papel === 'mestre' && !k.fichas.some((f) => f.lado === 'jogador');
      /* sem personagens, o mestre está preparando o mapa */ if (!s.nevoa || so) {
        m.nevoa = null;
        return m.desenhar();
      }
      const n = c.w * c.h;
      if (!tex || tex.image.width !== c.w || tex.image.height !== c.h) {
        tex?.dispose();
        tex = new THREE.DataTexture(new Uint8Array(n * 4), c.w, c.h);
        tex.minFilter = tex.magFilter = THREE.LinearFilter;
        tex.unpackAlignment = 1;
      }
      const d = tex.image.data as Uint8Array;
      pintarNevoa(d, k, s.andar, vendo, c);
      tex.needsUpdate = true;
      m.nevoa = {
        mapa: tex,
        area: [c.x * Q, c.y * Q, (c.w / c.k) * Q, (c.h / c.k) * Q],
        claro: s.papel === 'mestre' ? [0.5, 0.75] : [0, 0.3],
      };
      m.desenhar();
    };
    // ---- fichas: onde estão, contando o passeio em andamento e o arrasto
    let arrasto: { f: Ficha; q: Passo; mexeu: boolean; x: number; y: number; alt: boolean } | null =
        null,
      passeio: { id: string; passos: Passo[]; t0: number; dura: number } | null = null,
      passo0 = 0;
    const alto = (p: Ponto & { alto?: number }, i: number) =>
        m.alvo.y + (p.alto ?? alturaEm(S().mesa!.p, i, p.x, p.y).h),
      em = (p: Ponto & { alto?: number }, i = S().andar) =>
        new THREE.Vector3(p.x * Q, alto(p, i), p.y * Q);
    const aparece = (f: Ficha) => {
      const s = S();
      return (
        s.papel === 'mestre' ||
        (!f.oculta && (!s.nevoa || f.lado === 'jogador' || visto(vendo, campo(s.mesa!.p), f)))
      );
    };
    const lugar = (f: Ficha) => {
      const s = S();
      if (passeio?.id === f.id) {
        const t =
            Math.min(1, (performance.now() - passeio.t0) / passeio.dura) *
            (passeio.passos.length - 1),
          i = Math.min(passeio.passos.length - 2, Math.floor(t)),
          a = passeio.passos[i],
          b = passeio.passos[i + 1],
          k = t - i,
          q = k < 0.5 && a.andar !== b.andar ? a : b;
        if (q.andar !== s.andar) return null;
        if (a.andar !== b.andar) return em(b, b.andar);
        const u = em(a, a.andar),
          v = em(b, b.andar);
        return u.lerp(v, k);
      }
      return s.mesa!.p.andares[s.andar]?.id === f.andar && aparece(f) ? em(f) : null;
    };
    const por = () => {
      const s = S();
      if (s.mesa) {
        fichas.por(s.mesa.fichas, lugar, s.papel === 'mestre' ? s.sel : null, s.mesa.combate?.vez);
        rotulos();
      }
    };
    const acender = () => {
      const s = S();
      if (!s.mesa) return;
      const j = passeio,
        q =
          j &&
          j.passos[
            Math.min(
              j.passos.length - 1,
              Math.round(((performance.now() - j.t0) / j.dura) * (j.passos.length - 1)),
            )
          ];
      m.acender(
        tochas(
          s.mesa,
          (f) => s.papel === 'mestre' || !f.oculta,
          (f) =>
            j && q && f.id === j.id ? { x: q.x, y: q.y, andar: s.mesa!.p.andares[q.andar].id } : f,
        ),
      );
    };
    let onde = -1,
      salas: string[] = [],
      ocultos: string[] = [];
    const emJogo = () => {
        const { mesa, andar } = S();
        return mesa ? comodosEmJogo(mesa.p, andar, mesa.fichas, passeio?.passos) : [];
      },
      /** Só para os jogadores: o mestre vê todos os objetos. */
      porVer = () => {
        const { mesa, andar, nevoa, papel } = S(),
          an = mesa?.p.andares[andar];
        return an && nevoa && papel === 'jogadores'
          ? nuncaVistos(an, mesa.visto[an.id], campo(mesa.p))
          : [];
      },
      /** Só remonta a cena quando alguém troca de cômodo ou descobre um objeto. */
      seguir = () => {
        if (emJogo().join() !== salas.join() || porVer().join() !== ocultos.join()) ver(false);
      };
    const marchar = () => {
      if (!passeio) return;
      const k = performance.now() - passeio.t0;
      if (k >= passeio.dura) {
        passeio = null;
        seguir();
      }
      const n = passeio ? Math.round((k / passeio.dura) * (passeio.passos.length - 1)) : -1;
      if (n !== onde) {
        onde = n;
        if (S().mesa!.fichas.some((f) => f.luz)) acender();
      }
      por();
      if (passeio) requestAnimationFrame(marchar);
    };
    // ---- nomes sobre o mapa
    const tags = new Map<string, HTMLDivElement>(),
      rotulos = () => {
        const s = S(),
          caixa = nomes.current;
        if (!caixa || !s.mesa) return;
        const b = el.getBoundingClientRect(),
          ids = new Set(s.mesa.fichas.map((f) => f.id));
        for (const [k, d] of tags)
          if (!ids.has(k)) {
            d.remove();
            tags.delete(k);
          }
        for (const f of s.mesa.fichas) {
          let d = tags.get(f.id);
          const q = fichas.pecas.get(f.id),
            v = q?.grupo.visible;
          if (!d) {
            d = document.createElement('div');
            d.className = 'nome-ficha';
            d.append(
              document.createElement('span'),
              document.createElement('i'),
              document.createElement('b'),
            );
            caixa.append(d);
            tags.set(f.id, d);
          }
          d.hidden = !v;
          if (!v || !q) continue;
          const p = q.grupo.position.clone().project(m.cam),
            px = (b.height / m.zoom) * f.tam * Q;
          d.style.transform = `translate(${((p.x + 1) / 2) * b.width}px, ${((1 - p.y) / 2) * b.height + px * (m.v.inclinada ? 0.34 : 0.5)}px) translateX(-50%)`;
          const nome = d.firstElementChild as HTMLElement,
            vida = d.children[1] as HTMLElement,
            marcas = d.children[2] as HTMLElement,
            cs = ativas(f, s.mesa.combate),
            sinal = cs.map((q) => q.nome).join('|'),
            mostra = px > 26 || f.id === s.sel;
          nome.textContent = f.nome + (f.oculta ? ' (oculta)' : '');
          nome.hidden = !mostra;
          marcas.hidden = !cs.length || !mostra;
          if (marcas.dataset.k !== sinal) {
            marcas.dataset.k = sinal;
            marcas.innerHTML =
              cs
                .slice(0, 5)
                .map((q) => {
                  const t = tipoDe(q.nome);
                  return `<svg viewBox="0 0 24 24" style="color:${t.cor}"><path d="${t.icone}"/></svg>`;
                })
                .join('') + (cs.length > 5 ? `<em>+${cs.length - 5}</em>` : '');
          }
          d.classList.toggle('da-vez', f.id === s.mesa.combate?.vez);
          vida.hidden = !f.vidaMax || (s.papel !== 'mestre' && f.lado !== 'jogador');
          if (f.vidaMax) {
            const k = Math.max(0, Math.min(1, (f.vida ?? 0) / f.vidaMax));
            vida.style.setProperty('--k', k * 100 + '%');
            vida.style.setProperty('--c', k > 0.5 ? '#6fbf73' : k > 0.25 ? '#e0b03c' : '#e0604f');
          }
        }
      };
    palco.aoDesenhar = rotulos;
    // ---- estado
    const ver = (nova: boolean) => {
      const s = S();
      if (!s.mesa) return;
      salas = emJogo();
      ocultos = porVer();
      m.atualizar(s.mesa.p, {
        inclinada: s.inclinada,
        isolar: true,
        andar: Math.min(s.andar, s.mesa.p.andares.length - 1),
        atual: salas,
        ocultos,
      });
      if (nova) m.enquadrar();
      m.posicionarJa();
    };
    const abrir = async () => {
      const p = S().mesa!.p;
      usar.setState({ carregando: 'Montando a mesa…' });
      const pronto = () =>
          Promise.race([prontas(), new Promise((r) => setTimeout(r, 15000))]).then(() =>
            usar.setState({ carregando: null }),
          ),
        e = await carregar(p, pronto);
      if (e.length) avisar(e.join(' '));
    };
    const sai = [
      aoMudar(() => {
        palco.recatalogar();
      }),
      aoCarregar(() => palco.todos()),
      usar.subscribe((s, a) => {
        if (!s.mesa) return;
        const outra = !a.mesa || a.mesa.p.andares[0].id !== s.mesa.p.andares[0].id,
          muda = s.mesa.p !== a.mesa?.p || s.andar !== a.andar || s.inclinada !== a.inclinada;
        if (s.marcha && s.marcha !== a.marcha && s.marcha.n !== passo0) {
          passo0 = s.marcha.n;
          if (s.aviso?.startsWith('Não há caminho'))
            setTimeout(() => usar.setState({ aviso: null }));
          const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (!calmo && a.mesa) {
            passeio = {
              id: s.marcha.id,
              passos: s.marcha.passos,
              t0: performance.now(),
              dura: Math.min(1600, 110 * s.marcha.passos.length),
            };
            requestAnimationFrame(marchar);
          }
        }
        if (muda) ver(outra);
        else if (s.mesa !== a.mesa || s.nevoa !== a.nevoa || s.papel !== a.papel) seguir();
        if (outra) void abrir();
        if (a.por && !s.por) limpa();
        if (muda || s.mesa !== a.mesa || s.nevoa !== a.nevoa || s.papel !== a.papel) {
          nevoa();
          if (muda || s.mesa?.fichas !== a.mesa?.fichas || s.papel !== a.papel) acender();
        }
        por();
        const vez = s.mesa.combate?.vez;
        if (vez && a.mesa && !outra && vez !== a.mesa.combate?.vez) {
          const f = s.mesa.fichas.find((k) => k.id === vez);
          if (f && s.mesa.p.andares[s.andar]?.id === f.andar && aparece(f)) buscar(f);
        } else if (lado && s.andar !== a.andar && !outra) {
          const f = s.mesa.fichas.find((f) => f.id === s.marcha?.id);
          if (f) centrar(f);
        }
      }),
    ];
    const cabe = () => {
        palco.redimensionar(el.clientWidth, el.clientHeight);
        if (lado && m.p) m.enquadrar();
        palco.todos();
      },
      ro = new ResizeObserver(cabe);
    cabe();
    ro.observe(el);
    if (S().mesa) {
      ver(true);
      nevoa();
      acender();
      por();
      void abrir();
    }
    // ---- mouse
    /** Ponto do chão sob o cursor: desce até o olhar encontrar piso, degrau ou ponte. */
    const chao = (x: number, y: number): Passo | null => {
      const s = S(),
        p = s.mesa?.p;
      if (!p) return null;
      const f = m.faixa,
        topo = f.max + p.andares[s.andar].altura + 0.5;
      if (m.v.inclinada)
        for (let h = topo; h >= f.min - 0.3; h -= 0.15) {
          const q = m.ponto(x, y, h);
          const u = q && superficie(p, s.andar, q.x, q.y);
          if (q && u!.h >= h - 0.02) return { ...q, andar: u!.andar };
        }
      const q = m.ponto(x, y);
      return q && { ...q, andar: superficie(p, s.andar, q.x, q.y).andar };
    };
    /** Ficha sob o cursor, pelo desenho dela na tela. */
    const fichaEm = (x: number, y: number): Ficha | undefined => {
      const s = S(),
        b = el.getBoundingClientRect();
      let r: Ficha | undefined,
        z = Infinity;
      for (const f of s.mesa?.fichas ?? []) {
        const q = fichas.pecas.get(f.id);
        if (!q?.grupo.visible) continue;
        const pe = q.grupo.position.clone().project(m.cam),
          c = q.disco.getWorldPosition(new THREE.Vector3()).project(m.cam),
          px = ((b.height / m.zoom) * f.tam * Q) / 2,
          dist = (v: THREE.Vector3) =>
            Math.hypot(
              ((v.x + 1) / 2) * b.width + b.left - x,
              ((1 - v.y) / 2) * b.height + b.top - y,
            );
        if ((dist(c) < px * 0.85 || dist(pe) < px * 0.6) && pe.z < z) {
          z = pe.z;
          r = f;
        }
      }
      return r;
    };
    const dizer = (t: string, x: number, y: number, ruim = false) => {
      const n = nota.current;
      if (!n) return;
      n.textContent = t;
      n.classList.toggle('ruim', ruim);
      n.style.left = x + 18 + 'px';
      n.style.top = y + 14 + 'px';
    };
    let puxa: { x: number; y: number; gira: boolean; sel: boolean; mexeu: boolean } | null = null,
      ultima = '';
    /** Viagem do arrasto. Com Alt, a ficha vai direto, sem ligar para paredes. */
    const plano = () => {
      const s = S(),
        a = arrasto!,
        p = s.mesa!.p,
        i = s.andar;
      if (a.alt) {
        const q = pousar(p, i, a.q, a.f.tam),
          v = {
            custo: Math.max(Math.abs(q.x - a.f.x), Math.abs(q.y - a.f.y)),
            passos: [{ x: a.f.x, y: a.f.y, andar: i }, q] as Passo[],
          };
        return v;
      }
      return viagem(p, i, a.f, a.q, a.f.tam, a.q.andar);
    };
    const limpa = () => {
      m.mostrar({});
      dizer('', 0, 0);
      ultima = '';
    };
    const previa = (x: number, y: number) => {
      const s = S(),
        a = arrasto!,
        i = s.andar,
        v = plano(),
        alvo = encaixa(a.q, a.f.tam),
        n = a.f.tam,
        quadro = (q: Ponto): [number, number][] => {
          const r: [number, number][] = [];
          for (let j = 0; j < n; j++)
            for (let k = 0; k < n; k++)
              r.push([Math.floor(q.x - n / 2 + k + 0.01), Math.floor(q.y - n / 2 + j + 0.01)]);
          return r;
        },
        k = [alvo.x, alvo.y, a.alt, !!v].join();
      if (k !== ultima) {
        ultima = k;
        const cel = v
          ? v.passos.filter((q) => q.andar === i && q.alto === undefined).flatMap(quadro)
          : quadro(alvo);
        m.mostrar({ celulas: [...new Map(cel.map((c) => [c.join(), c])).values()], apagar: !v });
      }
      const c = s.mesa!.combate,
        preso = a.alt ? undefined : parada(a.f, c),
        ja = c?.vez === a.f.id && !a.alt ? c.andou : 0,
        passou = !!a.f.passo && !!v && ja + v.custo > a.f.passo,
        resta =
          c?.vez === a.f.id && a.f.passo && v && !a.alt
            ? `\nSobram ${metros(a.f.passo - ja - v.custo)} nesta vez`
            : '';
      const u = v?.passos.at(-1),
        troca = u && u.andar !== i;
      dizer(
        v
          ? `${metros(v.custo)} · ${quadros(v.custo)}${troca ? `\n${u.andar > i ? 'Sobe para' : 'Desce para'} ${s.mesa!.p.andares[u.andar].nome}` : u?.alto !== undefined ? '\nPara na escada' : ''}${passou ? `\nPassa do deslocamento de ${metros(a.f.passo)}${ja ? `; já andou ${metros(ja)}` : ''}` : resta}${preso ? `\n${preso}: não sai do lugar` : ''}`
          : portaFechadaEntre(s.mesa!.p.andares[i], a.f, alvo)
            ? 'Porta fechada no caminho.\nClique nela para abrir.'
            : !cabeAli(s.mesa!.p, i, alvo, a.f.tam)
              ? 'A ficha não cabe ali.'
              : 'Não há caminho.\nCom Alt, a ficha passa por tudo.',
        x,
        y,
        !v || passou || !!preso,
      );
    };
    const desce = (e: PointerEvent) => {
      const s = S();
      if (!s.mesa) return;
      el.setPointerCapture(e.pointerId);
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (e.button === 0 && !lado) {
        if (s.por) {
          const q = chao(e.clientX, e.clientY);
          if (q) {
            novaFicha(s.por, pousar(s.mesa.p, s.andar, q));
            limpa();
          }
          return;
        }
        const f = fichaEm(e.clientX, e.clientY);
        if (f) {
          passeio = null;
          usar.setState({ sel: f.id });
          arrasto = {
            f,
            q: { x: f.x, y: f.y, andar: s.andar },
            mexeu: false,
            x: e.clientX,
            y: e.clientY,
            alt: e.altKey,
          };
          return;
        }
      }
      puxa = {
        x: e.clientX,
        y: e.clientY,
        gira: e.button !== 0 && e.shiftKey,
        sel: e.button === 0,
        mexeu: false,
      };
    };
    const move = (e: PointerEvent) => {
      const s = S();
      if (!s.mesa) return;
      const { clientX: x, clientY: y } = e;
      if (arrasto) {
        if (!arrasto.mexeu && Math.hypot(x - arrasto.x, y - arrasto.y) < 6) return;
        arrasto.mexeu = true;
        arrasto.alt = e.altKey;
        const q = chao(x, y);
        if (q) {
          arrasto.q = q;
          previa(x, y);
        }
        return;
      }
      if (puxa) {
        const dx = x - puxa.x,
          dy = y - puxa.y;
        if (!puxa.mexeu && Math.hypot(dx, dy) < 5) return;
        puxa.mexeu = true;
        puxa.x = x;
        puxa.y = y;
        if (puxa.gira) m.girar(dx);
        else m.mover(dx, dy);
        por();
        return;
      }
      if (lado) return;
      if (s.por) {
        const q = chao(x, y);
        if (q) {
          const c = encaixa(q);
          m.mostrar({ celulas: [[Math.floor(c.x), Math.floor(c.y)]] });
        }
        return;
      }
      const f = fichaEm(x, y),
        q = !f && chao(x, y),
        k = q && portaEm(s.mesa.p.andares[s.andar], q),
        t = f ? 'f' + f.id : k ? 'p' + k.p.x + k.p.y + k.aberta : '';
      if (t !== ultima) {
        ultima = t;
        m.mostrar(k ? { aresta: [k.p, k.q] } : {});
        el.style.cursor = f ? 'grab' : k ? 'pointer' : 'default';
      }
      dizer(k ? (k.aberta ? 'Fechar porta' : 'Abrir porta') : '', x, y);
    };
    const solta = (e: PointerEvent) => {
      const s = S();
      if (arrasto) {
        const a = arrasto;
        if (a.mexeu) {
          const v = plano();
          if (v) {
            if (v.passos.length > 1) andarCom(a.f.id, v.passos, a.alt ? 0 : v.custo);
          } else avisar('Não há caminho até lá. Segure Alt para a ficha passar por tudo.');
        }
        arrasto = null;
        limpa();
        por();
        return;
      }
      if (puxa) {
        const { mexeu, sel } = puxa;
        puxa = null;
        if (!mexeu && sel && !lado) {
          const q = chao(e.clientX, e.clientY),
            k = q && portaEm(s.mesa!.p.andares[s.andar], q);
          if (k) {
            limpa();
            tocarPorta(k);
          } else if (s.sel) usar.setState({ sel: null });
        }
      }
    };
    const cancela = () => {
      arrasto = null;
      puxa = null;
      limpa();
    };
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      if (!S().mesa) return;
      m.aproximar(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY);
      por();
    };
    const tecla = (e: KeyboardEvent) => {
      const s = S(),
        t = e.target as HTMLElement;
      if (
        !s.mesa ||
        (/INPUT|SELECT|TEXTAREA/.test(t.tagName) && (t as HTMLInputElement).type !== 'range')
      )
        return;
      if (e.key === 'Alt' && arrasto) {
        e.preventDefault();
        return;
      }
      if (lado) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        return desfazer();
      }
      if (e.key === 'Escape') {
        cancela();
        usar.setState({ por: null, sel: null });
        return;
      }
      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat)
        return passarVez(1);
      const f = s.mesa.fichas.find((k) => k.id === s.sel);
      if (!f) return;
      if (e.key === 'Delete') return tirarFicha(f.id);
      const d = (
        { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<
          string,
          [number, number]
        >
      )[e.key];
      if (
        !d ||
        (/BUTTON/.test(t.tagName) && t.closest('[role=group]')) ||
        (t as HTMLInputElement).type === 'range'
      )
        return;
      e.preventDefault();
      const i = indice(s.mesa.p, f.andar),
        g = (-Math.round(m.az / (Math.PI / 2)) * Math.PI) / 2,
        x = Math.round(d[0] * Math.cos(g) - d[1] * Math.sin(g)),
        y = Math.round(d[0] * Math.sin(g) + d[1] * Math.cos(g)),
        q = { x: f.x + x, y: f.y + y };
      if (e.altKey)
        return andarCom(f.id, [{ x: f.x, y: f.y, andar: i }, pousar(s.mesa.p, i, q, f.tam)]);
      const v = viagem(s.mesa.p, i, f, q, f.tam);
      if (
        v &&
        v.custo <=
          (f.alto !== undefined ||
          v.passos.at(-1)!.alto !== undefined ||
          v.passos.at(-1)!.andar !== i
            ? 6
            : 1)
      )
        andarCom(f.id, v.passos, v.custo);
    };
    const nada = (e: Event) => e.preventDefault(),
      fim = new AbortController(),
      { signal } = fim;
    el.addEventListener('pointerdown', desce, { signal });
    el.addEventListener('pointermove', move, { signal });
    el.addEventListener('pointerup', solta, { signal });
    el.addEventListener('pointercancel', cancela, { signal });
    el.addEventListener('wheel', roda, { passive: false, signal });
    el.addEventListener('contextmenu', nada, { signal });
    addEventListener('keydown', tecla, { signal });
    return () => {
      sai.forEach((f) => f());
      ro.disconnect();
      fim.abort();
      nomes.current?.replaceChildren();
      palco.descartar();
      tex?.dispose();
      tags.clear();
      motor = null;
    };
  }, []);
  return (
    <>
      <div className="palco">
        <canvas ref={cvs} aria-label="Mapa em jogo" />
      </div>
      <div className="tela inteira" ref={area} />
      <div className="nomes" ref={nomes} aria-hidden="true" />
      <p className="medida junto" ref={nota} role="status" />
    </>
  );
}
