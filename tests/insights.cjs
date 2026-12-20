// Exercise the public UI with fictional payments only. Run with Node 22, Playwright and CHROME_CHANNEL=chrome.
const {chromium}=require('playwright'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
async function check(browser,url,width){
 const p=await browser.newPage({viewport:{width,height:940},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>{console.log('Error',e.message);errors.push(e.message)});
 p.on('request',r=>{if(/vpn flag|2753.67|secretpayee/i.test(decodeURIComponent(r.url())+' '+(r.postData()||'')))errors.push('private content in request')});
 p.setDefaultTimeout(12000);
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width);
 const shot=async name=>{
  if(!process.env.SHOW_UI)return;
  const bytes=await p.screenshot({type:'jpeg',quality:65});
  for(const c of bytes.toString('base64').match(/.{1,4500}/g))console.log('UI_IMAGE '+name+width+' '+c);
 };
 await p.goto(url+'#model',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#status[data-state=ready]');
 const get=s=>p.innerText('#'+s),click=s=>p.click('#'+s);
 await p.waitForFunction(()=>!document.getElementById('lmState').textContent.includes('Checking'));
 console.log('PASS native availability',width,await get('lmState'));
 await click('benchmark');
 await p.waitForSelector('#reportFile:enabled');
 const download=p.waitForEvent('download');await click('reportFile');
 const report=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
 console.log('METRICS',width,JSON.stringify(report.speedReport).slice(0,205));
 assert.equal(report.selection.fn,4110);
 assert.equal(report.selection.fp,66);
 assert.equal(report.speedReport.sortedBatchMeansMs.length,25);
 assert(report.speedReport.medianMs<=report.speedReport.p95Ms);
 await fit();await shot('dash');
 await p.selectOption('#suite','sweep');
 assert.match(await get('resultsTable'),/100%/);
 await p.locator('#cutoff').press('Home');
 assert.match(await get('resultsTable'),/99.67%/);
 for(let i=0;i<20;i++){
  await p.selectOption('#probeField',String(i));
  assert.match(await get('probeResult'),/Difference/,'Input '+i+' '+await get('probeResult'));
 }
 await p.selectOption('#probeField','0');await p.fill('#probeValue','-2');
 assert.match(await get('probeResult'),/valid/);
 await p.fill('#probeValue','8000');assert.match(await get('probeResult'),/maximum/);
 await p.waitForFunction(async()=>!!(await (await caches.open('safepay-numeric-v1')).match('./model/safepay-rf-100.bin')));
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#status[data-state=ready]');
 assert.match(await get('engineNote'),/verified cache/);
 await p.evaluate(async()=>{await (await caches.open('safepay-numeric-v1')).put('./model/safepay-rf-100.bin',new Response(new Uint8Array(1158552)))});
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#status[data-state=ready]');
 assert.doesNotMatch(await get('engineNote'),/verified cache/);
 console.log('PASS metric controls, all parameters and corrupt cache recovery',width);
 await p.evaluate(()=>{Object.defineProperty(globalThis,'LanguageModel',{value:undefined,configurable:true});return detectNano()});
 await p.click('nav a[href="#review"]');await click('run');
 await p.waitForSelector('#localGuide');
 assert.match(await get('askNotice'),/unavailable/);
 for(const key of ['why','qr','location','check']){
  await p.click('[data-topic="'+key+'"]');assert((await get('guideAnswer')).length>20);
 }
 await fit();
 await p.evaluate(()=>{
   // Test double exercises the supported contract without downloading an LLM.
   Object.defineProperty(globalThis,'LanguageModel',{configurable:true,value:{
    availability:async()=> 'downloadable',
    create:async opts=>{
     window.called=(window.called||0)+1;
     opts.monitor({addEventListener:(_,fn)=>fn({loaded:.5})});
     return {destroy:()=>window.destroyed=true,prompt:async(text,{signal,responseConstraint})=>{
       window.promptSeen=text;
       if(!responseConstraint.enum.includes('f5'))throw Error('Missing schema');
       if(text.includes('stall'))return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('Aborted'))));
       return text.includes('bad answer')?'"approve"':'"f5"';
     }};
    }
   }});
   return detectNano();
 });
 await p.fill('#f0','2753.67');await click('run');
 const before=await get('readingoutput');
 assert.match(await get('askLocal'),/Download/);assert.equal(await p.evaluate(()=>window.called),undefined);
 await p.fill('#askInput','secretpayee@demo');await click('askLocal');
 assert.equal(await p.evaluate(()=>window.called),undefined);
 await p.fill('#askInput','How did the VPN flag affect this?');await click('askLocal');
 await p.waitForFunction(()=>document.querySelector('#askStatus').textContent.includes('selected'));
 assert.match(await get('guideAnswer'),/VPN/);
 assert.doesNotMatch(await p.evaluate(()=>window.promptSeen),/2753|secretpayee/);
 assert.equal(await p.evaluate(()=>window.destroyed),true);
 await p.locator('#localGuide').evaluate(n=>n.scrollIntoView({block:'center'}));await fit();await shot('assistant');
 await p.fill('#askInput','bad answer');await click('askLocal');assert.match(await get('askStatus'),/could not answer/);
 assert.equal(await get('readingoutput'),before);
 await p.fill('#askInput','stall');await click('askLocal');await click('askCancel');
 assert.match(await get('askStatus'),/cancelled/);
 await click('askLocal');await p.fill('#f0','20');assert.equal(await p.locator('#localGuide').count(),0);
 assert.deepEqual(errors,[]);await p.close();
 console.log('PASS local Q&A contract, privacy, fallback and cancellation',width);
}
(async()=>{
  const server=http.createServer((req,res)=>{
    const files={'/':['index.html','text/html; charset=utf-8'],'/vendor/jsqr-1.4.0.js':['vendor/jsqr-1.4.0.js','text/javascript'],'/model/safepay-rf-100.bin':['model/safepay-rf-100.bin','application/octet-stream']};
    for(const weight of [500,700])files['/vendor/devanagari-'+weight+'.woff2']=['vendor/devanagari-'+weight+'.woff2','font/woff2'];
    const file=files[req.url.split("?")[0]];
    if(!Array.isArray(file)){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':file[1]});
    fs.createReadStream(path.join(__dirname,'../docs/',file[0])).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
    browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});

 for(const w of [1440,390]) await check(browser,url,w);
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});