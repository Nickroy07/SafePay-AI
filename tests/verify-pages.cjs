// Read-only post-deployment smoke test. Run from the project root.
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const base = 'https://nickroy07.github.io/SafePay-AI/';
const version = '?build=' + process.env.GITHUB_SHA.slice(0,10);
async function main() {
  const expected = readFileSync('docs/index.html','utf8');
  let live = false;
  for(let i=0;i<15;i++) {
    const response=await fetch(base + version + '&check=' + i);
    const html = await response.text();
    if(response.ok && html.trim() === expected.trim()) {
      live = true;
      console.log('PASS live HTML matches tested source');
      break;
    }
    console.log('Waiting for Pages to publish current source, status ' + response.status);
    await new Promise(resolve=>setTimeout(resolve,8000));
  }
  assert.ok(live,'Pages did not return the current source');
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+version+'#review',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#status[data-state=ready]',{timeout:45000});
    await page.locator('#samples button').nth(1).click();
    await page.click('#run');
    assert.match(await page.innerText('#output'), /blacklisted/);
    assert.match(await page.innerText('#readingoutput'), /0.2593/);
    console.log('PASS live model verified and blacklist explanation visible');
    await page.click('nav a[href="#generator"]');
    await page.click('#genResult .quickChange');
    assert.match(await page.innerText('#genResult'), /changed from/);
    assert.equal(JSON.parse(await page.inputValue('#features')).length,22);
    console.log('PASS live GAN original and edited comparison');
    await page.click('nav a[href="#scan"]');
    await page.click('#example');
    await page.selectOption('#intent','send');
    await page.fill('#expectedAmt','245');
    assert.match(await page.innerText('#outcome'), /mismatch/i);
    console.log('PASS live QR example detects amount mismatch');
    await page.click('nav a[href="#review"]');
    await page.waitForSelector('#review');
    assert.equal(await page.inputValue('#f0'),'250.00');
    await page.selectOption('#f6','unusual');
    await page.click('#run');
    assert.match(await page.innerText('#output'),/QR amount differs/);
    assert.match(await page.innerText('#output'),/Unusual location/);
    const beforeTour=await page.innerText('#output');
    await page.click('#tour');
    await page.locator('#guide').waitFor();
    await page.locator('#readinggenResult').waitFor({timeout:42000});
    await page.locator('#genResult').getByText(/changed from/).waitFor({timeout:10000});
    await page.locator('#guide').waitFor({state:'hidden',timeout:11000});
    await page.locator('#review').waitFor();
    assert.equal(await page.innerText('#output'),beforeTour);
    assert.equal(await page.inputValue('#f0'),'250.00');
    assert.deepEqual(errors,[]);
    console.log('PASS full live 45-second walkthrough restores the previous review');
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1});
