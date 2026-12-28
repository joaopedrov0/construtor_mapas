// Monta o instalador sem deixar no programa os caminhos das pastas de quem montou. Uso, na pasta aplicativo: npm run montar
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const casa = os.homedir(),
  aqui = path.resolve('src-tauri'),
  trocas = [
    [path.join(casa, '.cargo'), 'cargo'],
    [path.join(casa, '.rustup'), 'rustup'],
    [casa, 'casa'],
    [aqui, 'aplicativo'],
  ];
const r = spawnSync(process.execPath, ['node_modules/@tauri-apps/cli/tauri.js', 'build'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    CARGO_ENCODED_RUSTFLAGS: trocas
      .toReversed()
      .map(([de, para]) => `--remap-path-prefix=${de}=${para}`)
      .join('\x1f'),
  },
});
if (r.status) process.exit(r.status);
const exe = fs.readFileSync('src-tauri/target/release/construtor-mapas.exe'),
  achados = [casa, path.resolve('..')].filter((p) =>
    [p, p.replaceAll('\\', '/')].some((t) =>
      ['utf8', 'utf16le', 'latin1'].some((c) => exe.includes(Buffer.from(t, c))),
    ),
  );
if (achados.length) {
  console.error('O programa ainda guarda o caminho de pastas deste computador. Não publique.');
  process.exit(1);
}
console.log('Nenhum caminho deste computador no programa.');
