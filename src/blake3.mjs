// BLAKE3 §2, unkeyed, one-shot, 32-byte output only.
// https://github.com/BLAKE3-team/BLAKE3-specs/blob/master/blake3.pdf
const IV = Uint32Array.of(
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
);
const START = 1, END = 2, PARENT = 4, ROOT = 8;
const permute = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
const rounds = [Array.from({ length: 16 }, (_, i) => i)];
while (rounds.length < 7) {
  const last = rounds.at(-1);
  rounds.push(permute.map(i => last[i]));
}

function rotate(x, n) {
  return (x >>> n) | (x << (32 - n));
}

function mix(v, a, b, c, d, x, y) {
  v[a] += v[b] + x;
  v[d] = rotate(v[d] ^ v[a], 16);
  v[c] += v[d];
  v[b] = rotate(v[b] ^ v[c], 12);
  v[a] += v[b] + y;
  v[d] = rotate(v[d] ^ v[a], 8);
  v[c] += v[d];
  v[b] = rotate(v[b] ^ v[c], 7);
}

function compress(cv, words, counter, length, flags) {
  const v = new Uint32Array(16);
  v.set(cv);
  v.set(IV.subarray(0, 4), 8);
  v.set([counter, Math.floor(counter / 2 ** 32), length, flags], 12);
  for (const r of rounds) {
    for (let i = 0; i < 4; i++) {
      mix(v, i, i + 4, i + 8, i + 12, words[r[2 * i]], words[r[2 * i + 1]]);
    }
    for (let i = 0; i < 4; i++) {
      mix(v, i, 4 + (i + 1) % 4, 8 + (i + 2) % 4, 12 + (i + 3) % 4,
        words[r[8 + 2 * i]], words[r[9 + 2 * i]]);
    }
  }
  for (let i = 0; i < 8; i++) v[i] ^= v[i + 8];
  return v.subarray(0, 8);
}

function subtree(bytes, index, count, root) {
  const words = new Uint32Array(16);
  if (count > 1) {
    // The left child is the largest complete subtree strictly smaller than this one.
    const left = 2 ** Math.floor(Math.log2(count - 1));
    words.set(subtree(bytes, index, left, 0));
    words.set(subtree(bytes, index + left, count - left, 0), 8);
    return compress(IV, words, 0, 64, PARENT | root);
  }

  const start = index * 1024;
  const end = Math.min(start + 1024, bytes.length);
  let cv = IV;
  // Empty input still needs a zero-length first and last block.
  for (let pos = start; ; pos += 64) {
    const len = Math.min(64, end - pos);
    const last = pos + len === end;
    words.fill(0);
    for (let i = 0; i < len; i++) {
      words[i >>> 2] |= bytes[pos + i] << ((i % 4) * 8);
    }
    const flags = (pos === start ? START : 0) | (last ? END | root : 0);
    cv = compress(cv, words, index, len, flags);
    if (last) return cv;
  }
}

export function blake3(buffer) {
  if (!(buffer instanceof Uint8Array)) throw new TypeError('Expected a byte buffer');
  const words = subtree(buffer, 0, Math.max(1, Math.ceil(buffer.length / 1024)), ROOT);
  const digest = Buffer.alloc(32);
  words.forEach((word, i) => digest.writeUInt32LE(word, 4 * i));
  return digest;
}
