const {chromium}=require('playwright'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
(async()=>{
  const server=http.createServer((req,res)=>{
    const files={'/':['index.html','text/html; charset=utf-8'],'/vendor/jsqr-1.4.0.js':['vendor/jsqr-1.4.0.js','text/javascript'],'/model/safepay-rf-100.bin':['model/safepay-rf-100.bin','application/octet-stream']};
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

 const p=await browser.newPage();await p.goto(url+'#scan');await p.click('#example');await p.click('#toReview');await p.waitForSelector('#status[data-state="ready"]');console.log('BEFORE',await p.innerText('#qrAmount').catch(()=>''),await p.inputValue('#f0'),await p.inputValue('#f2'))
 for(const sample of [0,1,2]){
 await p.locator('#samples button').nth(sample).click()
 for(const loc of ['normal','unusual','high-risk']){
 await p.selectOption('#f6',loc);await p.click('#run')
 console.log('SCORE',sample,loc,await p.innerText('#readingoutput'),await p.innerText('#output h2'))
 }}
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});