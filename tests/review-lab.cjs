async function capture(page,width,name){
 if(![1440,390].includes(width))return;
 const shot=await page.screenshot({type:'jpeg',quality:68,fullPage:true,animations:"disabled"});
 // These pages only contain our fictional sample. Use chunks for portable CI snapshots.
 const data=shot.toString('base64');
 for(let i=0;i<data.length;i+=5000) console.log('UI_IMAGE '+name+width+' '+data.slice(i,i+5000));
}
// Usage: node tests/review-lab.cjs [optional SafePay URL]
// Requires Playwright with Chromium. No restricted API or bank details are used.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

async function check(browser, base, width) {
  const page = await browser.newPage({ viewport: { width, height: 920 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const text = id => page.locator(id).innerText();
  const fit = async () => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, 'Horizontal overflow ' + overflow + ' at ' + width);
  };
  await page.goto(base + '#review', {waitUntil:'domcontentloaded'});
  await page.locator('#status[data-state="ready"]').waitFor({ timeout: 45000 });
  await fit();
  for (const [i, expected] of ['0.0000','0.2593','1.0000'].entries()) {
    await page.locator('#samples button').nth(i).click();
    await page.click('#run');
    assert.ok((await text('#readingoutput')).includes(expected));
    assert.match(await text('#output'), /What to do next/);
    assert.match(await text('#output'), /What influenced/);
    assert.equal(await page.locator('#output .drivers .driver').count(), 3);
    if (i === 1) assert.match(await text('#output'), /blacklisted/);
  }
  await page.fill('#f0', '9000');
  await page.click('#run');
  assert.match(await text('#output'), /training range/);
  await page.fill('#f0', '');
  await page.click('#run');
  assert.match(await text('#output'), /Insufficient information/);
  await page.locator('#samples button').nth(1).click();
  await page.click('#run');
  await capture(page,width,'review');
  const savedReview = await text('#output');
  await page.click('nav a[href="#generator"]');
  await page.locator('#labEditor').waitFor();
  
  const original = await page.inputValue('#features');
  const originalRow = JSON.parse(original);
  assert.equal(originalRow.length, 22);
  await fit();
  await page.click('#scoreGen');
  assert.match(await text('#genResult'), /Baseline recorded/);
  await page.click('#genResult .quickChange');
  const once = JSON.parse(await page.inputValue('#features'));
  assert.equal(once.filter((n,i)=>n!==originalRow[i]).length,1);
  assert.match(await text('#genResult'), /changed from/);
  await capture(page,width,'compare');
  await page.click('#restoreGen');
  for (const group of await page.locator('#labTabs button').all()) {
    await group.click();
    for(const input of await page.locator('#labInputs input:visible').all()) await input.fill('0.25');
  }
  assert.deepEqual(JSON.parse(await page.inputValue('#features')), Array(22).fill(.25));
  await page.click('#scoreGen');
  assert.match(await text('#genResult'), /22 of 22 inputs changed/);
  
  assert.match(await text('#genResult'), /How is this different/);
  await fit();
  await page.click('#labTabs button:first-child');
  await page.fill('#v0','-1');
  assert.equal(await page.isDisabled('#scoreGen'),true);
  assert.equal(await page.locator('#readinggenResult').count(),0);
  await page.click('#restoreGen');
  assert.equal(await page.inputValue('#features'),original);
  await page.click('#rawLab summary');
  await page.fill('#features','[1,2]');
  assert.equal(await page.isDisabled('#scoreGen'),true);
  await page.fill('#features',JSON.stringify(Array(22).fill(0)));
  await page.click('#scoreGen');
  assert.ok(await page.isVisible('#readinggenResult'));
  await page.click('#draw');
  await page.waitForFunction(old => JSON.parse(document.querySelector('#features').value).some(v=>v!==0) && document.querySelector('#features').value!==old, original);
  await page.click('nav a[href="#review"]');
  await page.locator('#review').waitFor();
  assert.equal(await text('#output'),savedReview);
  await page.click('nav a[href="#history"]');
  await page.click('[data-filter="gan"]');
  await page.locator('#log [data-open]').first().click();
  await page.locator('#genResult').waitFor();
  assert.deepEqual(JSON.parse(await page.inputValue('#features')),Array(22).fill(0));
  await page.click('nav a[href="#review"]');
  await page.locator('#review').waitFor();
  await page.click('#tour');
  await page.locator('#guide').waitFor();
  await page.click('#exit');
  await page.locator('#review').waitFor();
  assert.equal(await text('#output'), savedReview);
  await page.click('#form .toolbox summary');
  await page.click('#simFail');
  assert.equal(await page.isDisabled('#run'),true);
  assert.equal(await page.isDisabled('#scoreGen'),true);
  await page.click('#retry');
  await page.locator('#status[data-state="ready"]').waitFor({timeout:45000});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS review and lab at ' + width + 'px');
}

(async()=>{
  const server=http.createServer((req,res)=>{
    const files={'/':['index.html','text/html; charset=utf-8'],'/vendor/jsqr-1.4.0.js':['vendor/jsqr-1.4.0.js','text/javascript'],'/model/safepay-rf-100.bin':['model/safepay-rf-100.bin','application/octet-stream']};
    const file=files[req.url];
    if(!Array.isArray(file)){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':file[1]});
    fs.createReadStream(path.join(__dirname,'../docs/',file[0])).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
    browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
    for(const width of [1440, 1024, 390, 360])await check(browser,url,width);
  }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
