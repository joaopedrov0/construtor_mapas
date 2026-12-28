import { useEffect, useRef } from 'react';
import { CATALOGO } from './catalogo';
import {
  criarCaverna,
  criarMuralha,
  fecharContorno,
  noAndar,
  noTeto,
  preencher,
  soAjusta,
  usar,
  vistaAtual,
} from './estado';
import { INCLINACAO, Motor, Palco, type Previa } from './motor';
import { enfileirar, espalhar, LIMITE } from './plantio';
import {
  base,
  igual,
  vizinhos,
  ambienteEm,
  apagarArea,
  arestasDe,
  celulasRet,
  chave,
  circulo,
  contornoReto,
  celulasContorno,
  dentro,
  linha,
  mudarAresta,
  nivelar,
  nivelEm,
  novoId,
  retDe,
  type Andar,
  type Caminho,
  type Escada,
  type Modelo,
  type TipoAresta,
  type NoTelhado,
  type Objeto,
  type Ponto,
  QUADRADO,
} from './modelo';
import {
  atravessa,
  AVISO_PAREDE,
  cabe,
  dobrada,
  ingreme,
  lance,
  limpaCaminho,
  naEscada,
  precisa,
} from './escadas';
import { def, emCima, encaixar, sobre, transformar, norm, viradoNaParede } from './objetos';
import { estiloDe } from './estilos';
import { emCima as emCimaDe } from './cruzar';
import { planta as doMuro, salao, tunel } from './tracos';
import {
  andaresDaPonte,
  apresentar,
  caminhoEm,
  ehPonte,
  perfil,
  pistaDe,
  pontoNaPonte,
  RAMPA_MAX,
  suave,
} from './caminhos';
import { impede } from './noTelhado';
import { casaPerto, obras, ocupado, Pincelada, vazio, type Relevo } from './relevo';
import { aoMudar, carregar, carregarEstilo } from './pecas';
import { aoCarregar, prontas } from './texturas';
import { rastro } from './aberturas';
import { abrirPontas, alinhar } from './passagens';
import { formaPerto, lados, mudarForma, ponteiro, projeta, trechos } from './paredes';

/** A vista principal, e a planta que fica ao lado dela. */
export let motor: Motor | null = null,
  planta: Motor | null = null;
const quadros = new Set<() => void>();
/** Avisa a cada quadro desenhado, para acompanhar a cena com elementos da página. */
export const aoDesenhar = (f: () => void) => {
  quadros.add(f);
  return () => {
    quadros.delete(f);
  };
};
export const enquadrar = () => {
  planta?.enquadrar();
  motor?.enquadrar();
};
const vistasAbertas = () => [planta, motor].filter((m) => m !== null),
  anota = () => {
    if (motor)
      usar.getState().por({
        rumo: ((Math.round((motor.giro * 180) / Math.PI) % 360) + 360) % 360,
        queda: Math.round((motor.inc * 180) / Math.PI),
      });
  };
/** O giro vale para todas as vistas: lado a lado, elas nunca se desencontram. O ângulo só muda na câmera livre. */
export const girarVistas = (dx: number) => {
  for (const m of vistasAbertas()) m.girar(dx);
  anota();
};
export const inclinarVistas = (graus: number) => {
  if (!usar.getState().livre) return;
  for (const m of vistasAbertas()) m.inclinar((graus * Math.PI) / 180);
  anota();
};
const camera = (giro: number, inc: number) => {
  for (const m of vistasAbertas()) {
    m.girar((m.giro - giro) / 0.008);
    m.giro = giro;
    m.inclinar(inc - m.inc);
    m.inc = inc;
  }
  anota();
};
export const voltarGiro = () => camera(0, INCLINACAO);
/** A câmera livre e as vistas fixas guardam cada uma o próprio giro. */
let guardada: { giro: number; inc: number } | null = null;
const trocarCamera = () => {
  const m = motor!,
    q = guardada;
  guardada = { giro: m.giro, inc: m.inc };
  if (q) camera(q.giro, usar.getState().livre ? q.inc : INCLINACAO);
  else anota();
};
const piso = (p: Ponto): Ponto => ({ x: Math.floor(p.x), y: Math.floor(p.y) });
function arestaEm(p: Ponto): string {
  const rx = Math.round(p.x),
    ry = Math.round(p.y);
  return Math.abs(p.x - rx) < Math.abs(p.y - ry)
    ? `v,${rx},${Math.floor(p.y)}`
    : `h,${Math.floor(p.x)},${ry}`;
}
/** Parede sob o cursor: da malha ou livre, a que estiver mais perto. */
function paredeEm(
  an: Andar,
  p: Ponto,
): { malha: string; linha: [Ponto, Ponto] } | { forma: string; s: number; linha: [Ponto, Ponto] } {
  const k = arestaEm(p),
    [o, x, y] = k.split(',').map((v, i) => (i ? +v : v)) as [string, number, number],
    f = formaPerto(an, p, 0.4),
    d = Math.min(Math.abs(p.x - Math.round(p.x)), Math.abs(p.y - Math.round(p.y)));
  if (f && (f.d <= d + 0.05 || !arestasDe(an).some((a) => a.chave === k))) {
    const ls = lados(f.f);
    return {
      forma: f.f.id,
      s: f.s,
      linha: [ponteiro(ls, f.f.fechada, f.s - 0.5), ponteiro(ls, f.f.fechada, f.s + 0.5)],
    };
  }
  return { malha: k, linha: [{ x, y }, o === 'h' ? { x: x + 1, y } : { x, y: y + 1 }] };
}
const noVao = (a: Andar, k: ReturnType<typeof paredeEm>, f: TipoAresta, m?: Modelo) =>
  'malha' in k ? mudarAresta(a, k.malha, f, m) : mudarForma(a, k.forma, k.s, f, m);
const cheia = (p: Ponto[]) => (contornoReto(p) ? celulasContorno(p) : undefined);

export function Tela() {
  const ref = useRef<HTMLCanvasElement>(null),
    esq = useRef<HTMLDivElement>(null),
    dir = useRef<HTMLDivElement>(null),
    nota = useRef<HTMLParagraphElement>(null),
    s = usar(),
    { dupla, divisao } = s,
    puxando = useRef(false);
  useEffect(() => {
    const palco = new Palco(ref.current!, usar.getState().andando),
      telas = [esq.current!, dir.current!],
      principal = (motor = new Motor(telas[1], palco));
    let m = principal;
    if (import.meta.env.DEV) Object.assign(window, { motor: m, palco, usar });
    const vistas = () => (planta ? [planta, principal] : [principal]),
      margens = (t: HTMLElement) => () => ({
        topo: 84,
        base: Math.min(210, t.clientHeight * 0.3),
        dir: t !== telas[1] ? 0 : t.clientWidth > 1000 ? 400 : 80,
      });
    principal.margens = margens(telas[1]);
    palco.aoDesenhar = () => quadros.forEach((f) => f());
    const ver = () => {
      const s = usar.getState();
      for (const m of vistas()) m.linhasDeAltura = s.ferramenta === 'relevo';
      planta?.atualizar(s.p, { inclinada: false, isolar: true, andar: s.andar });
      principal.atualizar(s.p, {
        inclinada: s.inclinada,
        isolar: s.isolar,
        andar: s.andar,
        ...(s.interior && !s.isolar
          ? {
              interior: true,
              escadas: s.raioX,
              afasta: s.afasta,
              ate: s.ate
                ? Math.max(
                    0,
                    s.p.andares.findIndex((a) => a.id === s.ate),
                  )
                : s.p.andares.length - 1,
            }
          : {}),
      });
    };
    /** Abre ou fecha a planta ao lado. */
    const dividir = () => {
      const s = usar.getState();
      if (s.dupla === !!planta) return;
      if (s.dupla) {
        planta = new Motor(telas[0], palco);
        planta.margens = margens(telas[0]);
        planta.giro = principal.giro;
        planta.inc = principal.inc;
      } else {
        planta!.descartar();
        planta = null;
        m = principal;
      }
      if (import.meta.env.DEV) Object.assign(window, { planta });
    };
    /** A prévia aparece nas duas vistas do andar. */
    const mostrar = (q: Previa) => {
        for (const v of vistas()) v.mostrar(v === m || (v.v.isolar && m.v.isolar) ? q : {});
      },
      esconder = (ids: string[]) => {
        for (const v of vistas()) v.esconder(ids);
      },
      riscar = (r: Relevo | null) => {
        for (const v of vistas()) v.riscar(r);
      };
    /** Mover e aproximar levam as duas vistas juntas para o mesmo lugar. */
    const juntas = (f: () => void) => {
      const a = m.alvo.clone(),
        z = m.zoom;
      f();
      const o = vistas().find((v) => v !== m);
      if (!o) return;
      o.alvo.x += m.alvo.x - a.x;
      o.alvo.z += m.alvo.z - a.z;
      o.zoom = Math.max(4, Math.min(300, (o.zoom * m.zoom) / z));
      o.desenhar();
    };
    let inicio: Ponto | null = null,
      ultimo: Ponto | null = null,
      pincel = new Map<string, [number, number]>(),
      contorno: (Ponto & { /** andar em que foi marcado */ andar?: string })[] = [],
      arrasto: { x: number; y: number; girar: boolean } | null = null,
      mouse: Ponto | null = null,
      tela0 = { x: 0, y: 0 },
      solto = false,
      movendo: {
        o: Objeto;
        /** já estava selecionada */ ja: boolean;
        dx: number;
        dy: number;
        h: number;
        de: { x: number; y: number };
        ativo: boolean;
      } | null = null;
    /** Ponto do piso sob o cursor, contando os pisos mais altos. */
    const chao = (px: number, py: number): Ponto | null => {
      const s = usar.getState(),
        an = s.p.andares[s.andar],
        hs = [
          ...new Set([...Object.values(an.niveis ?? {}), ...an.formas.map((f) => f.nivel ?? 0)]),
        ]
          .filter((h) => h > 0)
          .sort((a, b) => b - a);
      // com relevo ou ponte, procura de cima para baixo onde o olhar encontra o chão
      if (m.v.inclinada && ((!s.andar && an.relevo) || m.temPonte(s.andar))) {
        const k = m.faixa,
          min = k.min - (s.andar ? an.altura / 2 : 0),
          alto = k.max + Math.max(4, an.altura);
        let acima = alto;
        for (let h = alto; h >= min - 0.3; h -= 0.3) {
          const q = m.ponto(px, py, h);
          if (!q || m.solo(q.x, q.y) < h) {
            acima = h;
            continue;
          }
          let a = h,
            b = acima,
            r = q;
          for (let i = 0; i < 6; i++) {
            const c = (a + b) / 2,
              t = m.ponto(px, py, c);
            if (t && m.solo(t.x, t.y) >= c) {
              a = c;
              r = t;
            } else b = c;
          }
          return r;
        }
      }
      // nos andares de cima, cada casa tem o próprio nível
      const o = s.andar ? obras(an) : null;
      if (o)
        for (const h of [...new Set(o.casas.flatMap((c) => [0, ...hs].map((v) => c.y + v)))].sort(
          (a, b) => b - a,
        )) {
          const q = m.ponto(px, py, h);
          if (!q) continue;
          const c = o.casas[casaPerto(o, q.x, q.y)],
            n = ocupado(o, q.x, q.y) ? nivelEm(an, q.x, q.y) : c?.y;
          if (n !== undefined && Math.abs(n - h) < 0.01) return q;
        }
      for (const h of o ? [] : hs) {
        const q = m.ponto(px, py, h);
        if (q && nivelEm(an, q.x, q.y) >= h - 0.001) return q;
      }
      return m.ponto(px, py);
    };
    /** Pontos de escada encaixam no meio e nas linhas dos quadrados; Alt encaixa em um quarto. */
    const passo = (p: Ponto): Ponto => {
      const k = solto ? 4 : 2;
      return { x: Math.round(p.x * k) / k, y: Math.round(p.y * k) / k };
    };
    const tracada = (pts: Ponto[]): Escada | null => {
      const p = limpaCaminho(pts);
      return p.length < 2 ? null : { ...usar.getState().degraus, id: 'nova', pontos: p };
    };
    const escadaEm = (an: Andar, p: Ponto) => an.escadas.find((e) => naEscada(e, an, p));
    let recado = '';
    const vertice = (p: Ponto): Ponto => {
        const k = solto ? 2 : 1;
        return { x: Math.round(p.x * k) / k, y: Math.round(p.y * k) / k };
      },
      meio = (v: number) => Math.round(v * 2) / 2;
    const roda0 = () => {
      const c = { x: meio(inicio!.x), y: meio(inicio!.y) },
        r = Math.max(0.5, meio(Math.hypot(mouse!.x - c.x, mouse!.y - c.y)));
      return { c, r, p: circulo(c, r) };
    };
    /** Onde um pequeno cairia: em cima do móvel mais alto sob o cursor, ou no chão. */
    const pouso = (an: Andar, p: Ponto, fora?: string): Ponto => {
      let r = p,
        h = -Infinity;
      for (const o of an.objetos) {
        const d = def(o);
        if (!d || d.apoio === undefined || o.id === fora) continue;
        const a = m.apoio(an, o) + d.apoio * o.escala,
          q = m.ponto(tela0.x, tela0.y, a);
        if (q && a > h && sobre(o, q)) {
          h = a;
          r = q;
        }
      }
      return r;
    };
    let sorte = Math.random(),
      risco: Pincelada | null = null;
    const novaTrilha = (pts: typeof contorno): Caminho | null => {
      const p = limpaCaminho(pts);
      if (p.length < 2) return null;
      const s = usar.getState(),
        t = s.p.andares[0].id,
        no = (q: (typeof contorno)[number]) => (q.andar && q.andar !== t ? q.andar : undefined),
        de = no(p[0]),
        ate = no(p[p.length - 1]);
      return apresentar(
        {
          ...s.trilha,
          id: 'novo',
          pontos: p.map(({ x, y }) => ({ x, y })),
          ...(ehPonte(s.trilha) ? { ...(de ? { de } : {}), ...(ate ? { ate } : {}) } : {}),
        },
        s.p.caminhos,
      );
    };
    /** Ponta de ponte em andamento: guarda o andar em que está. */
    const marcado = (p: Ponto & { andar?: string }) => {
        const s = usar.getState();
        return { ...p, andar: p.andar ?? s.p.andares[s.andar].id };
      },
      tracandoPonte = () => {
        const s = usar.getState();
        return s.ferramenta === 'caminho' && ehPonte(s.trilha) && contorno.length > 0;
      };
    const tonsDaPorta = () => {
      const { madeira, pedra } = usar.getState().vao.porta;
      return { madeira, pedra };
    };
    const subida = (c: Caminho) => {
      const f = perfil(c, usar.getState().p.andares[0]),
        h = Math.abs(f.B(1) - f.B(0)),
        n = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      return {
        f,
        h,
        texto: `sobe ${n(h)} m em ${n(f.L / QUADRADO)} quadrados`,
        ideal: n(Math.ceil((h / RAMPA_MAX / QUADRADO) * 2) / 2),
      };
    };
    /** Há piso ou ponte nesse ponto do andar? No térreo, sempre há chão. */
    const temPiso = (an: Andar, x: number, y: number) => {
      const s = usar.getState();
      return (
        !s.andar ||
        ambienteEm(an, x, y) !== undefined ||
        pontoNaPonte(s.p.caminhos, an, x, y) !== undefined
      );
    };
    /** Linhas da malha entre o começo do arrasto e o cursor, no sentido mais comprido. */
    const linhaDeParedes = (): string[] => {
      if (!inicio || !mouse) return [];
      const a = { x: Math.round(inicio.x), y: Math.round(inicio.y) },
        dx = mouse.x - inicio.x,
        dy = mouse.y - inicio.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.6) return [];
      const h = Math.abs(dx) >= Math.abs(dy),
        de = h ? Math.min(inicio.x, mouse.x) : Math.min(inicio.y, mouse.y),
        ate = h ? Math.max(inicio.x, mouse.x) : Math.max(inicio.y, mouse.y),
        r: string[] = [];
      for (let k = Math.round(de); k < Math.round(ate); k++)
        r.push(h ? `h,${k},${a.y}` : `v,${a.x},${k}`);
      return r;
    };
    /** Ferramentas de colocar peças. */
    const dePeca = (f: string) =>
      f === 'movel' || f === 'pequeno' || f === 'estrutura' || f === 'jardim';
    /** Peças que a área ou a linha em andamento vai criar. */
    const varias = (pts: Ponto[]): Objeto[] => {
      const s = usar.getState(),
        t = s.pecas[s.ferramenta as 'movel'],
        k = Math.floor(sorte * 1e9);
      if (s.modo === 'linha')
        return enfileirar(s.p, s.andar, pts, t, s.densidade, k, s.giro, s.medidas[t]);
      return inicio && mouse
        ? espalhar(
            s.p,
            s.andar,
            retDe(inicio, piso(mouse)),
            t,
            s.densidade,
            k,
            s.giro,
            s.medidas[t],
          )
        : [];
    };
    const porVarias = (l: Objeto[]) => {
      const s = usar.getState();
      if (!l.length) {
        s.por({ aviso: 'Não há lugar livre para as peças aí.' });
        return;
      }
      s.mudar(noAndar(s.andar, (a) => ({ ...a, objetos: [...a.objetos, ...l] })));
      s.por({
        aviso: `${l.length} ${l.length > 1 ? 'peças colocadas' : 'peça colocada'}${l.length >= LIMITE ? ', o máximo por vez' : ''}.`,
      });
      sorte = Math.random();
    };
    const cantoLinha = (p: Ponto): Ponto => {
      const k = solto ? 20 : 2;
      return { x: Math.round(p.x * k) / k, y: Math.round(p.y * k) / k };
    };
    /** A ponta da ponte encosta na parede de fora que estiver perto, ou em uma passagem aberta nela. */
    const naParede = (p: Ponto): Ponto => {
      const s = usar.getState(),
        an = s.p.andares[s.andar],
        abertas = Object.entries(an.arestas)
          .filter(([, t]) => t === 'aberto')
          .map(([k]) => {
            const [o, x, y] = k.split(','),
              [a, b] = vizinhos(o as 'h', +x, +y);
            return {
              p: { x: +x, y: +y },
              q: o === 'h' ? { x: +x + 1, y: +y } : { x: +x, y: +y + 1 },
              a: an.celulas[a],
              b: an.celulas[b],
            };
          }),
        nasFormas = an.formas
          .filter((f) => f.amb)
          .flatMap((f) =>
            f.aberturas
              .filter((o) => o.tipo === 'aberto')
              .map((o) => {
                const l = lados(f);
                return {
                  p: ponteiro(l, f.fechada, o.s - 0.5),
                  q: ponteiro(l, f.fechada, o.s + 0.5),
                  a: f.amb,
                  b: undefined,
                };
              }),
          );
      let r = p,
        d0 = s.andar ? 1 : 0.7;
      for (const w of [...trechos(an), ...abertas, ...nasFormas]) {
        if (!w.a === !w.b) continue;
        const { t, d } = projeta(w.p, w.q, p);
        if (d < d0) {
          d0 = d;
          const q = { x: w.p.x + (w.q.x - w.p.x) * t, y: w.p.y + (w.q.y - w.p.y) * t },
            reta = (a: number, b: number) => a === b && Number.isInteger(a);
          /* na malha, a ponta fica no meio dos quadrados que vai abrir */ r = reta(w.p.x, w.q.x)
            ? { x: q.x, y: alinhar(q.y, s.trilha.largura) }
            : reta(w.p.y, w.q.y)
              ? { x: alinhar(q.x, s.trilha.largura), y: q.y }
              : q;
        }
      }
      return r;
    };
    /** Perto de um caminho pronto, o ponto encaixa no meio dele, para os dois se ligarem. Alt solta. */
    const ligado = (p: Ponto): Ponto & { andar?: string } => {
      if (solto) return p;
      const s = usar.getState();
      if (ehPonte({ mat: s.trilha.mat })) {
        const q = naParede(p);
        if (q !== p) return q;
        let r: Ponto & { andar?: string } = p,
          d0 = Infinity;
        const ans = s.p.andares,
          pisos = ans.map((_, i) => base(s.p, i));
        for (const c of s.p.caminhos ?? [])
          if (ehPonte(c)) {
            const v = suave(c.pontos, c.reto);
            for (let i = 1; i < v.length; i++) {
              const a = v[i - 1],
                b = v[i],
                { t, d } = projeta(a, b, p);
              if (d < Math.min(d0, c.largura / 2)) {
                d0 = d;
                const x = a.x + (b.x - a.x) * t,
                  y = a.y + (b.y - a.y) * t,
                  f = perfil(c, ans[0]),
                  h = emCimaDe(pistaDe(f), x * QUADRADO, y * QUADRADO, 0.3) ?? 0,
                  n = pisos.reduce(
                    (m, z, i) => (Math.abs(z - h) < Math.abs(pisos[m] - h) ? i : m),
                    0,
                  );
                /* a ponta fica no andar em que a outra ponte passa, não no que está aberto */ r = {
                  x,
                  y,
                  andar: ans[f.de || f.ate ? n : 0].id,
                };
              }
            }
          }
        return r;
      }
      let r = p,
        d0 = Infinity;
      for (const c of usar.getState().p.caminhos ?? [])
        if (!ehPonte(c))
          for (let i = 1; i < c.pontos.length; i++) {
            const a = c.pontos[i - 1],
              b = c.pontos[i],
              { t, d } = projeta(a, b, p);
            if (d < Math.min(d0, Math.max(0.4, c.largura / 2))) {
              d0 = d;
              r = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
            }
          }
      return r;
    };
    let chegou: number | null = null; // giro escolhido ao chegar em uma parede livre: G vira a partir dali
    const novoObjeto = (): Objeto | null => {
      const s = usar.getState(),
        g = s.ferramenta;
      if (!mouse || (g !== 'movel' && g !== 'pequeno' && g !== 'estrutura' && g !== 'jardim'))
        return null;
      const an = s.p.andares[s.andar],
        o: Objeto = { id: 'novo', tipo: s.pecas[g], x: 0, y: 0, giro: s.giro, escala: 1 };
      if (def(o).medidas) o.medida = s.medidas[o.tipo];
      if (def(o).varia) {
        o.giro = Math.round((s.giro + sorte * 360) % 360);
        o.escala = +(0.85 + ((sorte * 7) % 1) * 0.3).toFixed(2);
      }
      const onde = g === 'pequeno' ? pouso(an, mouse) : mouse,
        e = encaixar(an, o, onde, solto, chegou === null ? 0 : s.giro - chegou);
      if (e.giro === undefined) chegou = null;
      else chegou ??= s.giro;
      return { ...o, ...e };
    };
    /** Objeto sob o cursor; os que estão em cima têm preferência. */
    const objetoEm = (an: Andar): Objeto | null => {
      let r: Objeto | null = null,
        nota = -Infinity;
      for (const o of an.objetos) {
        const d = def(o);
        if (!d) continue;
        const a = m.apoio(an, o),
          topo = a + (d.alt || (m.v.inclinada ? an.altura : 1.25)) * o.escala,
          folga = d.grupo === 'pequeno' ? 0.06 : 0;
        if (d.varia && d.alt > 2.5) {
          const q = m.ponto(tela0.x, tela0.y, a);
          if (!q || Math.hypot(q.x - o.x, q.y - o.y) > 0.6) continue;
        } else if (
          ![a, (a + topo) / 2, topo].some((h) => {
            const q = m.ponto(tela0.x, tela0.y, h);
            return q && sobre(o, q, folga);
          })
        )
          continue;
        const n = topo + (d.grupo === 'pequeno' ? 100 : 0);
        if (n > nota) {
          nota = n;
          r = o;
        }
      }
      return r;
    };
    /** Ponto usado para arrastar: do lado de fora acompanha o terreno. */
    const guia = (h: number) => {
      const s = usar.getState();
      return (!s.andar && s.p.andares[0].relevo) || m.temPonte(s.andar)
        ? chao(tela0.x, tela0.y)
        : m.ponto(tela0.x, tela0.y, h);
    };
    const movido = (an: Andar) => {
      const q = guia(movendo!.h),
        o = movendo!.o;
      if (!q) return an;
      const alvo =
        def(o).grupo === 'pequeno'
          ? pouso(an, q, o.id)
          : { x: q.x + movendo!.dx, y: q.y + movendo!.dy };
      const v = solto ? undefined : viradoNaParede(an, o),
        e = encaixar(an, o, alvo, solto, v ?? 0);
      if (e.giro === undefined && v !== undefined) {
        const reto = { ...o, giro: norm(Math.round(o.giro / 90) * 90) };
        return transformar(an, o.id, { giro: reto.giro, ...encaixar(an, reto, alvo, solto) });
      }
      return transformar(an, o.id, e);
    };
    /** Onde a chaminé ou a janela cairia, ou a peça que já está ali. */
    const noTelhado = () => {
      const s = usar.getState(),
        h = m.toque(tela0.x, tela0.y);
      if (!h) return null;
      const tipo: NoTelhado['tipo'] = s.ferramenta === 'chamine' ? 'chamine' : 'janela',
        x = h.p.x / QUADRADO,
        y = h.p.z / QUADRADO,
        k = solto ? 20 : 4,
        ja = (s.p.noTelhado ?? [])
          .filter((q) => Math.hypot(q.x - x, q.y - y) < 0.5)
          .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0],
        v = { x: Math.round(x * k) / k, y: Math.round(y * k) / k };
      return {
        h,
        tipo,
        ja,
        ...v,
        erro: ja ? null : h.telha ? impede(s.p, tipo, v.x, v.y) : 'Clique em cima do telhado.',
      };
    };
    const n1 = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    /** Lago redondo em andamento, do centro até o cursor. Um clique sem arrastar usa o tamanho do painel. */
    const lago = (): Caminho | null => {
      if (!inicio || !mouse) return null;
      const t = usar.getState().trilha,
        d = Math.hypot(mouse.x - inicio.x, mouse.y - inicio.y),
        r = Math.max(0.5, solto ? d : Math.round(d * 2) / 2),
        k = d > 0.3 ? { largura: r * 2, redondo: r * 2 } : {};
      return { ...t, ...k, id: 'novo', pontos: [{ x: inicio.x, y: inicio.y }] };
    };
    /** Seleciona o cômodo e reabre o painel, mesmo que ele tenha sido fechado antes. */
    const escolher = (ambiente: string | null, mais = {}) => {
      const s = usar.getState();
      s.por({
        objeto: null,
        escada: null,
        caminho: null,
        ambiente,
        escolha: s.escolha + 1,
        deFora: !m.v.isolar,
        ...mais,
      });
    };
    const zerar = () => {
      if (risco) {
        risco = null;
        riscar(null);
        for (const v of vistas()) v.atualizar(v.p, v.v);
      }
      inicio = null;
      pincel = new Map();
      contorno = [];
      if (movendo) {
        movendo = null;
        esconder([]);
      }
    };
    /** Tamanho da área, em quadrados e metros. O recado fica perto do cursor. */
    let junto = false;
    const medida = (w: number, h: number) => {
      junto = true;
      return `${n1(w)} × ${n1(h)}  ·  ${n1(w * QUADRADO)} × ${n1(h * QUADRADO)} m`;
    };
    const previa = () => {
      recado = '';
      junto = false;
      mostra();
      const n = nota.current;
      if (!n) return;
      if (n.textContent !== recado) n.textContent = recado;
      n.classList.toggle('junto', junto);
      if (junto) {
        const b = n.parentElement!.getBoundingClientRect(),
          x = tela0.x - b.left,
          y = tela0.y - b.top;
        n.style.left = `${x + (x > b.width - 230 ? -n.offsetWidth - 16 : 18)}px`;
        n.style.top = `${y + (y > b.height - 60 ? -40 : 20)}px`;
      } else n.style.left = n.style.top = '';
    };
    /** Comprimento do lado que está sendo traçado. */
    const lado = (p: Ponto[]) => {
      const a = p.at(-2),
        b = p.at(-1);
      if (!a || !b) return;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d) {
        junto = true;
        recado = `${n1(d)}  ·  ${n1(d * QUADRADO)} m`;
      }
    };
    const mostra = () => {
      const s = usar.getState(),
        f = s.ferramenta,
        q: Previa = {};
      if (!m.v.isolar || noTeto(f)) {
        const t = mouse && !m.v.isolar && noTeto(f) && !arrasto ? noTelhado() : null;
        mostrar(
          t
            ? {
                marca: t.ja
                  ? t.h.p
                  : t.h.p
                      .clone()
                      .setX(t.x * QUADRADO)
                      .setZ(t.y * QUADRADO),
                ruim: !!t.ja || !!t.erro,
              }
            : {},
        );
        if (t) recado = t.ja ? 'Clique para tirar' : (t.erro ?? '');
        return;
      }
      if (soAjusta(f)) {
        mostrar({});
        return;
      }
      if (f === 'relevo') {
        if (mouse) {
          const { tamanho, encosta } = s.pincel;
          q.pincel = { ...mouse, r: tamanho / 2, fora: tamanho / 2 + encosta };
          const h = m.solo(mouse.x, mouse.y);
          recado = `Altura aqui: ${h.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
        }
        mostrar(q);
        return;
      }
      if (f === 'captura' || f === 'selecionar')
        q.quadros =
          f === 'captura'
            ? s.p.capturas
                .filter((c) => c.andar === s.p.andares[s.andar].id)
                .map((c) => ({ ret: c, ativo: false }))
            : [];
      const an = s.p.andares[s.andar];
      if (movendo?.ativo) {
        const n = movido(an),
          ids = new Set([movendo.o.id, ...emCima(an, movendo.o).map((o) => o.id)]);
        q.objetos = n.objetos
          .filter((o) => ids.has(o.id))
          .sort((a, b) => +(b.id === movendo!.o.id) - +(a.id === movendo!.o.id));
        mostrar(q);
        return;
      }
      if (s.objeto && f === 'selecionar') q.selecionado = an.objetos.find((o) => o.id === s.objeto);
      if (mouse) {
        const c = piso(mouse);
        if (f === 'retangulo' || f === 'apagar') {
          const r = retDe(inicio ?? c, c);
          q.celulas = celulasRet(r);
          q.apagar = f === 'apagar';
          if (inicio) recado = medida(r.w, r.h);
        } else if (f === 'pincel') q.celulas = pincel.size ? [...pincel.values()] : [[c.x, c.y]];
        else if (f === 'captura') {
          q.ret = retDe(inicio ?? c, c);
          if (inicio) recado = medida(q.ret.w, q.ret.h);
        } else if (f === 'contorno') {
          q.contorno = [...contorno, vertice(mouse)];
          q.celulas = cheia(q.contorno);
          q.preenche = !q.celulas;
          lado(q.contorno);
        } else if (f === 'livre') {
          q.contorno = [...contorno, vertice(mouse)];
          lado(q.contorno);
        } else if (f === 'muralha') {
          q.contorno = [...contorno, vertice(mouse)];
          lado(q.contorno);
          if (contorno.length) q.areas = doMuro(q.contorno, s.muro);
        } else if (f === 'caverna') {
          const g = s.gruta;
          if (g.modo === 'salao') {
            if (inicio) {
              q.areas = [salao(inicio, mouse, g.rugas, sorte)];
              recado = medida(Math.abs(mouse.x - inicio.x), Math.abs(mouse.y - inicio.y));
            } else q.contorno = [mouse];
          } else {
            q.contorno = [...contorno, passo(mouse)];
            lado(q.contorno);
            if (contorno.length) q.areas = tunel(q.contorno, g.largura, g.rugas, sorte);
          }
        } else if (f === 'circulo') {
          if (inicio) {
            const k = roda0();
            q.contorno = [...k.p, k.p[0]];
            q.preenche = true;
            q.pontos = [k.c];
            const xs = k.p.map((p) => p.x),
              ys = k.p.map((p) => p.y);
            recado = medida(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
          } else q.contorno = [{ x: meio(mouse.x), y: meio(mouse.y) }];
        } else if (dePeca(f) && s.modo !== 'um') {
          let l: Objeto[] = [];
          if (s.modo === 'linha') {
            const v = cantoLinha(mouse);
            q.contorno = [...contorno, v];
            if (contorno.length) l = varias(q.contorno);
          } else {
            q.celulas = celulasRet(retDe(inicio ?? c, c));
            if (inicio) l = varias([]);
          }
          if (l.length) {
            q.objetos = l.slice(0, 60);
            const r = s.modo === 'area' && inicio ? retDe(inicio, c) : null;
            recado = `${r ? medida(r.w, r.h) + '  ·  ' : ''}${l.length} ${l.length > 1 ? 'peças' : 'peça'}`;
          }
        } else if (dePeca(f)) q.objetos = [novoObjeto()!];
        else if (f === 'nivel') {
          const r = retDe(inicio ?? c, c);
          q.celulas = celulasRet(r);
          if (inicio) recado = medida(r.w, r.h);
        } else if (f === 'caminho' && s.trilha.redondo) {
          const c = inicio && lago();
          if (c) {
            q.caminho = c;
            q.contorno = [c.pontos[0]];
            recado = `${n1(c.largura * QUADRADO)} m de largura`;
          } else q.contorno = [mouse];
        } else if (f === 'caminho') {
          if (ehPonte(s.trilha))
            q.outras = s.p.caminhos?.filter(
              (c) => ehPonte(c) && !andaresDaPonte(c, s.p.andares).includes(s.andar),
            );
          const v = ligado(mouse),
            c = novaTrilha([...contorno, marcado(v)]),
            ponte = ehPonte(s.trilha);
          q.contorno = [...(ponte ? contorno.filter((k) => k.andar === an.id) : contorno), v];
          if (c) q.caminho = c;
          if (v !== mouse) {
            const na = v.andar && s.p.andares.find((a) => a.id === v.andar);
            recado = na
              ? na === an
                ? 'Encosta nesta ponte'
                : `Encosta na ponte, na altura do ${na.nome}`
              : ponte
                ? 'Encosta na construção'
                : 'Liga neste caminho';
          }
          if (ponte && contorno.length) {
            const de = s.p.andares.find((a) => a.id === contorno[0].andar),
              k = c && subida(c);
            if (de && de !== an)
              recado = [
                `Do ${de.nome} ao ${an.nome}`,
                k && k.h > 0.05 && k.texto,
                k && k.f.rampa > RAMPA_MAX && `íngreme: o ideal são ${k.ideal}`,
              ]
                .filter(Boolean)
                .join(' · ');
            else if (v === mouse)
              recado =
                s.p.andares.length > 1
                  ? 'Clique na outra ponta, neste ou em outro andar'
                  : 'Clique na outra ponta';
          }
        } else if (f === 'escada') {
          const v = passo(mouse),
            e = tracada([...contorno, v]);
          q.contorno = [...contorno, v];
          if (e) {
            const l = lance(e, an),
              bate = !dobrada(e) && atravessa(e, an, s.p.andares[s.andar + 1]);
            q.escada = e;
            q.ruim = dobrada(e) || !!bate || !cabe(e, an, !s.andar) || (ingreme(l) && !e.caracol);
            recado = `${l.degraus.length} degraus · sobe ${(l.topo - l.base).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m${ingreme(l) && !e.caracol ? ` · íngreme: o ideal são ${precisa(l).toLocaleString('pt-BR')} quadrados` : ''}${bate === 'aqui' ? ' · atravessa uma parede' : bate ? ' · bate em uma parede do andar de cima' : ''}`;
          }
        } else if ((f === 'parede' || f === 'baixa') && linhaDeParedes().length) {
          const l = linhaDeParedes();
          q.tracos = l.map((k) => {
            const [o, x, y] = k.split(',');
            return [{ x: +x, y: +y }, o === 'h' ? { x: +x + 1, y: +y } : { x: +x, y: +y + 1 }];
          });
          junto = true;
          recado = `${l.length} ${l.length > 1 ? 'quadrados' : 'quadrado'}  ·  ${n1(l.length * QUADRADO)} m`;
        } else if (f !== 'selecionar' && f !== 'telhado') {
          const k = paredeEm(an, mouse);
          q.aresta = k.linha;
          if (f === 'porta' && s.vao.porta.aberta) {
            const m = {
                x: (k.linha[0].x + k.linha[1].x) / 2,
                y: (k.linha[0].y + k.linha[1].y) / 2,
              },
              t = trechos(noVao(an, k, f, s.vao.porta)).find(
                (t) => t.tipo === 'porta' && projeta(t.p, t.q, m).d < 0.05,
              );
            if (t) q.folhas = rastro(t);
          }
        }
      }
      if (f === 'selecionar' && s.ambiente && !s.objeto && !s.escada && !s.caminho)
        q.comodo = s.ambiente;
      if (f === 'selecionar' && s.caminho)
        q.caminho = s.p.caminhos?.find((c) => c.id === s.caminho);
      mostrar(q);
    };
    const mudouCatalogo = aoMudar(() => {
      palco.recatalogar();
      usar.setState((s) => ({ versao: s.versao + 1 }));
    });
    const erro = (e: string[]) => {
        if (e.length) usar.getState().por({ aviso: e.join(' ') });
      },
      pronto = () => {
        if (usar.getState().carregando)
          Promise.race([prontas(), new Promise((r) => setTimeout(r, 15000))]).then(() =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => usar.getState().por({ carregando: null })),
            ),
          );
      },
      saiTex = aoCarregar(() => palco.todos()),
      saiEst = usar.subscribe((s, a) => {
        if (s.andando !== a.andando) {
          palco.andando = s.andando;
          palco.todos();
        }
        if (
          s.p.estilo !== a.p.estilo ||
          s.todos !== a.todos ||
          (s.p !== a.p && s.antes.length !== a.antes.length)
        )
          carregarEstilo(s.todos ? 'todos' : estiloDe(s.p), s.p, pronto).then(erro);
      });
    carregar(usar.getState().p, pronto).then((e) => {
      if (e.length) usar.getState().por({ aviso: e.join(' ') });
    });
    const cv = ref.current!;
    let novas = true;
    const tamanho = new ResizeObserver(() => {
      if (
        cv.clientWidth !== palco.canvas.width / palco.r.getPixelRatio() ||
        cv.clientHeight !== palco.canvas.height / palco.r.getPixelRatio()
      )
        palco.redimensionar(cv.clientWidth, cv.clientHeight);
      if (novas) {
        novas = false;
        enquadrar();
      }
      palco.todos();
    });
    dividir();
    ver();
    palco.redimensionar(cv.clientWidth, cv.clientHeight);
    enquadrar();
    for (const t of [cv, ...telas]) tamanho.observe(t);
    const sai = usar.subscribe((s, a) => {
      if (s.livre !== a.livre) trocarCamera();
      if (s.dupla !== a.dupla) {
        zerar();
        mouse = null;
        dividir();
        novas = true;
      }
      if (
        s.dupla !== a.dupla ||
        s.p !== a.p ||
        s.andar !== a.andar ||
        s.inclinada !== a.inclinada ||
        s.isolar !== a.isolar ||
        (!s.isolar &&
          (s.interior !== a.interior ||
            s.afasta !== a.afasta ||
            s.raioX !== a.raioX ||
            s.ate !== a.ate))
      )
        ver();
      if (
        s.ferramenta !== a.ferramenta ||
        s.modo !== a.modo ||
        (s.andar !== a.andar && !tracandoPonte()) ||
        s.isolar !== a.isolar
      )
        zerar();
      /* uma ponte pode começar em um andar e terminar em outro */ for (const v of vistas())
        v.mostrarAlturas(s.ferramenta === 'relevo');
      if (
        (s.interior !== a.interior || s.isolar !== a.isolar || s.inclinada !== a.inclinada) &&
        s.dupla === a.dupla &&
        !(s.isolar && a.isolar)
      )
        principal.enquadrar();
      previa();
    });

    /** Conclui o contorno ou a parede livre em andamento. */
    const terminar = () => {
      const s = usar.getState(),
        p = contorno;
      if (s.ferramenta === 'contorno' && p.length > 2) {
        zerar();
        fecharContorno(p);
      } else if (s.ferramenta === 'muralha' && p.length > 1) {
        zerar();
        criarMuralha(p);
      } else if (s.ferramenta === 'caverna' && p.length > 1) {
        zerar();
        criarCaverna(tunel(p, s.gruta.largura, s.gruta.rugas, sorte));
        sorte = Math.random();
      } else if (s.ferramenta === 'escada') {
        const e = tracada(p),
          an = s.p.andares[s.andar];
        if (!e) return;
        if (dobrada(e)) {
          contorno.pop();
          s.por({ aviso: 'A curva é fechada demais. Afaste o próximo ponto.' });
          return;
        }
        zerar();
        if (!cabe(e, an, !s.andar)) {
          s.por({ aviso: 'A escada passa por um lugar sem piso.' });
          return;
        }
        const n = { ...e, id: novoId() },
          l = lance(n, an),
          bate = atravessa(n, an, s.p.andares[s.andar + 1]);
        s.mudar(noAndar(s.andar, (a) => ({ ...a, escadas: [...a.escadas, n] })));
        s.por({
          escada: n.id,
          ...(bate
            ? {
                aviso:
                  AVISO_PAREDE[bate] +
                  ' Apague o trecho da parede, ponha uma porta ou mude o caminho.',
              }
            : ingreme(l) && !n.caracol
              ? {
                  aviso: `Escada íngreme. Para subir ${(l.topo - l.base).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m com conforto, trace ${precisa(l).toLocaleString('pt-BR')} quadrados.`,
                }
              : {}),
        });
      } else if (dePeca(s.ferramenta) && s.modo === 'linha') {
        const l = varias(p);
        zerar();
        porVarias(l);
      } else if (s.ferramenta === 'caminho') {
        const c = novaTrilha(p);
        if (c && ehPonte(c)) {
          const { f } = subida(c);
          if (f.solta[1]) {
            contorno.pop();
            s.por({
              aviso: 'Nos andares de cima, a ponta da ponte precisa encostar na construção.',
            });
            return;
          }
        }
        zerar();
        if (c) {
          const n = { ...c, id: novoId() },
            k = ehPonte(c) ? subida(c) : null;
          s.mudar((q) => ({
            ...(k ? abrirPontas(q, n, s.passagem, tonsDaPorta()) : q),
            caminhos: [...(q.caminhos ?? []), n],
          }));
          s.por({
            caminho: n.id,
            ...(k && k.f.rampa > RAMPA_MAX
              ? { aviso: `Ponte íngreme: ${k.texto}. Com ${k.ideal} quadrados fica confortável.` }
              : {}),
          });
        }
      } else if (s.ferramenta === 'livre' && p.length > 1) {
        zerar();
        s.mudar(
          noAndar(s.andar, (a) => ({
            ...a,
            formas: [...a.formas, { id: novoId(), pontos: p, fechada: false, aberturas: [] }],
          })),
        );
      }
    };
    const de = (e: Event) => {
      m = e.currentTarget === telas[0] && planta ? planta : principal;
    };
    const baixo = (e: PointerEvent) => {
      de(e);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      if (e.button) {
        const livre = usar.getState().livre && m === principal;
        arrasto = { x: e.clientX, y: e.clientY, girar: e.button === 2 && e.shiftKey !== livre };
        return;
      }
      const s = usar.getState(),
        pt = chao(e.clientX, e.clientY);
      tela0 = { x: e.clientX, y: e.clientY };
      solto = e.altKey;
      if (noTeto(s.ferramenta) && !m.v.isolar) {
        const t = noTelhado();
        if (!t) return;
        if (t.ja)
          s.mudar((p) => ({ ...p, noTelhado: p.noTelhado!.filter((q) => q.id !== t.ja.id) }));
        else if (t.erro) s.por({ aviso: t.erro });
        else
          s.mudar((p) => ({
            ...p,
            noTelhado: [...(p.noTelhado ?? []), { id: novoId(), tipo: t.tipo, x: t.x, y: t.y }],
          }));
        mouse = pt;
        previa();
        return;
      }
      if (!m.v.isolar && (s.ferramenta === 'selecionar' || s.ferramenta === 'telhado')) {
        const c = m.comodoEm(e.clientX, e.clientY);
        escolher(c?.amb ?? null, c && c.andar !== s.andar ? { andar: c.andar } : {});
        return;
      }
      if (!pt || !m.v.isolar || soAjusta(s.ferramenta)) return;
      mouse = pt;
      const c = piso(pt),
        aqui = s.p.andares[s.andar];
      switch (s.ferramenta) {
        case 'selecionar': {
          const o = objetoEm(aqui),
            parede = o || !m.v.inclinada ? null : m.comodoEm(e.clientX, e.clientY);
          if (parede) {
            escolher(parede.amb);
            break;
          }
          const es = o ? undefined : escadaEm(aqui, pt);
          if (es) {
            s.por({ objeto: null, escada: es.id, caminho: null });
            break;
          }
          const tr =
            o || ambienteEm(aqui, pt.x, pt.y) !== undefined
              ? undefined
              : caminhoEm(
                  s.p.caminhos?.filter(
                    (c) => !ehPonte(c) || Math.min(...andaresDaPonte(c, s.p.andares)) <= s.andar,
                  ),
                  pt,
                );
          s.por({ caminho: tr?.id ?? null });
          if (!o) {
            escolher(tr ? null : (ambienteEm(aqui, pt.x, pt.y) ?? null), {
              caminho: tr?.id ?? null,
            });
            break;
          }
          const h = m.apoio(aqui, o),
            q = guia(h) ?? pt;
          movendo = {
            o,
            ja: s.objeto === o.id,
            dx: o.x - q.x,
            dy: o.y - q.y,
            h,
            de: tela0,
            ativo: false,
          };
          s.por({ objeto: o.id, escada: null });
          break;
        }
        case 'relevo':
          risco = new Pincelada(aqui.relevo ?? {}, s.pincel);
          ultimo = pt;
          riscar(risco.passar(pt, pt));
          break;
        case 'circulo':
          inicio = pt;
          break;
        case 'muralha': {
          const v = vertice(pt),
            u = contorno.at(-1),
            p0 = contorno[0];
          if (u && u.x === v.x && u.y === v.y) terminar();
          else {
            contorno.push(v);
            if (contorno.length > 3 && p0.x === v.x && p0.y === v.y) terminar();
          }
          break;
        }
        case 'caverna': {
          if (s.gruta.modo === 'salao') {
            inicio = pt;
            break;
          }
          const v = passo(pt),
            u = contorno.at(-1);
          if (u && u.x === v.x && u.y === v.y) terminar();
          else contorno.push(v);
          break;
        }
        case 'livre': {
          const v = vertice(pt),
            u = contorno.at(-1);
          if (u && u.x === v.x && u.y === v.y) terminar();
          else contorno.push(v);
          break;
        }
        case 'caminho':
          if (s.trilha.redondo) {
            inicio = pt;
            s.por({ caminho: null });
            break;
          }
          {
            const v = ligado(pt),
              u = contorno.at(-1);
            if (!u) s.por({ caminho: null });
            if (
              u &&
              (Math.hypot(u.x - pt.x, u.y - pt.y) < 0.15 || Math.hypot(u.x - v.x, u.y - v.y) < 0.05)
            ) {
              terminar();
              break;
            }
            const ponte = ehPonte(s.trilha);
            if (ponte && !u && s.andar && v === pt && ambienteEm(aqui, pt.x, pt.y) === undefined) {
              s.por({
                aviso:
                  'Nos andares de cima, a ponte precisa sair da construção. Clique perto de uma parede.',
              });
              break;
            }
            contorno.push(marcado(v));
            if (ponte && u && v !== pt) terminar();
            /* chegou a uma construção */ break;
          }
        case 'parede':
        case 'baixa':
          inicio = pt;
          break;
        case 'movel':
        case 'pequeno':
        case 'estrutura':
        case 'jardim': {
          if (s.modo === 'area') {
            inicio = c;
            break;
          }
          if (s.modo === 'linha') {
            const v = cantoLinha(pt),
              u = contorno.at(-1);
            if (u && u.x === v.x && u.y === v.y) terminar();
            else contorno.push(v);
            break;
          }
          const o = novoObjeto()!;
          if (!temPiso(aqui, o.x, o.y)) {
            s.por({ aviso: 'Não há piso nesse ponto do andar.' });
            break;
          }
          s.mudar(
            noAndar(s.andar, (a) => ({ ...a, objetos: [...a.objetos, { ...o, id: novoId() }] })),
          );
          sorte = Math.random();
          break;
        }
        case 'retangulo':
        case 'apagar':
        case 'captura':
        case 'nivel':
          inicio = c;
          break;
        case 'pincel':
          ultimo = c;
          pincel.set(chave(c.x, c.y), [c.x, c.y]);
          break;
        case 'contorno': {
          const v = vertice(pt),
            p0 = contorno[0];
          if (p0 && contorno.length > 2 && p0.x === v.x && p0.y === v.y) terminar();
          else if (contorno.at(-1)?.x !== v.x || contorno.at(-1)?.y !== v.y) contorno.push(v);
          break;
        }
        case 'escada': {
          const v = passo(pt),
            u = contorno.at(-1);
          if (u && u.x === v.x && u.y === v.y) {
            terminar();
            break;
          }
          if (!u) s.por({ escada: null });
          contorno.push(v);
          if (s.degraus.caracol && contorno.length === 2) terminar();
          break;
        }
        case 'telhado':
          s.por({ ambiente: ambienteEm(aqui, pt.x, pt.y) ?? null });
          break;
        case 'chamine':
        case 'janelaTelhado':
          break; // só na vista de fora
        default: {
          const f = s.ferramenta as 'porta' | 'janela' | 'aberto',
            k = paredeEm(aqui, pt);
          s.mudar(
            noAndar(s.andar, (a) =>
              noVao(a, k, f, f === 'porta' || f === 'janela' ? s.vao[f] : undefined),
            ),
          );
        }
      }
      previa();
    };
    const move = (e: PointerEvent) => {
      de(e);
      if (arrasto) {
        const dx = e.clientX - arrasto.x,
          dy = e.clientY - arrasto.y;
        if (arrasto.girar) {
          girarVistas(dx);
          if (dy && m === principal) inclinarVistas(-dy * 0.3);
        } else juntas(() => m.mover(dx, dy));
        arrasto.x = e.clientX;
        arrasto.y = e.clientY;
        return;
      }
      tela0 = { x: e.clientX, y: e.clientY };
      solto = e.altKey;
      mouse = chao(e.clientX, e.clientY);
      if (
        movendo &&
        !movendo.ativo &&
        Math.hypot(tela0.x - movendo.de.x, tela0.y - movendo.de.y) > 4
      ) {
        const s = usar.getState();
        movendo.ativo = true;
        esconder([movendo.o.id, ...emCima(s.p.andares[s.andar], movendo.o).map((o) => o.id)]);
      }
      if (mouse && risco && ultimo && Math.hypot(mouse.x - ultimo.x, mouse.y - ultimo.y) > 0.15) {
        riscar(risco.passar(ultimo, mouse));
        ultimo = mouse;
      }
      if (mouse && pincel.size && ultimo) {
        const c = piso(mouse);
        for (const [x, y] of linha(ultimo, c)) pincel.set(chave(x, y), [x, y]);
        ultimo = c;
      }
      previa();
    };
    const cima = () => {
      if (arrasto) {
        arrasto = null;
        return;
      }
      const s = usar.getState();
      if (risco) {
        const r = risco.r;
        risco = null;
        s.mudar(noAndar(0, (a) => ({ ...a, relevo: vazio(r) ? undefined : r })));
        riscar(null);
      }
      if (movendo) {
        const { ativo, ja } = movendo,
          n = ativo ? movido(s.p.andares[s.andar]) : null,
          o = movendo.o,
          v = n?.objetos.find((q) => q.id === o.id);
        movendo = null;
        esconder([]);
        if (n && v && !temPiso(n, v.x, v.y)) s.por({ aviso: 'Não há piso nesse ponto do andar.' });
        else if (n) s.mudar(noAndar(s.andar, () => n));
        else if (ja) {
          const a = ambienteEm(s.p.andares[s.andar], o.x, o.y);
          if (a !== undefined) escolher(a);
        } /* clicar de novo em uma peça já selecionada passa para o cômodo */
      }
      if (inicio && s.ferramenta === 'caminho') {
        const c = lago();
        inicio = null;
        if (c) {
          const n = { ...c, id: novoId() };
          s.mudar((p) => ({ ...p, caminhos: [...(p.caminhos ?? []), n] }));
          s.por({ caminho: n.id });
        }
      }
      if (inicio && mouse && s.ferramenta === 'caverna') {
        const a = inicio;
        inicio = null;
        if (Math.hypot(mouse.x - a.x, mouse.y - a.y) > 1.5) {
          criarCaverna([salao(a, mouse, s.gruta.rugas, sorte)]);
          sorte = Math.random();
        }
      }
      if (inicio && mouse && s.ferramenta === 'circulo') {
        const k = roda0(),
          andou = Math.hypot(mouse.x - inicio.x, mouse.y - inicio.y) > 0.3;
        inicio = null;
        if (andou) fecharContorno(k.p);
      }
      if (inicio && mouse && (s.ferramenta === 'parede' || s.ferramenta === 'baixa')) {
        // clique: um trecho; arrasto: a linha toda
        const f = s.ferramenta,
          l = linhaDeParedes(),
          mod = f === 'baixa' ? s.vao.baixa : undefined,
          k = paredeEm(s.p.andares[s.andar], inicio);
        inicio = null;
        s.mudar(
          noAndar(s.andar, (a) => {
            if (!l.length) return noVao(a, k, f, mod);
            const tem = (k: string) => {
                const t = arestasDe(a).find((q) => q.chave === k);
                return t?.tipo === f && (f === 'parede' || igual(a.modelos?.[k], mod));
              },
              faltam = l.filter((k) => !tem(k));
            return (faltam.length ? faltam : l).reduce((q, k) => mudarAresta(q, k, f, mod), a);
          }),
        );
      }
      if (inicio && mouse && dePeca(s.ferramenta)) {
        const l = varias([]);
        inicio = null;
        porVarias(l);
      }
      if (inicio && mouse) {
        const r = retDe(inicio, piso(mouse));
        inicio = null;
        if (s.ferramenta === 'retangulo') preencher(celulasRet(r));
        else if (s.ferramenta === 'nivel') {
          const cel = celulasRet(r);
          s.mudar(
            noAndar(s.andar, (a) =>
              nivelar(
                a,
                cel,
                a.formas
                  .filter((f) => f.amb && cel.some(([x, y]) => dentro(f.pontos, x + 0.5, y + 0.5)))
                  .map((f) => f.id),
                s.nivel,
              ),
            ),
          );
        } else if (s.ferramenta === 'apagar') {
          const um = r.w === 1 && r.h === 1,
            pt = mouse,
            o = um ? objetoEm(s.p.andares[s.andar]) : null;
          s.mudar(
            noAndar(s.andar, (a) => {
              if (o) return { ...a, objetos: a.objetos.filter((q) => q.id !== o.id) };
              const es = um ? escadaEm(a, pt) : undefined;
              if (es) return { ...a, escadas: a.escadas.filter((q) => q !== es) };
              const f = um ? formaPerto(a, pt, 0.2) : null;
              return f && !f.f.fechada
                ? { ...a, formas: a.formas.filter((q) => q !== f.f) }
                : apagarArea(a, r, um ? pt : undefined);
            }),
          );
        } else if (s.ferramenta === 'captura')
          s.mudar((p) => ({
            ...p,
            capturas: [
              ...p.capturas,
              {
                id: novoId(),
                nome: `${p.andares[s.andar].nome} ${p.capturas.length + 1}`,
                andar: p.andares[s.andar].id,
                ...r,
                pxPorQuadrado: 140,
                grade: false,
                sombraOcultos: true,
              },
            ],
          }));
      }
      if (pincel.size) {
        const c = [...pincel.values()];
        pincel = new Map();
        preencher(c);
      }
      previa();
    };
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      de(e);
      juntas(() =>
        m.aproximar(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0025), e.clientX, e.clientY),
      );
    };
    const fora = () => {
        mouse = null;
        previa();
      },
      menu = (e: Event) => e.preventDefault(),
      esc = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          const s = usar.getState();
          if (
            !contorno.length &&
            !inicio &&
            !movendo &&
            (CATALOGO[s.pecas[s.ferramenta as 'movel']] || s.objeto)
          )
            s.por({ ferramenta: 'selecionar', objeto: null });
          zerar();
          previa();
        }
        if (
          e.key === 'Enter' &&
          contorno.length > 1 &&
          !(e.target as HTMLElement).closest?.('input,select')
        ) {
          e.preventDefault();
          terminar();
          previa();
        }
      };
    const cancela = () => {
      arrasto = null;
      zerar();
      previa();
    };
    for (const t of telas) {
      t.addEventListener('pointerdown', baixo);
      t.addEventListener('pointermove', move);
      t.addEventListener('pointerup', cima);
      t.addEventListener('pointercancel', cancela);
      t.addEventListener('pointerleave', fora);
      t.addEventListener('wheel', roda, { passive: false });
      t.addEventListener('contextmenu', menu);
    }
    addEventListener('keydown', esc);
    return () => {
      sai();
      mudouCatalogo();
      saiTex();
      saiEst();
      tamanho.disconnect();
      removeEventListener('keydown', esc);
      quadros.clear();
      palco.descartar();
      motor = planta = null;
    };
  }, []);
  const andar = s.p.andares[s.andar].nome,
    nome = {
      planta: '',
      inclinada: `Inclinada · ${andar}`,
      livre: `Livre · ${s.isolar ? andar : s.interior ? 'interior' : 'por fora'}`,
      interior: 'Interior · todos os andares',
      fora: 'Por fora',
    }[vistaAtual(s)],
    por = (v: number) => s.por({ divisao: Math.max(25, Math.min(75, Math.round(v * 10) / 10)) });
  return (
    <div className="palco">
      <canvas ref={ref} />
      <div
        ref={esq}
        className="tela"
        aria-label="Planta"
        role="application"
        style={dupla ? { left: 0, width: `${divisao}%` } : { display: 'none' }}
      />
      <div
        ref={dir}
        className="tela"
        data-testid="tela"
        aria-label={nome || 'Planta'}
        role="application"
        style={{ left: dupla ? `${divisao}%` : 0, right: 0 }}
      />
      {dupla && (
        <>
          <h2 className="rotulo" style={{ left: 20 }}>
            Planta · {andar}
          </h2>
          <h2 className="rotulo" style={{ left: `calc(${divisao}% + 20px)` }}>
            {nome}
          </h2>
          <div
            className="divisor"
            role="separator"
            tabIndex={0}
            aria-label="Dividir a tela"
            aria-orientation="vertical"
            aria-valuemin={25}
            aria-valuemax={75}
            aria-valuenow={Math.round(divisao)}
            title="Arraste para dar mais espaço a uma das vistas"
            style={{ left: `${divisao}%` }}
            onPointerDown={(e) => {
              puxando.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!puxando.current) return;
              const q = e.currentTarget.parentElement!.getBoundingClientRect();
              por(((e.clientX - q.left) / q.width) * 100);
            }}
            onPointerUp={() => {
              puxando.current = false;
            }}
            onPointerCancel={() => {
              puxando.current = false;
            }}
            onKeyDown={(e) => {
              const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
              if (d) {
                e.preventDefault();
                por(divisao + d);
              }
            }}
          >
            <span />
          </div>
        </>
      )}
      <p ref={nota} className="medida" />
    </div>
  );
}
