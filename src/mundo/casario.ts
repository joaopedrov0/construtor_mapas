/** Povoados e marcos do estilo Pintado, montados com as casas e torres de `volumes.ts`. */
import { cor, css, mistura, sombra } from './pintura';
import type { Tons } from './simbolos';
import { breu, casa, ESCURO, face, LINHA, luz, torre, type Mao } from './volumes';

/** Um lanço de muro entre dois pontos do chão. */
function muro({ c, parede }: Mao, a: readonly number[], b: readonly number[], h: number) {
  const claro = b[1] > a[1] === b[0] > a[0];
  face(
    c,
    [a, b, [b[0], b[1] - h], [a[0], a[1] - h]],
    claro ? luz(parede, 0.08) : breu(parede, 0.32),
  );
  c.strokeStyle = css(ESCURO, 0.5);
  c.lineWidth = h * 0.22;
  c.setLineDash([1.6, 1.8]);
  c.beginPath();
  c.moveTo(a[0], a[1] - h);
  c.lineTo(b[0], b[1] - h);
  c.stroke();
  c.setLineDash([]);
}
interface Anel {
  y: number;
  rx: number;
  ry: number;
  n: number;
  /** altura do muro */ h: number;
  /** raio das torres */ r: number;
  cone?: number;
}
/** Cidade murada: primeiro o muro do fundo, depois o que há dentro e por fim a frente. */
function cercar(m: Mao, { y, rx, ry, n, h, r, cone = 2.3 }: Anel, dentro: () => void) {
  const p = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2 + Math.PI / n;
      return [50 + Math.cos(a) * rx, y + Math.sin(a) * ry];
    }),
    lancos = p.map((a, i) => [a, p[(i + 1) % n]] as const),
    atras = (q: readonly number[]) => q[1] < y - 0.5,
    erguer = (l: number[][]) => {
      l.sort((a, b) => a[1] - b[1]).forEach(([x, w]) => {
        torre(m, x, w + 1, r, h * 1.45, cone);
      });
    };
  sombra(m.c, 56, y + 3, rx * 1.2, ry * 1.35);
  m.c.beginPath();
  p.forEach(([x, w]) => {
    m.c.lineTo(x, w);
  });
  m.c.fillStyle = css(mistura(m.parede, ESCURO, 0.5), 0.85);
  m.c.fill();
  for (const [a, b] of lancos) if (atras([0, (a[1] + b[1]) / 2])) muro(m, a, b, h);
  erguer(p.filter(atras));
  dentro();
  for (const [a, b] of lancos) if (!atras([0, (a[1] + b[1]) / 2])) muro(m, a, b, h);
  portao(m.c, 50, y + ry * Math.cos(Math.PI / n), h * 0.75);
  erguer(p.filter((q) => !atras(q)));
}
function portao(c: CanvasRenderingContext2D, x: number, y: number, h: number) {
  c.beginPath();
  c.moveTo(x - h * 0.45, y);
  c.lineTo(x - h * 0.45, y - h * 0.5);
  c.arc(x, y - h * 0.5, h * 0.45, Math.PI, 0);
  c.lineTo(x + h * 0.45, y);
  c.fillStyle = css(ESCURO, 0.95);
  c.fill();
}
/** Casas espalhadas em volta do meio, sem uma cair em cima da outra. */
function casas(m: Mao, n: number, w: number, rx: number, ry: number, y: number, livre = 0) {
  const l: number[][] = [];
  for (let i = 0; i < 300 && l.length < n; i++) {
    const a = m.ac() * 6.28,
      d = Math.sqrt(m.ac()),
      x = 50 + Math.cos(a) * d * rx,
      q = y + Math.sin(a) * d * ry;
    if (Math.abs(x - 50) < livre && Math.abs(q - y) < livre * 0.6) continue;
    if (l.every(([u, v]) => Math.abs(u - x) > w * 0.86 || Math.abs(v - q) > w * 0.6))
      l.push([x, q]);
  }
  l.sort((a, b) => a[1] - b[1]).forEach(([x, q]) => {
    casa(m, x - w / 2, q, w * (0.86 + m.ac() * 0.28));
  });
}
const chao = ({ c, parede }: Mao, y: number, rx: number, ry: number) => {
  c.save();
  c.translate(50, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, css(mistura(parede, [110, 84, 52], 0.65), 0.85));
  g.addColorStop(1, css(mistura(parede, [110, 84, 52], 0.65), 0));
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
};
function capital(m: Mao) {
  const alta = m.v % 2 > 0;
  cercar(m, { y: 72, rx: 42, ry: 19, n: alta ? 8 : 6, h: 11, r: 5 }, () => {
    casas(m, 9, 11, 30, 11, 73, 15);
    torre(m, 40, 70, 5, alta ? 38 : 26);
    torre(m, 61, 70, 5, alta ? 32 : 26);
    torre(m, 50, 74, 8, alta ? 46 : 34, 2.5);
    torre(m, 36, 76, 4, 16);
    torre(m, 64, 77, 4, 18);
  });
}
function cidade(m: Mao) {
  if (m.v % 3 === 2) {
    cercar(m, { y: 74, rx: 40, ry: 17, n: 7, h: 9, r: 4.4, cone: 0 }, () => {
      casas(m, 12, 13, 29, 10, 77);
    });
    return;
  }
  const alta = m.v % 3 === 1;
  chao(m, 78, 48, 20);
  casas(m, 6, 17, 34, 5, 66, 11);
  torre(m, 50, 77, alta ? 8 : 6, alta ? 50 : 27, 2.6);
  casas(m, 8, 17, 36, 7, 90);
}
function vila(m: Mao) {
  chao(m, 80, 44, 18);
  casas(m, m.v % 2 ? 4 : 6, 25, 32, 13, 83);
}
function porto(m: Mao) {
  chao(m, 76, 46, 18);
  casas(m, 7, 18, 32, 9, 72);
  torre(m, 80, 78, 5, 36, 1.6);
  for (const x of [22, 44]) {
    face(
      m.c,
      [
        [x, 80],
        [x + 7, 80],
        [x + 1, 98],
        [x - 7, 98],
      ],
      '#7a5a3a',
      0.8,
    );
    face(
      m.c,
      [
        [x + 11, 90],
        [x + 26, 90],
        [x + 23, 95],
        [x + 14, 95],
      ],
      '#5b3a24',
      0.8,
    );
    face(
      m.c,
      [
        [x + 18, 72],
        [x + 18, 88],
        [x + 27, 88],
      ],
      '#f2e9d4',
      0.8,
    );
  }
}
function fortaleza(m: Mao) {
  cercar(m, { y: 76, rx: 38, ry: 17, n: 4, h: 17, r: 8, cone: 0 }, () => {
    torre(m, 50, 78, 13, 38, 0);
  });
}
function ruina(m: Mao) {
  chao(m, 82, 46, 16);
  const q = { ...m, parede: mistura(m.parede, [120, 116, 104], 0.6) };
  for (const [x, y, h] of [
    [18, 74, 30],
    [38, 70, 44],
    [62, 71, 20],
    [82, 76, 38],
    [28, 92, 16],
    [56, 94, 34],
    [76, 93, 12],
  ]) {
    torre(q, x, y, 4.5, h, 0);
  }
  casa({ ...q, telha: q.parede }, 40, 88, 14);
}
function sozinha(m: Mao) {
  chao(m, 91, 34, 9);
  torre(m, 50, 92, 13, 52, m.v % 2 ? 0 : 2);
  torre(m, 66, 93, 6, 26);
}
function base({ c, parede }: Mao) {
  sombra(c, 58, 90, 48, 11);
  face(
    c,
    [
      [6, 88],
      [54, 97],
      [96, 82],
      [50, 74],
    ],
    luz(parede, 0.25),
  );
  face(
    c,
    [
      [6, 88],
      [54, 97],
      [54, 93],
      [6, 84],
    ],
    luz(parede, 0.05),
  );
  face(
    c,
    [
      [54, 97],
      [96, 82],
      [96, 78],
      [54, 93],
    ],
    breu(parede, 0.4),
  );
  face(
    c,
    [
      [14, 82],
      [52, 90],
      [52, 58],
      [14, 52],
    ],
    css(ESCURO, 0.75),
    0,
  );
  face(
    c,
    [
      [52, 90],
      [90, 77],
      [90, 48],
      [52, 58],
    ],
    css(ESCURO, 0.85),
    0,
  );
}
function templo(m: Mao) {
  const { c, parede, telha } = m;
  base(m);
  for (let i = 0; i < 5; i++)
    torre({ ...m, telha: parede }, 16 + i * 9, 84 + i * 1.8, 2.6, 32 - i * 0.2, 0.01);
  for (let i = 1; i < 5; i++) torre(m, 52 + i * 9.2, 91 - i * 3.2, 2.6, 31, 0.01);
  face(
    c,
    [
      [9, 53],
      [55, 61],
      [32, 34],
    ],
    luz(parede, 0.3),
  );
  face(
    c,
    [
      [32, 34],
      [72, 25],
      [95, 49],
      [55, 61],
    ],
    breu(telha, 0.12),
  );
}
function tendas(m: Mao) {
  chao(m, 82, 46, 16);
  for (const [x, y, w] of [
    [50, 70, 17],
    [24, 88, 20],
    [74, 90, 19],
  ]) {
    sombra(m.c, x + 6, y, w * 1.3, 6);
    face(
      m.c,
      [
        [x - w, y - 2],
        [x - w * 0.1, y + 3],
        [x, y - w * 1.3],
      ],
      luz(m.telha, 0.4),
    );
    face(
      m.c,
      [
        [x - w * 0.1, y + 3],
        [x + w, y - 3],
        [x, y - w * 1.3],
      ],
      breu(m.telha, 0.35),
    );
    face(
      m.c,
      [
        [x - w * 0.55, y],
        [x - w * 0.28, y + 2],
        [x - w * 0.12, y - w * 0.7],
      ],
      css(ESCURO, 0.85),
      0,
    );
  }
}
function maravilha(m: Mao) {
  const g = m.c.createRadialGradient(50, 22, 0, 50, 22, 26);
  g.addColorStop(0, 'rgb(255 236 170 / 0.95)');
  g.addColorStop(1, 'rgb(255 226 140 / 0)');
  m.c.fillStyle = g;
  m.c.fillRect(20, 0, 60, 50);
  sombra(m.c, 60, 92, 34, 9);
  const { c, parede, telha } = m;
  face(
    c,
    [
      [32, 90],
      [50, 97],
      [70, 89],
      [52, 83],
    ],
    luz(parede, 0.3),
  );
  face(
    c,
    [
      [38, 90],
      [50, 94],
      [50, 34],
      [44, 36],
    ],
    luz(parede, 0.25),
  );
  face(
    c,
    [
      [50, 94],
      [64, 88],
      [57, 35],
      [50, 34],
    ],
    breu(parede, 0.4),
  );
  face(
    c,
    [
      [50, 8],
      [41, 24],
      [50, 38],
    ],
    luz(telha, 0.5),
  );
  face(
    c,
    [
      [50, 8],
      [60, 24],
      [50, 38],
    ],
    breu(telha, 0.1),
  );
}
function velas(c: CanvasRenderingContext2D) {
  for (const [x, h, w] of [
    [74, 38, 13],
    [54, 56, 18],
    [31, 44, 15],
  ]) {
    c.fillStyle = '#4a3322';
    c.fillRect(x - 0.9, 70 - h, 1.8, h);
    for (const [a, b] of [
      [0.08, 0.5],
      [0.55, 0.92],
    ]) {
      const [y0, y1] = [70 - h * a, 70 - h * b],
        g = c.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, '#fffaf0');
      g.addColorStop(0.55, '#e4d8bd');
      g.addColorStop(1, '#a8977a');
      c.beginPath();
      c.moveTo(x - w * 0.8, y1);
      c.lineTo(x + w * 0.7, y1 - 1);
      c.quadraticCurveTo(x + w * 1.35, (y0 + y1) / 2, x + w * 0.95, y0);
      c.quadraticCurveTo(x, y0 - 4, x - w, y0 + 1);
      c.quadraticCurveTo(x - w * 0.5, (y0 + y1) / 2, x - w * 0.8, y1);
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = LINHA;
      c.lineWidth = 0.9;
      c.stroke();
    }
  }
}
function navio({ c, ac }: Mao) {
  sombra(c, 52, 88, 46, 8);
  c.strokeStyle = 'rgb(235 246 244 / 0.7)';
  c.lineWidth = 2;
  for (const [x, y, l] of [
    [4, 90, 30],
    [40, 95, 46],
    [70, 90, 26],
  ]) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + l / 2, y + 4, x + l, y - 1);
    c.stroke();
  }
  velas(c);
  const g = c.createLinearGradient(0, 62, 0, 90);
  g.addColorStop(0, '#a06f43');
  g.addColorStop(1, '#3a2415');
  c.beginPath();
  c.moveTo(6, 62);
  c.quadraticCurveTo(12, 89, 32, 90);
  c.lineTo(74, 90);
  c.quadraticCurveTo(90, 86, 97, 58);
  c.lineTo(84, 60);
  c.quadraticCurveTo(50, 76, 6, 62);
  c.fillStyle = g;
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgb(255 226 170 / 0.35)';
  c.beginPath();
  c.moveTo(12, 72 + ac());
  c.quadraticCurveTo(50, 84, 90, 71);
  c.stroke();
}
const DESENHOS: Partial<Record<string, (m: Mao) => void>> = {
  capital,
  cidade,
  vila,
  porto,
  fortaleza,
  ruina,
  torre: sozinha,
  templo,
  acampamento: tendas,
  maravilha,
  navio,
};
/** Desenha um povoado ou marco. Falso: não é daqui. */
export function erguer(
  nome: string,
  v: number,
  t: Tons,
  c: CanvasRenderingContext2D,
  ac: () => number,
) {
  const d = DESENHOS[nome];
  d?.({ c, parede: cor(t.parede), telha: cor(t.telha), ac, v });
  return !!d;
}
