// Node 22+. Build a DOM-free ES module from the exact checks shipped by SafePay.
// Run from the root: node integrations/build-review.mjs > review.mjs
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const html = await readFile(new URL('../docs/index.html', import.meta.url), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert(source, 'Missing application script');

// Keep the static site unchanged. Fail the build if a source boundary moves.
function section(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  assert(first >= 0 && first === source.lastIndexOf(start) && last > first, 'Check source markers: ' + start);
  return source.slice(first, last);
}
const shared = [
  section('const MODEL_VERSION=', 'const REF='),
  section('const RESULT_STATES=', 'const TREES='),
  section('const NUMERIC=', 'async function readForest('),
  section('const VPA=', 'let requestData='),
  section('function evaluateSafetyRules(', 'function renderRuleItems('),
  section('function locationWarning(', 'function locationCheck('),
  section('function inputWarnings(', 'function nextStep(')
].join('\n');
assert(!/\b(document|window|fetch|localStorage|navigator|caches)\s*(?:\.|\[|\()/.test(shared), 'Unexpected host dependency');

// Pure advisory API for an authorized host. No Paytm API or transaction controls.
async function createReviewer(modelBytes) {
  let predict;
  try {
    // Own the verified bytes so later changes to the caller's buffer cannot affect scoring.
    if (modelBytes instanceof ArrayBuffer) predict = await readNumericForest(modelBytes.slice(0));
  } catch {
    // An absent or unverified model must leave all independent warnings available.
  }
  return function review(input = {}) {
    const result = {
      assessment: 'incomplete', recipientVerified: false,
      warnings: [], unchecked: [], contextWarnings: [],
      model: {state: 'unavailable', score: null}
    };
    const {uri, intent = '', expectedId = '', bill = '', context} = input ?? {};
    const invalid = code => ({...result, assessment: 'invalid', warnings: [code]});
    if (!['', 'send', 'receive'].includes(intent) || typeof expectedId !== 'string' ||
        typeof bill !== 'string') return invalid('invalid-comparison');
    let qr;
    try { qr = parseRequest(uri); } catch { return invalid('invalid-link'); }
    const rules = evaluateSafetyRules({qr, intent, expected: expectedId.trim(), bill: bill.trim()});
    for (const rule of rules) {
      if (rule.status === 'unchecked' || rule.id === 'missing-details' && rule.status === 'triggered') {
        result.unchecked.push(rule.id);
      } else if (rule.status === 'triggered') result.warnings.push(rule.id);
    }
    if (qr.other) result.unchecked.push('extra-fields');
    const amount = qr.amount === null ? null : qr.amount / 100;
    if (amount > LIMITS[0][1]) {
      result.warnings.push('amount-outside-model-range');
      result.model.state = 'out-of-range';
    } else if (amount === null || context == null) {
      result.model.state = 'missing-context';
    } else if (!Array.isArray(context) || context.length !== 19) {
      result.model.state = 'invalid-context';
    } else {
      // Never infer the other 19 inputs from a QR or substitute a sample transaction.
      const row = [amount, ...context];
      let features;
      try { features = transform(row); } catch { result.model.state = 'invalid-context'; }
      if (features) {
        result.contextWarnings = inputWarnings(row);
        if (predict) {
          try {
            const {score, version} = predict(features);
            result.model = {state: 'synthetic', score, version};
            if (score > 0.5) result.warnings.push('elevated-model-score');
          } catch { result.model.state = 'unavailable'; }
        }
      }
    }
    if (result.warnings.length || result.contextWarnings.length) result.assessment = 'warning';
    else if (!result.unchecked.length && result.model.state === 'synthetic') result.assessment = 'review';
    return result;
  };
}

process.stdout.write(shared + '\nexport ' + createReviewer.toString() + '\n');
