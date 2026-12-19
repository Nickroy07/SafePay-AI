// Comprehensive SafePay AI regression test suite (Node 22+).
// Run from repo root: node tests/regression.mjs [optional-path-to-upstream-pkl]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../docs/index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.equal(scripts.length, 2, 'Expected 2 inline scripts (app + motion)');
scripts.forEach((s, idx) => { new Function(s); console.log('PASS syntax script', idx + 1); });

const engine = scripts[0].split('const $=')[0];
const {
  readForest, readNumericForest, transform, validate,
  MODEL_VERSION, MODEL_HASH, NUMERIC_MODEL_HASH, NUMERIC_MODEL_BYTES,
  LIMITS, NUMERIC, FIELD_LABELS, RESULT_STATES, TREES
} = new Function(engine + ';return {readForest,readNumericForest,transform,validate,MODEL_VERSION,MODEL_HASH,NUMERIC_MODEL_HASH,NUMERIC_MODEL_BYTES,LIMITS,NUMERIC,FIELD_LABELS,RESULT_STATES,TREES}')();

const rows = JSON.parse(html.match(/const samples=(.*?);/)[1]);
const qrSrc = scripts[0].match(/const VPA=[\s\S]*?return rules;\r?\n\}/)[0];
const { parseRequest, evaluateSafetyRules, paise } = new Function(qrSrc + ';return {parseRequest,evaluateSafetyRules,paise}')();

// 1. Regression check: NO silent clamping of QR amount into AI Review
assert.ok(!html.includes('Math.min(LIMITS[0][1],Math.max(LIMITS[0][0]'), 'Silent amount clamping must not exist');
assert.ok(!html.includes('min="0.005817411525216162"'), 'Raw float min attribute must not leak into HTML input');
assert.ok(!html.includes('max="4747.858107420586"'), 'Raw float max attribute must not leak into HTML input');
console.log('PASS no silent clamping & no raw float HTML attributes');

// 2. Amount validation regression tests (zero raw 16-decimal floats in errors)
const base = rows[0];
const withAmt = a => [a, ...base.slice(1)];
for (const okAmt of [0.01, 1, 36.91, 250.00, 315.75, 1221.16, 4500, LIMITS[0][0], LIMITS[0][1], 5000, 10000, 50000, 100000, 1000000]) {
  const scaled = transform(withAmt(okAmt));
  assert.equal(scaled.length, 22);
  assert.ok(scaled[0] >= 0 && scaled[0] <= 1, `scaled amount out of [0,1] for ${okAmt}`);
  if (okAmt > LIMITS[0][1]) assert.equal(scaled[0], 1, `high-value amount ${okAmt} should map to upper training boundary 1.0`);
}
for (const [badAmt, re] of [
  [0, /positive/i],
  [-10, /positive/i],
  [-0.01, /positive/i],
  [0.001, /at least/i],
  [1000001, /exceeds.*limit/i],
  [1e9, /exceeds.*limit/i],
  [NaN, /valid number/i],
  [Infinity, /valid number/i],
  ['', /valid number/i],
  [null, /valid number/i],
]) {
  assert.throws(() => transform(withAmt(badAmt)), err => {
    assert.match(err.message, re, `Unexpected message for amount=${badAmt}: ${err.message}`);
    assert.ok(!/\d+\.\d{5,}/.test(err.message), `Raw float leaked in error: ${err.message}`);
    assert.equal(err.field, 0, `Expected err.field=0 for amount=${badAmt}`);
    return true;
  }, `Amount ${badAmt} should fail validation`);
}
console.log('PASS amount validation (normal/low/decimal/zero/negative/OOD/NaN/no-raw-floats)');

// 3. Audit all 20 raw -> 22 scaled features independently
assert.equal(NUMERIC.length, 18);
assert.equal(FIELD_LABELS.length, 20);
for (let i = 0; i < 20; i++) {
  const copy = [...base];
  if (i === 2 || i === 6) {
    for (const validCat of LIMITS[i]) {
      copy[i] = validCat;
      const x = transform(copy);
      assert.equal(x.length, 22);
      if (i === 2) {
        assert.equal(x[18], +(validCat === 'suspicious'));
        assert.equal(x[19], +(validCat === 'verified'));
      } else {
        assert.equal(x[20], +(validCat === 'normal'));
        assert.equal(x[21], +(validCat === 'unusual'));
      }
    }
    copy[i] = 'invalid_cat';
    assert.throws(() => transform(copy), err => err.field === i);
  } else {
    const [lo, hi] = LIMITS[i];
    copy[i] = lo; assert.equal(transform(copy).length, 22);
    copy[i] = hi; assert.equal(transform(copy).length, 22);
    copy[i] = i === 0 ? 1000001 : hi + 1;
    assert.throws(() => transform(copy), err => {
      assert.equal(err.field, i);
      assert.ok(!/\d+\.\d{5,}/.test(err.message), `Raw float leaked for field ${i}: ${err.message}`);
      return true;
    });
    if (hi === 1 || i === 1 || i === 16) {
      copy[i] = 0.5;
      assert.throws(() => transform(copy), /whole number/);
    }
  }
}
console.log('PASS all 20 raw inputs -> 22 scaled features + categorical encoding');

// 4. Model integrity, genuine inference, determinism & tamper rejection
const numBuf = await readFile(new URL('../docs/model/safepay-rf-100.bin', import.meta.url));
assert.equal(numBuf.byteLength, NUMERIC_MODEL_BYTES);
assert.equal(createHash('sha256').update(numBuf).digest('hex'), NUMERIC_MODEL_HASH);
const numAb = numBuf.buffer.slice(numBuf.byteOffset, numBuf.byteOffset + numBuf.byteLength);
const numRf = await readNumericForest(numAb);

assert.equal(RESULT_STATES.low, 'Low observed risk');
assert.equal(RESULT_STATES.elevated, 'Elevated risk signals');
assert.equal(RESULT_STATES.insufficient, 'Insufficient information');
assert.equal(RESULT_STATES.unavailable, 'AI unavailable');
assert.equal(TREES.length, 100);

const expected = [0, 0.2592622950819672, 1];
for (let i = 0; i < rows.length; i++) {
  const x = transform(rows[i]);
  const r1 = numRf(x), r2 = numRf(x);
  assert.equal(r1.score, r2.score, 'Repeated identical input must be deterministic');
  assert.deepEqual(r1.scores, r2.scores);
  assert.ok(Math.abs(r1.score - expected[i]) < 1e-10);
  assert.equal(r1.version, MODEL_VERSION);
  assert.equal(r1.state, expected[i] > 0.5 ? RESULT_STATES.elevated : RESULT_STATES.low);
}

// Optional upstream parity check when path provided
if (process.argv[2]) {
  const raw = await readFile(process.argv[2]);
  const rawAb = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const upRf = await readForest(rawAb);
  for (const row of rows) {
    const x = transform(row);
    assert.equal(numRf(x).score, upRf(x).score);
  }
  const badUp = new Uint8Array(rawAb.slice(0)); badUp[10] ^= 1;
  await assert.rejects(readForest(badUp.buffer), /integrity/);
  console.log('PASS upstream .pkl bit-exact parity & tamper rejection');
}

const badNum = new Uint8Array(numAb.slice(0)); badNum[50] ^= 1;
await assert.rejects(readNumericForest(badNum.buffer), /integrity/);
await assert.rejects(readNumericForest(new ArrayBuffer(123)), /size/);
console.log('PASS numeric model SHA-256 verification, determinism & tamper rejection');

// 5. QR parsing & Rule engine independent tests
const realPaytm = parseRequest('upi://pay?pa=paytmqr281005050101@paytm&pn=CHAI%20POINT&mc=5411&mode=02&cu=inr&am=0.00');
assert.equal(realPaytm.amount, null);
const plusVpa = parseRequest('upi://pay?pa=merchant+1@okicici&pn=Demo&am=&cu=INR');
assert.equal(plusVpa.addr, 'merchant+1@okicici');
assert.equal(paise('315.75'), 31575);
for (const bad of [
  'https://example.org',
  'upi://pay?pn=NoID',
  'upi://pay?pa=a@demo&am=1&am=2',
  'upi://pay?pa=a@demo&cu=USD',
  'upi://pay?pa=a@demo&am=-1.00',
  'upi://pay?pa=a@demo&pn=%E2%80%AE',
]) assert.throws(() => parseRequest(bad));

const normalQR = parseRequest('upi://pay?pa=shop@demo&pn=Paper%20Shop&am=250.00&cu=INR');
const rNormal = evaluateSafetyRules({ qr: normalQR, intent: 'send', expected: 'shop@demo', bill: '250.00' });
assert.ok(rNormal.every(r => r.status === 'clear'), 'Normal matching QR should clear all rules');

const rMismatch = evaluateSafetyRules({ qr: normalQR, intent: 'send', expected: 'other@demo', bill: '200.00' });
assert.equal(rMismatch.find(r => r.id === 'recipient-mismatch').status, 'triggered');
assert.equal(rMismatch.find(r => r.id === 'amount-mismatch').status, 'triggered');

const scamQR = parseRequest('upi://pay?pa=fake@demo&pn=Urgent%20KYC%20Refund&tn=Enter%20UPI%20PIN%20immediately&am=500.00&cu=INR');
const rScam = evaluateSafetyRules({ qr: scamQR, intent: 'receive', expected: 'legit@demo', bill: '500.00' });
for (const id of ['recipient-mismatch', 'refund-cue', 'pin-cue', 'urgency-cue']) {
  assert.equal(rScam.find(r => r.id === id).status, 'triggered', `Expected ${id} triggered`);
}
const rInvalid = evaluateSafetyRules({ parseError: 'Non-UPI link' });
assert.equal(rInvalid[0].id, 'invalid-link');
assert.equal(rInvalid[0].status, 'triggered');
console.log('PASS QR parser & all transparent safety rules (normal/mismatch/refund/PIN/urgency/invalid)');

// 6. GAN generator integrity (isolated from live classifier)
const genB64 = html.match(/const GENERATOR='([^']+)'/)[1];
const genBytes = Buffer.from(genB64, 'base64');
assert.equal(createHash('sha256').update(genBytes).digest('hex'), '787d64961fa6f54c42ed9a6f7662e1befb9903969995bc3915148b1671a421f7');
const genSrc = scripts[0].match(/function generate\(weights\)\{[\s\S]*?\r?\n\}/)[0];
const generate = new Function(genSrc + ';return generate')();
const wF32 = new Float32Array(genBytes.buffer, genBytes.byteOffset, genBytes.byteLength / 4);
const g1 = generate(wF32), g2 = generate(wF32);
validate(g1); validate(g2);
assert.notDeepEqual(g1, g2, 'Repeated GAN generation should produce distinct vectors');
console.log('PASS GAN generator hash, 22-feature schema, [0,1] bounds & non-duplicate variance');

console.log('\nALL REGRESSION TESTS PASSED (' + MODEL_VERSION + ')');
