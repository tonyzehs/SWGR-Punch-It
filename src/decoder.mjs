// Use only the pinned WebAssembly payload. Its only imports operate on its own memory.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function installedModule() {
  // Allow an offline copy of the same payload, subject to the same hash check.
  if (process.env.PUNCH_IT_DECODER) return readFileSync(process.env.PUNCH_IT_DECODER);
  const js = fileURLToPath(new URL('../node_modules/ooz-wasm/build/ooz.js', import.meta.url));
  let source;
  try {
    source = readFileSync(js, 'utf8');
  } catch {
    throw new Error('Install the pinned decoder with npm ci --ignore-scripts first.');
  }
  const encoded = source.match(/data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)/);
  if (!encoded) throw new Error('Missing decoder payload');
  return Buffer.from(encoded[1], 'base64');
}

export function decoder(binary = installedModule()) {
  if (sha256(binary) !== 'be3ceea0fc7b4a9ea24715781ea55de9645964a8f2347a1b06c0c859a2eb4bcd')
    throw new Error('Unexpected decoder hash');
  const wasm = new WebAssembly.Module(binary);
  const { exports: api } = new WebAssembly.Instance(wasm, {
    a: {
      a: () => 0,
      b: (to, from, size) => {
        new Uint8Array(api.c.buffer).copyWithin(to, from, from + size);
      },
    },
  });
  api.d();
  const limit = 65536;
  const src = api.e(limit + 64);
  const dest = api.e(limit + 64);
  if (!src || !dest) throw new Error('Decoder allocation failed');
  const heap = new Uint8Array(api.c.buffer);
  return (block, length) => {
    if (!Number.isInteger(length) || length < 1 || length > limit || !block.length || block.length > limit)
      throw new Error('Invalid compression block size');
    heap.set(block, src);
    heap.fill(0, src + block.length, src + block.length + 64);
    if (api.g(src, block.length, dest, length) !== length) throw new Error('Kraken block decode failed');
    return Buffer.from(heap.subarray(dest, dest + length));
  };
}
