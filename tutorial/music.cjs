// Original 24-bar instrumental. 96 BPM, 60 seconds. No sampled recordings.
const fs = require('node:fs');
const rate=48000, dur=60, size=rate*dur, beat=60/96, tau=Math.PI*2;
const L=new Float32Array(size), R=new Float32Array(size);
const freq=n=>440*2**((n-69)/12);
let seed=23217;
const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
function add(start,duration,amp,pan,fn){
 const i0=Math.round(start*rate),end=Math.min(size,i0+Math.ceil(duration*rate));
 const a=amp*Math.sqrt(1-pan), b=amp*Math.sqrt(1+pan);
 for(let i=i0;i<end;i++){
  const t=(i-i0)/rate;
  const v=fn(t)*Math.min(1,(end-i)/1152);
  L[i]+=v*a;R[i]+=v*b;
 }
}
function note(time,key,length,amp,pan,voice){
 const w=tau*freq(key);
 if(voice==='bass')return add(time,length,amp,pan,t=>Math.min(1,t*60)*Math.exp(-t*1.7)*(Math.sin(w*t)+.23*Math.sin(w*2*t)+.09*Math.sin(w*3*t)));
 if(voice==='pad')return add(time,length,amp,pan,t=>Math.min(1,t/.41)*Math.min(1,(length-t)/.6)*(.5*Math.sin(w*t*.998)+.57*Math.sin(w*t*1.002)+.13*Math.sin(2*w*t)));
 if(voice==='bell')return add(time,length,amp,pan,t=>{
   const x=w*t+.008*Math.sin(32*t);return (1-Math.exp(-300*t))*Math.exp(-t*3.85)*(Math.sin(x+1.8*Math.exp(-9*t)*Math.sin(x*2.001))+.17*Math.sin(2.005*x));
 });
 add(time,length,amp,pan,t=>{
   const x=w*t;return (1-Math.exp(-100*t))*Math.exp(-1.55*t)*(.77*Math.sin(x+.85*Math.exp(-5*t)*Math.sin(2*x))+.24*Math.sin(x*1.0025)+.12*Math.sin(2*x));
 });
}
const progression=[
 [38,[54,57,61,64]], [45,[52,56,59,61]], [40,[52,56,59,66]], [42,[52,57,61,68]],
 [38,[54,57,61,64]], [45,[52,56,59,61]], [40,[52,56,59,66]], [40,[52,57,59,66]]
];
const melody=[[73,76,78,76,73],[71,73,76,73,69],[68,71,73,71,68],[69,73,76,78,73]];
function percussion(t,amp){
 add(t,.48,.44*amp,0,s=>(1-Math.exp(-800*s))*Math.sin(tau*(51*s+1.4*(1-Math.exp(-65*s))))*Math.exp(-11*s));
}
function tick(t,gain,pan,long=false){
 let prev=0;add(t,.19,gain,pan,s=>{let n=noise(),y=n-prev;prev=n;return y*Math.exp(-(long?26:75)*s)*Math.min(1,s*1800)});
}
for(let i=0;i<24;i++){
 const t=i*4*beat, [root,keys]=i===23?[33,[52,56,59,61,69]]:progression[i%8];
 const groove=i>=4&&i<22, brk=i===8||i===14||i===20;
 keys.forEach((k,j)=>{
   const p=(j-1.5)*.27;
   note(t+.014*j,k,2.35,.104,p,'piano');
   note(t,k+12,2.88,.033,-p,'pad');
   if(groove)note(t+1.55+.01*j,k,1.02,.047,p,'piano');
 });
 note(t+.012,root,1.64,.245,0,'bass');
 if(groove){
  note(t+beat*2.5,root,.61,.167,0,'bass');
  if(i%2===1)note(t+3.5*beat,root+12,.29,.088,0,'bass');
  for(const q of (brk?[0]:[0,2,2.75]))percussion(t+q*beat,q===0?1:q===2?.83:.52);
  for(const q of (brk?[3]:[1,3])){
   const s=t+q*beat;
   add(s,.15,.071,-.06,x=>Math.sin(195*tau*x)*Math.exp(-23*x));
   for(const offset of [0,.011,.021])add(s+offset,.19,.081,.14,x=>noise()*Math.exp(-26*x));
  }
  for(let j=0;j<8;j++)tick(t+(j/2)*beat+(j%2?.012:0),j%2?.043:.021,j%2?.37:-.41,j===7);
 }else if(i>=2&&i!==23)for(const j of [1,3,5,7])tick(t+j*.5*beat,.028,.34);
 const phrase=melody[i%4];
 if(i<23){
   const pattern=(i<3||i>19||brk)?[0,3]:i%2?[1,2,4]:[0,1,2,3,4];
   for(const j of pattern){
     let at=t+[0,.75,1.5,2.5,3.25][j]*beat;
     const pitch=phrase[j]+(i===11||i===15?12:0);
     note(at,pitch,1.4,.085,.13,'bell');
     note(at+.46875,pitch,1.1,.031,-.52,'bell');
     note(at+.9375,pitch,.78,.013,.52,'bell');
   }
 }else{note(t,73,2,.11,.2,'bell');note(t+.3125,76,1.75,.075,-.23,'bell');}
}
for(const cue of [10,16.5,21,25,35,41.5,50,55.5]){
 add(cue-.43,.47,.055,0,t=>noise()*Math.sin(Math.PI*t/.47)**3*.45);
 note(cue,81,.6,.06,-.05,'bell');
}
const buf=Buffer.alloc(44+size*4);
buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);
buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(rate,24);
buf.writeUInt32LE(4*rate,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(size*4,40);
let energy=0;
for(let i=0;i<size;i++){
 const t=i/rate, env=Math.min(1,t/.1,Math.max(0,(dur-t)/1.63));
 const bump=(t%beat)/beat,duck=1-.16*Math.exp(-bump*6);
 for(let c=0;c<2;c++){
  const v=(c?R:L)[i],out=Math.tanh(v*1.47)*env*duck*.75;
  energy+=out*out;buf.writeInt16LE(Math.round(out*32767),44+i*4+c*2);
 }
}
fs.mkdirSync('public',{recursive:true});
fs.writeFileSync('public/saath.wav',buf);
console.log('PASS original stereo music',10*Math.log10(energy/(size*2)),'dB RMS');
