import { describe, expect, it } from 'vitest';
import { novoMundo } from '../src/mundo/modelo';
import { pedaco, quadro } from '../src/mundo/recorte';
import { novaRegiao, validar } from '../src/regiao/modelo';
describe('escala dos mapas', () => {
  it('mundo novo tem 20 mil km e casas de 350', () => {
    const m = novoMundo();
    expect([m.km, m.grade.km]).toEqual([20000, 350]);
  });
  it('o pedaço sugerido acompanha a largura do mundo', () => {
    expect([500, 6000, 20000, 40000].map((km) => pedaco({ km }))).toEqual([60, 300, 1250, 1250]);
  });
  it('a região grande tem cerca de 1.750 km de diagonal e cabe no mundo', () => {
    const q = quadro({ km: 20000 }, { x: 750, y: 500 }, 1250);
    expect(q.lado).toBeCloseTo(1250);
    expect(Math.hypot(q.lado, q.lado)).toBeGreaterThan(1700);
    expect(Math.hypot(q.lado, q.lado)).toBeLessThan(1800);
    expect(validar(JSON.parse(JSON.stringify(novaRegiao(1250)))).lado).toBe(1250);
  });
});
