async function inspectQwenRuntime(){
 const crypto=require('node:crypto');
 const name='Qwen/Qwen2.5-0.5B-Instruct-GGUF';
 const meta=await (await fetch('https://huggingface.co/api/models/'+name+'?blobs=true')).json();
 console.log('QWEN',meta.sha,JSON.stringify(meta.siblings.filter(x=>x.rfilename.includes('q4'))));
 const info=await (await fetch('https://registry.npmjs.org/@wllama%2fwllama')).json();
 const v=Object.keys(info.versions).filter(v=>/^2\.\d+\.\d+$/.test(v)).at(-1);
 console.log('QWEN',v,info['dist-tags']);
 const base='https://cdn.jsdelivr.net/npm/@wllama/wllama@'+v;
 const files=await (await fetch('https://data.jsdelivr.com/v1/package/npm/@wllama/wllama@'+v+'/flat')).json();
 console.log('QWEN',JSON.stringify(files.files.filter(x=>/wasm$|\.js$/.test(x.name)&&!x.name.includes('multi')).map(x=>[x.name,x.size])).slice(0,1600));
 await Promise.all(['/+esm','/esm/single-thread/wllama.wasm','/esm/wllama.d.ts','/esm/index.js','/esm/wllama.js'].map(async file=>{
 const res=await fetch(base+file);
 const b=Buffer.from(await res.arrayBuffer());
 console.log('QWEN',file,res.status,b.length,crypto.createHash('sha256').update(b).digest('base64'));
 if(!file.endsWith('.wasm')){
 const txt=b.toString();
 if(file==='/+esm')console.log('QWEN esm',JSON.stringify(txt.slice(0,480)),JSON.stringify(txt.slice(-460)),JSON.stringify([...txt.matchAll(/from\s*["']([^"']+)["']/g)].map(x=>x[1]).slice(0,9)));
 else console.log('QWEN',file,JSON.stringify(txt.split('\n').filter(l=>/loadModel\(|createCompletion\(|loadModelFromUrl\(|grammar|useCache|parseSpecial|sampling|^import |^export \*/.test(l)).slice(0,35)).slice(0,1600));
 }
 }));
}
// Synthetic data only. Replace the OS boundary before exercising any handoff.
const {chromium,webkit,firefox}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const engine=process.env.GATE_ENGINE||'chromium';
const mock='upi://pay?pa=paper.shop@fixture&pn=Paper%20Shop&cu=INR';
async function check(browser,url,width){
 const mobile=width<800&&engine!=='firefox';
 const p=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/paper\.shop|@fixture|%40fixture/i.test(r.url()+' '+(r.postData()||'')))errors.push('Payment data in request')});
 p.setDefaultTimeout(12000);
 const txt=id=>p.innerText('#'+id),click=id=>p.click('#'+id),fill=(id,x)=>p.fill('#'+id,x);
 const intend=v=>p.selectOption('#intent',v);
 const state=()=>p.getAttribute('#paymentGate','data-state');
 const calls=()=>p.evaluate(()=>window.testCalls.length);
 const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 const blocked=async()=>{
  assert.equal(await state(),'blocked',await txt('gateNotice'));
  assert(await p.isDisabled('#independentCheck'));
  assert(await p.isDisabled('#openUPI'));
 };
 const confirm=async()=>{
  assert.equal(await state(),'review',await txt('gateNotice'));
  assert(await p.isDisabled('#openUPI'));
  await p.check('#independentCheck');
  assert.equal(await state(),'confirmed',await txt('launchState'));
  assert(await p.isEnabled('#openUPI'));
 };
 const inspect=async raw=>p.evaluate(raw=>inspectQR(raw),raw);
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof openPaymentApp==='function');
 await p.evaluate(()=>{window.testCalls=[];window.captureURI=u=>window.testCalls.push(u);openPaymentApp=window.captureURI});
 const handoff=async()=>{
  assert(await p.evaluate(()=>openPaymentApp===window.captureURI));
  await click('openUPI');
 };
 await fill('expectedAmt','100');await fill('expectedID','paper.shop@fixture');await intend('send');
 await click('pasteBtn');await fill('linkInput',mock+'&am=200');await p.click('#pasteForm button');
 await blocked();
 assert.equal(await txt('gateBill'),'₹100.00');
 assert.equal(await txt('gateQR'),'₹200.00');
 assert.equal(await txt('gateDelta'),'₹100.00 more');
 assert.match(await txt('gateFlash'),/₹100\.00 more/);
 assert(await fit(),'overflow '+width);
 if(process.env.SHOW_GATE==='1'&&width===390){
  const shot=await p.locator('#paymentGate').screenshot({type:'jpeg',quality:74});
  for(const part of shot.toString('base64').match(/.{1,4000}/g))console.log('GATE_IMAGE '+part);
 }
 await fill('expectedAmt','200.01');await blocked();assert.equal(await txt('gateDelta'),'₹0.01 less');
 await fill('expectedAmt','199.99');await blocked();assert.equal(await txt('gateDelta'),'₹0.01 more');
 await fill('expectedAmt','200');await fill('expectedID','other@fixture');await blocked();
 assert.equal(await txt('gatePayee'),'paper.shop@fixture');assert.equal(await txt('gateExpected'),'other@fixture');
 await fill('expectedID','wrong');await blocked();
 await fill('expectedID','PAPER.SHOP@fixture');await confirm();
 await fill('expectedAmt','201');await blocked();
 await fill('expectedAmt','200');await confirm();
 await p.evaluate(()=>document.querySelector('#expectedAmt').value='100');
 await handoff();assert.equal(await calls(),0);await blocked();
 await fill('expectedAmt','200');await confirm();
 await p.evaluate(()=>document.querySelector('#expectedID').value='changed@fixture');
 await handoff();assert.equal(await calls(),0);await blocked();
 await fill('expectedID','');await confirm();
 await handoff();assert.equal(await calls(),1);
 assert(await p.isDisabled('#openUPI'));assert(!(await p.isChecked('#independentCheck')));
 const sent=new URL(await p.evaluate(()=>testCalls[0]));
 assert.equal(sent.protocol,'upi:');assert.equal(sent.host,'pay');
 assert.deepEqual(Object.fromEntries(sent.searchParams),{pa:'paper.shop@fixture',pn:'Paper Shop',am:'200.00',cu:'INR'});
 console.log('PASS',engine,width,'amount ±1 paise, recipient, stale edits, single-use confirmation and canonical handoff');
 await confirm();await intend('receive');await blocked();
 await p.uncheck('#autoMode');
 for(const note of ['Claim cashback','UPI PIN','urgent police call','पैसे वापस','pin dalo','scan to receive','verify account']){
  await inspect(mock+'&am=200&tn='+encodeURIComponent(note));
  await fill('expectedAmt','200');await intend('send');await blocked();
 }
 for(const extra of ['&mam=1','&sign=xyz','&url=https%3A%2F%2Fexample.org','&other=123','&tr=bad%26am%3D1']){
  await inspect(mock+'&am=200'+extra);
  await fill('expectedAmt','200');await intend('send');await blocked();
 }
 await inspect(mock+'&am=1000001');await fill('expectedAmt','1000001');await intend('send');await blocked();
 await inspect(mock+'&am=200');await fill('expectedAmt','200');await intend('send');await confirm();
 await p.click('nav a[href="#history"]');await p.waitForSelector('#history');
 await p.click('nav a[href="#scan"]');await p.waitForSelector('#scan');
 assert(await p.isDisabled('#openUPI'));
 await confirm();
 for(const bad of ['-1','1.111','1e2','+100','100&am=50','NaN','1%202','%20','12&CU=USD']){
  await inspect(mock+'&am='+bad);
  assert(await p.isHidden('#paymentGate'),bad);
  assert.match(await txt('scanMessage'),/blocked/i);
  assert(await p.isDisabled('#openUPI'));
 }
 await inspect(mock);await intend('send');
 assert.equal(await state(),'waiting');assert.equal(await txt('gateQR'),'Not preset');
 for(const value of ['0','-2','99.999','1e2','1000001']){await fill('expectedAmt',value);await blocked()}
 await fill('expectedAmt','10.05');await confirm();await handoff();
 assert.equal(new URL(await p.evaluate(()=>testCalls[1])).searchParams.get('am'),'10.05');
 await inspect(mock+'&am=0.00');await intend('send');await fill('expectedAmt','84.20');await confirm();
 await click('resetQR');assert(await p.isDisabled('#openUPI'));assert.equal(await p.inputValue('#expectedAmt'),'');
 await click('tryMismatch');await blocked();
 await fill('expectedAmt','200');assert(await p.isDisabled('#independentCheck'));
 await click('resetQR');await fill('expectedAmt','100');
 await p.setInputFiles('#picture',path.join(__dirname,'paper-shop.png'));
 await p.waitForSelector('#receipt');await blocked();assert.equal(await txt('gateDelta'),'₹215.75 more');
 assert.equal(await calls(),2);assert(await fit(),'after image '+width);assert.deepEqual(errors,[]);
 console.log('PASS',engine,width,'manual-mode scam blocks, invalid amounts, open amounts, navigation, demo and upload');
 await p.close();
}
// Simulate haptics so browser tests never require hardware or a real payment.
async function checkVibration(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  window.buzz=[];window.tones=[];
  Object.defineProperty(navigator,'vibrate',{configurable:true,value:value=>{buzz.push(value);return true}});
  // Record start/stop on a simulated audio device, including the scanner's unlock gesture.
  window.AudioContext=class {
   state='suspended';currentTime=7;destination={};
   resume(){if(navigator.userActivation?.isActive!==false)this.state='running';return Promise.resolve()}
   createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}}
   createOscillator(){
    const entry={};
    return {frequency:{setValueAtTime(){}},connect(){},disconnect(){},
      start:time=>{entry.start=time;entry.state=this.state;tones.push(entry)},
      stop:time=>{if(time===undefined)entry.muted=true;else entry.end=time}};
   }
  };
 });
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 const counts=()=>p.evaluate(()=>[buzz.filter(x=>x>0).length,tones.length]);
 const last=()=>p.evaluate(()=>buzz.at(-1));
 await p.click('#example');
 assert.deepEqual(await counts(),[0,0]);
 await p.click('#tryMismatch');
 assert.deepEqual(await counts(),[1,1]);
 assert.equal(await last(),2000);
 assert.deepEqual(await p.evaluate(()=>tones[0]),{start:7,end:9,state:'running'});
 await p.fill('#expectedAmt','111');
 await p.fill('#expectedAmt','123');
 assert.deepEqual(await counts(),[1,1]);
 // A second issue on the same QR must alert immediately even with a mismatch active.
 await p.fill('#expectedID','wrong@demo');
 assert.deepEqual(await counts(),[2,2]);
 await p.fill('#expectedID','');
 await p.fill('#expectedAmt','200');
 assert.equal(await last(),0);
 assert(await p.evaluate(()=>tones.at(-1).muted));
 const direct=await p.locator('#expectedAmt').evaluate(el=>{
  el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}));
  return [buzz.at(-1),tones.length];
 });
 assert.deepEqual(direct,[2000,3]);
 await p.uncheck('#vibrateAlerts');assert.equal(await last(),0);
 await p.click('#tryMismatch');
 assert.deepEqual(await counts(),[3,4]);
 await p.uncheck('#soundAlerts');
 assert(await p.evaluate(()=>tones.at(-1).muted));
 await p.click('#tryMismatch');
 assert.deepEqual(await counts(),[3,4]);
 assert(await p.isDisabled('#openUPI'));
 await p.check('#vibrateAlerts');
 await p.evaluate(()=>inspectQR('upi://pay?pa=test@demo&pn=Refund&am=100'));
 assert.deepEqual(await counts(),[4,4]);
 await p.click('#resetQR');assert.equal(await last(),0);
 await p.check('#soundAlerts');
 await p.evaluate(()=>inspectQR('upi://pay?pa=test@demo&am=-1'));
 assert.deepEqual(await counts(),[5,5]);
 await p.click('#testAlert');
 assert.deepEqual(await counts(),[6,6]);
 await p.evaluate(()=>location.hash='review');
 await p.waitForSelector('#run:enabled');
 await p.click('#samples button:nth-child(3)');
 assert.deepEqual(await counts(),[7,7]);
 await p.click('#run');
 assert.deepEqual(await counts(),[8,8]);
 await p.evaluate(()=>location.hash='scan');
 await p.waitForSelector('#tryMismatch');
 for(const mode of ['unsupported','denied','throws']){
  await p.evaluate(mode=>{
   Object.defineProperty(navigator,'vibrate',{configurable:true,value:mode==='unsupported'?undefined:()=>{
    if(mode==='throws')throw Error('Haptics denied');
    return false;
   }});
  },mode);
  const before=await counts();
  await p.click('#tryMismatch');
  assert.deepEqual(await counts(),[before[0],before[1]+1]);
  assert.equal(await p.innerText('#gateDelta'),'₹100.00 more');
  assert(await p.isDisabled('#openUPI'));
 }
 assert.deepEqual(errors,[]);
 await p.close();
 console.log('PASS',engine,'immediate 2s warning sound and vibration, additional flags, flagged review, mute and fallback');
}
async function checkAudio(browser,url){
 // Inspect the actual Web Audio samples before the headless system output.
 const p=await browser.newPage();
 await p.addInitScript(()=>{
  const makeGain=AudioContext.prototype.createGain;
  AudioContext.prototype.createGain=function(){
   const gain=makeGain.call(this),meter=this.createAnalyser();
   gain.connect(meter);
   window.signal=()=>{
    const buffer=new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(buffer);
    return Math.max(...buffer);
   };
   return gain;
  };
  Object.defineProperty(navigator,'vibrate',{configurable:true,value:undefined});
 });
 await p.goto(url+'#scan',{waitUntil:'domcontentloaded'});
 assert(await p.isHidden('#vibrateOption'));
 await p.click('#tryMismatch');
 await p.waitForFunction(()=>window.signal?.()>.05,null,{timeout:4500});
 await p.waitForTimeout(1000);
 assert(await p.evaluate(()=>signal()>.05));
 await p.waitForFunction(()=>signal()===0,null,{timeout:3000});
 assert(await p.isDisabled('#openUPI'));
 await p.close();
 console.log('PASS chromium real Web Audio signal on warning and silence after playback without vibration support');
}
(async()=>{
 const server=http.createServer((req,res)=>{
  const files={'/':['index.html','text/html; charset=utf-8'],'/vendor/jsqr-1.4.0.js':['vendor/jsqr-1.4.0.js','text/javascript'],'/model/safepay-rf-100.bin':['model/safepay-rf-100.bin','application/octet-stream']};
  const f=files[req.url.split('?')[0]];
  if(!Array.isArray(f)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':f[1]});fs.createReadStream(path.join(__dirname,'../docs/',f[0])).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b;
 try{
  const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
  b=await ({chromium,webkit,firefox})[engine].launch(engine==='chromium'?{channel:'chrome'}:{});
  if(engine==='chromium')await inspectQwenRuntime();
  await checkVibration(b,url);
  if(engine==='chromium')await checkAudio(b,url);
  for(const w of (engine==='chromium'?[390,320,768,1440]:[375,1024]))await check(b,url,w);
 }finally{if(b)await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
