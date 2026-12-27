/** Lê um arquivo .glb e o transforma em peça do catálogo: geometria centrada, com a base no chão, em metros. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Def, Estilo, Grupo } from './catalogo';
import { Balde } from './geometria';
import { comLuz } from './texturas';

export interface Ajustes {
  nome: string;
  conjunto: string;
  grupo: Grupo;
  /** multiplica as medidas do arquivo */ escala: number;
  /** quartos de volta em torno do eixo vertical */ giro: number;
  /** quartos de volta para deitar ou levantar */ tomba: number;
  /** altura onde pequenos pousam; 0 = não pousam */ apoio: number;
  /** alcance da luz em quadrados; 0 = não ilumina */ luz: number;
  corLuz: string;
  estilo?: Estilo;
  /** peça simples que esta substitui ao converter o mapa */ papel?: string;
  /** altura do chão, para o que fica pendurado */ eleva?: number;
  /** peças rentes ao chão, como tapetes */ semSombra?: boolean;
  /** cada cópia nasce com giro e tamanho um pouco diferentes */ varia?: boolean;
  /** partes que dá para pintar */ pinta?: 'madeira' | 'tecido' | 'ambos' | 'cor';
  /** cor de fábrica, nas que mudam de cor */ cor?: string;
  /** alarga só para os lados, sem mudar o resto */ alarga?: number;
}
interface Parte {
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array | null;
  cor: Float32Array | null;
  idx: number[];
  tinta: [number, number, number];
  mat: THREE.Material;
}
export interface Bruta {
  partes: Parte[];
  triangulos: number;
}
export const MAX_TRIANGULOS = 300000,
  MAX_TEXTURA = 1024;

/** Encolhe texturas grandes: um quadrado do mapa raramente passa de 200 px. */
function textura(t: THREE.Texture | null): THREE.Texture | null {
  if (!t) return null;
  const im = t.image as { width: number; height: number } | undefined;
  if (!im?.width || typeof document === 'undefined') return t;
  const k = Math.min(1, MAX_TEXTURA / Math.max(im.width, im.height));
  if (k === 1) return t;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.width * k));
  c.height = Math.max(1, Math.round(im.height * k));
  c.getContext('2d')!.drawImage(im as CanvasImageSource, 0, 0, c.width, c.height);
  (im as ImageBitmap).close?.();
  const n = new THREE.CanvasTexture(c);
  n.flipY = t.flipY;
  n.wrapS = t.wrapS;
  n.wrapT = t.wrapT;
  n.colorSpace = t.colorSpace;
  n.offset.copy(t.offset);
  n.repeat.copy(t.repeat);
  n.rotation = t.rotation;
  n.center.copy(t.center);
  n.channel = t.channel;
  t.dispose();
  return n;
}
export async function lerGlb(b: ArrayBuffer): Promise<Bruta> {
  const v = new DataView(b);
  if (b.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67)
    throw new Error('não é um arquivo GLB. Se for .gltf, exporte de novo como .glb');
  const l = new GLTFLoader();
  l.setMeshoptDecoder(MeshoptDecoder);
  let g;
  try {
    g = await l.parseAsync(b, '');
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    throw new Error(
      /draco/i.test(m)
        ? 'usa compressão Draco. Exporte de novo sem compressão'
        : /ktx2|basis/i.test(m)
          ? 'usa texturas KTX2. Exporte de novo com PNG ou JPEG'
          : 'está corrompido ou usa um recurso não suportado',
    );
  }
  const partes: Parte[] = [],
    mats = new Map<THREE.Material, THREE.Material>(),
    p = new THREE.Vector3();
  let triangulos = 0;
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const q = m.geometry;
    if (!q.attributes.position) return;
    if (!q.attributes.normal) q.computeVertexNormals();
    const n = q.attributes.position.count,
      pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      N = new THREE.Matrix3().getNormalMatrix(m.matrixWorld),
      au = q.attributes.uv,
      ac = q.attributes.color,
      an = q.attributes.normal; // getVertexPosition já aplica ossos e morphs
    for (let i = 0; i < n; i++) {
      m.getVertexPosition(i, p)
        .applyMatrix4(m.matrixWorld)
        .toArray(pos, i * 3);
      p.fromBufferAttribute(an, i)
        .applyMatrix3(N)
        .normalize()
        .toArray(nor, i * 3);
    }
    let uv: Float32Array | null = null,
      cor: Float32Array | null = null;
    if (au) {
      uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        uv[i * 2] = au.getX(i);
        uv[i * 2 + 1] = au.getY(i);
      }
    }
    if (ac) {
      cor = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        cor[i * 3] = ac.getX(i);
        cor[i * 3 + 1] = ac.getY(i);
        cor[i * 3 + 2] = ac.getZ(i);
      }
    }
    const total = q.index ? q.index.count : n,
      at = (i: number) => (q.index ? q.index.getX(i) : i),
      vira = m.matrixWorld.determinant() < 0,
      lista = Array.isArray(m.material) ? m.material : [m.material],
      grupos =
        Array.isArray(m.material) && q.groups.length
          ? q.groups
          : [{ start: 0, count: total, materialIndex: 0 }];
    for (const gr of grupos) {
      const idx: number[] = [];
      for (let i = gr.start; i + 2 < Math.min(total, gr.start + gr.count); i += 3)
        idx.push(at(i), at(i + (vira ? 2 : 1)), at(i + (vira ? 1 : 2)));
      if (!idx.length) continue;
      triangulos += idx.length / 3;
      const a = lista[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      let mat = mats.get(a);
      if (!mat) {
        const map = textura(a.map ?? null),
          e = a.emissive ?? new THREE.Color(0),
          em = a.emissiveMap === a.map ? map : textura(a.emissiveMap ?? null);
        mat = comLuz(
          new THREE.MeshLambertMaterial({
            map,
            vertexColors: true,
            side: a.side,
            transparent: a.transparent,
            opacity: a.opacity,
            alphaTest: a.alphaTest,
            alphaToCoverage: a.alphaTest > 0,
            depthWrite: !a.transparent,
            emissive: e,
            emissiveMap: em,
            emissiveIntensity: a.emissiveIntensity ?? 1,
          }),
        );
        mats.set(a, mat);
      }
      const c = a.color ?? new THREE.Color(1, 1, 1);
      partes.push({ pos, nor, uv, cor, idx, tinta: [c.r, c.g, c.b], mat });
    }
  });
  if (!triangulos) throw new Error('não tem nenhuma malha');
  if (triangulos > MAX_TRIANGULOS)
    throw new Error(
      `tem ${triangulos.toLocaleString('pt-BR')} triângulos; o limite é ${MAX_TRIANGULOS.toLocaleString('pt-BR')}. Simplifique o modelo`,
    );
  return { partes, triangulos };
}
const giroDe = (a: Pick<Ajustes, 'giro' | 'tomba' | 'alarga'>) =>
  new THREE.Matrix4()
    .makeScale(a.alarga ?? 1, 1, 1)
    .multiply(
      new THREE.Matrix4()
        .makeRotationY((-a.giro * Math.PI) / 2)
        .multiply(new THREE.Matrix4().makeRotationX((a.tomba * Math.PI) / 2)),
    );
function caixaDe(b: Bruta, M: THREE.Matrix4) {
  const c = new THREE.Box3(),
    p = new THREE.Vector3();
  for (const t of b.partes)
    for (const i of t.idx) c.expandByPoint(p.fromArray(t.pos, i * 3).applyMatrix4(M));
  return c;
}
// os conjuntos à venda e gratuitos costumam ter nomes em inglês
const MOVEL = /shelf|shelves|bookcase|table|desk|chest|crate|barrel|estante|mesa|bau|barril/i,
  PEQUENO =
    /candle|bottle|plate|bowl|cup|mug|goblet|book|scroll|coin|key|potion|food|bread|dagger|skull|vela|garrafa|prato|tigela|taca|caneca|livro|pergaminho|moeda|pocao|comida|adaga|cranio/i,
  COLUNA = /pillar|column|pilar|coluna/i,
  LUZES: [RegExp, number][] = [
    [/bonfire|campfire|fogueira/i, 9],
    [/chandelier|lustre/i, 8],
    [/fireplace|lareira/i, 7],
    [/torch|tocha/i, 6],
    [/lantern|lamp|lampiao/i, 5],
    [/candle|vela/i, 3.5],
  ];
/** Primeira sugestão de tamanho e grupo. Arquivos em centímetros são comuns. */
export function sugerir(b: Bruta, nome: string, conjunto: string, fixa?: number): Ajustes {
  const t = caixaDe(b, new THREE.Matrix4()).getSize(new THREE.Vector3()),
    M = Math.max(t.x, t.y, t.z) || 1,
    escala = fixa
      ? fixa
      : M > 1000
        ? 0.001
        : M > 15
          ? M > 40
            ? 0.01
            : 1 / M
          : M < 0.02
            ? 1 / M
            : 1,
    w = Math.max(t.x, t.z) * escala,
    h = t.y * escala,
    s = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
    luz = /unlit|apagad/i.test(s) ? 0 : (LUZES.find(([r]) => r.test(s))?.[1] ?? 0),
    grupo: Grupo =
      COLUNA.test(s) && h > w
        ? 'estrutura'
        : MOVEL.test(s)
          ? 'movel'
          : PEQUENO.test(s) || (w <= 0.6 && h <= 0.6)
            ? 'pequeno'
            : 'movel';
  return {
    nome,
    conjunto,
    grupo,
    escala,
    giro: 0,
    tomba: 0,
    apoio: grupo === 'movel' && h <= 1.4 ? +h.toFixed(3) : 0,
    luz,
    corLuz: '#ffb765',
  };
}
/** Aplica os ajustes e devolve a peça pronta, com os materiais que ela usa. */
export function assar(
  tipo: string,
  b: Bruta,
  a: Ajustes,
): { def: Def; materiais: Map<string, THREE.Material> } {
  const R = giroDe(a),
    c = caixaDe(b, R),
    t = c.getSize(new THREE.Vector3()).multiplyScalar(a.escala),
    M = new THREE.Matrix4()
      .makeTranslation(0, a.eleva ?? 0, 0)
      .multiply(new THREE.Matrix4().makeScale(a.escala, a.escala, a.escala))
      .multiply(
        new THREE.Matrix4().makeTranslation(
          -(c.min.x + c.max.x) / 2,
          -c.min.y,
          -(c.min.z + c.max.z) / 2,
        ),
      )
      .multiply(R),
    malhas = new Map<string, Balde>(),
    materiais = new Map<string, THREE.Material>(),
    chaves = new Map<THREE.Material, string>(),
    p = new THREE.Vector3();
  for (const q of b.partes) {
    let k = chaves.get(q.mat);
    if (!k) {
      chaves.set(q.mat, (k = `${tipo}#${chaves.size}`));
      materiais.set(k, q.mat);
      malhas.set(k, new Balde());
    }
    const g = malhas.get(k)!,
      novo = new Map<number, number>();
    for (const i of q.idx) {
      let j = novo.get(i);
      if (j === undefined) {
        j = g.p.length / 3;
        novo.set(i, j);
        p.fromArray(q.pos, i * 3).applyMatrix4(M);
        g.p.push(p.x, p.y, p.z);
        p.fromArray(q.nor, i * 3).transformDirection(R);
        g.n.push(p.x, p.y, p.z);
        g.u.push(q.uv ? q.uv[i * 2] : 0, q.uv ? q.uv[i * 2 + 1] : 0);
        for (let e = 0; e < 3; e++) g.c.push(q.tinta[e] * (q.cor ? q.cor[i * 3 + e] : 1));
      }
      g.i.push(j);
    }
  }
  return {
    materiais,
    def: {
      nome: a.nome,
      grupo: a.grupo,
      conjunto: a.conjunto,
      larg: t.x,
      prof: t.z,
      alt: t.y + (a.eleva ?? 0),
      malhas,
      ...(a.estilo ? { estilo: a.estilo } : {}),
      ...(a.eleva ? { suspenso: true } : {}),
      ...(a.semSombra ? { semSombra: true } : {}),
      ...(a.varia ? { varia: true } : {}),
      ...(a.pinta ? { pinta: a.pinta } : {}),
      ...(a.cor ? { cor: a.cor } : {}),
      ...(a.grupo === 'movel' && a.apoio > 0 && !a.eleva ? { apoio: a.apoio } : {}),
      ...(a.luz > 0 ? { luz: a.luz, corLuz: a.corLuz } : {}),
      montar: () => {},
    },
  };
}
