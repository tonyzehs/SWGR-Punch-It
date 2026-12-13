import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { blake3 } from './blake3.mjs';
import { sha256 } from './decoder.mjs';

// This profile is locked to the Steam build whose startup graphs we inspected.
// The table hash locks the indices, compression layout and chunk metadata together.
export const BUILD = '27200067';
const TOC_HASH = '61c3e1ff5136e2d6beabaa22af9062873968b64e8d7568bf6a67b635207e01ad';
const STARTUP = 'Griffin/Content/Griffin/UI/Screens/Startup/';
export const TARGETS = {
  intro: {
    file: 'WBP_InitialInteraction', index: 4909, imports: 20,
    hash: '4fc0f9468e4687969188d25442776af1b96bc30ee5163c1b65ca260364144d1c',
  },
  tools: {
    file: 'WBP_ToolsLegalScreen', index: 12851, imports: 4,
    hash: '3bdb509757b5357c791d6514f311141e3c3b47266c3d102086cfb8c7da74bf5b',
  },
  warning: {
    file: 'WBP_Photosensitivity', index: 11977, imports: 9,
    hash: '85df46a5a8aa8b800e8fb6d22ee875690a761c55eb4557da347e80f4401f5287',
  },
};

export function checkTable(table) {
  if (sha256(table) !== TOC_HASH)
    throw new Error('Unknown pakchunk0 table. This build supports only Steam ' + BUILD + '.');
}

// Read only the required blocks of the stock, single-part v8 IoStore.
function readChunk(table, fd, index, decompress) {
  const word = at => table.readUInt32LE(at);
  const count = word(24);
  const blockTable = 144 + count * 22 + 4 * (word(84) + word(96));
  const metadata = blockTable + word(28) * 12 + word(36) * word(40) + word(48);
  const id = table.subarray(144 + index * 12, 156 + index * 12);
  const range = 144 + 12 * count + 10 * index;
  const offset = table.readUIntBE(range, 5);
  const size = table.readUIntBE(range + 5, 5);
  if (offset % word(44) || !size || size > 1024 * 1024) throw new Error('Invalid chunk range');
  const blocks = [];
  for (let written = 0; written < size; written += word(44)) {
    const at = blockTable + 12 * ((offset + written) / word(44));
    const length = table.readUIntLE(at + 8, 3);
    const codec = table[at + 11];
    if (length !== Math.min(size - written, word(44)) || codec > 1)
      throw new Error('Unsupported chunk layout');
    const packed = Buffer.alloc(table.readUIntLE(at + 5, 3));
    const got = readSync(fd, packed, 0, packed.length, table.readUIntLE(at, 5));
    if (got !== packed.length) throw new Error('Truncated stock container');
    blocks.push(codec ? decompress(packed, length) : packed);
  }
  const data = Buffer.concat(blocks);
  const hashAt = metadata + 24 * index;
  if (data.length !== size || !blake3(data).subarray(0, 20).equals(table.subarray(hashAt, hashAt + 20)))
    throw new Error('Stock chunk hash mismatch at index ' + index);
  return { id, data };
}

// Package import order is significant. Preserve the game's store entry exactly.
export function readImports(header, id, expected) {
  const word = at => header.readUInt32LE(at);
  if (word(0) !== 0x496f436e || word(4) !== 5) throw new Error('Expected v5 package store');
  const count = word(16);
  const views = 24 + count * 8;
  if (views > header.length || word(views - 4) < count * 16 || views + word(views - 4) > header.length)
    throw new Error('Invalid store bounds');
  for (let i = 0; i < count; i++) {
    if (!header.subarray(20 + 8 * i, 28 + 8 * i).equals(id.subarray(0, 8))) continue;
    const at = views + 16 * i;
    const first = at + word(at + 4);
    if (word(at) !== expected || word(at + 8) || first < views + 16 * count ||
        first + expected * 8 > views + word(views - 4)) throw new Error('Unexpected widget imports');
    return Array.from({ length: expected }, (_, j) => header.subarray(first + 8 * j, first + 8 * (j + 1)));
  }
  throw new Error('Widget absent from package store');
}

export function readStock(gameRoot, keys, decompress) {
  const stem = join(gameRoot, 'Griffin', 'Content', 'Paks', 'pakchunk0-Windows');
  if (statSync(stem + '.utoc').size !== 2010769) throw new Error('Unexpected pakchunk0 table size');
  const table = readFileSync(stem + '.utoc');
  checkTable(table);
  const fd = openSync(stem + '.ucas', 'r');
  try {
    const header = readChunk(table, fd, 11917, decompress).data;
    return keys.map(key => {
      const profile = TARGETS[key];
      const { id, data } = readChunk(table, fd, profile.index, decompress);
      const name = STARTUP + profile.file + '.uasset';
      if (sha256(data) !== profile.hash || !data.includes('/Game/Griffin/UI/Screens/Startup/' + profile.file))
        throw new Error('Unexpected stock widget ' + name);
      return { key, name, id, data, imports: readImports(header, id, profile.imports) };
    });
  } finally {
    closeSync(fd);
  }
}
