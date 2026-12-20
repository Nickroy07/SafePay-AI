const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='https://nickroy07.github.io/SafePay-AI/'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const report=(name,buf)=>{for(const c of buf.toString('base64').match(/.{1,4150}/g))console.log('UI_IMAGE '+name+' '+c)}
;(async()=>{
 let url
 for(let i=0;i<18;i++){
  const candidate=base+'?tutorial='+Date.now()
  const r=await fetch(candidate)
  if(r.ok&&(await r.text()).includes('id="hiPlay"')){url=candidate;break}
  await delay(7000)
 }
 assert(url,'Pages has not updated')
 const txt=await fetch(base+'media/SafePay-Hindi-Voiceover.txt')
 assert(txt.ok && (await txt.text()).includes('ढाई सौ'))
 const vtt=await fetch(base+'media/SafePay-Hindi.vtt')
 assert(vtt.ok && (await vtt.text()).split('-->').length===20)
 const res=await fetch(base+'media/SafePay-Hindi.mp4',{headers:{Range:'bytes=0-2047'}})
 console.log('MP4',res.status,res.headers.get('content-type'),res.headers.get('content-range'))
 assert([200,206].includes(res.status))
 await res.body.cancel()
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
 try{
  for (const [width,height] of [[1440,980],[390,844]]) {
   const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
   p.setDefaultTimeout(16000)
   const errors=[]
   p.on('response',r=>{if(r.status()>=400)console.log('asset error',r.status(),r.url().split('?')[0])})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')console.log('Browser',m.text().slice(0,170))})
   await p.goto(url+'#tutorial',{waitUntil:'domcontentloaded'})
   await p.waitForSelector('#hindiFilm')
   await p.waitForFunction(()=>document.body.dataset.view==='tutorial')
   const fs=await p.evaluate(async()=>{
    await document.fonts.ready
    const weights=await Promise.all(['500','700'].map(w=>document.fonts.load(w+' 20px SafePayHindi','हिंदी')))
    return weights.map(arr=>arr[0]?.status)
   })
   console.log('PASS fonts',fs)
   assert.deepEqual(fs,['loaded','loaded'])
   await p.waitForTimeout(1100)
   const screen=await p.evaluate(()=>({window:innerWidth,scroll:document.documentElement.scrollWidth}))
   console.log('width',screen)
   assert(screen.scroll<=screen.window+1,'horizontal overflow')
   assert.equal(await p.locator('a[href="#tutorial"]').count(),5)
   report('player'+width,await p.screenshot({type:'jpeg',quality:68}))
   await p.locator('#hiPlay').click()
   await p.waitForFunction(()=>!hindiFilm.paused&&hindiFilm.currentTime>.15&&hiPlay.hidden)
   await p.locator('#hindiFilm').evaluate(v=>v.pause())
   await p.waitForSelector('#hiPlay')
   await p.locator('#hiPlay').press('Enter')
   await p.waitForFunction(()=>!hindiFilm.paused&&hiPlay.hidden)
   await p.locator('#hindiFilm').evaluate(v=>v.currentTime=59.8)
   await p.waitForFunction(()=>hindiFilm.ended&&!hiPlay.hidden)
   await p.locator('#hiPlay').click()
   await p.waitForFunction(()=>!hindiFilm.paused&&hindiFilm.currentTime<2&&hindiFilm.currentTime>0)
   await p.locator('nav a[href="#scan"]').click()
   await p.waitForSelector('#scan')
   await p.locator('nav .tutorialLink').click()
   await p.waitForSelector('#tutorial')
   assert(await p.locator('#hiPlay').isVisible())
   console.log('PASS play, keyboard resume, replay and nav',width)
   let id=0
   for(const sec of [0,10,21,35,50]){
    await p.locator('#hiChapters button').nth(id).click()
    await p.waitForFunction(t=>{const v=document.querySelector('#hindiFilm');return v.videoWidth===1920&&v.readyState>=2&&!v.paused&&v.currentTime>=t+.14&&v.currentTime<t+4},sec,{timeout:18000})
    const meta=await p.locator('#hindiFilm').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.currentTime,v.muted,v.webkitAudioDecodedByteCount,v.error?.message])
    assert(Math.abs(meta[2]-60)<.12)
    assert(!meta[4]&&!meta[6])
    if(meta[5]!=null)assert(meta[5]>0, 'no decoded audio')
    assert.equal(await p.locator('#hiChapters button[aria-current=true]').getAttribute('data-sec'),String(sec))
    console.log('PASS chapter',width,sec,meta.join(' '))
    id++
   }
   await p.locator('.hiFoot summary').click()
   assert.equal(await p.locator('.hiFoot details p:visible').count(),5)
   await p.locator('.hiTry').click()
   await p.waitForSelector('#example')
   assert(await p.locator('#hindiFilm').evaluate(v=>v.paused))
   await p.locator('#scan .hiGuide').click()
   await p.waitForSelector('#tutorial')
   assert(await p.locator('#hindiFilm').evaluate(v=>v.paused))
   assert.deepEqual(errors,[])
   if(width>600){
    await p.locator('.hiFoot a[href="#review"]').click()
    await p.waitForSelector('#status[data-state=ready]')
    await p.locator('#samples button').nth(1).click()
    await p.locator('#run').click()
    await p.waitForSelector('#output .advice')
    await p.locator('#review .hiGuide').click()
    await p.locator('.hiFoot a[href="#generator"]').click()
    await p.locator('#genResult .quickChange').click()
    await p.waitForSelector('#genResult .compare')
    await p.locator('#generator .hiGuide').click()
    await p.waitForSelector('#tutorial')
    assert.deepEqual(errors,[])
   }
   for (const w of (width>600?[1280,1080,850,730]:[390,320])){
    await p.setViewportSize({width:w,height})
    for(const h of ['home','scan','review','generator','tutorial']){
     await p.evaluate(tab=>{location.hash=tab},h)
     await p.waitForFunction(tab=>document.body.dataset.view===tab,h)
     const b=await p.locator('nav .tutorialLink').boundingBox()
     assert(b&&b.x>=0&&b.x+b.width<=w+1,'bad nav '+w+' '+h+' '+JSON.stringify(b))
    }
   }
   console.log('PASS tutorial',width)
   await p.close()
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})