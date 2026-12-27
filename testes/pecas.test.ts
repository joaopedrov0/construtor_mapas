import { afterEach, expect, test } from 'vitest';
import { CATALOGO } from '../src/catalogo';
import { assar, lerGlb, sugerir } from '../src/glb';
import { novoAndar, novoProjeto, validar, type Objeto } from '../src/modelo';
import { apoio, bloqueia } from '../src/objetos';
import { garantir } from '../src/pecas';
import { contornoDe, esquecer, mascara } from '../src/sombras';
import { mesaGlb } from './glb.mjs';
const buf = (u: Uint8Array) =>
    u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer,
  ler = (o?: Parameters<typeof mesaGlb>[0]) => lerGlb(buf(mesaGlb(o)));
afterEach(() => {
  for (const t in CATALOGO)
    if (t.startsWith('glb:')) {
      delete CATALOGO[t];
      esquecer(t);
    }
});
const limites = (m: Map<string, { p: number[] }>) => {
  const p = [...m.values()].flatMap((b) => b.p),
    e = (k: number) => p.filter((_, i) => i % 3 === k);
  return [0, 1, 2].map((k) => [Math.min(...e(k)), Math.max(...e(k))]);
};

test('lê a hierarquia, centraliza e põe a base no chão', async () => {
  const b = await ler(),
    a = sugerir(b, 'Mesa', 'X'),
    { def, materiais } = assar('glb:t', b, a);
  expect(b.triangulos).toBe(24);
  expect(a).toMatchObject({ grupo: 'movel', escala: 1, apoio: 0.8 });
  expect([def.larg, def.alt, def.prof].map((v) => +v.toFixed(4))).toEqual([2, 0.8, 1]);
  const [x, y, z] = limites(def.malhas!);
  expect(x[0]).toBeCloseTo(-1);
  expect(x[1]).toBeCloseTo(1);
  expect(y[0]).toBeCloseTo(0);
  expect(z[1]).toBeCloseTo(0.5);
  expect(materiais.size).toBe(2);
  expect(def.malhas!.get('glb:t#1')!.c.slice(0, 3)).toEqual([1, 0, 0]);
});
test('arquivo em centímetros é reconhecido', async () => {
  const b = await ler({ escala: 100 }),
    a = sugerir(b, 'Mesa', 'X');
  expect(a.escala).toBe(0.01);
  expect(assar('glb:t', b, a).def.larg).toBeCloseTo(2);
});
test('virar e tombar trocam as medidas e mantêm as normais unitárias', async () => {
  const b = await ler(),
    a = sugerir(b, 'm', 'X'),
    v = assar('glb:t', b, { ...a, giro: 1 }).def,
    t = assar('glb:t', b, { ...a, tomba: 1 }).def;
  expect(v.larg).toBeCloseTo(1);
  expect(v.prof).toBeCloseTo(2);
  expect(t.alt).toBeCloseTo(1);
  expect(t.prof).toBeCloseTo(0.8);
  for (const g of t.malhas!.values())
    for (let i = 0; i < g.n.length; i += 3)
      expect(Math.hypot(g.n[i], g.n[i + 1], g.n[i + 2])).toBeCloseTo(1);
  expect(limites(t.malhas!)[1][0]).toBeCloseTo(0);
});
test('triângulos continuam virados para fora, mesmo com escala espelhada', async () => {
  const b = await ler({
      extra: (j) => {
        j.nodes[1].scale = [-2, 0.1, 1];
        return j;
      },
    }),
    { def } = assar('glb:t', b, sugerir(b, 'm', 'X'));
  for (const g of def.malhas!.values())
    for (let i = 0; i < g.i.length; i += 3) {
      const [a, c, d] = [0, 1, 2].map((k) => g.i[i + k] * 3),
        u = [0, 1, 2].map((k) => g.p[c + k] - g.p[a + k]),
        w = [0, 1, 2].map((k) => g.p[d + k] - g.p[a + k]);
      expect(
        (u[1] * w[2] - u[2] * w[1]) * g.n[a] +
          (u[2] * w[0] - u[0] * w[2]) * g.n[a + 1] +
          (u[0] * w[1] - u[1] * w[0]) * g.n[a + 2],
      ).toBeGreaterThan(0);
    }
});
test('arquivos ruins dizem o motivo', async () => {
  await expect(lerGlb(new ArrayBuffer(4))).rejects.toThrow('não é um arquivo GLB');
  await expect(ler({ extra: (j) => ({ ...j, nodes: [{}] }) })).rejects.toThrow('nenhuma malha');
  await expect(
    ler({
      extra: (j) => {
        j.extensionsUsed = j.extensionsRequired = ['KHR_draco_mesh_compression'];
        for (const m of j.meshes)
          m.primitives[0].extensions = {
            KHR_draco_mesh_compression: { bufferView: 0, attributes: {} },
          };
        return j;
      },
    }),
  ).rejects.toThrow('Draco');
  await expect(lerGlb(buf(mesaGlb().slice(0, 200)))).rejects.toThrow('corrompido');
});
test('peça importada ganha sombra, contorno, apoio e bloqueio como as outras', async () => {
  const b = await ler(),
    a = sugerir(b, 'm', 'X'),
    ob = (tipo: string, x: number, id: string): Objeto => ({
      id,
      tipo,
      x,
      y: 0,
      giro: 0,
      escala: 1,
    });
  CATALOGO['glb:t'] = assar('glb:t', b, a).def;
  const an = { ...novoAndar('t'), objetos: [ob('glb:t', 0, 'm'), ob('prato', 0.4, 'p')] };
  expect(apoio(an, an.objetos[1])).toBeCloseTo(0.8);
  expect(Math.max(...mascara('glb:t').a)).toBeGreaterThan(0.2);
  expect(Math.max(...contornoDe(an.objetos[0]).map((p) => p.x))).toBeCloseTo(1 / 1.5);
  expect(bloqueia(an.objetos[0])).toBe(false);
  CATALOGO['glb:t'] = assar('glb:t', b, { ...a, grupo: 'estrutura' }).def;
  expect(bloqueia(an.objetos[0])).toBe(true);
});
test('peça que falta vira um marcador em vez de quebrar o projeto', () => {
  const p = novoProjeto();
  p.andares[0].objetos = [{ id: 'a', tipo: 'glb:sumiu', x: 0, y: 0, giro: 0, escala: 1 }];
  garantir(p);
  expect(CATALOGO['glb:sumiu'].ausente).toBe(true);
  expect(apoio(p.andares[0], p.andares[0].objetos[0])).toBe(0);
  expect(validar({ ...p, pecas: [1] })).not.toHaveProperty('pecas');
});
test('nome do arquivo ajuda a escolher o tipo e a luz', async () => {
  const b = await ler({
      extra: (j) => {
        j.nodes[0].scale = [0.4, 1.2, 0.4];
        return j;
      },
    }),
    s = (n: string) => {
      const a = sugerir(b, n, 'X');
      return [a.grupo, a.luz];
    };
  expect(s('Pillar')).toEqual(['estrutura', 0]);
  expect(s('Candle lit')).toEqual(['pequeno', 3.5]);
  expect(s('Candle unlit')).toEqual(['pequeno', 0]);
  expect(s('Bookcase')).toEqual(['movel', 0]);
  expect(s('Tocha de parede')).toEqual(['movel', 6]);
  expect(s('Poção')).toEqual(['pequeno', 0]);
});
