import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_NAME, makeContainer } from '../src/container.mjs';
import { decoder } from '../src/decoder.mjs';
import { BUILD, readStock } from '../src/game.mjs';
import { patchWidget } from '../src/startup.mjs';
import { stageFiles } from '../src/stage.mjs';

export const modes = new Map([
  ['standard', ['intro', 'tools']],
  ['--movies-only', ['intro']],
  ['--keep-title', ['intro', 'tools']],
  ['--skip-warning', ['intro', 'tools', 'warning']],
]);
export const directory = join('Griffin', 'Content', 'Paks');
const extensions = ['pak', 'ucas', 'utoc'];
const outputs = extensions.map(ext => BASE_NAME + '.' + ext);

export function build(gameRoot, stageRoot, mode = 'standard', wasm) {
  if (!modes.has(mode)) throw new Error('Unknown build mode ' + mode);
  return stageFiles(gameRoot, stageRoot, directory, outputs, game => {
    const stock = readStock(game, modes.get(mode), decoder(wasm));
    const mod = makeContainer(stock.map(entry => ({
      ...entry, data: patchWidget(entry.key, entry.data, mode === '--keep-title'),
    })));
    return Object.fromEntries(outputs.map((file, i) => [file, mod[extensions[i]]]));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length < 4 || process.argv.length > 5) {
      throw new Error('Usage: node tools/build.mjs <gameRoot> <stageRoot> [--movies-only | --keep-title | --skip-warning]');
    }
    const [, , game, stage, mode = 'standard'] = process.argv;
    const paths = build(game, stage, mode);
    console.log('Punch It! | Steam ' + BUILD + ' | ' + mode);
    for (const name of paths) console.log('Staged', name);
    console.log('Game files unchanged. With the game closed, copy the three files into', join(game, directory));
  } catch (err) {
    console.error('Punch It! ' + err.message);
    process.exitCode = 1;
  }
}
