// Optional, separate movie-only fallback for Steam build 27200067.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { stageFiles } from '../src/stage.mjs';
import { fileURLToPath } from 'node:url';

const MOVIES = join('Griffin', 'Content', 'Movies');
const INPUTS = [
  {
    name: 'MEDIA_Intro_Brand_Ident.bk2', bytes: 4673996,
    original: '1f4e499b38f5a153a2240c1ccca92886003e13b91f08765b36470f31f37d04d7',
    trimmed: 'd6bbccc865cf9012a0b97e81aa773136b94782c0537094698350883aba016b1b',
  },
  {
    name: 'MEDIA_Intro_FUSE_Ident.bk2', bytes: 19210600,
    original: 'eb5b88d9db60706604e5aaf0a223954b33ccda40653ebc9fa8467689d6a6c892',
    trimmed: 'b0b79fa8e269ae4b1d3dca2390f511cbc080e867ff704b1d8c9e1a329c853316',
  },
];

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// KB2n stores N+1 absolute offsets, including an end marker. Bit zero flags
// keyframes. Keep complete Bink packets with their original interleaved audio.
export function trimBink(data) {
  // WBP_InitialInteraction uses the whole seconds of Brand's duration for
  // its timer. Keep 1.1 s at 30 fps so the delay cannot truncate to zero.
  const keep = 33;
  const u32 = (at) => data.readUInt32LE(at);
  if (data.length < 48 || data.toString('latin1', 0, 4) !== 'KB2n' ||
      u32(4) !== data.length - 8 || u32(8) !== u32(16) ||
      u32(28) !== 30 || u32(32) !== 1 || u32(40) > 1) {
    throw new Error('Invalid or unsupported KB2n header');
  }
  const count = u32(8);
  const table = 48 + 12 * u32(40);
  const start = table + (count + 1) * 4;
  if (count <= keep || start >= data.length || u32(table) !== start + 1 ||
      u32(table + count * 4) !== data.length) {
    throw new Error('Invalid KB2n index or missing initial keyframe');
  }

  let last = start, end, largest = 0, keptLargest = 0;
  for (let i = 1; i <= count; i++) {
    const next = (u32(table + i * 4) & ~1) >>> 0;
    if (next <= last || next > data.length) throw new Error('Invalid KB2n frame offset');
    largest = Math.max(largest, next - last);
    if (i === keep) { end = next; keptLargest = largest; }
    last = next;
  }
  if (largest !== u32(12)) throw new Error('Invalid KB2n maximum packet size');

  const shift = (count - keep) * 4;
  const out = Buffer.concat([data.subarray(0, start - shift), data.subarray(start, end)]);
  out.writeUInt32LE(out.length - 8, 4);
  out.writeUInt32LE(keep, 8);
  out.writeUInt32LE(keptLargest, 12);
  out.writeUInt32LE(keep, 16);
  for (let i = 0; i < keep; i++) {
    const at = table + i * 4;
    out.writeUInt32LE(u32(at) - shift, at);
  }
  out.writeUInt32LE(out.length, table + keep * 4);
  return out;
}

export function stageMovies(gameRoot, stageRoot) {
  return stageFiles(gameRoot, stageRoot, MOVIES, INPUTS.map(item => item.name), game => {
    // Prepare and verify both clips before creating any output.
    return Object.fromEntries(INPUTS.map(({ name, bytes, original, trimmed }) => {
      const source = join(game, MOVIES, name);
      const info = lstatSync(source);
      if (!info.isFile() || info.size !== bytes) throw new Error('Unexpected original size: ' + name);
      const data = readFileSync(source);
      if (sha256(data) !== original) throw new Error('Unknown original SHA-256: ' + name);
      const clip = trimBink(data);
      if (sha256(clip) !== trimmed) throw new Error('Unexpected output SHA-256: ' + name);
      return [name, clip];
    }));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 4) {
      throw new Error('Usage: node tools/trim-movies.mjs <gameRoot> <stageRoot>');
    }
    for (const path of stageMovies(process.argv[2], process.argv[3])) console.log('Staged', path);
  } catch (err) {
    console.error('Punch It! ' + err.message);
    process.exitCode = 1;
  }
}
