import React from "react";
import {AbsoluteFill, Composition, Sequence, Easing, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate, registerRoot} from "remotion";
import {Audio} from '@remotion/media';
import type {Caption} from '@remotion/captions';
import '@fontsource/noto-sans-devanagari/700.css';
import '@fontsource/noto-sans-devanagari/500.css';
import '@fontsource/manrope/800.css';
import '@fontsource/manrope/600.css';
import measures from './metrics.json';
import script from './captions.json';
const navy='#071932',cyan='#76efcc',ice='#dceaff',gold='#ffd28b',blue='#296eee';
const sans='"Manrope","Noto Sans Devanagari",sans-serif',deva='"Noto Sans Devanagari","Manrope",sans-serif';
const cap={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const ease=Easing.bezier(.18,.78,.2,1);
const tween=(t:number,a:number,b:number)=>interpolate(t,[a,b],[0,1],{...cap,easing:ease});
const useSeconds=()=>{const f=useCurrentFrame();const {fps}=useVideoConfig();return f/fps};
const abs=(left:number,top:number):React.CSSProperties=>({position:'absolute',left,top});
const Badge=()=>(
 <svg width={66} height={70} viewBox="0 0 40 42" aria-hidden>
  <path fill={cyan} d="M2 7 20 1 38 7V20Q36 33 20 41Q4 33 2 20Z"/>
  <path d="m10 20 7 7 14-15" stroke={navy} fill="none" strokeWidth="4"/>
 </svg>
);
function Backdrop(){
 const s=useSeconds();
 return <AbsoluteFill style={{background:'radial-gradient(ellipse at 85% 35%,#174594 0%,#102f64 28%,#091d3e 55%,#06152e 88%)'}}>
   <svg width="1920" height="1080" style={{position:'absolute',opacity:.42}}>
    {Array.from({length:22},(_,i)=><path key={i} d={'M -80 '+(775+i*14)+' Q 480 '+(620+i*21+Math.sin(s*.34)*65)+' 1030 '+(810-11*i)+' T 2010 '+(224-14*i+Math.sin(s*.41)*75)} stroke="#4688c7" strokeWidth="1.4" opacity={.24+i*.012} fill="none"/>)}
    <circle cx={1380+35*Math.sin(s*.38)} cy={458} r={535} fill="none" stroke="#5e9ddb" strokeWidth={1.5} opacity=".38"/>
    <circle cx={1380+35*Math.sin(s*.38)} cy={458} r={494} fill="none" stroke="#a5f2ff" strokeDasharray="5 17" strokeWidth={2} opacity=".4"/>
   </svg>
 </AbsoluteFill>
}
function Chrome(){
 const s=useSeconds();
 const chapter=s<10?'01   /   EXAMPLE':s<21?'02   /   QR CHECK':s<35?'03   /   AI REVIEW':s<50?'04   /   GAN LAB':'05   /   RECAP';
 return <>
  <div style={{...abs(104,56),display:'flex',alignItems:'center',gap:17,fontSize:47,fontWeight:800,letterSpacing:-2.1}}><Badge/>SafePay AI</div>
  <div style={{...abs(1030,76),width:780,display:'flex',alignItems:'center',gap:30,justifyContent:'flex-end',fontSize:25,letterSpacing:3,fontWeight:800,color:ice}}>{chapter}
    <div style={{width:260,display:'flex',gap:9}}>{[0,10,21,35,50].map((a,i)=><div key={i} style={{width:48,height:7,borderRadius:8,background:'#44648d'}}><div style={{width:(100*interpolate(s,[a,[10,21,35,50,60][i]],[0,1],cap))+'%',borderRadius:9,height:7,background:cyan}}/></div>)}</div>
  </div>
 </>
}
function HindiCaptions(){
 const s=useSeconds(),cue=(script as Caption[]).find(c=>s*1000>=c.startMs&&s*1000<c.endMs);
 if(!cue)return null;
 return <div style={{...abs(95,882),width:1730,borderTop:'2px solid #466187',paddingTop:39,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:deva,textAlign:'center',fontWeight:500,fontSize:cue.text.length>57?44:48,lineHeight:1.45,color:'#fbfdff',opacity:tween(s-cue.startMs/1000,-.08,.12)}}>{cue.text}</div>
}
function Copy({tag,first,accent,note,ink=cyan}:{tag:string,first:string,accent:string,note:string,ink?:string}){
 const s=useSeconds();
 return <div style={{...abs(112,253),width:785}}>
  <div style={{fontWeight:800,fontSize:29,letterSpacing:3,color:ink,display:'flex',alignItems:'center',gap:18,opacity:tween(s,0,.35)}}><span style={{background:ink,height:4,width:53}}/>{tag}</div>
  {[first,accent].map((line,i)=>{
   const q=tween(s,.08+.13*i,.68+.14*i);
   return <div key={i} style={{fontFamily:deva,fontSize:line.length>18?77:91,lineHeight:1.27,letterSpacing:-2.4,fontWeight:700,color:i?ink:'white',opacity:q,transform:'translateY('+(1-q)*34+'px)',marginTop:i?0:37}}>{line}</div>})}
  <div style={{marginTop:34,width:720,fontFamily:deva,fontSize:39,lineHeight:1.48,fontWeight:500,color:ice,opacity:tween(s,.46,1)}}>{note}</div>
 </div>
}
type Shot=keyof typeof measures;
function Screen({name,width=880,top=0,height=620,at=0,mark=-1,second=-1,switchAt=99,paper='#fff',y=190,point=1.15}:{name:Shot,width?:number,top?:number,height?:number,at?:number,mark?:number,second?:number,switchAt?:number,paper?:string,y?:number,point?:number}){
 const s=useSeconds()-at;
 const item=measures[name],h=width*item.h/item.w;
 const progress=tween(s,0,.55),zoom=1+.018*tween(s,0,5);
 const selected=s>=switchAt?second:mark, rect=item.targets[selected];
 const t=s-(s>=switchAt?switchAt:point),hit=tween(t,-.3,.08);
 const b=rect&&{x:rect.x*width,y:rect.y*h-top,w:rect.w*width,h:rect.h*h};
 return <div style={{...abs((width>1200?960:1372)-width/2,y),transform:'translateY('+(1-progress)*30+'px) scale('+(.96+.04*progress+(zoom-1))+')',opacity:progress,background:paper,width,height,borderRadius:26,boxShadow:'0 25px 80px #0006,0 0 0 9px #ffffff25',overflow:'hidden'}}>
   <Img src={staticFile(name+'.png')} style={{...abs(0,-top),width,height:h,display:'block'}}/>
   {b&&<><div style={{...abs(b.x-6,b.y-6),width:b.w+12,height:b.h+12,borderRadius:14,boxShadow:'0 0 0 5px #20b895,0 0 0 2000px #0c1a3820',opacity:hit}}/>
    <div style={{...abs(b.x+b.w*.82+65*(1-hit),b.y+b.h*.7+58*(1-hit)),opacity:hit}}>
      <div style={{...abs(-41,-41),width:82,height:82,borderRadius:'50%',border:'6px solid #0aa77b',opacity:t<0?0:1-tween(t,0,.7),transform:'scale('+(.1+1.45*tween(t,0,.73))+')'}}/>
      <svg width="49" height="55" viewBox="0 0 46 52" style={{filter:'drop-shadow(0px 4px 5px #001a3655)'}}><path d="M4 3L41 29L23 31L14 47Z" stroke="white" fill="#0c2458" strokeWidth="4" strokeLinejoin="round"/></svg>
    </div></>}
 </div>
}
function Bill(){
 const s=useSeconds(),show=tween(s,2.88,3.69),diff=tween(s,6.01,6.65);
 const a=tween(s,-.2,.6);
 return <>
  <Copy tag="NEEM STREET STORE" first="बिल कितना है?" accent="ज़रा मिलाइए।" note="पेमेंट की जल्दी में छोटी सी गलती छूट सकती है।"/>
  <div style={{...abs(951,232),width:820,padding:'48px 58px',boxSizing:'border-box',background:'white',color:navy,borderRadius:30,boxShadow:'0 30px 70px #020c2055',transform:'translateY('+(1-a)*30+'px) rotate('+(-2+2*a)+'deg)',opacity:a}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontFamily:deva,fontWeight:700,fontSize:46}}>आपका बिल <b style={{fontFamily:sans,fontSize:75}}>₹245</b></div>
    <div style={{borderTop:'3px dashed #cfdae5',margin:'26px 0 28px'}}/>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:45,fontFamily:deva,fontWeight:700,opacity:show}}>QR की माँग <b style={{fontFamily:sans,fontSize:75,color:'#b45120'}}>₹250</b></div>
    <div style={{display:'flex',justifyContent:'center',alignItems:'center',marginTop:31,background:'#fff1da',color:'#893407',padding:'24px 16px 14px',fontSize:50,borderRadius:15,opacity:diff,transform:'scale('+(.88+.12*diff)+')',fontFamily:deva,fontWeight:700}}>₹5 ज़्यादा</div>
  </div>
 </>
}
function Scan(){
 const s=useSeconds();
 return <>
  <Copy tag="QR CHECK" first="स्कैन करें या" accent="फोटो डालें" note="खुद आज़माने के लिए नीचे “Try an example” चुनें।"/>
  <Screen name="scan" width={890} height={365} top={504} mark={0} second={1} point={2.3} switchAt={4.2} y={319} paper="#f7f8f3"/>
 </>
}
function Mismatch(){
 return <>
  <div style={{...abs(110,199),width:1700,textAlign:'center',fontFamily:deva,fontWeight:700,fontSize:75}}>बिल की रकम <span style={{color:cyan}}>₹245</span> लिखें</div>
  <div style={{...abs(110,729),width:1700,textAlign:'center',fontFamily:deva,color:gold,fontWeight:700,fontSize:53}}>₹5 का फ़र्क है। दुकानदार से पूछें।</div>
  <Screen name="compare" width={1640} height={266} top={282} y={376} mark={0} second={1} point={.6} switchAt={2.03}/>
 </>
}
function Review(){
 const s=useSeconds();
 return <>
   <Copy tag="AI REVIEW" first="नया पेयी" accent="चुनकर देखें" note="“New payee” चुनें, फिर “Run review” दबाएँ।"/>
   <Screen name="review" width={875} height={636} top={365*tween(s,1.73,2.52)} mark={0} second={1} switchAt={2.85} point={.72}/>
 </>
}
function Warning(){
 const s=useSeconds();
 return <>
  {s<5.5?<Copy tag="MODEL SCORE  /  0.2593" first="स्कोर कम है," accent="फिर भी रुकें" note="इस उदाहरण में पेयी पर ब्लैकलिस्ट का फ़्लैग लगा है।" ink={gold}/>:<Copy tag="WHAT TO DO NEXT" first="पहले पहचान" accent="पक्की करें" note="जिसे पैसे भेज रहे हैं, उसके भरोसेमंद नंबर पर बात करें।"/>}
  <Screen name="decision" width={905} height={538} y={233} top={0} mark={0} second={1} point={.6} switchAt={5.36}/>
 </>
}
function Lab(){
 return <>
  <Copy tag="GAN LAB" first="22 इनपुट," accent="एक प्रयोग" note="गैन केवल टेस्ट के लिए डेटा बनाता है। हर वैल्यू बदली जा सकती है।"/>
  <Screen name="vector" width={850} height={588} y={210} mark={0} second={1} point={.8} switchAt={2.4}/>
 </>
}
function Change(){
 return <>
  <Copy tag="TRY A SINGLE EDIT" first="सिर्फ़ एक" accent="वैल्यू बदलें" note="यहाँ रकम की वैल्यू 0 से 1 के बीच है, रुपयों में नहीं।"/>
  <Screen name="generate" width={880} height={562} y={222} top={0} mark={0} point={1.06}/>
 </>
}
function Compare(){
 const s=useSeconds();
 return <>
  {s<5?<Copy tag="ORIGINAL  /  EDITED" first="दोनों स्कोर" accent="साथ देखें" note="वही मॉडल पहले और बाद के इनपुट को अलग-अलग जाँचता है।"/>:<Copy tag="GAN LAB  /  TEST ONLY" first="पुराना रिव्यू" accent="वही रहता है" note="यह स्कोर केवल प्रयोग के लिए है। इससे कोई भुगतान नहीं होता।"/>}
  <Screen name="result" width={895} height={555} y={230} mark={0} second={1} point={1.6} switchAt={5}/>
 </>
}
function Recap(){
 const s=useSeconds();
 const a=tween(s,0,.65),b=tween(s,4.95,5.6);
 return <div style={{...abs(100,227),width:1720,textAlign:'center',fontFamily:deva}}>
  <div style={{display:'flex',justifyContent:'center',transform:'scale('+(1.28+.14*a)+')',opacity:a}}><Badge/></div>
  <div style={{marginTop:60,color:ice,fontSize:43,fontWeight:500}}>SafePay AI पैसे नहीं भेजता।</div>
  <div style={{fontSize:102,fontWeight:700,letterSpacing:-2,marginTop:25,lineHeight:1.35,opacity:a}}>भुगतान से पहले <span style={{color:cyan}}>जाँचें।</span></div>
  <div style={{display:'flex',gap:28,justifyContent:'center',marginTop:43,opacity:b,transform:'translateY('+(1-b)*18+'px)'}}>
    {['01   सही नाम','02   सही रकम'].map(label=><div key={label} style={{border:'2px solid #618dbd',color:'white',fontWeight:700,fontSize:47,background:'#143363',padding:'23px 50px 14px',borderRadius:18}}>{label}</div>)}
  </div>
 </div>
}
function Film(){
 const {fps}=useVideoConfig();
 return <AbsoluteFill style={{background:navy,color:'white',fontFamily:sans,overflow:'hidden'}}>
  <Backdrop/>
  <Sequence name="The bill" durationInFrames={10*fps}><Bill/></Sequence>
  <Sequence name="Scan or upload" from={10*fps} durationInFrames={6.5*fps}><Scan/></Sequence>
  <Sequence name="Exact amount" from={16.5*fps} durationInFrames={4.5*fps}><Mismatch/></Sequence>
  <Sequence name="Select a payee" from={21*fps} durationInFrames={4*fps}><Review/></Sequence>
  <Sequence name="Explain warning" from={25*fps} durationInFrames={10*fps}><Warning/></Sequence>
  <Sequence name="Generated inputs" from={35*fps} durationInFrames={4*fps}><Lab/></Sequence>
  <Sequence name="Single edit" from={39*fps} durationInFrames={2.5*fps}><Change/></Sequence>
  <Sequence name="Compare runs" from={41.5*fps} durationInFrames={8.5*fps}><Compare/></Sequence>
  <Sequence name="Before you pay" from={50*fps} durationInFrames={10*fps}><Recap/></Sequence>
  <Chrome/><HindiCaptions/>
  <Audio src={staticFile('saath.wav')} volume={.66}/>
 </AbsoluteFill>
}
const Root=()=> <Composition id="SafePayHindi" component={Film} durationInFrames={1440} fps={24} width={1920} height={1080}/>;
registerRoot(Root);
