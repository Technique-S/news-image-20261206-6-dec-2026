// news-image-20261206: checks entry.png is a PNG or JPEG inside the gate's limits, copies it to
// /output/entry.png and reads it back. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const SRC = new URL('./entry.png', import.meta.url);
const MAX_BYTES = 1048576;
const MAX_PIXEL = 1024;

const bytes = readFileSync(SRC);
if (bytes.length > MAX_BYTES) throw new Error(`entry.png is ${bytes.length} bytes (max ${MAX_BYTES})`);
const size = sizeOf(bytes);
if (!size) throw new Error('entry.png is neither a PNG nor a JPEG');
if (size.width > MAX_PIXEL || size.height > MAX_PIXEL) throw new Error(`entry.png is ${size.width}x${size.height} (max ${MAX_PIXEL} px)`);

const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
copyFileSync(SRC, join(out, 'entry.png'));
const copied = readFileSync(join(out, 'entry.png'));
if (!copied.equals(bytes)) throw new Error('read-back mismatch: /output/entry.png is not entry.png');
console.log(`entry.png ${bytes.length} bytes ${size.width}x${size.height} sha256=${createHash('sha256').update(bytes).digest('hex')}`);

// A PNG's or a JPEG's pixel size from its first bytes, or null when it is neither.
function sizeOf(b: Buffer): { width: number; height: number } | null {
  const png = b.length > 24 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && b.toString('ascii', 12, 16) === 'IHDR';
  if (png) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < b.length; ) {
    if (b[at] !== 0xff) { at += 1; continue; }
    const marker = b[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    at += 2 + b.readUInt16BE(at + 2);
  }
  return null;
}
