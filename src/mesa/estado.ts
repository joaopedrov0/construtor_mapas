/** Estado da mesa: a construção em jogo, as fichas e o que já foi visto. */
import { create } from 'zustand';
import { guardarItem, lerItem } from '../correio';
import { ligarPontes } from '../caminhos';
import { novoId, validar, type Periodo, type Ponto, type Projeto } from '../modelo';
import { vincular } from '../relevo';
import {
  abrirPorta,
  alturaEm,
  campoDe,
  claridade,
  compactar,
  enxergar,
  descompactar,
  marcar,
  olhar,
  pisa,
  viagem,
  type Campo,
  type Passo,
  type Porta,
  visto,
} from './regras';
import { acabou, lerCondicoes, semPrazo, semVer, type Condicao } from './condicoes';
import {
  acertar,
  comecar,
  d20,
  entrar,
  lerCombate,
  passar,
  sair,
  trocarIni,
  type Combate,
  type Vez,
} from './turnos';

export type Lado = 'jogador' | 'neutro' | 'inimigo';
export interface Ficha extends Ponto {
  id: string;
  nome: string;
  lado: Lado;
  /** #rrggbb */ cor: string;
  /** lado, em quadrados */ tam: number;
  /** id do andar */ andar: string;
  /** até onde enxerga onde há luz, em quadrados */ visao: number;
  /** até onde vê no escuro */ escuro?: number;
  /** até onde vai a luz que carrega */ luz?: number;
  /** parada em uma escada: altura do degrau, em metros */ alto?: number;
  /** quadrados por vez, só para avisar */ passo: number;
  /** somado ao d20 na iniciativa */ bonus?: number;
  condicoes?: Condicao[];
  vida?: number;
  vidaMax?: number;
  /** imagem pequena, em data URL */ img?: string;
  /** só o mestre vê */ oculta?: boolean;
}
export const LADOS: Record<Lado, { nome: string; cor: string }> = {
  jogador: { nome: 'Personagem', cor: '#3f8fd6' },
  neutro: { nome: 'Neutro', cor: '#c79a3a' },
  inimigo: { nome: 'Inimigo', cor: '#c8463c' },
};
export const LUZES = [
  [0, 'Nenhuma'],
  [2, 'Vela'],
  [8, 'Tocha'],
  [12, 'Lampião'],
] as const;
/** De onde vem a claridade: do mapa e do horário, de todo lado, ou só do que as fichas carregam. */
export type Claridade = 'mapa' | 'claro' | 'escuro';
export const TAMANHOS = [
  [1, 'Médio'],
  [2, 'Grande'],
  [3, 'Enorme'],
  [4, 'Imenso'],
] as const;
export interface Vistos {
  [andar: string]: Uint8Array;
}
export interface Mesa {
  p: Projeto;
  fichas: Ficha[];
  visto: Vistos;
  luz?: Claridade;
  combate?: Combate;
}
/** Último deslocamento, para as duas janelas mostrarem o mesmo passeio. */
export interface Marcha {
  id: string;
  n: number;
  passos: Passo[];
}
export interface Estado {
  mesa: Mesa | null;
  andar: number;
  inclinada: boolean;
  /** como o mestre vê: tudo, ou o mesmo que os jogadores */ papel: 'mestre' | 'jogadores';
  nevoa: boolean;
  sel: string | null;
  /** próximo clique põe uma ficha */ por: Lado | null;
  marcha: Marcha | null;
  carregando: string | null;
  aviso: string | null;
  antes: (Mesa & { andar: number })[];
  /** esta janela é a dos jogadores */ espelho: boolean;
}
export const usar = create<Estado>(() => ({
  mesa: null,
  andar: 0,
  inclinada: true,
  papel: 'mestre',
  nevoa: true,
  sel: null,
  por: null,
  marcha: null,
  carregando: null,
  aviso: null,
  antes: [],
  espelho: new URLSearchParams(location.search).has('jogadores'),
}));
const S = usar.getState,
  por = usar.setState;
export const indice = (p: Projeto, id: string) =>
  Math.max(
    0,
    p.andares.findIndex((a) => a.id === id),
  );
/** O tamanho do mapa não muda durante o jogo: abrir portas mantém as mesmas células. */
let feito: { k: unknown; c: Campo } | null = null;
export function campo(p: Projeto): Campo {
  const k = p.andares[0].celulas;
  if (feito?.k !== k) feito = { k, c: campoDe(p) };
  return feito.c;
}

// ---- visão
/** Quem está sem enxergar só percebe o que está ao lado. */
const olho = (m: Mesa, f: Ficha): Ficha =>
  semVer(f, m.combate) ? { ...f, visao: Math.min(f.visao, 1.5), escuro: undefined } : f;
const quemVe = (m: Mesa) => m.fichas.filter((f) => f.lado === 'jogador');
/** Onde há luz em um andar, com a que as outras fichas carregam. Nada quando tudo é claro. */
let clarosDe: { m: Ficha[]; p: Projeto; l?: Claridade; r: Map<string, Uint8Array> } | null = null;
function claroDe(m: Mesa, andar: string, menos: string): Uint8Array | undefined {
  if (m.luz === 'claro') return undefined;
  if (clarosDe?.m !== m.fichas || clarosDe.p !== m.p || clarosDe.l !== m.luz)
    clarosDe = { m: m.fichas, p: m.p, l: m.luz, r: new Map() };
  const outras = m.fichas.filter((f) => f.luz && !f.oculta && f.andar === andar && f.id !== menos),
    k = [andar, ...outras.map((f) => f.id)].join(),
    ja = clarosDe.r.get(k);
  if (ja) return ja;
  const c = campo(m.p),
    i = indice(m.p, andar),
    base = m.luz === 'escuro' ? new Uint8Array(c.w * c.h) : claridade(m.p, i, c),
    d = outras.length ? base.slice() : base;
  for (const f of outras) marcar(d, c, olhar(m.p.andares[i], f, f.luz!));
  clarosDe.r.set(k, d);
  return d;
}
/** Soma ao mapa de cada andar o que os personagens veem de onde estão, e do caminho que uma ficha fez. */
function ver(m: Mesa, passos?: { f: Ficha; ps: Passo[] }): Mesa {
  const c = campo(m.p),
    visto = { ...m.visto },
    novo = new Set<string>(),
    marca = (andar: string, q: Ficha, claro?: Uint8Array) => {
      if (!novo.has(andar)) {
        novo.add(andar);
        visto[andar] =
          visto[andar]?.length === c.w * c.h ? visto[andar].slice() : new Uint8Array(c.w * c.h);
      }
      enxergar(visto[andar], c, m.p.andares[indice(m.p, andar)], q, claro);
    };
  for (const f of quemVe(m)) marca(f.andar, olho(m, f), claroDe(m, f.andar, f.id));
  if (passos?.f.lado === 'jogador')
    for (const q of passos.ps) {
      const a = m.p.andares[q.andar].id;
      marca(a, { ...olho(m, passos.f), x: q.x, y: q.y }, claroDe(m, a, passos.f.id));
    }
  return { ...m, visto };
}
/** O que se vê agora em um andar. */
export function agora(m: Mesa, andar: string): Uint8Array {
  const c = campo(m.p),
    d = new Uint8Array(c.w * c.h),
    an = m.p.andares[indice(m.p, andar)];
  for (const f of quemVe(m))
    if (f.andar === andar) enxergar(d, c, an, olho(m, f), claroDe(m, andar, f.id));
  return d;
}

// ---- mudanças
const marco = () => {
  const s = S(),
    m = s.mesa!;
  return [...s.antes.slice(-59), { ...m, andar: s.andar }];
};
export const avisar = (aviso: string) => por({ aviso });
export function mudar(f: (m: Mesa) => Mesa, extra: Partial<Estado> = {}) {
  const s = S();
  if (!s.mesa) return;
  let m = f(s.mesa);
  const c = acertar(m.combate, m.fichas);
  if (c !== m.combate) m = { ...m, combate: c };
  if (m !== s.mesa) por({ antes: marco(), mesa: ver(m), ...extra });
}
export function desfazer() {
  const s = S(),
    a = s.antes.at(-1);
  if (!a) return;
  const { andar, ...mesa } = a;
  por({
    mesa,
    andar,
    antes: s.antes.slice(0, -1),
    marcha: null,
    sel: mesa.fichas.some((f) => f.id === s.sel) ? s.sel : null,
  });
}
export const mudarFicha = (id: string, d: Partial<Ficha>) =>
  mudar((m) => ({ ...m, fichas: m.fichas.map((f) => (f.id === id ? { ...f, ...d } : f)) }));
export const tirarFicha = (id: string) =>
  mudar((m) => ({ ...m, fichas: m.fichas.filter((f) => f.id !== id) }), { sel: null });
export function novaFicha(lado: Lado, q: Passo) {
  const s = S(),
    m = s.mesa!,
    an = m.p.andares[s.andar],
    n = m.fichas.filter((f) => f.lado === lado).length + 1,
    tons = ['#3f8fd6', '#4c9a5b', '#9a62c4', '#d07a2e', '#2f9a94', '#c25589'],
    f: Ficha = {
      id: novoId(),
      nome: `${LADOS[lado].nome} ${n}`,
      lado,
      cor: lado === 'jogador' ? tons[(n - 1) % 6] : LADOS[lado].cor,
      tam: 1,
      andar: an.id,
      x: q.x,
      y: q.y,
      visao: 24,
      passo: 6,
      ...(q.alto === undefined ? {} : { alto: q.alto }),
    };
  mudar((k) => ({ ...k, fichas: [...k.fichas, f] }), { sel: f.id, por: null });
}
export function copiarFicha(id: string) {
  const m = S().mesa!,
    f = m.fichas.find((k) => k.id === id);
  if (!f) return;
  const i = indice(m.p, f.andar),
    cabe = (dx: number, dy: number) =>
      pisa(m.p, i, f.x + dx, f.y + dy) &&
      !m.fichas.some(
        (k) => k.andar === f.andar && Math.abs(k.x - f.x - dx) < 1 && Math.abs(k.y - f.y - dy) < 1,
      ),
    vagas = [1, 2, 3]
      .flatMap((r) => [
        [r, 0],
        [0, r],
        [-r, 0],
        [0, -r],
        [r, r],
        [-r, r],
      ])
      .map(([x, y]) => [x * f.tam, y * f.tam]),
    [dx, dy] = vagas.find(([x, y]) => cabe(x, y)) ?? [f.tam, 0],
    nome = f.nome.replace(/ \d+$/, ''),
    usados = new Set(m.fichas.map((k) => k.nome));
  let n = 2;
  while (usados.has(`${nome} ${n}`)) n++;
  const nova: Ficha = {
    ...f,
    alto: undefined,
    id: novoId(),
    nome: `${nome} ${n}`,
    x: f.x + dx,
    y: f.y + dy,
  };
  mudar((k) => ({ ...k, fichas: [...k.fichas, nova] }), { sel: nova.id });
}
let conta = 0;
/** Leva a ficha pelos passos. A vista acompanha quando ela troca de andar. */
export function andarCom(id: string, passos: Passo[], custo = 0) {
  const s = S(),
    m = s.mesa!,
    f = m.fichas.find((k) => k.id === id)!,
    u = passos.at(-1)!;
  if (passos.length < 2) return;
  const g = { ...f, x: u.x, y: u.y, andar: m.p.andares[u.andar].id, alto: u.alto };
  por({
    antes: marco(),
    mesa: ver(
      {
        ...m,
        ...(m.combate?.vez === id && custo
          ? { combate: { ...m.combate, andou: m.combate.andou + custo } }
          : {}),
        fichas: m.fichas.map((k) => (k === f ? g : k)),
      },
      { f, ps: passos },
    ),
    marcha: { id, n: ++conta, passos },
    ...(s.andar !== u.andar ? { andar: u.andar } : {}),
  });
}
export function tocarPorta(k: Porta) {
  const i = S().andar;
  mudar((m) => {
    const p = abrirPorta(m.p, i, k);
    vincular(p.andares);
    ligarPontes(p.caminhos);
    return { ...m, p };
  });
}
// ---- turnos
const turno = (f: (c: Combate, fs: Ficha[]) => Combate | undefined, extra: Partial<Estado> = {}) =>
  mudar((m) => {
    if (!m.combate) return m;
    const c = f(m.combate, m.fichas);
    return c === m.combate ? m : { ...m, combate: c };
  }, extra);
export const iniciarCombate = () =>
  mudar((m) => ({ ...m, combate: comecar(m.fichas) }), { sel: null, por: null });
export const encerrarCombate = () =>
  mudar((m) => (m.combate ? { ...m, combate: undefined, fichas: m.fichas.map(semPrazo) } : m));
/** Passa a vez e leva o mestre até a ficha. */
export function passarVez(d: 1 | -1 = 1) {
  const m = S().mesa;
  if (!m?.combate) return;
  const c = passar(m.combate, m.fichas, d);
  if (c === m.combate) return;
  const f = m.fichas.find((k) => k.id === c.vez)!,
    fins =
      d > 0 ? m.fichas.flatMap((k) => acabou(k, m.combate!, c).map((n) => `${k.nome}: ${n}`)) : [];
  if (fins.length) avisar(`Acabou o efeito. ${fins.join('; ')}.`);
  else if (S().aviso?.startsWith('Acabou o efeito')) por({ aviso: null });
  turno(
    () => c,
    S().papel === 'mestre'
      ? { sel: f.id, andar: indice(m.p, f.andar), por: null }
      : { andar: f.oculta ? S().andar : indice(m.p, f.andar) },
  );
}
export const tirarDaOrdem = (id: string) => turno((c, fs) => sair(c, id, fs));
export const porNaOrdem = (id: string) =>
  turno((c, fs) => entrar(c, id, d20() + (fs.find((f) => f.id === id)?.bonus ?? 0), fs));
export const mudarIni = (id: string, ini: number) => turno((c, fs) => trocarIni(c, id, ini, fs));
/** A ordem como os jogadores a veem: sem as fichas escondidas nem as que estão fora da vista deles. */
export function ordemVista(m: Mesa, nevoa: boolean): Vez[] {
  const c = campo(m.p),
    v = new Map<string, Uint8Array>();
  return (
    m.combate?.ordem.filter((o) => {
      const f = m.fichas.find((k) => k.id === o.id);
      if (!f || f.oculta) return false;
      if (!nevoa || f.lado === 'jogador') return true;
      if (!v.has(f.andar)) v.set(f.andar, agora(m, f.andar));
      return visto(v.get(f.andar), c, f);
    }) ?? []
  );
}
export const mudarLuz = (luz: Claridade) => mudar((m) => ({ ...m, luz }));
export const mudarHora = (periodo: Periodo) =>
  mudar((m) => ({ ...m, p: { ...m.p, sol: { ...m.p.sol, periodo } } }));
export const esquecer = () => mudar((m) => ({ ...m, visto: {} }));
export const revelar = () => {
  const i = S().andar;
  mudar((m) => {
    const c = campo(m.p);
    return {
      ...m,
      visto: { ...m.visto, [m.p.andares[i].id]: new Uint8Array(c.w * c.h).fill(255) },
    };
  });
};
export { alturaEm, viagem };
/** As luzes que as fichas carregam, para o desenho. `onde` diz a posição de cada uma. */
export const tochas = (
  m: Mesa,
  vejo: (f: Ficha) => boolean,
  onde: (f: Ficha) => Ponto & { andar: string },
) =>
  m.fichas
    .filter((f) => f.luz && vejo(f))
    .map((f) => {
      const q = onde(f);
      return { x: q.x, y: q.y, andar: q.andar, alcance: f.luz! * 1.1, cor: '#ffb765' };
    });

// ---- guardar e abrir
export interface Guardada {
  formato: 'mesa';
  versao: 1;
  p: Projeto;
  fichas: Ficha[];
  visto: Record<string, string>;
  luz?: Claridade;
  combate?: Combate;
}
export const paraGuardar = (m: Mesa): Guardada => ({
  formato: 'mesa',
  versao: 1,
  p: m.p,
  fichas: m.fichas,
  luz: m.luz,
  combate: m.combate,
  visto: Object.fromEntries(Object.entries(m.visto).map(([k, d]) => [k, compactar(d)])),
});
const num = (v: unknown, a: number, b: number, d: number) =>
  typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
export function lerMesa(d: Guardada): Mesa {
  if (!d || d.formato !== 'mesa' || !Array.isArray(d.fichas))
    throw new Error('Este arquivo não é de uma mesa.');
  const p = validar(d.p);
  vincular(p.andares);
  ligarPontes(p.caminhos);
  const c = campoDe(p),
    ids = new Set(p.andares.map((a) => a.id)),
    txt = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
  const fichas = d.fichas
    .filter((f) => f && isFinite(f.x) && isFinite(f.y))
    .map((f): Ficha => {
      const lado = f.lado in LADOS ? f.lado : 'neutro';
      return {
        id: txt(f.id, 20) || novoId(),
        nome: txt(f.nome, 60) || LADOS[lado].nome,
        lado,
        cor: /^#[0-9a-f]{6}$/i.test(f.cor) ? f.cor : LADOS[lado].cor,
        tam: Math.round(num(f.tam, 1, 4, 1)),
        andar: ids.has(f.andar) ? f.andar : p.andares[0].id,
        x: num(f.x, -500, 500, 0),
        y: num(f.y, -500, 500, 0),
        visao: num(f.visao, 0, 60, 24),
        ...(f.escuro ? { escuro: num(f.escuro, 0, 60, 0) } : {}),
        ...(f.luz ? { luz: num(f.luz, 0, 60, 0) } : {}),
        ...(typeof f.alto === 'number' ? { alto: num(f.alto, -99, 99, 0) } : {}),
        passo: num(f.passo, 0, 60, 6),
        ...(f.bonus ? { bonus: Math.round(num(f.bonus, -20, 40, 0)) } : {}),
        ...(lerCondicoes(f.condicoes).length ? { condicoes: lerCondicoes(f.condicoes) } : {}),
        ...(f.vidaMax
          ? { vidaMax: num(f.vidaMax, 1, 9999, 10), vida: num(f.vida, 0, 9999, 10) }
          : {}),
        ...(/^data:image\/(webp|png|jpeg);base64,/.test(f.img ?? '') ? { img: f.img } : {}),
        ...(f.oculta ? { oculta: true } : {}),
      };
    });
  const combate = lerCombate(d.combate, fichas);
  if (!combate)
    fichas.forEach((f, i) => {
      fichas[i] = semPrazo(f);
    });
  return {
    p,
    fichas,
    ...(combate && { combate }),
    ...(d.luz === 'claro' || d.luz === 'escuro' ? { luz: d.luz } : {}),
    visto: Object.fromEntries(
      Object.entries(d.visto ?? {})
        .filter(([k, v]) => ids.has(k) && typeof v === 'string')
        .map(([k, v]) => [k, descompactar(v, c.w * c.h)]),
    ),
  };
}
const ATUAL = 'mesa:atual',
  ANTES = 'mesa:anterior';
/** Põe a construção na mesa. Se for a mesma de antes, já mudada no editor, as fichas ficam onde estavam. */
export async function porNaMesa(p: Projeto) {
  const s = S(),
    m = s.mesa,
    ids = new Set(p.andares.map((a) => a.id)),
    mesma = !!m && m.p.andares.some((a) => ids.has(a.id));
  if (m?.fichas.length) await guardarItem(ANTES, paraGuardar(m));
  vincular(p.andares);
  ligarPontes(p.caminhos);
  const c0 = m && campo(m.p),
    c1 = campoDe(p),
    igual = !!c0 && JSON.stringify(c0) === JSON.stringify(c1),
    fichas0 = mesma ? m.fichas.filter((f) => ids.has(f.andar)) : [];
  const combate = mesma ? acertar(m.combate, fichas0) : undefined,
    fichas = combate ? fichas0 : fichas0.map(semPrazo);
  por({
    mesa: ver({
      p,
      fichas,
      ...(combate && { combate }),
      ...(mesma && m.luz ? { luz: m.luz } : {}),
      visto: mesma && igual ? m.visto : {},
    }),
    andar: 0,
    sel: null,
    antes: [],
    marcha: null,
    carregando: null,
  });
}
export const abrirMesa = (m: Mesa) =>
  por({ mesa: ver(m), andar: 0, sel: null, antes: [], marcha: null, carregando: null });
export async function trocarPelaAnterior() {
  const g = await lerItem<Guardada>(ANTES),
    m = S().mesa;
  if (!g) return avisar('Ainda não há uma mesa anterior.');
  const n = lerMesa(g);
  if (m) await guardarItem(ANTES, paraGuardar(m));
  abrirMesa(n);
}
export const lerAtual = async () => {
  const g = await lerItem<Guardada>(ATUAL);
  return g ? lerMesa(g) : null;
};
let espera = 0;
const gravar = () => {
  espera = 0;
  const m = S().mesa;
  if (m)
    guardarItem(ATUAL, paraGuardar(m)).catch(() =>
      avisar('O navegador não conseguiu guardar a mesa. Salve em arquivo pelo menu.'),
    );
};
if (!S().espelho) {
  usar.subscribe((s, a) => {
    if (s.mesa !== a.mesa && s.mesa && !espera) espera = window.setTimeout(gravar, 600);
  });
  addEventListener('pagehide', () => {
    if (espera) {
      clearTimeout(espera);
      gravar();
    }
  });
}

// ---- janela dos jogadores: recebe tudo do mestre, menos as fichas ocultas
interface Recado {
  p?: Projeto;
  luz?: Claridade;
  combate?: Combate;
  fichas: Ficha[];
  visto: Vistos;
  andar: number;
  marcha: Marcha | null;
  nevoa: boolean;
  inclinada: boolean;
}
const canal = new BroadcastChannel('construtor-mesa');
export const espelhos = { vivos: 0 };
if (S().espelho) {
  canal.onmessage = ({ data }: { data: 'quem' | Recado }) => {
    if (data === 'quem') return void canal.postMessage('aqui');
    if (typeof data !== 'object') return;
    const s = S(),
      p = data.p ?? s.mesa?.p;
    if (!p) return void canal.postMessage('oi');
    if (data.p) {
      vincular(p.andares);
      ligarPontes(p.caminhos);
    }
    const { p: _, andar, marcha, nevoa, inclinada, ...r } = data;
    por({
      mesa: { ...r, p },
      andar,
      marcha,
      nevoa,
      inclinada,
      papel: 'jogadores',
      carregando: null,
    });
  };
  canal.postMessage('oi');
} else {
  /** O andar dos jogadores segue o último personagem que andou, não o que o mestre está olhando. */
  let foco = '',
    ultimo: Projeto | null = null,
    marchou = 0,
    vez: string | undefined;
  const mandar = (tudo = false) => {
    const s = S(),
      m = s.mesa;
    if (!m) return;
    const js = quemVe(m).filter((f) => !f.oculta),
      ids = new Set(js.map((f) => f.id));
    if (s.marcha && s.marcha.n !== marchou) {
      marchou = s.marcha.n;
      if (ids.has(s.marcha.id)) foco = s.marcha.id;
    }
    if (m.combate?.vez !== vez) {
      vez = m.combate?.vez;
      if (vez && ids.has(vez)) foco = vez;
    }
    const f = js.find((f) => f.id === foco) ?? js[0],
      oculta = s.marcha && m.fichas.find((k) => k.id === s.marcha!.id)?.oculta;
    canal.postMessage({
      ...(tudo || ultimo !== m.p ? { p: semSegredos(m.p) } : {}),
      fichas: m.fichas.filter((k) => !k.oculta),
      visto: m.visto,
      luz: m.luz,
      combate: semOcultas(m),
      andar: f ? indice(m.p, f.andar) : 0,
      marcha: oculta ? null : s.marcha,
      nevoa: s.nevoa,
      inclinada: s.inclinada,
    } satisfies Recado);
    ultimo = m.p;
  };
  canal.onmessage = ({ data }) => {
    if (data === 'oi') {
      espelhos.vivos = 1;
      mandar(true);
    }
  };
  usar.subscribe((s, a) => {
    if (
      espelhos.vivos &&
      (s.mesa !== a.mesa ||
        s.marcha !== a.marcha ||
        s.nevoa !== a.nevoa ||
        s.inclinada !== a.inclinada)
    )
      mandar();
  });
  setTimeout(() => mandar(true), 0);
  usar.subscribe((s, a) => {
    if (!a.mesa && s.mesa) {
      espelhos.vivos = 1;
      mandar(true);
    }
  });
}
/** Na vez de uma ficha oculta, a tela dos jogadores não destaca ninguém. */
const semOcultas = (m: Mesa): Combate | undefined => {
  const c = m.combate;
  if (!c) return;
  const o = new Set(m.fichas.filter((f) => f.oculta).map((f) => f.id));
  return { ...c, ordem: c.ordem.filter((v) => !o.has(v.id)), vez: o.has(c.vez) ? '' : c.vez };
};
/** As áreas de exportar não interessam aos jogadores. */
const semSegredos = (p: Projeto): Projeto => ({ ...p, capturas: [] });
