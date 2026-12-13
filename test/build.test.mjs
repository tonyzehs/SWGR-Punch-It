import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { blake3 } from '../src/blake3.mjs';
import { BASE_NAME } from '../src/container.mjs';
import { decoder, sha256 } from '../src/decoder.mjs';
import { checkTable, readImports, readStock } from '../src/game.mjs';
import { patchWidget } from '../src/startup.mjs';
import { build, directory, modes } from '../tools/build.mjs';

function temp(t) {
  const root = mkdtempSync(join(tmpdir(), 'swgr-build-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('refuses an unknown table, decoder, changed widget or package store', () => {
  const bogus = Buffer.alloc(200);
  assert.throws(() => checkTable(bogus), /Unknown pakchunk0/);
  assert.throws(() => decoder(bogus), /decoder hash/);
  assert.throws(() => patchWidget('intro', bogus), /Unsupported/);
  assert.throws(() => readImports(bogus, Buffer.alloc(12), 4), /v5/);
  bogus.writeUInt32LE(0x496f436e);
  bogus.writeUInt32LE(5, 4);
  bogus.writeUInt32LE(0xffffffff, 16);
  assert.throws(() => readImports(bogus, Buffer.alloc(12), 4), /bounds/);
});

test('never stages in the install or overwrites existing files', t => {
  const root = temp(t);
  const game = join(root, 'game');
  mkdirSync(game);
  const stage = join(root, 'stage');
  assert.throws(() => build(game, game), /inside the game/);
  assert.throws(() => build(game, join(game, 'child')), /inside the game/);
  assert.throws(() => build(game, stage, '--unknown'), /Unknown build mode/);
  assert.equal(existsSync(stage), false);
  mkdirSync(join(stage, directory), { recursive: true });
  const name = BASE_NAME + '.utoc';
  writeFileSync(join(stage, directory, name), 'other');
  assert.throws(() => build(game, stage), /overwrite/);
  assert.deepEqual(readdirSync(join(stage, directory)), [name]);
  assert.equal(readFileSync(join(stage, directory, name), 'utf8'), 'other');
  assert.deepEqual(readdirSync(game), []);
});

const game = process.env.SWGR_GAME_ROOT;
const expectedChanges = {
  intro: [22690 + 0x178e, 22690 + 0x178f],
  tools: [6629, 6630, 6631, 6632],
  warning: [11256 + 0x41e, 11256 + 0x41f],
};
const expectedHashes = {
  'standard': '04ded075f853d9b7874a136cacee3669c7a29861155f18516f9e090dc3c5092d',
  '--movies-only': 'b9ba363034760dd8d4f4279635a33f7464dd91221e590ae63db2479762c5006f',
  '--keep-title': '61ee9ae3e05ea68e082d4f340e7dc635fce43c0134b9ca3612a1d8b40c5dd051',
  '--skip-warning': '0e98f4e3b1a56eb9620e364b87323a5ef4fc87e0dccb6e618e3e3df10e613419',
};

if (game) {
  test('all stock startup widgets reject mutation, including repeat patching', () => {
    const widgets = readStock(game, ['intro', 'tools', 'warning'], decoder());
    for (const { key, data } of widgets) {
      const before = Buffer.from(data);
      const patched = patchWidget(key, data);
      assert.deepEqual(data, before);
      assert.throws(() => patchWidget(key, patched), /Unsupported/);
      before[0] ^= 1;
      assert.throws(() => patchWidget(key, before), /Unsupported/);
    }
  });
  for (const [mode, keys] of modes) {
    test('rebuild and independently inspect ' + mode + ' from the local Steam install', t => {
      const root = temp(t);
      const stage = join(root, 'with spaces');
      const cli = fileURLToPath(new URL('../tools/build.mjs', import.meta.url));
      const result = spawnSync(process.execPath, [cli, game, stage, ...(mode === 'standard' ? [] : [mode])],
        { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      // Check the documented install path independently of the builder's directory constant.
      const paks = join(stage, 'Griffin', 'Content', 'Paks');
      const read = ext => readFileSync(join(paks, BASE_NAME + '.' + ext));
      const toc = read('utoc'), bulk = read('ucas');
      assert.equal(sha256(bulk), expectedHashes[mode]);
      assert.equal(read('pak').length, 339);
      assert.deepEqual(readdirSync(paks).sort(), ['zzz_PunchIt_P.pak', 'zzz_PunchIt_P.ucas', 'zzz_PunchIt_P.utoc']);
      if (mode === 'standard') {
        assert.equal(sha256(read('pak')), '09005b137025334df8e0a0e1edbb500b759b75b0c425f626ed48135abb8afb65');
        assert.equal(sha256(toc), '4242cdb31cf8ea0bad6ddac3f00745efba9105c6f040457fecbc7ac85a16839c');
      }
      const second = build(game, join(root, 'again'), mode);
      for (const path of second) assert.deepEqual(readFileSync(path), read(path.split('.').at(-1)));

      const originals = readStock(game, keys, decoder());
      const count = toc.readUInt32LE(24);
      assert.equal(count, originals.length + 1);
      assert.equal(toc.readUInt32LE(28), count);
      const chunk = i => {
        const block = 144 + 22 * count + 12 * i;
        const off = toc.readUIntLE(block, 5);
        assert.equal(off % 16, 0);
        const len = toc.readUIntLE(block + 5, 3);
        const bytes = bulk.subarray(off, off + len);
        const meta = toc.length - (count - i) * 24;
        assert.deepEqual(toc.subarray(meta, meta + 20), blake3(bytes).subarray(0, 20));
        return bytes;
      };
      const header = chunk(count - 1);
      for (const [i, { key, id, imports, data, name }] of originals.entries()) {
        const out = chunk(i);
        assert.ok(toc.includes(name.split('/').at(-1)));
        assert.deepEqual(toc.subarray(144 + i * 12, 156 + i * 12), id);
        assert.deepEqual(readImports(header, id, imports.length), imports);
        assert.equal(out.length, data.length);
        const diff = [];
        for (let j = 0; j < out.length; j++) if (data[j] !== out[j]) diff.push(j);
        assert.deepEqual(diff, expectedChanges[key]);
        if (key === 'intro') {
          assert.equal(out.readUInt32LE(22690 + 0x178e), mode === '--keep-title' ? 1917 : 2297);
          assert.equal(out.readUInt32LE(22690 + 0x1800), 2693);
          assert.equal(out.readUInt32LE(22690 + 0x1816), 155);
        }
        if (key === 'tools') assert.equal(out.readFloatLE(6629), Math.fround(0.05));
        if (key === 'warning') assert.equal(out.readUInt32LE(11256 + 0x41e), 278);
      }
    });
  }
}
