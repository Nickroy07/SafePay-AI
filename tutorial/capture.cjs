// Capture the real UI with fictional inputs only, from the checked-out project.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const files={'/':['index.html','text/html; charset=utf-8'],'/vendor/jsqr-1.4.0.js':['vendor/jsqr-1.4.0.js','text/javascript'],'/model/safepay-rf-100.bin':['model/safepay-rf-100.bin','application/octet-stream']};
const server=http.createServer((req,res)=>{
 const file=files[req.url];
 if(!Array.isArray(file)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':file[1]});
 fs.createReadStream(path.join(__dirname,'../docs',file[0])).pipe(res);
});
async function run(){
 fs.mkdirSync('public',{recursive:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1440,height:1300},deviceScaleFactor:2,reducedMotion:'reduce'});
  await page.route('https://**/*',route=>route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/#scan');
  await page.addStyleTag({content:'.hiGuide{display:none!important}'});
  const meta={};
  async function shot(name,sel,focus=[]){
    const node=page.locator(sel);
    await node.waitFor();await node.scrollIntoViewIfNeeded();
    const box=await node.boundingBox();
    const targets=[];
    for(const sub of focus){
      const r=await page.locator(sub).boundingBox();
      targets.push({x:(r.x-box.x)/box.width,y:(r.y-box.y)/box.height,w:r.width/box.width,h:r.height/box.height});
    }
    meta[name]={w:box.width,h:box.height,targets};
    await page.mouse.move(5,5);
    await node.screenshot({path:'public/'+name+'.png',animations:'disabled'});
  }
  await shot('scan','.story',['#camera','#upload','#example']);
  await page.click('#example');
  await shot('request','#receipt',['#qrAmount']);
  await page.selectOption('#intent','send');
  await page.fill('#expectedAmt','245');
  await page.locator('#expectedAmt').blur();
  await shot('compare','#check',['#expectedAmt','#outcome']);
  await page.click('nav a[href="#review"]');
  await page.waitForSelector('#status[data-state=ready]');
  await page.locator('#samples button').nth(1).click();
  await shot('review','#form',['#samples button:nth-child(2)','#run','#f3']);
  await page.click('#run');
  await shot('decision','#output',['#readingoutput','#output .advice','#output .driver:first-child']);
  await page.click('nav a[href="#generator"]');
  await page.waitForSelector('#genResult .quickChange');
  await shot('vector','#labForm',['#labTabs','#v0','#scoreGen']);
  await shot('generate','#genResult',['#genResult .quickChange']);
  await page.click('#genResult .quickChange');
  await shot('result','#genResult',['#genResult .compare','#genResult .advice']);
  console.log('SCREEN METRICS',JSON.stringify(meta));
  fs.writeFileSync('src/metrics.json',JSON.stringify(meta,null,2));
 } finally{if(browser)await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
