import { describe, expect, it } from 'vitest';
import {
  converter,
  estiloDe,
  estiloPeca,
  FICHAS,
  mat,
  materiais,
  misturados,
  padrao,
  peca,
  REAIS,
} from '../src/estilos';
import { torre } from '../src/exemplo';
import { novoProjeto, validar } from '../src/modelo';

const arquivos = new Set(
    Object.keys(
      import.meta.glob(['/conjuntos/*/*.glb', '/conjuntos/Realista/materiais/*.jpg'], {
        query: '?url',
      }),
    ),
  ),
  existsSync = (c: string) => arquivos.has('/' + c);

describe('estilos', () => {
  it('projeto novo é realista e o antigo continua estilizado', () => {
    const p = novoProjeto();
    expect([estiloDe(p), misturados(p)]).toEqual(['realista', 0]);
    const { estilo: _, telhado: __, ...velho } = p;
    expect(estiloDe(validar({ ...velho, terreno: 'grama' }))).toBe('estilizado');
  });
  it('converte o exemplo inteiro, ida e volta', () => {
    const a = torre(),
      r = converter(a, 'realista');
    expect(misturados(r)).toBe(0);
    expect(r.andares[0].objetos.length).toBe(a.andares[0].objetos.length);
    const v = converter(r, 'estilizado');
    expect(misturados(v)).toBe(0);
    expect(v.andares.map((q) => q.objetos.map((o) => [o.tipo, o.x, o.y, o.giro]))).toEqual(
      a.andares.map((q) => q.objetos.map((o) => [o.tipo, o.x, o.y, o.giro])),
    );
    expect(v.ambientes).toEqual(a.ambientes);
  });
  it('o que não tem equivalente fica como está', () => {
    expect(peca('glb:Realista/WoodenChair_01.glb', 'estilizado')).toBe(
      'glb:Realista/WoodenChair_01.glb',
    );
    expect(peca('glb:abc', 'realista')).toBe('glb:abc');
    expect(mat('piso', 'realista/terracota', 'estilizado')).toBe('realista/terracota');
  });
  it('peças padrão e materiais seguem o estilo', () => {
    for (const t of Object.values(padrao('realista'))) expect(estiloPeca(t)).toBe('realista');
    const ids = materiais('piso', 'realista', false, 'madeira').map((m) => m[0]);
    expect(ids).toContain('madeira');
    expect(ids).not.toContain('pedra');
  });
  it('toda ficha tem arquivo e todo material tem as três imagens', () => {
    for (const [c, f] of Object.entries(FICHAS))
      for (const a of Object.keys(f))
        if (a !== '_conjunto') expect(existsSync(`conjuntos/${c}/${a}`), a).toBe(true);
    for (const id of REAIS.keys())
      for (const s of ['', '_relevo', '_mini'])
        expect(existsSync(`conjuntos/Realista/materiais/${id.slice(9)}${s}.jpg`), id + s).toBe(
          true,
        );
  });
});
