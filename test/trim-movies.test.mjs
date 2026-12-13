import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs, {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { stageMovies, trimBink } from '../tools/trim-movies.mjs';

const movies = join('Griffin', 'Content', 'Movies');
const brand = 'MEDIA_Intro_Brand_Ident.bk2';
const fuse = 'MEDIA_Intro_FUSE_Ident.bk2';
const cli = fileURLToPath(new URL('../tools/trim-movies.mjs', import.meta.url));

function workspace(t) {
  const temp = mkdtempSync(join(tmpdir(), 'punch-it-tests-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const game = join(temp, 'Steam Library', 'Game');
  mkdirSync(join(game, movies), { recursive: true });
  return { game, stage: join(temp, 'output folder') };
}

// Frame 34 has a keyframe flag that must disappear from the new EOF
// marker. The largest packet is also discarded.
function fixture(tracks) {
  const table = 48 + 12 * tracks;
  const base = table + 36 * 4;
  const buf = Buffer.alloc(base + 304, 0x33);
  buf.write('KB2n');
  [buf.length - 8, 35, 24, 35, 3840, 2160, 30, 1, 0, tracks].forEach(
    (word, i) => buf.writeUInt32LE(word, 4 + 4 * i)
  );
  const offsets = [1, 8, 25, ...Array.from({length: 30}, (_, i) => 32 + 8 * i), 273, 296, 304];
  offsets.forEach((offset, i) => buf.writeUInt32LE(base + offset, table + 4 * i));
  for (let i = 0; i < 304; i++) buf[base + i] = i;
  return buf;
}

const duration = clip => clip.readUInt32LE(8) * clip.readUInt32LE(32) / clip.readUInt32LE(28);

test('Brand timer retains at least one whole second after truncation', () => {
  const clip = trimBink(fixture(1));
  assert.ok(Math.floor(duration(clip)) >= 1);
  assert.equal(duration(clip), 1.1);
});

for (const tracks of [0, 1]) {
  test('preserves 33 packets and rebases offsets with ' + tracks + ' audio tracks', () => {
    const source = fixture(tracks);
    const original = Buffer.from(source);
    const clip = trimBink(source);
    const table = 48 + 12 * tracks;
    const first = table + 34 * 4;
    assert.deepEqual(source, original);
    assert.deepEqual([4, 8, 12, 16].map(at => clip.readUInt32LE(at)), [clip.length - 8, 33, 16, 33]);
    assert.deepEqual(clip.subarray(20, table), source.subarray(20, table));
    assert.deepEqual([0, 4, 8, 33 * 4].map(d => clip.readUInt32LE(table + d)),
      [first + 1, first + 8, first + 25, clip.length]);
    assert.deepEqual(clip.subarray(first), source.subarray(table + 144, table + 144 + 272));
  });
}

test('rejects broken headers, counts, missing keyframes and bad frame bounds', () => {
  assert.throws(() => trimBink(Buffer.alloc(2)), /header/);
  for (const [at, value] of [[0, 0], [4, 8], [8, 0xffffffff], [12, 20], [16, 0], [28, 60],
    [32, 2], [40, 2], [48, 192], [52, 192], [52, 700], [188, 1]]) {
    const data = fixture(0);
    data.writeUInt32LE(value, at);
    assert.throws(() => trimBink(data), /KB2n/, 'bad word at ' + at);
  }
});

test('requires an exact original and leaves no staging directories on failure', t => {
  const { game, stage } = workspace(t);
  const path = join(game, movies, brand);
  writeFileSync(path, fixture(1));
  assert.throws(() => stageMovies(game, stage), /original size/);
  writeFileSync(path, Buffer.alloc(4673996));
  assert.throws(() => stageMovies(game, stage), /SHA-256/);
  assert.equal(existsSync(stage), false);
});

test('refuses staging in the game tree', t => {
  const { game } = workspace(t);
  assert.throws(() => stageMovies(game, game), /inside the game/);
  assert.throws(() => stageMovies(game, join(game, 'other')), /inside the game/);
  assert.deepEqual(readdirSync(game), ['Griffin']);
});

test('rejects a symlink or junction within staging', t => {
  const { game, stage } = workspace(t);
  mkdirSync(stage);
  const link = join(stage, 'Griffin');
  try {
    symlinkSync(game, link, process.platform === 'win32' ? 'junction' : 'dir');
  } catch (err) {
    if (err.code !== 'EPERM' && err.code !== 'EACCES') throw err;
    t.diagnostic('Link creation denied, simulating a junction in lstat instead.');
    const original = fs.lstatSync;
    const mock = t.mock.method(fs, 'lstatSync', (path, opts) =>
      path === link ? { isSymbolicLink: () => true } : original(path, opts));
    syncBuiltinESMExports();
    t.after(() => { mock.mock.restore(); syncBuiltinESMExports(); });
  }
  assert.throws(() => stageMovies(game, stage), /symlinks or junctions/);
  assert.deepEqual(readdirSync(game), ['Griffin']);
});

test('preflights the second file without ever overwriting either target', t => {
  const { game, stage } = workspace(t);
  mkdirSync(join(stage, movies), { recursive: true });
  writeFileSync(join(stage, movies, fuse), 'keep me');
  assert.throws(() => stageMovies(game, stage), /overwrite/);
  assert.deepEqual(readdirSync(join(stage, movies)), [fuse]);
  assert.equal(readFileSync(join(stage, movies, fuse), 'utf8'), 'keep me');
});

test('CLI demands exactly two paths', () => {
  const run = spawnSync(process.execPath, [cli], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Usage:/);
});

if (process.env.SWGR_GAME_ROOT) {
  test('CLI stages two 1.1 s clips from the installed originals without changing them', t => {
    const { stage } = workspace(t);
    const game = process.env.SWGR_GAME_ROOT;
    const hash = name => createHash('sha256').update(readFileSync(join(game, movies, name))).digest('hex');
    const before = [hash(brand), hash(fuse)];
    const run = spawnSync(process.execPath, [cli, game, stage], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readdirSync(join(stage, movies)).sort(), [brand, fuse]);
    for (const [name, bytes] of [[brand, 460820], [fuse, 774024]]) {
      const clip = readFileSync(join(stage, movies, name));
      assert.equal(clip.length, bytes);
      assert.equal(duration(clip), 1.1);
      if (name === brand) assert.ok(Math.floor(duration(clip)) >= 1);
    }
    assert.throws(() => stageMovies(game, stage), /overwrite/);
    assert.deepEqual([hash(brand), hash(fuse)], before);
  });
}
