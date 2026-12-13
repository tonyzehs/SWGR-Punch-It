import { createHash } from 'node:crypto';
import { blake3 } from './blake3.mjs';

// Fixed output stem. UE uses CityHash64 of its lower-case UTF-16LE spelling.
export const BASE_NAME = 'zzz_PunchIt_P';
const CONTAINER_ID = 0xd2aca560f2e0679fn;
const BLOCK = 65536;
const NONE = 0xffffffff;
const concat = parts => Buffer.concat(parts);
const sha1 = bytes => createHash('sha1').update(bytes).digest();

function words(...values) {
  const bytes = Buffer.alloc(4 * values.length);
  values.forEach((v, i) => bytes.writeUInt32LE(v, 4 * i));
  return bytes;
}

function u64(value) {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64LE(BigInt(value));
  return bytes;
}

function fstring(ascii) {
  return concat([words(ascii.length + 1), Buffer.from(ascii + '\0', 'ascii')]);
}

// UE mounts a matching PAK alongside the IoStore. Both secondary indexes
// are empty. No assets, scripts or executable payloads go into this file.
function emptyPak() {
  const paths = words(0, 0);
  const directories = words(0);
  const prefix = concat([fstring('/'), words(0), u64(0)]);
  const indexSize = prefix.length + 2 * 40 + 8;
  const secondary = (offset, data) => concat([words(1), u64(offset), u64(data.length), sha1(data)]);
  const index = concat([
    prefix, secondary(indexSize, paths), secondary(indexSize + paths.length, directories), words(0, 0),
  ]);
  const footer = concat([
    Buffer.alloc(17), words(0x5a6f12e1, 12), u64(0), u64(index.length), sha1(index), Buffer.alloc(160),
  ]);
  return concat([index, paths, directories, footer]);
}

// FIoContainerHeader v5. The two relative array views in a store entry
// describe imported packages and shader maps. These widgets have no shaders.
function packageStore(entries) {
  const ordered = [...entries].sort((a, b) => {
    const x = a.id.readBigUInt64LE(), y = b.id.readBigUInt64LE();
    return x < y ? -1 : x > y ? 1 : 0;
  });
  const views = Buffer.alloc(16 * ordered.length);
  const ids = [];
  const imports = [];
  for (const [i, item] of ordered.entries()) {
    ids.push(item.id.subarray(0, 8));
    if (item.imports.length) {
      views.writeUInt32LE(item.imports.length, i * 16);
      views.writeUInt32LE(views.length + 8 * imports.length - i * 16, i * 16 + 4);
      imports.push(...item.imports);
    }
  }
  const header = concat([
    words(0x496f436e, 5), u64(CONTAINER_ID), words(ids.length), ...ids,
    words(views.length + imports.length * 8), views, ...imports,
    words(0, 0, 0, 0, 0), // optional IDs, optional entries, names, localized packages, redirects
  ]);
  // Soft-reference serial offset and size, then a serialized false.
  const data = concat([header, u64(header.length + 16), u64(4), words(0)]);
  return concat([data, Buffer.alloc((16 - data.length % 16) % 16)]);
}

function directoryIndex(entries) {
  const strings = new Map();
  const intern = name => {
    if (!strings.has(name)) strings.set(name, strings.size);
    return strings.get(name);
  };
  const dirs = [[NONE, NONE, NONE, NONE]]; // name, child, sibling, file
  const children = new Map();
  const files = [];
  for (const [i, { name }] of entries.entries()) {
    const path = name.split('/');
    const file = path.pop();
    let parent = 0;
    for (const part of path) {
      const key = parent + '/' + part;
      if (!children.has(key)) {
        children.set(key, dirs.length);
        dirs.push([intern(part), NONE, dirs[parent][1], NONE]);
        dirs[parent][1] = dirs.length - 1;
      }
      parent = children.get(key);
    }
    files.push(words(intern(file), dirs[parent][3], i));
    dirs[parent][3] = i;
  }
  return concat([
    fstring('../../../'), words(dirs.length), ...dirs.map(row => words(...row)),
    words(files.length), ...files, words(strings.size), ...Array.from(strings.keys(), fstring),
  ]);
}

function validate(entries) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 3) {
    throw new Error('Expected one to three packages');
  }
  const names = new Set();
  const ids = new Set();
  for (const { name, id, data, imports } of entries) {
    if (typeof name !== 'string' || !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.uasset$/.test(name)) {
      throw new Error('Expected a relative ASCII uasset path');
    }
    if (!Buffer.isBuffer(id) || id.length !== 12 || id.readUInt32BE(8) !== 1) {
      throw new Error('Expected a 12-byte export bundle chunk ID');
    }
    if (names.has(name.toLowerCase()) || ids.has(id.readBigUInt64LE())) {
      throw new Error('Duplicate package name or ID');
    }
    names.add(name.toLowerCase());
    ids.add(id.readBigUInt64LE());
    if (!Buffer.isBuffer(data) || !data.length) throw new Error('Missing package data');
    if (!Array.isArray(imports) || imports.some(x => !Buffer.isBuffer(x) || x.length !== 8)) {
      throw new Error('Expected 8-byte package imports');
    }
  }
}

// Indexed, unencrypted IoStore v8. The standard lookup table is built at
// mount time when the optional perfect-hash tables are absent.
export function makeContainer(entries) {
  validate(entries);
  const index = directoryIndex(entries);
  const chunks = [...entries, {
    id: concat([u64(CONTAINER_ID), Buffer.from([0, 0, 0, 6])]),
    data: packageStore(entries),
  }];
  const ranges = [], blocks = [], metadata = [], payload = [];
  let physical = 0;
  for (const { data } of chunks) {
    // Logical offsets address whole compression blocks. Physical blocks start
    // on the same 16-byte boundaries as the stock container. Padding is not
    // part of a package's byte count or hash.
    const range = Buffer.alloc(10);
    range.writeUIntBE(blocks.length * BLOCK, 0, 5);
    range.writeUIntBE(data.length, 5, 5);
    ranges.push(range);
    for (let offset = 0; offset < data.length; offset += BLOCK) {
      const size = Math.min(BLOCK, data.length - offset);
      const block = Buffer.alloc(12);
      block.writeUIntLE(physical, 0, 5);
      block.writeUIntLE(size, 5, 3);
      block.writeUIntLE(size, 8, 3);
      blocks.push(block);
      const pad = (16 - size % 16) % 16;
      payload.push(data.subarray(offset, offset + size), Buffer.alloc(pad));
      physical += size + pad;
    }
    metadata.push(blake3(data).subarray(0, 20), words(0));
  }
  const header = concat([
    Buffer.from('-==--==--==--==-'), words(8, 144, chunks.length, blocks.length, 12, 0, 32, BLOCK, index.length, 1),
    u64(CONTAINER_ID), Buffer.alloc(16), words(8, 0), u64(0xffffffffffffffffn), Buffer.alloc(48),
  ]);
  return {
    pak: emptyPak(),
    utoc: concat([header, ...chunks.map(c => c.id), ...ranges, ...blocks, index, ...metadata]),
    ucas: concat(payload),
  };
}
