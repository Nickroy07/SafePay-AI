// Require real, visible 100-tree results for the active scan, without submitting a form.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');

async function check(browser,url,width){
 const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 p.setDefaultTimeout(15000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/privatepayee|315\.75|example@demo|private-note/i.test(decodeURIComponent(r.url())+' '+(r.postData()||'')))errors.push('Payment data in request')});
 const click=s=>p.click(s),text=s=>p.innerText(s),nav=async id=>{
  await click('nav a[href="#'+id+'"]');await p.waitForSelector('#'+id);
 };
 const upload=()=>p.setInputFiles('#picture',path.join(__dirname,'paper-shop.png'));
 const paste=async uri=>{
  await click('#pasteBtn');
  await p.locator('#linkInput').evaluate((el,v)=>{
   el.value=v;el.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}));
  },uri);
 };
 const score=async amount=>{
  await p.waitForSelector('#autoScore[data-state="complete"]');
  await p.waitForSelector('#scan #readingoutput');
  const state=await p.evaluate(()=>{
   const a=lastAI;
   return [a.row[0],a.res.trees,a.qr.serial===scanSerial&&a.qr.version===scanVersion,
    a.res.score===predict(transform(a.row)).score,a.res.score.toFixed(4),
    historyRows.filter(h=>h.automatic&&h.qr?.serial===scanSerial).length,
    document.documentElement.scrollWidth<=innerWidth+1,window.submits];
  });
  assert.deepEqual(state,[amount,100,true,true,state[4],1,true,0]);
  assert((await text('#autoScore')).includes(state[4]));
  assert((await text('#readingoutput')).includes(state[4]));
  assert(await p.isHidden('#run'));
 };
 await p.addInitScript(()=>{
  window.submits=0;
  document.addEventListener('submit',e=>{if(e.target.id==='form')window.submits++},true);
  document.addEventListener('click',e=>{if(e.target.closest('#run,#toReview'))window.submits++},true);
 });
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 assert(await p.isChecked('#autoMode'));
 await upload();await score(315.75);
 assert(await p.evaluate(()=>{const b=document.querySelector('#autoScore').getBoundingClientRect();return b.top>=0&&b.bottom<innerHeight}));
 if(process.env.SHOW_SCORE==='1'&&width===390){
  const shot=await p.screenshot({type:'jpeg',quality:75});
  for(const c of shot.toString('base64').match(/.{1,4000}/g))console.log('REVIEW_IMAGE '+c);
 }
 await p.fill('#expectedAmt','315.74');await score(315.75);
 assert.match(await text('#output'),/QR amount differs/);
 await p.fill('#expectedAmt','315.75');await score(315.75);
 assert.doesNotMatch(await text('#output'),/QR amount differs/);
 await nav('review');await p.waitForSelector('#review #readingoutput');
 await p.selectOption('#f6','unusual');assert.match(await text('#output'),/Unusual location/);
 await nav('scan');await score(315.75);
 console.log('PASS upload, visible numeric result, edits, tab handoff and history',width);
 await click('#resetQR');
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

 await score(315.75);
 await paste('upi://pay?pa=privatepayee@demo&pn=Shop&tn=enter%20upi%20pin');
 assert.equal(await p.getAttribute('#autoScore','data-state'),'amount');
 assert.equal(await p.locator('#scan #readingoutput').count(),0);
 await p.waitForSelector('#quickBill #expectedAmt');
 await p.fill('#expectedAmt','44.05');await score(44.05);
 assert.match(await text('#output'),/Stop and verify/);
 await p.fill('#expectedAmt','44.055');
 assert.equal(await p.locator('#scan #readingoutput').count(),0);
 await p.fill('#expectedAmt','99.90');await score(99.9);
 await p.uncheck('#autoMode');assert(await p.isHidden('#scanReport'));
 await p.check('#autoMode');await score(99.9);
 await click('#example');await score(250);
 assert.doesNotMatch(await text('#output'),/Stop and verify/);
 console.log('PASS camera, open-amount QR, invalid decimals, warnings, mode switch and new scans',width);
 assert.deepEqual(errors,[]);
 await p.close();
}

async function race(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844}});
 let release;
 const hold=new Promise(r=>release=r);
 await p.route('**/model/safepay-rf-100.bin',async route=>{await hold;await route.continue()});
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 await p.click('#example');
 await p.waitForSelector('#autoScore[data-state=loading]');
 await p.setInputFiles('#picture',path.join(__dirname,'paper-shop.png'));
 await p.waitForFunction(()=>document.querySelector('#qrName').textContent==='Paper Shop');
 release();
 await p.waitForSelector('#scan #readingoutput');
 assert.deepEqual(await p.evaluate(()=>historyRows.filter(x=>x.automatic).map(x=>x.row[0])),[315.75]);
 await p.goto(url+(url.includes('?')?'&':'?')+'model=unavailable#scan',{waitUntil:'domcontentloaded'});
 await p.click('#example');await p.waitForSelector('#autoScore[data-state=unavailable]');
 await p.fill('#expectedAmt','245');
 assert.match(await p.innerText('#instantTitle'),/Amount does not match/);
 assert.equal(await p.locator('#scan #readingoutput').count(),0);
 console.log('PASS slow model sees only latest scan and missing model retains QR warnings');
 await p.close();
}

(async()=>{
 const server=http.createServer((req,res)=>{
  const files={'/':['index.html','text/html; charset=utf-8'],'/vendor/jsqr-1.4.0.js':['vendor/jsqr-1.4.0.js','text/javascript'],'/model/safepay-rf-100.bin':['model/safepay-rf-100.bin','application/octet-stream']};
  const file=files[req.url.split('?')[0]];
  if(!Array.isArray(file)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':file[1]});
  fs.createReadStream(path.join(__dirname,'../docs/',file[0])).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
  browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
  for(const w of [390,360,1440])await check(browser,url,w);
  await race(browser,url);
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
