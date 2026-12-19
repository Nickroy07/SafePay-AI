// Extract pure numeric decision-tree arrays from the authenticated upstream
// scikit-learn 1.5.2 Random Forest artifact (no pickle bytes or opcodes kept).
// Run: node model/export_numeric.mjs <path-to-verified-best_rf_model.pkl>
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const html = await readFile(path.join(root, 'docs/index.html'), 'utf8');
const engine = html.split('<script>')[1].split('const $=')[0];
const { MODEL_HASH, TREES, readForest, transform } = new Function(
  engine + ';return {MODEL_HASH,TREES,readForest,transform}'
)();

const inputPath = process.argv[2];
if (!inputPath) {
  console.error('Usage: node model/export_numeric.mjs <path-to-verified-best_rf_model.pkl>');
  process.exit(1);
}

const rawBuf = await readFile(inputPath);
const rawHash = createHash('sha256').update(rawBuf).digest('hex');
assert.equal(rawBuf.byteLength, 3341520, 'Unexpected upstream file size');
assert.equal(rawHash, MODEL_HASH, 'Upstream SHA-256 mismatch');

const src = new DataView(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength);
const totalNodes = TREES.reduce((n, t) => n + t[2], 0);
const headerSize = 16 + TREES.length * 4;
const NODE_STRIDE = 28; // int32 left, int32 right, int32 feature, float64 threshold, float64 prob
const out = new Uint8Array(headerSize + totalNodes * NODE_STRIDE);
const dst = new DataView(out.buffer);

// ASCII magic 'SPRF0001'
for (let i = 0; i < 8; i++) out[i] = 'SPRF0001'.charCodeAt(i);
dst.setUint32(8, TREES.length, true);
dst.setUint32(12, totalNodes, true);

let offset = headerSize;
for (let t = 0; t < TREES.length; t++) {
  const [start, val, count] = TREES[t];
  dst.setUint32(16 + t * 4, count, true);
  for (let i = 0; i < count; i++) {
    const p = start + 64 * i;
    const left = src.getInt32(p, true);
    const right = src.getInt32(p + 8, true);
    const feature = left === -1 ? -1 : src.getInt32(p + 16, true);
    const threshold = left === -1 ? 0 : src.getFloat64(p + 24, true);
    const prob = src.getFloat64(val + 16 * i + 8, true);
    if (left !== -1) {
      assert.ok(feature >= 0 && feature < 22, `Invalid feature ${feature}`);
      assert.ok(left >= 0 && left < count && right >= 0 && right < count, 'Invalid child index');
    }
    assert.ok(Number.isFinite(threshold) && Number.isFinite(prob) && prob >= 0 && prob <= 1, 'Invalid node float');
    dst.setInt32(offset, left, true);
    dst.setInt32(offset + 4, right, true);
    dst.setInt32(offset + 8, feature, true);
    dst.setFloat64(offset + 12, threshold, true);
    dst.setFloat64(offset + 20, prob, true);
    offset += NODE_STRIDE;
  }
}

assert.equal(offset, out.byteLength);

// Verify bit-exact prediction parity against the original verified artifact
const origRf = await readForest(rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength));
const rows = JSON.parse(html.match(/const samples=(.*?);/)[1]);
const testVectors = rows.map(r => transform(r));
// Add 10 deterministic pseudo-random vectors covering [0,1]^22
let seed = 42;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (let k = 0; k < 10; k++) testVectors.push(Array.from({ length: 22 }, rand));

for (const vec of testVectors) {
  const expected = origRf(vec);
  const x = Float32Array.from(vec);
  const scores = [];
  const paths = new Array(22).fill(0);
  let pos = headerSize;
  for (let t = 0; t < TREES.length; t++) {
    const count = dst.getUint32(16 + t * 4, true);
    let i = 0;
    let depth = 0;
    while (true) {
      assert.ok(i >= 0 && i < count && depth++ <= 25);
      const np = pos + i * NODE_STRIDE;
      const left = dst.getInt32(np, true);
      const prob = dst.getFloat64(np + 20, true);
      if (left === -1) {
        scores.push(prob);
        break;
      }
      const right = dst.getInt32(np + 4, true);
      const f = dst.getInt32(np + 8, true);
      const thr = dst.getFloat64(np + 12, true);
      const child = x[f] <= thr ? left : right;
      const childProb = dst.getFloat64(pos + child * NODE_STRIDE + 20, true);
      paths[f] += (childProb - prob) / TREES.length;
      i = child;
    }
    pos += count * NODE_STRIDE;
  }
  const score = scores.reduce((a, b) => a + b, 0) / scores.length;
  assert.equal(score, expected.score, 'Score mismatch vs original model');
  assert.deepEqual(scores, expected.scores, 'Per-tree score mismatch vs original model');
  for (let f = 0; f < 22; f++) {
    assert.ok(Math.abs(paths[f] - expected.paths[f]) < 1e-12, `Path mismatch on feature ${f}`);
  }
}

const outDir = path.join(root, 'docs/model');
await mkdir(outDir, { recursive: true });
const outPath = path.join(outDir, 'safepay-rf-100.bin');
await writeFile(outPath, out);
const outHash = createHash('sha256').update(out).digest('hex');

console.log(JSON.stringify({
  output: outPath,
  bytes: out.byteLength,
  trees: TREES.length,
  totalNodes,
  sha256: outHash,
  sourceSha256: MODEL_HASH,
  parityChecks: testVectors.length
}, null, 2));
