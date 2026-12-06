// Entry program for make.fun's "Today's News in One Image" (6 December 2026) bounty.
// Validates the 1024x1024 news image and publishes it to the grader's output folder.
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = process.argv[2] ? process.argv[2] : join(HERE, 'entry.png');
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const OUT = join(OUT_DIR, 'entry.png');
const MAX_BYTES = 1024 * 1024;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function fail(msg: string): never {
  console.error(JSON.stringify({ ok: false, error: msg }));
  process.exit(1);
}

interface PngInfo { width: number; height: number; bytes: number; bitDepth: number; colorType: number; sha256: string }

function inspectPng(file: string): PngInfo {
  if (!existsSync(file)) fail(`missing source image: ${file}`);
  const buf = readFileSync(file);
  if (buf.length < 33) fail(`${file} is too short to be a PNG (${buf.length} bytes)`);
  if (!buf.subarray(0, 8).equals(PNG_SIG)) fail(`${file} is not a PNG (bad signature)`);
  if (buf.toString('ascii', 12, 16) !== 'IHDR') fail(`${file} has no IHDR chunk first`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  if (width !== 1024 || height !== 1024) fail(`expected a 1024x1024 image, got ${width}x${height}`);
  if (bitDepth !== 8) fail(`expected 8-bit pixels, got bit depth ${bitDepth}`);
  if (colorType !== 2 && colorType !== 6) fail(`expected an RGB or RGBA image, got color type ${colorType}`);
  if (buf.length > MAX_BYTES) fail(`image is ${buf.length} bytes, over the 1 MiB cap`);
  return {
    width, height, bytes: buf.length, bitDepth, colorType,
    sha256: createHash('sha256').update(buf).digest('hex'),
  };
}

const info = inspectPng(SRC);
mkdirSync(OUT_DIR, { recursive: true });
copyFileSync(SRC, OUT);

const copied = readFileSync(OUT);
if (copied.length !== info.bytes) fail(`read-back length ${copied.length} != source ${info.bytes}`);
if (!copied.equals(readFileSync(SRC))) fail('read-back bytes differ from the source image');
const published = statSync(OUT);
if (published.size !== info.bytes) fail(`published size ${published.size} != source ${info.bytes}`);

console.log(JSON.stringify({
  ok: true,
  source: SRC,
  width: info.width,
  height: info.height,
  bytes: info.bytes,
  sha256: info.sha256,
  out: OUT,
}, null, 2));