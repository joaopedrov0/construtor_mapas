/** Nomes do mapa: letras em linha reta ou em arco, uma ou mais linhas, com contorno para ler sobre qualquer fundo. */
export const FONTE = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
/** Distância entre as linhas de um nome quebrado, em tamanhos da letra. */
export const ENTRE = 1.12;
export interface Letra {
  l: string;
  x: number;
  y: number;
  g: number;
}
/** Onde cada letra de um nome fica, em volta do meio dele: reta ou em arco. */
export function assentar(c: CanvasRenderingContext2D, nome: string, esp: number, arco: number) {
  const ls = Array.from(nome),
    w = ls.map((l) => c.measureText(l).width),
    cheio = c.measureText(nome).width,
    total = cheio + esp * (w.length - 1),
    fator = cheio / (w.reduce((a, b) => a + b, 0) || 1),
    k = (arco * 1.6) / (total || 1);
  let x = -total / 2;
  const letras = ls.map((l, i): Letra => {
    const a = w[i] * fator,
      m = x + a / 2;
    x += a + esp;
    if (Math.abs(k) < 1e-5) return { l, x: m, y: 0, g: 0 };
    const R = 1 / k,
      g = m * k;
    return {
      l,
      x: Math.sin(g) * R,
      y: (1 - Math.cos(g)) * R - (1 - Math.cos((total / 2) * k)) * R * 0.5,
      g,
    };
  });
  return { letras, total };
}
/** As letras de todas as linhas de um nome, com a largura da maior. */
export function assentarLinhas(
  c: CanvasRenderingContext2D,
  nome: string,
  tam: number,
  esp: number,
  arco: number,
) {
  const linhas = nome.split('\n').map((l) => assentar(c, l, esp, arco)),
    meio = (linhas.length - 1) / 2;
  return {
    linhas: linhas.length,
    total: Math.max(...linhas.map((l) => l.total)),
    letras: linhas.flatMap((l, i) =>
      l.letras.map((q) => ({ ...q, y: q.y + (i - meio) * tam * ENTRE })),
    ),
  };
}
export interface Escrita {
  /** espaço entre as letras, em tamanhos da letra */ largo?: number;
  italico?: boolean;
  arco?: number;
  giro?: number;
  cor: string;
  halo: string;
  peso?: number;
  opac?: number;
}
export const fonte = (tam: number, o: Pick<Escrita, 'italico' | 'peso'>) =>
  `${o.italico ? 'italic ' : ''}${String(o.peso ?? 600)} ${String(tam)}px ${FONTE}`;
/** Escreve um nome e devolve metade da largura e da altura que ele ocupa. */
export function escrever(
  c: CanvasRenderingContext2D,
  q: { nome: string; x: number; y: number },
  tam: number,
  o: Escrita,
) {
  const { giro = 0, arco = 0, largo = 0, opac = 1 } = o,
    g = (giro * Math.PI) / 180;
  c.save();
  c.translate(q.x, q.y);
  c.rotate(g);
  c.font = fonte(tam, o);
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillStyle = o.cor;
  c.strokeStyle = o.halo;
  c.lineWidth = tam * (largo ? 0.19 : 0.26);
  const { letras, total, linhas } = assentarLinhas(c, q.nome, tam, largo * tam, arco);
  for (const f of ['strokeText', 'fillText'] as const) {
    // os contornos de letras vizinhas se somam: em nome transparente eles precisam ser mais fracos
    c.globalAlpha = f === 'fillText' ? opac : opac ** 3;
    for (const k of letras) {
      c.save();
      c.translate(k.x, k.y);
      c.rotate(k.g);
      c[f](k.l, 0, 0);
      c.restore();
    }
  }
  c.restore();
  const hw = total / 2,
    hh = tam * (0.6 + ((linhas - 1) * ENTRE) / 2) + Math.abs(arco) * total * 0.1,
    cs = Math.abs(Math.cos(g)),
    sn = Math.abs(Math.sin(g));
  return { lx: cs * hw + sn * hh, ly: sn * hw + cs * hh };
}
