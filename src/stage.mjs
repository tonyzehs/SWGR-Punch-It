import {
  closeSync, lstatSync, mkdirSync, openSync, realpathSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path';

function checkOutside(game, path) {
  const rel = relative(game, path);
  if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) {
    throw new Error('Staging inside the game directory is forbidden');
  }
}

// Inspect existing parents first, then repeat when creating missing components.
// Checking each canonical directory also catches Windows short-name aliases.
function checkStage(game, directory, create) {
  const { root } = parse(directory);
  let current = root;
  checkOutside(game, directory);
  checkOutside(game, realpathSync.native(root));
  for (const part of directory.slice(root.length).split(sep)) {
    current = join(current, part);
    let info = lstatSync(current, { throwIfNoEntry: false });
    if (!info) {
      if (!create) return;
      mkdirSync(current);
      info = lstatSync(current);
    }
    if (info.isSymbolicLink() || !info.isDirectory()) {
      throw new Error('Staging requires real directories without symlinks or junctions');
    }
    checkOutside(game, realpathSync.native(current));
  }
}

export function stageFiles(gameRoot, stageRoot, subdir, names, prepare) {
  if (!gameRoot || !stageRoot) throw new Error('Both game and staging roots are required');
  const game = realpathSync.native(gameRoot);
  if (!statSync(game).isDirectory()) throw new Error('Invalid game directory');
  const directory = resolve(stageRoot, subdir);
  checkStage(game, directory, false);
  for (const name of names) {
    if (lstatSync(join(directory, name), { throwIfNoEntry: false })) {
      throw new Error('Refusing to overwrite existing target: ' + name);
    }
  }

  const files = prepare(game);
  if (names.some(name => !/^[A-Za-z0-9._-]+$/.test(name) || !Buffer.isBuffer(files[name])))
    throw new Error('Invalid staging output');
  checkStage(game, directory, true);
  const created = [];
  try {
    for (const name of names) {
      const path = join(directory, name);
      const fd = openSync(path, 'wx');
      created.push(path);
      try { writeFileSync(fd, files[name]); } finally { closeSync(fd); }
    }
  } catch (err) {
    for (const path of created) unlinkSync(path);
    throw err;
  }
  return created;
}
