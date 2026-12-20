// Run against GitHub Pages using only the fictional test PNG.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const base64=fs.readFileSync('tests/paper-shop.png').toString('base64');
async function measure(p,base64){
 return p.evaluate(async data=>{
  const get=id=>document.getElementById(id);
  const dt=new DataTransfer();
  dt.items.add(new File([Uint8Array.from(atob(data),x=>x.charCodeAt(0))],'qr.png',{type:'image/png'}));
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  const now=()=>performance.now();
  const until=async fn=>{const t=now();while(!fn()){if(now()-t>15000)throw Error('Timeout '+fn+' '+get('status').textContent);await frame()}};
  if(location.hash!=='#scan'){location.hash='scan';await until(()=>!get('scan').hidden)}
  get('resetQR').click();await frame();
  get('picture').files=dt.files;
  const start=now();get('picture').dispatchEvent(new Event('change',{bubbles:true}));
  await until(()=>!get('receipt').hidden);
  for(const [id,v] of Object.entries({intent:'send',expectedID:'other@demo',expectedAmt:'245.00'})){
   get(id).value=v;get(id).dispatchEvent(new Event('input',{bubbles:true}));
  }
  const decoded=now();get('toReview').click();
  await until(()=>!get('review').hidden&&!get('run').disabled&&get('status').dataset.state==='ready');
  if(get('f0').value!=='315.75')throw Error('Bad QR transfer');
  const ready=now();get('run').click();
  if(!get('readingoutput')||!get('output').textContent.includes('QR amount differs')||!get('localGuide'))throw Error('Missing review');
  const done=now();
  await frame();await frame();const painted=now();
  return {qrRules:decoded-start,handoffAndModel:ready-decoded,reviewDOM:done-ready,reviewFrame:painted-ready,total:painted-start};
 },base64);
}
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 const cold=[],warm=[];
 try{
  for(let i=0;i<5;i++){
   const p=await b.newPage({viewport:{width:1440,height:940}});
   p.on('pageerror',e=>console.log('Error',e.message));
   await p.goto('https://nickroy07.github.io/SafePay-AI/#scan',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>typeof window.jsQR==='function');
   cold.push(await measure(p,base64));
   for(let j=0;j<6;j++)warm.push(await measure(p,base64));
   await p.close();
  }
  for(const [name,list] of Object.entries({cold,warm})){
   for(const k in list[0]){
    const times=list.map(x=>x[k]).sort((a,b)=>a-b),n=times.length;
    console.log('METRICS',name,n,k,'milliseconds',JSON.stringify({min:times[0],median:(times[Math.floor((n-1)/2)]+times[Math.floor(n/2)])/2,p95:times[Math.ceil(.95*n)-1],max:times[n-1]}));
   }
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});