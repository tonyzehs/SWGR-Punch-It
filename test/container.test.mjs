import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { blake3 } from '../src/blake3.mjs';
import { BASE_NAME, makeContainer } from '../src/container.mjs';

const sha1 = data => createHash('sha1').update(data).digest();
const packages = [
  { name: 'A/B/First.uasset', id: Buffer.from('010100000000000000000001', 'hex'),
    data: Buffer.alloc(65543, 0xa5), imports: [Buffer.alloc(8, 1), Buffer.alloc(8, 2)] },
  { name: 'A/Other.uasset', id: Buffer.from('020000000000000000000001', 'hex'),
    data: Buffer.from('abc'), imports: [Buffer.alloc(8, 3)] },
  { name: 'A/B/Third.uasset', id: Buffer.from('030000000000000000000001', 'hex'),
    data: Buffer.from('xyz'), imports: [] },
];
const { pak, utoc, ucas } = makeContainer(packages);
const u32 = offset => utoc.readUInt32LE(offset);
const count = u32(24);
const blockBase = 144 + 22 * count;
const directory = blockBase + 12 * u32(28);
const meta = directory + u32(48);

test('empty v12 PAK describes and authenticates both empty secondary indexes', () => {
  assert.equal(pak.length, 339);
  assert.equal(pak.readUInt32LE(135), 0x5a6f12e1);
  assert.equal(pak.readUInt32LE(139), 12);
  assert.equal(pak.readUInt32LE(6), 0);
  for (const [i, start, size] of [[143, 0, 106], [22, 106, 8], [62, 114, 4]]) {
    assert.equal(pak.readBigUInt64LE(i), BigInt(start));
    assert.equal(pak.readBigUInt64LE(i + 8), BigInt(size));
    assert.deepEqual(pak.subarray(i + 16, i + 36), sha1(pak.subarray(start, start + size)));
  }
});

function readChunk(i) {
  const range = 144 + 12 * count + 10 * i;
  const first = utoc.readUIntBE(range, 5) / u32(44);
  const length = utoc.readUIntBE(range + 5, 5);
  const pieces = [];
  for (let n = 0; n < Math.ceil(length / u32(44)); n++) {
    const pos = blockBase + 12 * (first + n);
    const offset = utoc.readUIntLE(pos, 5);
    assert.equal(offset % 16, 0);
    const bytes = utoc.readUIntLE(pos + 5, 3);
    assert.equal(u32(pos + 8), bytes); // includes zero compression method
    pieces.push(ucas.subarray(offset, offset + bytes));
  }
  const data = Buffer.concat(pieces);
  assert.equal(data.length, length);
  assert.deepEqual(utoc.subarray(meta + 24 * i, meta + 24 * i + 20), blake3(data).subarray(0, 20));
  assert.equal(u32(meta + 24 * i + 20), 0);
  return data;
}

test('UTOC v8 resolves all logical ranges including a multi-block package', () => {
  assert.equal(BASE_NAME, 'zzz_PunchIt_P');
  assert.equal(utoc.toString('ascii', 0, 16), '-==-'.repeat(4));
  assert.deepEqual([u32(16), u32(20), count, u32(28), u32(44), u32(80)], [8, 144, 4, 5, 65536, 8]);
  assert.equal(utoc.readBigUInt64LE(56), 0xd2aca560f2e0679fn);
  assert.equal(utoc.length, meta + count * 24);
  for (const [i, entry] of packages.entries()) {
    assert.deepEqual(utoc.subarray(144 + i * 12, 156 + i * 12), entry.id);
    assert.deepEqual(readChunk(i), entry.data);
  }
  assert.equal(utoc.toString('hex', 180, 192), '9f67e0f260a5acd200000006');
});

test('directory index maps each virtual file to its export chunk', () => {
  let pos = directory;
  function word() { pos += 4; return u32(pos - 4); }
  function string() { const n = word(); pos += n; return utoc.toString('ascii', pos - n, pos - 1); }
  const mount = string();
  assert.equal(mount, '../../../');
  const dirs = Array.from({ length: word() }, () => [word(), word(), word(), word()]);
  const files = Array.from({ length: word() }, () => [word(), word(), word()]);
  const names = Array.from({ length: word() }, string);
  assert.equal(pos, meta);
  const paths = [];
  function walk(dir, path) {
    for (let i = dirs[dir][3]; i !== 0xffffffff; i = files[i][1]) paths[files[i][2]] = path + names[files[i][0]];
    for (let i = dirs[dir][1]; i !== 0xffffffff; i = dirs[i][2]) walk(i, path + names[dirs[i][0]] + '/');
  }
  walk(0, '');
  assert.deepEqual(paths, packages.map(p => p.name));
});

test('v5 container header retains imports in order after sorting package IDs numerically', () => {
  const h = readChunk(3);
  assert.equal(h.length % 16, 0);
  assert.equal(h.readUInt32LE(0), 0x496f436e);
  assert.equal(h.readUInt32LE(4), 5);
  assert.equal(h.readBigUInt64LE(8), utoc.readBigUInt64LE(56));
  assert.equal(h.readUInt32LE(16), 3);
  for (const [i, original] of [1, 2, 0].entries()) {
    const entry = packages[original];
    assert.equal(h.readBigUInt64LE(20 + 8 * i), entry.id.readBigUInt64LE());
    const view = 48 + i * 16;
    const begin = view + h.readUInt32LE(view + 4);
    assert.equal(h.readBigUInt64LE(view + 8), 0n);
    assert.deepEqual(h.subarray(begin, begin + 8 * h.readUInt32LE(view)), Buffer.concat(entry.imports));
  }
  const tail = 48 + h.readUInt32LE(44);
  assert.deepEqual(h.subarray(tail, tail + 20), Buffer.alloc(20));
  assert.equal(h.readBigUInt64LE(tail + 20), BigInt(tail + 36));
  assert.equal(h.readBigUInt64LE(tail + 28), 4n);
  assert.equal(h.readUInt32LE(tail + 36), 0);
});

test('rejects ambiguous paths, duplicate package IDs, invalid chunks and malformed imports', () => {
  const first = packages[0];
  for (const patch of [{ name: '../unsafe.uasset' }, { data: Buffer.alloc(0) }, { id: Buffer.alloc(12) },
    { imports: [Buffer.alloc(7)] }]) assert.throws(() => makeContainer([{ ...first, ...patch }]));
  assert.throws(() => makeContainer([first, { ...packages[1], name: first.name.toLowerCase() }]));
  assert.throws(() => makeContainer([first, { ...packages[1], id: first.id }]));
  assert.throws(() => makeContainer([]));
  assert.deepEqual(makeContainer([first]), makeContainer([first]));
});
