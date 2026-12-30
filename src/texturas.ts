/** Texturas repetíveis: as desenhadas por código (estilizadas) e as fotografadas, de `conjuntos/Realista/materiais`. */
import * as THREE from 'three';
import { REAIS } from './estilos';
import { NUBLADO } from './vida';
import { comRelevoFino } from './relevoFino';
import { ONDA, texturaDeRuido } from './ruido';
const N = 512;
/** Metros cobertos por uma repetição de cada textura. */
export const ESCALA = 3;
function sorteio(s: number) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type C = CanvasRenderingContext2D;
type R = () => number;
type Cor = [number, number, number];
const cor = (c: Cor, k = 1) =>
  `rgb(${c.map((v) => Math.max(0, Math.min(255, v * k)) | 0).join(',')})`;
/** Desenha repetindo nas bordas, para a emenda sumir. */
const volta = (x: number, y: number, r: number, f: (x: number, y: number) => void) => {
  for (const dx of [-N, 0, N])
    for (const dy of [-N, 0, N])
      if (x + dx > -r && x + dx < N + r && y + dy > -r && y + dy < N + r) f(x + dx, y + dy);
};
function manchas(g: C, r: R, n: number, raio: number, a: number) {
  for (let i = 0; i < n; i++) {
    const t = raio * (0.4 + r()),
      c = r() < 0.5 ? '0,0,0' : '255,255,255';
    volta(r() * N, r() * N, t, (x, y) => {
      const q = g.createRadialGradient(x, y, 0, x, y, t);
      q.addColorStop(0, `rgba(${c},${a})`);
      q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q;
      g.fillRect(x - t, y - t, 2 * t, 2 * t);
    });
  }
}
function graos(g: C, r: R, n: number, a: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${a * r()})`;
    g.fillRect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2);
  }
}
function blocos(
  g: C,
  r: R,
  fiadas: number,
  porFiada: number,
  c: Cor,
  junta: Cor,
  vao: number,
  var_ = 0.2,
  canto = 5,
) {
  g.fillStyle = cor(junta);
  g.fillRect(0, 0, N, N);
  const h = N / fiadas;
  for (let i = 0; i < fiadas; i++) {
    const w = Array.from({ length: porFiada }, () => 0.7 + r() * 0.6),
      s = w.reduce((a, b) => a + b);
    let x = ((i % 2 ? 0.5 : 0) * N) / porFiada + r() * 12;
    for (const q of w) {
      const l = (q / s) * N,
        k = 1 - var_ / 2 + r() * var_,
        t = (r() - 0.5) * 8;
      for (const d of [-N, 0]) {
        g.fillStyle = cor([c[0] + t, c[1], c[2] - t], k);
        g.beginPath();
        g.roundRect(x + d + vao / 2, i * h + vao / 2, l - vao, h - vao, canto);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.10)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + d + vao, i * h + vao / 2 + 1);
        g.lineTo(x + d + l - vao, i * h + vao / 2 + 1);
        g.stroke();
      }
      x += l;
    }
  }
}
function tabuas(g: C, r: R, n: number, c: Cor) {
  const h = N / n;
  for (let i = 0; i < n; i++) {
    const k = 0.84 + r() * 0.3;
    g.fillStyle = cor(c, k);
    g.fillRect(0, i * h, N, h);
    for (let j = 0; j < 9; j++) {
      const y = i * h + r() * h,
        f = 1 + ((r() * 2) | 0),
        a = r() * 2.5,
        z = r() * 6;
      g.strokeStyle = `rgba(30,15,5,${0.05 + r() * 0.13})`;
      g.lineWidth = 1 + r();
      g.beginPath();
      for (let x = 0; x <= N; x += 16) g.lineTo(x, y + Math.sin((x / N) * Math.PI * 2 * f + z) * a);
      g.stroke();
    }
    g.fillStyle = 'rgba(20,10,4,.6)';
    g.fillRect(0, i * h, N, 2);
    g.fillRect(r() * N, i * h, 2.5, h);
  }
}
const desenhos: Record<string, (g: C, r: R) => void> = {
  'piso:madeira': (g, r) => {
    tabuas(g, r, 12, [142, 98, 60]);
    graos(g, r, 3000, 0.07);
  },
  'piso:pedra': (g, r) => {
    blocos(g, r, 5, 4, [134, 132, 126], [70, 68, 64], 6, 0.22, 8);
    manchas(g, r, 40, 60, 0.05);
    graos(g, r, 9000, 0.1);
  },
  'piso:ladrilho': (g, r) => {
    const t = N / 8;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.fillStyle = '#4b4038';
        g.fillRect(x * t, y * t, t, t);
        g.fillStyle = cor((x + y) % 2 ? [186, 168, 140] : [150, 92, 66], 0.92 + r() * 0.14);
        g.fillRect(x * t + 1.5, y * t + 1.5, t - 3, t - 3);
      }
    graos(g, r, 4000, 0.07);
  },
  'piso:marmore': (g, r) => {
    const t = N / 4;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = cor([214, 212, 208], 0.95 + r() * 0.07);
        g.fillRect(x * t, y * t, t, t);
      }
    manchas(g, r, 60, 70, 0.05);
    g.fillStyle = 'rgba(90,88,92,.5)';
    for (let i = 0; i < 4; i++) {
      g.fillRect(i * t, 0, 2, N);
      g.fillRect(0, i * t, N, 2);
    }
  },
  'piso:terra': (g, r) => {
    g.fillStyle = '#7a6147';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 120, 50, 0.07);
    graos(g, r, 12000, 0.16);
  },
  'piso:tapete': (g, r) => {
    g.fillStyle = '#7d2b30';
    g.fillRect(0, 0, N, N);
    const t = N / 8;
    g.strokeStyle = 'rgba(222,176,96,.55)';
    g.lineWidth = 3;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.beginPath();
        g.moveTo(x * t + t / 2, y * t + 12);
        g.lineTo(x * t + t - 12, y * t + t / 2);
        g.lineTo(x * t + t / 2, y * t + t - 12);
        g.lineTo(x * t + 12, y * t + t / 2);
        g.closePath();
        g.stroke();
      }
    graos(g, r, 9000, 0.1);
  },
  'parede:pedra': (g, r) => {
    blocos(g, r, 8, 6, [142, 138, 130], [74, 71, 66], 6, 0.26, 7);
    manchas(g, r, 50, 40, 0.06);
    graos(g, r, 9000, 0.11);
  },
  'parede:tijolo': (g, r) => {
    blocos(g, r, 24, 12, [152, 84, 62], [128, 118, 106], 3.5, 0.26, 1);
    graos(g, r, 7000, 0.09);
  },
  'parede:madeira': (g, r) => {
    tabuas(g, r, 10, [116, 78, 48]);
    graos(g, r, 3000, 0.08);
  },
  'parede:reboco': (g, r) => {
    g.fillStyle = '#cfc4ae';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 90, 70, 0.035);
    graos(g, r, 7000, 0.06);
  },
  'terreno:grama': (g, r) => {
    g.fillStyle = '#5d7a3c';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 70, 70, 0.045);
    for (let i = 0; i < 9000; i++) {
      g.strokeStyle = `rgba(${(60 + r() * 80) | 0},${(95 + r() * 75) | 0},${(35 + r() * 35) | 0},.45)`;
      const x = r() * N,
        y = r() * N;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y - 2 - r() * 5);
      g.stroke();
    }
  },
  'terreno:agua': (g, r) => {
    g.fillStyle = '#2b4f56';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 60, 80, 0.05);
    for (let i = 0; i < 260; i++) {
      const x = r() * N,
        y = r() * N,
        l = 10 + r() * 34;
      g.strokeStyle = `rgba(190,225,230,${0.05 + r() * 0.1})`;
      g.lineWidth = 1 + r() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + l / 2, y - 3 - r() * 5, x + l, y);
      g.stroke();
    }
  },
  'terreno:vazio': (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
  },
  'terreno:terra': (g, r) => desenhos['piso:terra'](g, r),
  'terreno:neve': (g, r) => {
    g.fillStyle = '#e4eaf0';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 80, 70, 0.03);
    graos(g, r, 4000, 0.05);
  },
  'terreno:rocha': (g, r) => {
    g.fillStyle = '#7d766c';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 90, 60, 0.07);
    for (let i = 0; i < 90; i++) {
      const x = r() * N,
        y = r() * N;
      g.strokeStyle = `rgba(30,26,22,${0.12 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 2.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 90, y + 12 + r() * 40);
      g.lineTo(x + (r() - 0.5) * 120, y + 40 + r() * 70);
      g.stroke();
    }
    graos(g, r, 9000, 0.09);
  },
  'parede:rocha': (g, r) => {
    g.fillStyle = '#7d766c';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 90, 60, 0.07);
    for (let i = 0; i < 90; i++) {
      const x = r() * N,
        y = r() * N;
      g.strokeStyle = `rgba(30,26,22,${0.12 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 2.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 90, y + 12 + r() * 40);
      g.lineTo(x + (r() - 0.5) * 120, y + 40 + r() * 70);
      g.stroke();
    }
    graos(g, r, 9000, 0.09);
  },
  'terreno:areia': (g, r) => {
    g.fillStyle = '#cdb684';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 80, 60, 0.04);
    graos(g, r, 12000, 0.1);
  },
  // objetos: texturas claras, tingidas pela cor de cada peça
  'obj:madeira': (g, r) => {
    tabuas(g, r, 14, [236, 232, 226]);
    graos(g, r, 3000, 0.06);
  },
  'obj:tecido': (g, r) => {
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 0, N, N);
    for (let i = 0; i < N; i += 4) {
      g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`;
      g.fillRect(i, 0, 1, N);
      g.fillRect(0, i, N, 1);
    }
    graos(g, r, 12000, 0.09);
  },
  'obj:copa': (g, r) => desenhos['obj:liso'](g, r),
  'obj:liso': (g, r) => {
    g.fillStyle = '#fafafa';
    g.fillRect(0, 0, N, N);
    graos(g, r, 5000, 0.05);
  },
  'telhado:telhado': (g, r) => {
    blocos(g, r, 12, 12, [92, 82, 84], [48, 42, 44], 3, 0.3, 6);
    graos(g, r, 6000, 0.08);
  },
  porta: (g, r) => tabuas(g, r, 14, [98, 60, 34]),
  escada: (g, r) => {
    g.fillStyle = '#a39c8f';
    g.fillRect(0, 0, N, N);
    manchas(g, r, 60, 50, 0.05);
    graos(g, r, 9000, 0.1);
  },
};
const telas = new Map<string, HTMLCanvasElement>();
export function tela(nome: string) {
  let c = telas.get(nome);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  (desenhos[nome] ?? desenhos['piso:pedra'])(
    g,
    sorteio([...nome].reduce((s, l) => (s * 31 + l.charCodeAt(0)) | 0, 7)),
  );
  telas.set(nome, c);
  return c;
}
// ---- texturas fotografadas: chegam depois, então quem desenha precisa saber quando
const arquivos = import.meta.glob<string>('/conjuntos/Realista/materiais/*.jpg', {
    query: '?url',
    import: 'default',
    eager: true,
  }),
  url = (id: string, fim = '') =>
    arquivos[`/conjuntos/Realista/materiais/${id.slice(9)}${fim}.jpg`];
const pendentes = new Set<Promise<unknown>>(),
  ouvintes = new Set<() => void>(),
  imagens = new Map<string, THREE.Texture>();
export const aoCarregar = (f: () => void) => {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
};
/** Espera todas as texturas já pedidas. Fotos e miniaturas dependem disso. */
export async function prontas() {
  while (pendentes.size) await Promise.all(pendentes);
}
/** Se alguma textura pedida ainda não chegou. */
export const faltaTextura = () => pendentes.size > 0;
const real = (nome: string) => {
  const id = nome.slice(nome.indexOf(':') + 1);
  return REAIS.has(id) && url(id) ? id : null;
};
/** Cor lisa enquanto a foto não chega: sem imagem, a superfície sairia preta. */
function provisoria(cor: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d')!;
  g.fillStyle = cor ? '#7d7a6e' : '#8080ff';
  g.fillRect(0, 0, 1, 1);
  return c;
}
function imagem(u: string, tamanho: number, cor: boolean) {
  let t = imagens.get(u);
  if (t) return t;
  const n: THREE.Texture<HTMLCanvasElement | HTMLImageElement> = (t = new THREE.Texture<
    HTMLCanvasElement | HTMLImageElement
  >(provisoria(cor)));
  n.wrapS = n.wrapT = THREE.RepeatWrapping;
  n.needsUpdate = true;
  n.repeat.setScalar(ESCALA / tamanho);
  n.anisotropy = 8;
  if (cor) n.colorSpace = THREE.SRGBColorSpace;
  imagens.set(u, n);
  const q = new THREE.ImageLoader()
    .loadAsync(u)
    .then(
      (i) => {
        n.dispose();
        /* o tamanho mudou */ n.image = i;
        n.needsUpdate = true;
        const m = medias.get(n);
        if (m) medir(n, m.value);
      },
      () => console.warn('Textura não carregou: ' + u),
    )
    .finally(() => {
      pendentes.delete(q);
      ouvintes.forEach((f) => f());
    });
  pendentes.add(q);
  return n;
}
const mats = new Map<string, THREE.MeshLambertMaterial | THREE.MeshBasicMaterial>();
/** Mapas de luz dos andares, um abaixo do outro na mesma textura, divididos por todos os materiais. */
export const MAX_LUZ = 24,
  luz = {
    uLuz: { value: null as THREE.Texture | null },
    /** de que lado a luz vem: deslocamento até a chama, em metros, somado em xy; total em z */ uLuzLado:
      { value: null as THREE.Texture | null },
    uLuzN: { value: 0 },
    /** névoa da mesa: o que se vê agora (r), o que já foi visto (g) e o que fica logo atrás de uma parede (b) e, para o que está abaixo do piso, os dois primeiros somados (a); `Area` em metros, com w = 0 desligada; `Claro` é a luz do nunca visto e do já visto, e a altura do piso do andar */ uNevoa:
      { value: null as THREE.Texture | null },
    uNevoaArea: { value: new THREE.Vector4() },
    uNevoaClaro: { value: new THREE.Vector3() },
    /** área em metros, parte da textura (e de que casa é: as luzes de casas diferentes se somam) e faixa de altura de cada andar; `z` é em quantos metros, abaixo do piso, a luz some */ uLuzArea:
      { value: Array.from({ length: MAX_LUZ }, () => new THREE.Vector4(0, 0, 1, 1)) },
    uLuzParte: { value: Array.from({ length: MAX_LUZ }, () => new THREE.Vector3(0, 1, 0)) },
    uLuzFaixa: { value: Array.from({ length: MAX_LUZ }, () => new THREE.Vector3(1, 0, 0)) },
    /** meio e lado da ilha, em metros; o último diz onde o mapa fica: 0 em terra, 1 no céu, 2 no mar */ uIlhaC:
      { value: new THREE.Vector4(0, 0, 1, 0) },
    uTempo: { value: 0 },
    uRuido: { value: texturaDeRuido() },
  };
const NEVOA = 'uniform sampler2D uNevoa; uniform vec4 uNevoaArea; uniform vec3 uNevoaClaro;',
  ENEVOA =
    'if (uNevoaArea.w > 0.) { vec4 nt = texture2D(uNevoa, (vLuzP.xz + normalize(vLuzN).xz * .12 - uNevoaArea.xy) / uNevoaArea.zw); vec2 nv = vLuzP.y < uNevoaClaro.z - .1 ? clamp(vec2(nt.a * 2. - 1., nt.a * 2.), 0., 1.) : nt.rg * (1. - smoothstep(.72, .84, nt.b)); float nc = max(mix(uNevoaClaro.x, uNevoaClaro.y, nv.g), nv.r); gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))), gl_FragColor.rgb, .35 + .65 * nv.r) * nc; }';
/** Só a névoa da mesa, para o que não recebe luz: chamas, vidros e a grade. Com `face`, lê o mapa à frente dela, como as paredes. */
export function comNevoa<T extends THREE.Material>(m: T, face = false): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uNevoa: luz.uNevoa,
      uNevoaArea: luz.uNevoaArea,
      uNevoaClaro: luz.uNevoaClaro,
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLuzP; varying vec3 vLuzN;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nmat4 luzM = modelMatrix;\n#ifdef USE_INSTANCING\nluzM = modelMatrix * instanceMatrix;\n#endif\nvLuzP = (luzM * vec4(transformed, 1.)).xyz; vLuzN = ' +
          (face ? 'mat3(luzM) * normal;' : 'vec3(0., 1., 0.);'),
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vLuzP; varying vec3 vLuzN; ' + NEVOA,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + ENEVOA);
  };
  m.customProgramCacheKey = () => `nevoa${String(face)}`;
  return m;
}
/** Paredes leem o mapa um pouco à frente da face, para receber só a luz do lado delas. */
export function comLuz(m: THREE.MeshLambertMaterial) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, luz);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLuzP; varying vec3 vLuzN;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nmat4 luzM = modelMatrix;\n#ifdef USE_INSTANCING\nluzM = modelMatrix * instanceMatrix;\n#endif\nvLuzP = (luzM * vec4(transformed, 1.)).xyz; vLuzN = mat3(luzM) * normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vLuzP; varying vec3 vLuzN; uniform sampler2D uLuz; uniform sampler2D uLuzLado; ${NEVOA} uniform int uLuzN; uniform vec4 uLuzArea[${MAX_LUZ}]; uniform vec3 uLuzParte[${MAX_LUZ}]; uniform vec3 uLuzFaixa[${MAX_LUZ}]; uniform vec4 uIlhaC; uniform float uTempo;
float vnM(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float luzCasa = -9.; for (int i = 0; i < ${MAX_LUZ}; i++) { if (i >= uLuzN) break; if (uLuzParte[i].z == luzCasa || vLuzP.y < uLuzFaixa[i].x || vLuzP.y > uLuzFaixa[i].y) continue; vec3 ln = normalize(vLuzN); vec2 lu = (vLuzP.xz + ln.xz * .12 - uLuzArea[i].xy) / uLuzArea[i].zw; if (all(greaterThan(lu, vec2(0.))) && all(lessThan(lu, vec2(1.)))) { lu.y = uLuzParte[i].x + lu.y * uLuzParte[i].y; float pe = texelFetch(uLuz, ivec2(lu * vec2(textureSize(uLuz, 0))), 0).a; if (pe <= 0. || (uLuzParte[i].z < 0. ? vLuzP.y < pe - 64.25 : vLuzP.y > pe - 64.2)) { vec3 de = textureLod(uLuzLado, lu, 0.).rgb; float deite = abs(ln.y), costas = deite < .9 && de.z > 1e-5 ? mix(smoothstep(-.34, -.2, dot(normalize(ln.xz), de.xy) / de.z), 1., deite) : 1.; outgoingLight += diffuseColor.rgb * textureLod(uLuz, lu, 0.).rgb * mix(.85, 1., deite) * costas * (uLuzFaixa[i].z > 0. ? clamp((vLuzP.y - uLuzFaixa[i].x) / uLuzFaixa[i].z, 0., 1.) : 1.); } } luzCasa = uLuzParte[i].z; }
if (uIlhaC.w > 1.5) { vec2 mq = vLuzP.xz + vLuzP.y * .4; float ma = 1. - abs(vnM(mq * .55 + uTempo * .16) - vnM(mq * .65 - uTempo * .13 + 7.)), mb = 1. - abs(vnM(mq * 1.3 - uTempo * .2 + 3.) - vnM(mq * 1.15 + uTempo * .17)); outgoingLight *= .88 + .6 * pow(ma, 14.) + .28 * pow(mb, 12.); }
#include <opaque_fragment>\n${ENEVOA}`,
      );
  };
  return m;
}
/** Nuvens, neve e o recorte da ilha: valem para o que está ao ar livre. */
export const tempo = {
  uIlhaT: { value: null as THREE.Texture | null },
  uNuv: { value: [] as THREE.Vector4[] },
  uNuvA: { value: new Float32Array(1) },
  uNuvS: { value: new THREE.Vector3() },
  uNeva: { value: 0 },
};
/** `mole`: chão que no fundo do mar vira areia. `solo` e `agua` só são recortados pela beira da ilha; na água não se junta neve. */
export function comTempo(
  m: THREE.MeshLambertMaterial,
  tipo: 'mole' | 'solo' | 'agua' | 'telha' | 'folha',
) {
  const antes = m.onBeforeCompile,
    chave = m.customProgramCacheKey(),
    chao = tipo === 'mole' || tipo === 'solo' || tipo === 'agua';
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    Object.assign(s.uniforms, tempo);
    s.fragmentShader = s.fragmentShader.replace(
      'uniform sampler2D uLuz;',
      'uniform sampler2D uIlhaT;\n' + NUBLADO + 'uniform sampler2D uLuz;',
    );
    if (chao)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif (uIlhaC.w > .5 && uIlhaC.w < 1.5) { vec2 bd = (vLuzP.xz - uIlhaC.xy) / uIlhaC.z; if (length(bd) > texture2D(uIlhaT, vec2(atan(bd.y, bd.x) / 6.2831853 + .5, .5)).r) discard; }',
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_lambert_fragment>',
      `${tipo === 'mole' ? 'if (uIlhaC.w > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.46, .39, .24), vec3(.06, .13, .08), smoothstep(.4, .75, vnM(vLuzP.xz * .11) * .6 + vnM(vLuzP.xz * .5) * .4)) * (.75 + .5 * vnM(vLuzP.xz * 5.)) * diffuse, .8);' : ''}
      ${
        tipo === 'agua'
          ? ''
          : `if (uNeva > 0.) { float nt = vnM(vLuzP.xz * .8) * .6 + vnM(vLuzP.xz * 3.7 + 5.) * .4, nq = smoothstep(.85, .3, nt - uNeva * .55 + .1) * min(1., uNeva * 1.4) * ${tipo === 'folha' ? '.52' : 'smoothstep(.4, .75, normalize(vLuzN).y)'}; vec3 nc = vec3(.80, .85, .92) * (.93 + .1 * nt) * diffuse;
      #ifdef USE_COLOR
      nc *= clamp(dot(vColor.rgb, vec3(.55)), .5, 1.);
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb, nc, nq * .94); }`
      }
      diffuseColor.rgb *= nublado(vLuzP.xz);\n#include <lights_lambert_fragment>`,
    );
  };
  m.customProgramCacheKey = () => chave + 'tempo' + tipo;
  return m;
}
const doChao = (nome: string) =>
  /agua/.test(nome) ? 'agua' : /calcamento|rocha/.test(nome) ? 'solo' : 'mole';
const nevadas = new Map<string, THREE.Material>();
/** As folhas de uma planta com neve em cima. */
export function nevada(k: string) {
  const a = material(k) as THREE.MeshLambertMaterial;
  if (!(a.alphaTest > 0)) return k;
  const n = k + '^neve';
  if (nevadas.get(n) !== a) {
    nevadas.set(n, a);
    const m = a.clone();
    m.onBeforeCompile = a.onBeforeCompile;
    m.customProgramCacheKey = a.customProgramCacheKey;
    registrar(n, comTempo(m, 'folha'));
  }
  return n;
}
// ---- tonalidade: "material~#rrggbb" troca a cor média da textura e mantém as fiadas, os veios e o relevo
const medias = new WeakMap<THREE.Texture, { value: THREE.Vector3 }>();
/** Cor média da textura, em valores lineares. */
function medir(t: THREE.Texture, v: THREE.Vector3) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(t.image as CanvasImageSource, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data,
    s = [0, 0, 0];
  let n = 0;
  /* o transparente das folhas não conta */ for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    n += a;
    for (let j = 0; j < 3; j++) s[j] += (d[i + j] / 255) ** 2.2 * a;
  }
  v.set(...(s.map((q) => Math.max(0.004, q / Math.max(1, n))) as [number, number, number]));
}
const mediaDe = (t: THREE.Texture) => {
  let m = medias.get(t);
  if (!m) {
    medias.set(t, (m = { value: new THREE.Vector3(0.2, 0.2, 0.2) }));
    if ((t.image as { width?: number } | null)?.width) medir(t, m.value);
  }
  return m;
};
const corDaTinta = (cor: string) => new THREE.Color(cor).multiplyScalar(0.72); // sob o sol, a superfície clareia
/** Trecho do shader que devolve a cor tingida de `foto`. */
const TINGE =
  'vec3 tinge(vec3 foto) { vec3 peso = vec3(.21, .72, .07); return uTinta * min(mix(vec3(dot(foto, peso) / dot(uMedia, peso)), foto / uMedia, .3), vec3(2.6)); }';
export function comTinta(m: THREE.MeshLambertMaterial, cor: string) {
  comLuz(m);
  const antes = m.onBeforeCompile,
    uTinta = { value: corDaTinta(cor) },
    uMedia = mediaDe(m.map!);
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    Object.assign(s.uniforms, { uTinta, uMedia });
    s.fragmentShader = s.fragmentShader
      .replace(
        'uniform sampler2D uLuz;',
        'uniform sampler2D uLuz; uniform vec3 uTinta; uniform vec3 uMedia; ' + TINGE,
      )
      .replace(
        '#include <map_fragment>',
        'vec4 crua = texture2D(map, vMapUv); diffuseColor *= vec4(tinge(crua.rgb), crua.a);',
      );
  };
  m.customProgramCacheKey = () => 'tinta';
  return m;
}
/** Paredes e pisos com mapa de altura ganham profundidade. `base`: o nome sem a tinta. */
function comFundo(m: THREE.MeshLambertMaterial, base: string) {
  const id = /^(piso|parede):/.test(base) && real(base),
    ficha = id ? REAIS.get(id) : undefined,
    u = id && url(id, '_altura');
  if (!u || !ficha?.fundo) return m;
  return comRelevoFino(m, imagem(u, ficha.tamanho, false), { ...ficha, fundo: ficha.fundo });
}
export function material(nome: string): THREE.MeshLambertMaterial | THREE.MeshBasicMaterial {
  let m = mats.get(nome);
  if (m) return m;
  const til = nome.indexOf('~');
  if (til > 0) {
    const b = material(nome.slice(0, til)),
      cor = nome.slice(til + 1);
    m =
      cor[0] === 'v' || !b.map
        ? b
        : comFundo(
            comTinta(
              new THREE.MeshLambertMaterial({
                map: b.map,
                normalMap: (b as THREE.MeshLambertMaterial).normalMap ?? null,
                vertexColors: true,
              }),
              cor,
            ),
            nome.slice(0, til),
          );
    if (m !== b && nome.startsWith('telhado')) comTempo(m as THREE.MeshLambertMaterial, 'telha');
    mats.set(nome, m!);
    return m!;
  }
  const id = real(nome);
  if (nome === 'vidro')
    m = comNevoa(
      new THREE.MeshLambertMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.55 }),
      true,
    );
  else if (nome === 'vidro:aceso')
    m = comNevoa(
      new THREE.MeshBasicMaterial({ color: 0xffcf85, transparent: true, opacity: 0.9 }),
      true,
    );
  else if (nome === 'obj:fogo') m = comNevoa(new THREE.MeshBasicMaterial({ vertexColors: true }));
  else if (id) {
    const k = REAIS.get(id)!.tamanho;
    m = comLuz(
      new THREE.MeshLambertMaterial({
        map: imagem(url(id), k, true),
        normalMap: imagem(url(id, '_relevo'), k, false),
        vertexColors: true,
      }),
    );
    comFundo(m, nome);
  } else {
    const t = new THREE.CanvasTexture(tela(nome));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    m = comLuz(new THREE.MeshLambertMaterial({ map: t, vertexColors: true }));
  }
  if (nome === 'obj:copa' || nome.startsWith('telhado'))
    comTempo(m as THREE.MeshLambertMaterial, nome === 'obj:copa' ? 'folha' : 'telha');
  mats.set(nome, m);
  return m;
}
// ---- terrenos sem repetição visível
/** Cada canto de uma malha de triângulos sorteia um pedaço da textura, e os três vizinhos se emendam; `nuvem` clareia e escurece áreas largas. */
export const SOLTA = `vec2 sorte(vec2 p) { uvec2 v = uvec2(ivec2(p) + 40000) * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return vec2(v & 65535u) / 65536.; }
void cantos(vec2 uv, out vec2 a, out vec2 b, out vec2 c, out vec3 w) { vec2 q = mat2(1., 0., -.57735027, 1.15470054) * uv * 1.6, i = floor(q); vec3 f = vec3(fract(q), 0.); f.z = 1. - f.x - f.y; float s = step(0., -f.z), t = 2. * s - 1.; w = vec3(-f.z * t, s - f.y * t, s - f.x * t); a = sorte(i + vec2(s)); b = sorte(i + vec2(s, 1. - s)); c = sorte(i + vec2(1. - s, s)); }
vec4 solta(sampler2D t, vec2 uv, vec2 dx, vec2 dy, out vec3 w) { vec2 a, b, c; cantos(uv, a, b, c, w); vec4 A = textureGrad(t, uv + a, dx, dy), B = textureGrad(t, uv + b, dx, dy), C = textureGrad(t, uv + c, dx, dy); w = pow(max(w, 0.), vec3(6.)) * (.15 + vec3(A.g, B.g, C.g)); w /= w.x + w.y + w.z; return A * w.x + B * w.y + C * w.z; }
vec4 soltaCom(sampler2D t, vec2 uv, vec3 w) { vec2 a, b, c, dx = dFdx(uv), dy = dFdy(uv); vec3 n; cantos(uv, a, b, c, n); return textureGrad(t, uv + a, dx, dy) * w.x + textureGrad(t, uv + b, dx, dy) * w.y + textureGrad(t, uv + c, dx, dy) * w.z; }
vec3 soltaLados(sampler2D t, vec3 p, vec3 peso) { vec3 x = dFdx(p), y = dFdy(p), r = vec3(0.), w; if (peso.x > .01) r += solta(t, p.zy, x.zy, y.zy, w).rgb * peso.x; if (peso.y > .01) r += solta(t, p.xz, x.xz, y.xz, w).rgb * peso.y; if (peso.z > .01) r += solta(t, p.xy, x.xy, y.xy, w).rgb * peso.z; return r; }
${ONDA}
float nuvem(vec2 p) { vec2 q = mat2(.82, .57, -.57, .82) * p, t = vec2(sin(q.y * .31 + 1.7 * sin(q.x * .13)), sin(q.x * .27 + 2.1 * sin(q.y * .11))) * 2.6; return .875 + .15 * onda((p + t) / 19.) + .11 * onda((q - t) / 6.7 + 17.); }
vec3 pesoSolo;
`;
/** Tira a repetição do chão e dos caminhos. Vale por último, sobre `comLuz`, `comTinta` ou `comRocha`. Pedras assentadas não se misturam, para não saírem cortadas. */
export function comSolta(m: THREE.MeshLambertMaterial, nome: string) {
  const antes = m.onBeforeCompile,
    chave = m.customProgramCacheKey(),
    mistura = !/calcamento/.test(nome);
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    let f = s.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor *= texture2D(map, vMapUv);',
    );
    if (mistura)
      f = f
        .replace(
          'texture2D(map, vMapUv)',
          'solta(map, vMapUv, dFdx(vMapUv), dFdy(vMapUv), pesoSolo)',
        )
        .replace(
          '#include <normal_fragment_maps>',
          THREE.ShaderChunk.normal_fragment_maps.replaceAll(
            'texture2D( normalMap, vNormalMapUv )',
            'soltaCom(normalMap, vNormalMapUv, pesoSolo)',
          ),
        );
    s.fragmentShader = f
      .replace(
        'uniform sampler2D uLuz;',
        (f.includes('vec3 soltaLados(') ? '' : SOLTA) + 'uniform sampler2D uLuz;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= nuvem(vLuzP.xz);' +
          (/grama/.test(nome)
            ? ' { vec2 sq = mat2(.45, .89, -.89, .45) * vLuzP.xz; float seco = smoothstep(.4, .9, onda((sq + 2.4 * sin(sq.yx * .37)) / 11. + 3.)); diffuseColor.rgb *= mix(vec3(.95, 1.02, .94), vec3(1.12, 1.01, .82), seco); }'
            : ''),
      );
  };
  m.customProgramCacheKey = () => chave + 'solta' + mistura + /grama/.test(nome);
  return comTempo(m, doChao(nome));
}
/** Terreno com relevo: nas encostas íngremes aparece rocha, e as linhas de altura são opcionais. */
export const curvas = { uCurvas: { value: 0 } };
/** `cor` tinge só o solo; com `toda`, também a rocha das encostas. */
export function comRocha(
  m: THREE.MeshLambertMaterial,
  rocha: THREE.Texture,
  cor?: string,
  toda = false,
  daRocha?: string,
) {
  comLuz(m);
  const antes = m.onBeforeCompile,
    uRocha = { value: rocha },
    uTinta = { value: corDaTinta(cor ?? '#ffffff') },
    uMedia = mediaDe(m.map!),
    uTinge = { value: cor ? (toda ? 2 : 1) : 0 },
    uTintaR = { value: corDaTinta(daRocha ?? '#ffffff') },
    uMediaR = mediaDe(rocha),
    uTingeR = { value: +!!daRocha };
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    Object.assign(s.uniforms, curvas, {
      uRocha,
      uTinta,
      uMedia,
      uTinge,
      uTintaR,
      uMediaR,
      uTingeR,
    });
    s.fragmentShader = s.fragmentShader
      .replace(
        'uniform sampler2D uLuz;',
        SOLTA +
          'uniform sampler2D uLuz; uniform sampler2D uRocha; uniform float uCurvas; uniform vec3 uTinta; uniform vec3 uMedia; uniform int uTinge; uniform vec3 uTintaR; uniform vec3 uMediaR; uniform int uTingeR; ' +
          TINGE +
          TINGE.replace('tinge(', 'tingeR(')
            .replaceAll('uTinta', 'uTintaR')
            .replaceAll('uMedia', 'uMediaR'),
      )
      .replace(
        '#include <map_fragment>',
        `vec4 solo = texture2D(map, vMapUv); if (uTinge > 0) solo.rgb = tinge(solo.rgb); vec3 rn = normalize(vLuzN), ra = pow(abs(rn), vec3(4.)); ra /= ra.x + ra.y + ra.z; vec3 rp = vLuzP / 3.;
      vec3 pedra = soltaLados(uRocha, rp, ra); float claro = pedra.g; if (uTinge > 1) pedra = tinge(pedra); else if (uTingeR > 0) pedra = tingeR(pedra); solo.rgb = mix(solo.rgb, pedra, smoothstep(.27, .38, 1. - rn.y + (claro - .2) * .12));
      if (uCurvas > 0.) { float cu = vLuzP.y / 1.5, cd = fwidth(cu); if (cd > 1e-4) solo.rgb *= 1. - .6 * (1. - smoothstep(.6, 1.6, abs(fract(cu + .5) - .5) / cd)); }
      diffuseColor *= solo;`,
      );
  };
  m.customProgramCacheKey = () => 'relevo';
  m.shadowSide = THREE.FrontSide;
  return m;
}
/** Água que emite luz, com crostas escuras boiando. Vale por último, sobre `comSolta`. */
export function comBrilho(m: THREE.MeshLambertMaterial, k: number) {
  const antes = m.onBeforeCompile,
    chave = m.customProgramCacheKey(),
    uBrilho = { value: k };
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    s.uniforms.uBrilho = uBrilho;
    s.fragmentShader = s.fragmentShader
      .replace('uniform sampler2D uLuz;', 'uniform sampler2D uLuz; uniform float uBrilho;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat crosta = smoothstep(.46, .72, onda(vLuzP.xz / 1.7) * .6 + onda(vLuzP.xz / .6 + 9.) * .4) * uBrilho; diffuseColor.rgb *= 1. - crosta * .6; totalEmissiveRadiance += diffuseColor.rgb * uBrilho * 1.5 * (1. - crosta * .5);',
      );
  };
  m.customProgramCacheKey = () => chave + 'brilho';
  return m;
}
const folhagens = new Map<string, THREE.Material>();
/** As folhas de uma árvore na cor pedida; o que não é folha recortada fica como está. */
export function folhagem(k: string, cor: string) {
  const a = material(k) as THREE.MeshLambertMaterial;
  if (!(a.alphaTest > 0) || !a.map) return k;
  const n = `${k}^${cor}`;
  if (folhagens.get(n) !== a) {
    folhagens.set(n, a);
    registrar(
      n,
      comTinta(
        new THREE.MeshLambertMaterial({
          map: a.map,
          vertexColors: true,
          side: a.side,
          alphaTest: a.alphaTest,
          alphaToCoverage: true,
        }),
        cor,
      ),
    );
  }
  return n;
}
export const registrar = (nome: string, m: THREE.Material) => {
  mats.set(nome, m as THREE.MeshLambertMaterial);
};
export const miniatura = (nome: string) => {
  const id = real(nome);
  return id ? url(id, '_mini') : desenhada(nome);
};
const desenhada = (nome: string) => tela(nome).toDataURL('image/jpeg', 0.7);
