// Confirm the deployed scan actually produced a model result, not just a text label.
const {chromium}=require('playwright'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.goto('https://nickroy07.github.io/SafePay-AI/#scan',{waitUntil:'domcontentloaded'});
  await p.setInputFiles('#picture',path.join(__dirname,'paper-shop.png'));
  await p.waitForSelector('#instantReview[data-state=complete]');
  console.log('SCAN',await p.evaluate(()=>({checked:document.querySelector('#autoMode').checked,modelStarted:started,ready,score:lastAI?.res?.score??null,result:document.querySelector('#instantReview').innerText})));
  await p.click('nav a[href="#review"]');
  await p.waitForSelector('#status[data-state=ready]');
  console.log('REVIEW',await p.innerText('#output'));
  require('node:assert/strict').equal(await p.locator('#readingoutput').count(),1,'Expected numeric result without manual submission');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
