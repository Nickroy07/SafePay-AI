// Run from the repo root with Node 22. Only synthetic inputs and local files.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source = execFileSync(process.execPath, ['integrations/build-review.mjs']);
const {createReviewer} = await import('data:text/javascript;base64,' + source.toString('base64'));
const weights = readFileSync('docs/model/safepay-rf-100.bin');
const bytes = Uint8Array.from(weights).buffer;
const review = await createReviewer(bytes);
new Uint8Array(bytes).fill(0);

const html = readFileSync('docs/index.html', 'utf8');
const rows = JSON.parse(html.match(/const samples=(.*?);/)[1]);
const base = {uri:'upi://pay?pa=shop@demo&pn=Shop&am=315.75&cu=INR',
  expectedId:'shop@demo', bill:'315.75', intent:'send'};
const withContext = {...base, context:rows[0].slice(1)};

test('a QR alone never supplies account or behavior data', () => {
  const r = review({uri:base.uri});
  assert.equal(r.assessment, 'incomplete');
  assert.equal(r.model.state, 'missing-context');
  assert.equal(r.model.score, null);
  assert.ok(r.unchecked.includes('recipient-mismatch'));
  assert.ok(r.unchecked.includes('amount-mismatch'));
  assert.equal(r.recipientVerified, false);
});

test('one paise and recipient mismatch survive without model inputs', () => {
  const r = review({...base, bill:'315.74', expectedId:'wrong@demo'});
  assert.deepEqual(r.warnings, ['recipient-mismatch', 'amount-mismatch']);
  assert.equal(r.assessment, 'warning');
  assert.doesNotMatch(JSON.stringify(r), /@demo|315|upi:\/\//);
});

test('a low score cannot clear refund, PIN and urgency warnings', () => {
  const r = review({...withContext, uri:base.uri + '&tn=Urgent%20refund%20enter%20UPI%20PIN'});
  assert.equal(r.model.state, 'synthetic');
  assert.ok(r.model.score <= 0.5);
  assert.equal(r.assessment, 'warning');
  assert.deepEqual(r.warnings, ['refund-cue','pin-cue','urgency-cue']);
});

test('reject unsupported requests and invalid host fields', () => {
  for (const suffix of ['&pa=other@demo','&Cu=USD','&tn=%00']) {
    assert.equal(review({...withContext, uri:base.uri+suffix}).assessment, 'invalid');
  }
  assert.equal(review({...withContext, intent:'unknown'}).assessment, 'invalid');
  assert.equal(review(null).assessment, 'invalid');
});

test('invalid context, missing amounts and out-of-range amounts abstain', () => {
  assert.equal(review({...base, context:Array(19)}).model.state,'invalid-context');
  assert.equal(review({...withContext, uri:'upi://pay?pa=shop@demo'}).model.score, null);
  const r = review({...withContext, uri:base.uri.replace('315.75','50000'), bill:'50000'});
  assert.equal(r.model.score, null);
  assert.ok(r.warnings.includes('amount-outside-model-range'));
});

test('mutating the original buffer does not change verified inference', () => {
  // Use the flagged fixture's own amount, rounded to paise, rather than the shop amount.
  const bill = rows[2][0].toFixed(2);
  const r = review({...base, uri:base.uri.replace('315.75', bill), bill, context:rows[2].slice(1)});
  assert.equal(r.model.state, 'synthetic');
  assert.ok(r.model.score > 0.5);
  assert.equal(r.assessment, 'warning');
  assert.ok(r.contextWarnings.length);
  assert.equal(r.recipientVerified, false);
});

test('missing or damaged weights preserve QR warnings and never give a score', async () => {
  for (const model of [undefined, bytes]) {
    const degraded = await createReviewer(model);
    const r = degraded({...withContext, intent:'receive'});
    assert.equal(r.model.state, 'unavailable');
    assert.equal(r.model.score, null);
    assert.ok(r.warnings.includes('refund-cue'));
    assert.equal(degraded(withContext).assessment, 'incomplete');
  }
});
