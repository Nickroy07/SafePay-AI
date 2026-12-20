// Exercise the public UI with fictional payments only. Run with Node 22, Playwright and CHROME_CHANNEL=chrome.
const {chromium}=require('playwright'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
async function check(browser,url,width){
 const p=await browser.newPage({viewport:{width,height:940},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/paper%20shop|secretpayee|sample\.shop|private-note/i.test(r.url()+' '+(r.postData()||'')))errors.push('Payment data in request')});
 p.setDefaultTimeout(10000);
 const value=s=>p.inputValue(s),text=s=>p.innerText(s),click=s=>p.click(s),select=(s,v)=>p.selectOption(s,v);
 const nav=async h=>{await click('nav a[href="#'+h+'"]');await p.waitForSelector('#'+h)};
 const paste=async link=>{await click('#pasteBtn');await p.fill('#linkInput',link);await click('#pasteForm button')};
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width);
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 // Explicitly exercise the manual controls. auto-score.cjs covers the default flow.
 await p.uncheck('#autoMode');
 await p.setInputFiles('#picture',path.join(__dirname,'paper-shop.png'));
 await p.waitForSelector('#receipt');
 await select('#intent','send');await p.fill('#expectedID','other@demo');await p.fill('#expectedAmt','245.00');
 await click('#toReview');await p.waitForSelector('#status[data-state=ready]',{timeout:30000});
 assert.equal(await value('#f0'),'315.75');assert.equal(await value('#f2'),'recently_registered');assert(await p.locator('#f0').evaluate(el=>el.readOnly));
 assert.match(await text('#qrContext'),/Paper Shop/);assert.match(await text('#qrContext'),/245\.00/);
 assert.equal(await p.locator('#readingoutput').count(),0);
 await select('#f6','unusual');await click('#run');
 const review=await text('#output');assert.match(review,/Unusual location/);assert.match(review,/QR recipient/);assert.match(review,/QR amount differs/);assert.doesNotMatch(review,/Low observed risk/);
 await fit();
 if(process.env.CAPTURE_QR){const snap=await p.locator('#review').screenshot({type:'jpeg',quality:60});
 for(const part of snap.toString('base64').match(/.{1,4500}/g))console.log('UI_IMAGE qr'+width+' '+part);}
 await nav('generator');await click('#genResult .quickChange');await nav('review');assert.equal(await text('#output'),review);
 await click('#tour');await p.waitForSelector('#guide');await click('#exit');await p.waitForSelector('#review');
 assert.equal(await text('#output'),review);assert.equal(await value('#f0'),'315.75');
 await nav('scan');await p.fill('#expectedAmt','315.75');await p.fill('#expectedID','example@demo');await nav('review');
 assert.equal(await p.locator('#readingoutput').count(),0);assert.equal(await value('#f6'),'unusual');await click('#run');
 assert.doesNotMatch(await text('#output'),/QR amount differs|QR recipient does not/);
 await nav('scan');await click('#resetQR');await nav('review');assert(await p.isHidden('#qrContext'));assert.doesNotMatch(await text('#review'),/Paper Shop/);
 console.log('PASS real QR image, paise, mismatches, clearing, tour and GAN isolation',width);
 await nav('scan');await paste('upi://pay?pa=secretpayee@demo&pn=Shop&am=0.00&tn=private-note');
 await nav('review');assert.equal(await value('#f0'),'');await click('#run');assert.match(await text('#output'),/Insufficient/);
 await nav('scan');await p.fill('#expectedAmt','100.05');await nav('review');assert.equal(await value('#f0'),'100.05');assert.match(await text('#qrContext'),/Bill/);
 await p.fill('#f0','100.055');await click('#run');assert.match(await text('#output'),/Insufficient/);
 await p.fill('#f0','101.00');await click('#run');assert.match(await text('#output'),/differs from the bill/);
 await nav('scan');await paste('upi://pay?pa=second@demo&pn=Other&am=100.00');await select('#intent','receive');await click('#toReview');
 assert.equal(await value('#f0'),'100.00');await click('#run');assert.match(await text('#output'),/Stop and verify/);
 await nav('scan');await paste('upi://pay?pa=next@demo&pn=Other&am=50000.90');await nav('review');assert.equal(await value('#f0'),'50000.90');await click('#run');assert.match(await text('#output'),/training range/);
 await nav('scan');await paste('upi://pay?pa=next@demo&am=1000001');await nav('review');await click('#run');assert.match(await text('#output'),/Insufficient/);
 await nav('scan');await paste('upi://pay?pa=b@demo&am=2&am=4');await nav('review');assert(await p.isHidden('#qrContext'));
 console.log('PASS static QR, manual bill, refund, invalid and out-of-range amounts',width);
 for(const [i,score] of ['0.0000','0.2593','1.0000'].entries()){
  await p.locator('#samples button').nth(i).click();await click('#run');assert.match(await text('#readingoutput'),new RegExp(score));
  await select('#f6','normal');await click('#run');const normal=await text('#readingoutput');
  for(const loc of ['unusual','high-risk']){
   await select('#f6',loc);await click('#run');
   const result=await text('#output');
   assert.match(result,loc==='unusual'?/Unusual location/:/High-risk location/);
   assert.doesNotMatch(result,/Low observed risk/);
   const pair=await p.locator('.locationCheck b').allTextContents();
   assert.deepEqual(pair,[normal.split(' ').pop(),(await text('#readingoutput')).split(' ').pop()]);
   console.log('PASS location',width,i,loc,pair.join(' → '));
  }
 }
 await click('#resetForm');await click('#more summary');await select('#f13','1');await click('#run');assert.match(await text('#output'),/inconsistent location/i);
 await nav('scan');await click('#example');await nav('review');assert.equal(await value('#f0'),'250.00');
 await click('#resetForm');assert.equal(await value('#f0'),'250.00');await click('#switchExample');assert(await p.isVisible('#samples'));
 await click('[data-use-scan]');assert.equal(await value('#f0'),'250.00');assert(await p.isHidden('#samples'));
 await click('#run');
 await nav('scan');await paste('upi://pay?pa=other@demo&pn=Different&am=44.04');
 await nav('history');await click('[data-filter="review"]');await p.locator('#log [data-open]').first().click();
 await p.waitForSelector('#review');
 assert.equal(await value('#f0'),'250.00');assert.match(await text('#scenario'),/earlier QR/);
 assert.doesNotMatch(await text('#qrContext'),/Different/);await click('[data-use-scan]');
 assert.equal(await value('#f0'),'44.04');assert.match(await text('#qrContext'),/Different/);
 await nav('scan');await click('#resetQR');await paste('upi://pay?pa=example@demo&pn=%3Cb%3EPaper%3C%2Fb%3E&am=1.00&tn=Enter%20UPI%20PIN');
 await click('#toReview');await click('#run');assert.match(await text('#output'),/Stop and verify/);
 assert.equal(await p.locator('#qrContext b').count(),0);assert.match(await text('#qrContext'),/<b>Paper/);
 await nav('scan');await click('#resetQR');
 // Exercise getUserMedia and the video decoder with an actual QR streamed from a canvas.
 const png=fs.readFileSync(path.join(__dirname,'paper-shop.png')).toString('base64');
 await p.evaluate(async data=>{
  const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   const draw=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,640,640);ctx.drawImage(img,64,64,512,512)};
   draw();const stream=canvas.captureStream(15);window.testStream=stream;
   const timer=setInterval(()=>stream.active?draw():clearInterval(timer),65);
   return stream
  }})
 },png);
 await click('#camera');await p.waitForSelector('#receipt');
 assert(await p.evaluate(()=>!window.testStream.active));
 await nav('review');assert.equal(await value('#f0'),'315.75');
 await select('#f6','unusual');await click('#run');await p.waitForSelector('.locationCheck');
 await click('#form .toolbox summary');await click('#simFail');assert.equal(await p.locator('#readingoutput').count(),0);
 assert.match(await text('#qrContext'),/Paper Shop/);await click('#retry');
 await p.waitForSelector('#status[data-state=ready]');assert.equal(await value('#f0'),'315.75');await click('#run');
 assert.match(await text('#output'),/Unusual location/);
 console.log('PASS history isolation, escaped QR text, streamed QR frame and model retry',width);
 assert.deepEqual(errors,[]);await p.close();console.log('PASS QR and location end-to-end',width);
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