// Monta um .glb pequeno: um tampo com textura e um pé vermelho, com medidas e hierarquia de verdade.
import zlib from 'node:zlib';
const crc = (b) => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return ~c >>> 0;
  },
  bloco = (t, d) => {
    const h = Buffer.alloc(8),
      f = Buffer.alloc(4);
    h.writeUInt32BE(d.length);
    h.write(t, 4);
    f.writeUInt32BE(crc(Buffer.concat([h.subarray(4), d])));
    return Buffer.concat([h, d, f]);
  };
export function png(n, cor) {
  const l = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (let k = 0; k < 3; k++) l[y * (n * 3 + 1) + 1 + x * 3 + k] = cor[k];
  const h = Buffer.alloc(13);
  h.writeUInt32BE(n);
  h.writeUInt32BE(n, 4);
  h[8] = 8;
  h[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', h),
    bloco('IDAT', zlib.deflateSync(l)),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}
/** `escala` multiplica tudo (100 = arquivo em centímetros); `textura` é o lado da imagem do tampo, 0 = sem imagem; `extra` muda o JSON. */
export function mesaGlb({ escala = 1, textura = 0, extra = (j) => j } = {}) {
  const P = [],
    N = [],
    U = [],
    I = [];
  for (let e = 0; e < 3; e++)
    for (const s of [-1, 1]) {
      const b = P.length / 3;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p = [0, 0, 0],
          n = [0, 0, 0];
        p[e] = s / 2;
        p[(e + 1) % 3] = (u / 2) * s;
        p[(e + 2) % 3] = v / 2;
        n[e] = s;
        P.push(...p);
        N.push(...n);
        U.push((u + 1) / 2, (v + 1) / 2);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  const partes = [
    Buffer.from(new Float32Array(P).buffer),
    Buffer.from(new Float32Array(N).buffer),
    Buffer.from(new Float32Array(U).buffer),
    Buffer.from(new Uint16Array(I).buffer),
  ];
  if (textura) partes.push(png(textura, [40, 90, 220]));
  let o = 0;
  const views = partes.map((p) => {
      const v = { buffer: 0, byteOffset: o, byteLength: p.length };
      o += p.length + ((4 - (p.length % 4)) % 4);
      return v;
    }),
    bin = Buffer.concat(
      partes.map((p) => Buffer.concat([p, Buffer.alloc((4 - (p.length % 4)) % 4)])),
    );
  const prim = (material) => ({
    primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material }],
  });
  const j = extra({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { children: [1, 2], scale: [escala, escala, escala], translation: [5, 3, -2] },
      { mesh: 0, translation: [0, 0.75, 0], scale: [2, 0.1, 1] },
      { mesh: 1, translation: [0.8, 0.35, 0], scale: [0.2, 0.7, 0.2] },
    ],
    meshes: [prim(0), prim(1)],
    materials: [
      { pbrMetallicRoughness: textura ? { baseColorTexture: { index: 0 } } : {} },
      { pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1] } },
    ],
    ...(textura
      ? { textures: [{ source: 0 }], images: [{ bufferView: 4, mimeType: 'image/png' }] }
      : {}),
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 24,
        type: 'VEC3',
        min: [-0.5, -0.5, -0.5],
        max: [0.5, 0.5, 0.5],
      },
      { bufferView: 1, componentType: 5126, count: 24, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: 24, type: 'VEC2' },
      { bufferView: 3, componentType: 5123, count: 36, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: bin.length }],
  });
  let t = Buffer.from(JSON.stringify(j));
  t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)]);
  const c = Buffer.alloc(20),
    d = Buffer.alloc(8);
  c.writeUInt32LE(0x46546c67);
  c.writeUInt32LE(2, 4);
  c.writeUInt32LE(28 + t.length + bin.length, 8);
  c.writeUInt32LE(t.length, 12);
  c.writeUInt32LE(0x4e4f534a, 16);
  d.writeUInt32LE(bin.length);
  d.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([c, t, d, bin]);
}
