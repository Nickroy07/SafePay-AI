// Use a fictional QR fixture and prevent all HTTP requests during the QR tests.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch(process.env.CHROME_CHANNEL
    ? { channel: process.env.CHROME_CHANNEL }
    : {});
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    await page.route(/^https?:/, route => route.abort());
    await page.goto(pathToFileURL(path.join(__dirname, '../docs/index.html')).href);
    let count = 0;
    function check(ok, name) {
      assert.ok(ok, name);
      console.log('ok', ++count, name);
    }
    const outcome = () => page.innerText('#outcome');
    const paste = async value => {
      await page.fill('#linkInput', value);
      await page.click('#pasteForm button');
    };

    await page.setInputFiles('#picture', path.join(__dirname, 'paper-shop.png'));
    await page.waitForSelector('#receipt');
    check((await page.innerText('#qrName')) === 'Paper Shop' &&
      (await page.innerText('#qrAmount')) === '₹315.75', 'decode image');
    await page.selectOption('#intent', 'send');
    await page.fill('#expectedID', 'example@demo');
    await page.fill('#expectedAmt', '250.00');
    check((await outcome()).includes('Amount mismatch.'), 'mismatched bill');
    await page.fill('#expectedAmt', '315.75');
    check((await outcome()).includes('Amount matches') &&
      (await outcome()).includes('UPI ID matches'), 'matching amount and ID');
    await page.fill('#expectedID', 'other@demo');
    check((await outcome()).includes('UPI ID mismatch.'), 'mismatched UPI ID');
    await page.selectOption('#intent', 'receive');
    check((await outcome()).includes('Stop.'), 'refund warning');
    await page.click('#resetQR');
    await page.click('#pasteBtn');
    await paste('upi://pay?pa=a@demo');
    check((await outcome()).includes('No amount'), 'absent amount');

    await page.click('#pasteBtn');
    for (const [value, name] of [
      ['https://example.org', 'non-UPI link'],
      ['upi://pay?pn=x', 'missing ID'],
      ['upi://pay?pa=a@demo&am=1&am=2', 'duplicate amount'],
      ['upi://pay?pa=a@demo&cu=USD', 'unsupported currency'],
      ['upi://pay?pa=a@demo&am=-1.00', 'negative amount'],
      ['upi://pay?pa=a@demo&pn=%E2%80%AE', 'direction override'],
    ]) {
      await paste(value);
      check(await page.isHidden('#receipt') &&
        (await page.innerText('#scanMessage')).trim().length > 0, name);
    }
    assert.equal(count, 12);
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });