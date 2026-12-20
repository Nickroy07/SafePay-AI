// Tests use a fictional QR streamed through a canvas, never a physical camera.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');

async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
 p.setDefaultTimeout(10000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const click=s=>p.click(s),text=s=>p.innerText(s);
 const title=()=>text('#instantTitle');
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+width);
 const link='upi://pay?pa=privatepayee@demo&pn=Paper%20Shop&am=315.75';
 const paste=async value=>{
  await click('#pasteBtn');
  await p.locator('#linkInput').evaluate((field,value)=>{
    field.value=value;
    field.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}));
  },value);
 };
 // Block remote requests in the local test. Fail if scan data appears in any request.
 if(!process.argv[2])await p.route(/^https?:/,r=>r.abort());
 p.on('request',req=>{
  if(/privatepayee|315\.75|paise.wapas|private-note|example@demo/i.test(decodeURIComponent(req.url())+' '+(req.postData()||'')))errors.push('QR data left the page');
 });
 const url=process.argv[2]||pathToFileURL(path.join(__dirname,'../docs/index.html')).href;
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 await p.evaluate(()=>{
  window.manualRuns=0;
  for(const id of ['toReview','run'])document.getElementById(id).addEventListener('click',()=>manualRuns++);
 });
 assert(await p.isChecked('#autoMode'));
 await p.setInputFiles('#picture',path.join(__dirname,'paper-shop.png'));
 await p.waitForSelector('#instantReview[data-state=complete]');
 assert.equal(await text('#qrAmount'),'₹315.75');
 assert.match(await title(),/Verify/);
 assert(await p.evaluate(()=>document.querySelector('#instantTitle').getBoundingClientRect().bottom<innerHeight));
 await fit();
 if(process.env.SHOW_AUTO==='1'&&width===390){
  const shot=await p.screenshot({type:'jpeg',quality:74});
  for(const part of shot.toString('base64').match(/.{1,4000}/g))console.log('REVIEW_IMAGE '+part);
 }
 await p.fill('#expectedAmt','315.74');assert.match(await title(),/Amount does not match/);
 await p.fill('#expectedID','other@demo');assert.match(await title(),/Recipient and amount/);
 await p.fill('#expectedAmt','315.75');await p.fill('#expectedID','example@demo');
 assert.match(await title(),/Bill and UPI ID match/);
 await p.selectOption('#intent','receive');assert.match(await title(),/Stop/);
 await click('#resetQR');assert.equal(await p.textContent('#instantReasons'),'');
 console.log('PASS upload, auto comparison, one-paise difference, intent and reset',width);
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

 assert.equal(await p.getAttribute('#instantReview','data-state'),'complete');
 assert.match(await title(),/Verify/);
 assert.equal(await p.inputValue('#expectedID'),'');
 console.log('PASS camera stream, automatic result and camera stop',width);
 for(const [note,pattern] of [
  ['Urgent KYC refund enter UPI PIN',/Stop/],
  ['please share verification code',/Stop/],
  ['paise wapas chahiye',/Pause/],
  ['कृपया ओटीपी भेजो',/Stop/],
  ['खाता बंद हो जाएगा',/Pause/],
  ['private-note stationery bill',/Verify/]
 ]){
  await paste(link+'&tn='+encodeURIComponent(note));
  assert.match(await title(),pattern,note);await fit();
 }
 await paste('upi://pay?pa=privatepayee@demo');
 assert.match(await text('#instantReasons'),/No amount/);
 await p.fill('#expectedAmt','50000');assert.match(await text('#instantReasons'),/above/);
 await paste(link+'&am=1');
 assert(await p.isHidden('#instantReview'));assert.match(await text('#scanMessage'),/Duplicate/);
 await click('#pasteBtn');
 await click('#example');assert.match(await title(),/Verify/);
 assert.equal(await p.evaluate(()=>manualRuns),0);
 assert.equal(new URL(p.url()).hash,'#scan');
 console.log('PASS fresh scans, multilingual labels, missing amount, invalid QR and zero review clicks',width);
 await p.uncheck('#autoMode');assert.equal(await p.getAttribute('#instantReview','data-state'),'manual');
 await paste(link+'&tn=paise%20wapas');
 assert(await p.isVisible('#pasteForm'));assert(await p.isHidden('#instantReview'));
 await click('#pasteForm button');assert.match(await text('#instantModel'),/off/);
 await p.check('#autoMode');assert.match(await title(),/Pause/);
 await p.evaluate(()=>{phraseModel=()=>{throw Error('simulated failure')}});
 await click('#example');assert.match(await title(),/Partial/);
 await p.fill('#expectedAmt','245');assert.match(await title(),/Amount does not match/);
 assert.match(await text('#instantModel'),/unavailable/);
 assert.equal(await p.evaluate(()=>manualRuns),0);
 assert.deepEqual(errors,[]);
 console.log('PASS manual switch, model failure and data isolation',width);
 await p.close();
}

(async()=>{
 const browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
 try{for(const width of [390,1440,360])await check(browser,width)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
