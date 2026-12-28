/** Cores da madeira e do tecido de cada peça. Nos modelos com foto, o brilho da foto continua e só a cor muda. */
import * as THREE from 'three';
import { CATALOGO, type Pena } from './catalogo';
import type { Objeto } from './modelo';
import { comLuz, material, registrar } from './texturas';

/** O que dá para pintar em um modelo pronto. "ambos": tecido claro e madeira escura na mesma foto. "cor": o primeiro material, inteiro (o líquido da poção, as pétalas). */
export type Regra = 'madeira' | 'tecido' | 'ambos' | 'cor';
export const MADEIRAS: [string, string][] = [
  ['#8f6338', 'Carvalho'],
  ['#6e3322', 'Mogno'],
  ['#4b2f1f', 'Nogueira'],
  ['#bd9560', 'Pinho'],
  ['#82786b', 'Envelhecida'],
  ['#2b2523', 'Preta'],
  ['#d6d0c3', 'Branca'],
];
export const TECIDOS: [string, string][] = [
  ['#8a2f35', 'Vermelho'],
  ['#5a2036', 'Vinho'],
  ['#2f4f86', 'Azul'],
  ['#3f6b45', 'Verde'],
  ['#c08a32', 'Mostarda'],
  ['#5d3f78', 'Roxo'],
  ['#6d7278', 'Cinza'],
  ['#d8cfbb', 'Cru'],
];

export const PEDRAS: [string, string][] = [
  ['#8f8b82', 'Cinza'],
  ['#55585c', 'Grafite'],
  ['#b59b72', 'Arenito'],
  ['#cdc6b4', 'Calcário'],
  ['#8a5540', 'Avermelhada'],
  ['#6c7760', 'Musgo'],
  ['#566577', 'Azulada'],
];
export const TELHAS: [string, string][] = [
  ['#a1522f', 'Barro'],
  ['#6b2f28', 'Vinho'],
  ['#4a4f57', 'Ardósia'],
  ['#6e5238', 'Marrom'],
  ['#4d6650', 'Verde'],
  ['#3f5a78', 'Azul'],
  ['#2c2b2d', 'Preta'],
];
export const GRAMAS: [string, string][] = [
  ['#5f7d3a', 'Viva'],
  ['#3c5a30', 'Escura'],
  ['#87903f', 'Clara'],
  ['#a08f4c', 'Seca'],
  ['#8a6a3a', 'Outono'],
  ['#5e7a68', 'Fria'],
  ['#6d5a78', 'Encantada'],
];
export const TERRAS: [string, string][] = [
  ['#80623f', 'Marrom'],
  ['#4d3a29', 'Escura'],
  ['#96532f', 'Vermelha'],
  ['#b0935f', 'Clara'],
  ['#cbb37e', 'Areia'],
  ['#77726a', 'Cinza'],
  ['#3a3634', 'Vulcânica'],
];
export const AGUAS: [string, string][] = [
  ['#2f5f74', 'Azul'],
  ['#1f3b52', 'Funda'],
  ['#3f7f7a', 'Turquesa'],
  ['#4c6242', 'Pântano'],
  ['#6b5a3e', 'Barrenta'],
  ['#4f7f3a', 'Ácida'],
  ['#7d2f26', 'Sangue'],
];
export const NEVES: [string, string][] = [
  ['#e6ebf0', 'Branca'],
  ['#c3d3e2', 'Azulada'],
  ['#b9bcc0', 'Cinza'],
  ['#d9d0c0', 'Suja'],
  ['#d8bfc8', 'Rosada'],
  ['#8d9299', 'Cinzas'],
  ['#a9c9c4', 'Gelo'],
];
/** Tons que combinam com um material de piso, parede ou telhado. */
export const tonsDe = (uso: string, id: string) =>
  uso === 'terreno'
    ? /grama/.test(id)
      ? GRAMAS
      : /agua/.test(id)
        ? AGUAS
        : /neve/.test(id)
          ? NEVES
          : /rocha|calcamento/.test(id)
            ? PEDRAS
            : TERRAS
    : /madeira|tabua|espinha/.test(id)
      ? MADEIRAS
      : /tapete/.test(id)
        ? TECIDOS
        : uso === 'telhado'
          ? TELHAS
          : PEDRAS;

const partes = new Map<string, { d: unknown; madeira: boolean; cor: 'tecido' | 'cor' | null }>();
/** O que a peça deixa pintar. Nas montadas por código, é só ver quais materiais elas usam. */
export function pintavel(tipo: string) {
  const d = CATALOGO[tipo],
    ja = partes.get(tipo);
  if (ja && ja.d === d) return ja;
  const usa = new Set<string>();
  if (!d) return { d, madeira: false, cor: null };
  if (!d.malhas) {
    const v = (m: string) => {
        usa.add(m);
      },
      pena: Pena = {
        cor: '#888888',
        alturaAndar: 3,
        larg: 1,
        prof: 1,
        cx: v,
        torno: v,
        disco: v,
        roda: v,
      };
    d.montar(pena);
  }
  const r = {
    d,
    madeira: d.malhas ? d.pinta === 'madeira' || d.pinta === 'ambos' : usa.has('madeira'),
    cor: d.malhas
      ? d.pinta === 'cor'
        ? ('cor' as const)
        : d.pinta && d.pinta !== 'madeira'
          ? ('tecido' as const)
          : null
      : d.cor
        ? usa.has('tecido')
          ? ('tecido' as const)
          : ('cor' as const)
        : null,
  };
  partes.set(tipo, r);
  return r;
}
export const pintado = (o: Pick<Objeto, 'cor' | 'madeira'>) => !!(o.cor || o.madeira);

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Quanto do ponto é tecido, de 0 a 1: claro, ou tingido de azul nos modelos já azuis. */
export const tecidoEm = (r: number, g: number, b: number) => {
  const l = (r * 0.3 + g * 0.59 + b * 0.11) / 255,
    azul = b > r * 1.35 && b > 60 ? 1 : 0;
  return Math.max(azul, Math.min(1, Math.max(0, (l - 0.3) / 0.12)));
};
/** Ferragens: cinza no meio de madeira colorida. */
const ferro = (r: number, g: number, b: number) => {
  const a = Math.max(r, g, b),
    s = a ? (a - Math.min(r, g, b)) / a : 0;
  return Math.min(1, Math.max(0, (0.16 - s) / 0.06));
};
/** Pinta os pontos de uma foto, no lugar. Pura, para os testes. */
export function pintarPontos(p: Uint8ClampedArray, regra: Regra, cor?: string, madeira?: string) {
  const T = cor ? hex(cor) : null,
    M = madeira ? hex(madeira) : null,
    n = p.length / 4,
    w = new Float32Array(n),
    luz = new Float32Array(n);
  let sf = 0,
    st = 0,
    lt = 0,
    sm = 0,
    lm = 0;
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]];
    luz[i] = r * 0.3 + g * 0.59 + b * 0.11;
    w[i] = regra === 'tecido' || regra === 'cor' ? 1 : regra === 'madeira' ? 0 : tecidoEm(r, g, b);
    if (regra === 'madeira') sf += ferro(r, g, b);
    st += w[i];
    lt += w[i] * luz[i];
    sm += 1 - w[i];
    lm += (1 - w[i]) * luz[i];
  }
  // madeira toda acinzentada não tem ferragem para poupar
  const poupa = regra === 'madeira' && sf / n < 0.45,
    mt = Math.max(8, lt / Math.max(1, st)),
    mm = Math.max(8, lm / Math.max(1, sm));
  for (let i = 0; i < n; i++) {
    const f = w[i],
      q = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]],
      fe = poupa ? ferro(q[0], q[1], q[2]) : 0;
    for (let c = 0; c < 3; c++) {
      const t = T ? (T[c] * luz[i]) / mt : q[c],
        m = M ? M[c] * Math.min(2.2, luz[i] / mm) * (1 - fe) + q[c] * fe : q[c];
      p[i * 4 + c] = t * f + m * (1 - f);
    }
  }
}
/** Material de uma peça com as cores escolhidas. Cada combinação é feita uma vez. */
export function materialPintado(k: string, o: Objeto): string {
  const d = CATALOGO[o.tipo];
  if (!d?.malhas || !d.pinta || !pintado(o)) return k;
  const chave = `${k}~${o.cor ?? ''}~${o.madeira ?? ''}`;
  if (feitos.has(chave)) return feitos.get(chave)!;
  const a = material(k) as THREE.MeshLambertMaterial,
    im = a.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!im?.width || a.alphaTest > 0 || (d.pinta !== 'tecido' && !k.endsWith('#0'))) {
    feitos.set(chave, k);
    return k;
  }
  const c = document.createElement('canvas'),
    e = Math.min(1, 512 / Math.max(im.width, im.height));
  c.width = Math.round(im.width * e);
  c.height = Math.round(im.height * e);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0, c.width, c.height);
  const q = g.getImageData(0, 0, c.width, c.height);
  pintarPontos(q.data, d.pinta, o.cor, o.madeira);
  g.putImageData(q, 0, 0);
  const v = a.map!,
    t = new THREE.CanvasTexture(c);
  t.flipY = v.flipY;
  t.wrapS = v.wrapS;
  t.wrapT = v.wrapT;
  t.colorSpace = v.colorSpace;
  t.offset.copy(v.offset);
  t.repeat.copy(v.repeat);
  t.channel = v.channel;
  t.anisotropy = 4;
  const e0 = a.emissive,
    brilho = Math.max(e0.r, e0.g, e0.b),
    emissive =
      d.pinta === 'cor' && brilho && o.cor
        ? new THREE.Color(o.cor).multiplyScalar(brilho)
        : new THREE.Color(0); // o que brilha passa a brilhar na cor nova
  registrar(
    chave,
    comLuz(new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: a.side, emissive })),
  );
  feitos.set(chave, chave);
  return chave;
}
const feitos = new Map<string, string>();
/** As peças mudaram: os materiais pintados são refeitos quando aparecerem. */
export const esquecerPintura = (tipo: string) => {
  for (const k of [...feitos.keys()]) if (k.startsWith(tipo + '#')) feitos.delete(k);
};
