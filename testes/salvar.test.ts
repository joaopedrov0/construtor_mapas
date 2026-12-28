import { afterEach, expect, test, vi } from 'vitest';
import { maisNova } from '../src/menu/versao';
import { baixar, baixarVarios } from '../src/salvar';

const nada = () => Promise.resolve();
const ligar = (resposta: unknown) => {
  const invoke = vi.fn((_c: string, _d?: Uint8Array, _o?: { headers: Record<string, string> }) =>
    Promise.resolve(resposta),
  );
  vi.stubGlobal('__TAURI_INTERNALS__', { invoke });
  return invoke;
};
afterEach(() => {
  vi.unstubAllGlobals();
});
test('no aplicativo, salvar leva o conteúdo e o nome com acentos', async () => {
  const invoke = ligar(true);
  expect(await baixar(new Blob(['oi']), 'Salão.mesa.json')).toBe(true);
  const [comando, dados, o] = invoke.mock.calls[0];
  expect(comando).toBe('salvar');
  expect(new TextDecoder().decode(dados)).toBe('oi');
  expect(o?.headers).toEqual({ nome: 'Sal%C3%A3o.mesa.json', lote: '0' });
});
test('desistir na janela de salvar não conta como salvo', async () => {
  ligar(false);
  expect(await baixar(new Blob(['oi']), 'a.json')).toBe(false);
});
test('vários arquivos perguntam a pasta uma vez só, e desistir não gera nada', async () => {
  const sim = ligar(true);
  await baixarVarios(async () => {
    await baixar(new Blob(['1']), '1.png');
    await baixar(new Blob(['2']), '2.png');
  });
  expect(sim.mock.calls.map((c) => [c[0], c[2]?.headers.lote])).toEqual([
    ['escolher_pasta', undefined],
    ['salvar', '1'],
    ['salvar', '1'],
  ]);
  ligar(false);
  const gerar = vi.fn(nada);
  expect(await baixarVarios(gerar)).toBe(false);
  expect(gerar).not.toHaveBeenCalled();
});
test('só avisa de versão mais nova', () => {
  expect(maisNova('v0.10.0', '0.9.9')).toBe(true);
  expect(maisNova('v1.0.0', '0.9.9')).toBe(true);
  expect(maisNova('v0.1.0', '0.1.0')).toBe(false);
  expect(maisNova('v0.1.9', '0.2.0')).toBe(false);
  expect(maisNova('', '0.1.0')).toBe(false);
  expect(maisNova('teste', '0.1.0')).toBe(false);
});
