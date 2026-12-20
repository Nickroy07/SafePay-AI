// Browser permission and device simulation. All positions are fictional.
const {chromium}=require('playwright'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
async function check(browser,url,width){
 const point={latitude:18.521234,longitude:73.854321,accuracy:35};
 const far={...point,latitude:18.621234};
 const context=await browser.newContext({viewport:{width,height:940},geolocation:point,permissions:['geolocation'],reducedMotion:'reduce'});
 const page=await context.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/18\.521234|73\.854321|18\.621234/.test(r.url()+' '+(r.postData()||'')))errors.push('coordinates sent')});
 page.setDefaultTimeout(12000);
 const click=id=>page.click('#'+id),txt=id=>page.innerText('#'+id),val=id=>page.inputValue('#'+id),visible=id=>page.waitForSelector('#'+id);
 const nav=async h=>{await page.click('nav a[href="#'+h+'"]');await visible(h)};
 const status=async s=>page.waitForFunction(v=>document.querySelector('#geoState').textContent===v,s);
 const screen=async name=>{
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(!process.env.GEO_CAPTURE)return;
  const shot=await page.locator('#review').screenshot({type:'jpeg',quality:65});
  for(const c of shot.toString('base64').match(/.{1,4500}/g))console.log('UI_IMAGE '+name+width+' '+c)
 };
 await page.addInitScript(()=>{
   const real=navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
   window.requests=0;
   navigator.geolocation.getCurrentPosition=(ok,fail,options)=>{
    window.requests++;
    if(window.failGeo)return setTimeout(()=>fail({code:window.failGeo}),0);
    if(window.releaseLater){window.finishRequest=()=>ok({coords:{latitude:20,longitude:74,accuracy:15},timestamp:Date.now()});return}
    real(ok,fail,options)
   }
 });
 await page.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 // Explicitly exercise the manual controls. auto-score.cjs covers the default flow.
 await page.uncheck('#autoMode');
 await click('example');await page.selectOption('#intent','send');await page.fill('#expectedAmt','245');await click('toReview');
 await page.waitForSelector('#status[data-state=ready]',{timeout:40000});
 assert.equal(await page.evaluate(()=>requests),0);
 await click('geoUse');await visible('geoConfirm');assert(await page.isDisabled('#run'));assert.equal(await page.locator('#readingoutput').count(),0);
 assert.equal(await page.isChecked('#geoRemember'),false);await click('geoConfirm');await status('Automatic');
 assert.equal(await val('f6'),'normal');assert(await page.isHidden('#f6'));assert.equal(await val('f0'),'250.00');
 assert.equal(await page.evaluate(()=>localStorage.length),0);
 await click('run');await visible('readingoutput');assert.match(await txt('output'),/Inside your confirmed/);assert.match(await txt('output'),/QR amount differs/);
 await context.setGeolocation(far);
 await click('run');await visible('readingoutput');assert.equal(await val('f6'),'unusual');assert.match(await txt('output'),/Outside your confirmed/);
 assert.match(await txt('output'),/QR amount differs/);assert.doesNotMatch(await txt('output'),/manual selection|Low observed risk|does not read GPS/);
 assert.equal(await page.evaluate(()=>requests),3);
 assert.match(await txt('output'),/Outside your usual area/);
 await page.locator('#output details summary').last().click();
 const dlPromise=page.waitForEvent('download');
 await page.locator('#output .json').click();
 const dl=await dlPromise;
 const exported=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
 assert.deepEqual(exported.features.slice(-2),[0,1]);
 assert.doesNotMatch(JSON.stringify(exported),/latitude|longitude|18\.621234|73\.854321/);
 await page.locator('#output details summary').last().click();
 await screen('geo');
 console.log('PASS opt in, first-use confirmation, fresh location per review, QR warning, no overflow',width);
 const result=await txt('output');
 await click('tour');await visible('guide');await click('exit');await visible('review');
 assert.equal(await txt('output'),result);assert.equal(await val('f6'),'unusual');
 await nav('generator');await page.click('#genResult .quickChange');await nav('review');
 assert.equal(await txt('output'),result);
 await context.setGeolocation({...point,latitude:18.565});await click('run');await status('Uncertain');
 assert.equal(await val('f6'),'');assert.equal(await page.locator('#readingoutput').count(),0);
 await context.setGeolocation({...point,accuracy:8000});await click('run');await status('Uncertain');
 assert.match(await txt('geoMessage'),/imprecise/);assert.equal(await page.locator('#readingoutput').count(),0);
 for(const code of [1,2,3]){
  await page.evaluate(code=>window.failGeo=code,code);await click('run');await status('Not checked');
  assert.match(await txt('geoMessage'),[null,/denied/,/unavailable/,/timed out/][code]);
  assert.equal(await val('f6'),'');assert.equal(await page.locator('#readingoutput').count(),0);
 }
 await page.evaluate(()=>{window.failGeo=0;window.releaseLater=true});await click('geoUse');await status('Checking…');
 await nav('scan');await page.evaluate(()=>window.finishRequest());assert.equal(await val('f6'),'');
 await page.evaluate(()=>window.releaseLater=false);await context.setGeolocation(point);await nav('review');await status('Automatic');
 await click('geoClear');await status('Optional');assert(await page.isVisible('#f6'));
 console.log('PASS boundary, low accuracy, denied, unavailable, timeout, late callback, GAN and tour',width);
 await click('geoUse');await visible('geoConfirm');await page.check('#geoRemember');await click('geoConfirm');
 const saved=await page.evaluate(()=>JSON.stringify(localStorage));assert.doesNotMatch(saved,/18\.521234|73\.854321/);assert.match(saved,/18\.52/);
 await context.setGeolocation(far);
 await page.reload({waitUntil:'domcontentloaded'});await status('Automatic');
 await page.waitForSelector('#status[data-state=ready]');assert.equal(await val('f6'),'unusual');
 await click('run');await visible('readingoutput');assert.match(await txt('output'),/Outside your confirmed/);
 await nav('scan');await click('example');await nav('review');await status('Automatic');assert.equal(await val('f6'),'unusual');
 await click('geoOff');assert(await page.isVisible('#f6'));
 await page.reload({waitUntil:'domcontentloaded'});await status('Paused');assert.equal(await page.evaluate(()=>requests),0);
 await click('geoClear');assert.equal(await page.evaluate(()=>localStorage.length),0);
 await page.reload({waitUntil:'domcontentloaded'});await status('Optional');assert.equal(await page.evaluate(()=>requests),0);
 assert.deepEqual(errors,[]);
 console.log('PASS opt-in coarse persistence, new scan, pause on reload, forget, no coordinate requests',width);
 await context.close()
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