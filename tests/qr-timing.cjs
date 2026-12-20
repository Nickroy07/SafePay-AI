// Time the deployed app with a fictional QR. Requires Playwright and Chrome.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const image = fs.readFileSync(path.join(__dirname, 'paper-shop.png'), 'base64');
const expectedHTML = fs.readFileSync(path.join(__dirname, '../docs/index.html'));
const site = 'https://nickroy07.github.io/SafePay-AI/#scan';
const profiles = {
  desktop: {viewport: {width: 1440, height: 940}},
  mobile: {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3}
};

async function measure(page) {
  return page.evaluate(async data => {
    const get = id => document.getElementById(id);
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const now = () => performance.now();
    async function until(stage, ready) {
      const start = now();
      while (!ready()) {
        if (now() - start > 15000) throw Error(stage + ' timed out: ' + get('status').textContent);
        await frame();
      }
    }

    const files = new DataTransfer();
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    files.items.add(new File([bytes], 'qr.png', {type: 'image/png'}));
    location.hash = 'scan';
    await until('Scan view', () => !get('scan').hidden);
    get('resetQR').click();
    await frame();
    if (!get('receipt').hidden) throw Error('Previous receipt still present');
    get('picture').files = files.files;

    const start = now();
    get('picture').dispatchEvent(new Event('change', {bubbles: true}));
    await until('QR decode', () => !get('receipt').hidden);
    for (const [id, value] of Object.entries({intent: 'send', expectedID: 'other@demo', expectedAmt: '245.00'})) {
      get(id).value = value;
      get(id).dispatchEvent(new Event('input', {bubbles: true}));
    }
    const decoded = now();
    get('toReview').click();
    await until('Model readiness', () =>
      !get('review').hidden && !get('run').disabled && get('status').dataset.state === 'ready');
    if (get('f0').value !== '315.75') throw Error('Incorrect QR amount in review');
    const previous = get('readingoutput');
    const ready = now();
    get('run').click();
    const done = now();
    // Two frame callbacks give Chrome a paint opportunity, not a hardware display timestamp.
    await frame();
    await frame();
    const painted = now();

    const score = get('readingoutput');
    const output = get('output').innerText;
    if (!score || score === previous || !score.getClientRects().length ||
        !/^Model score (0\.\d{4}|1\.0000)$/.test(score.innerText) || !get('localGuide')) {
      throw Error('Missing or stale review');
    }
    for (const warning of ['QR amount differs', 'QR recipient does not match']) {
      if (!output.includes(warning)) throw Error('Missing warning: ' + warning);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) throw Error('Horizontal overflow in review');
    return {qrRules: decoded - start, handoffAndModel: ready - decoded,
      reviewDOM: done - ready, frameWait: painted - done, total: painted - start};
  }, image);
}

function summarize(samples) {
  const times = samples.slice().sort((a, b) => a - b);
  const n = times.length;
  const median = (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2;
  return {min: times[0], median, p95: times[Math.ceil(.95 * n) - 1], max: times[n - 1]};
}

async function benchmark(browser, name, options) {
  const groups = {first: [], repeat: []};
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage(options);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      const response = await page.goto(site, {waitUntil: 'domcontentloaded'});
      assert(response.ok(), 'Pages returned HTTP ' + response.status());
      assert((await response.body()).equals(expectedHTML), 'Published HTML differs from this checkout');
      await page.waitForFunction(() => typeof window.jsQR === 'function');
      groups.first.push(await measure(page));
      for (let j = 0; j < 6; j++) groups.repeat.push(await measure(page));
      assert.deepEqual(errors, [], 'Uncaught browser errors: ' + errors.join(', '));
    } finally {
      await page.close();
    }
  }
  for (const [group, rows] of Object.entries(groups)) {
    for (const stage of Object.keys(rows[0])) {
      const stats = summarize(rows.map(row => row[stage]));
      console.log('METRICS', name, group, rows.length, stage, 'ms', JSON.stringify(stats));
      if (stage === 'total' && process.env.GITHUB_STEP_SUMMARY) {
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
          '| ' + [name, group, rows.length, stats.median.toFixed(1), stats.p95.toFixed(1)].join(' | ') + ' |\n');
      }
    }
  }
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    if (process.env.GITHUB_STEP_SUMMARY) {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
        '### QR upload to review in Chrome ' + browser.version(), '',
        'Mobile uses Chrome emulation. Timings exclude initial page load and user input time.',
        'First means one scan in each fresh browser context. With five samples, p95 is the maximum.', '',
        '| Layout | Scan | Samples | Median (ms) | p95 (ms) |', '| --- | --- | ---: | ---: | ---: |', ''
      ].join('\n'));
    }
    for (const [name, options] of Object.entries(profiles)) await benchmark(browser, name, options);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
