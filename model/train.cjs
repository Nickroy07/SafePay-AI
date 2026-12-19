// Node 22+. Refit the generator from the published architecture, without loading Python objects.
// Input: the upstream 20,000-row, comma-separated synthetic dataset.
function train(csv) {
  let state = 42;
  const rand = () => ((state = (Math.imul(1664525,state)+1013904223)>>>0)+0.5)/4294967296;
  const normal = () => Math.sqrt(-2*Math.log(rand())) * Math.cos(6.283185307179586*rand());
  const rows = csv.trim().split('\n').slice(1).map(row=>row.split(','));
  if(rows.length!==20000) throw Error('Unexpected training corpus');
  const numeric = [0,1,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19];
  const limits = numeric.map(i=>{const v=rows.map(r=>Number(r[i]));return [Math.min(...v),Math.max(...v)]});
  const corpus = rows.map(r=>[...numeric.map((i,j)=>(+r[i]-limits[j][0])/(limits[j][1]-limits[j][0])),
    +(r[2]==='suspicious'),+(r[2]==='verified'),+(r[6]==='normal'),+(r[6]==='unusual')]);
  for(let i=corpus.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[corpus[i],corpus[j]]=[corpus[j],corpus[i]]}
  const vec=n=>new Float64Array(n);
  function layer(n,m){
    const count=(n+1)*m,w=vec(count),g=vec(count),a=vec(count),v=vec(count);
    for(let i=0;i<n*m;i++)w[i]=(2*rand()-1)*Math.sqrt(6/(n+m));
    let step=0;
    function forward(x){
      const y=w.slice(n*m);
      for(let i=0,k=0;i<n;i++)for(let j=0;j<m;j++,k++)y[j]+=x[i]*w[k];
      return y;
    }
    function back(x,dy,update){
      const dx=vec(n);
      for(let i=0,k=0;i<n;i++){
        let sum=0;
        for(let j=0;j<m;j++,k++){
          sum+=w[k]*dy[j];
          if(update)g[k]+=dy[j]*x[i];
        }
        dx[i]=sum;
      }
      if(update)for(let j=0;j<m;j++)g[n*m+j]+=dy[j];
      return dx;
    }
    function adam(batch){
      step++;
      const rate=.0002*Math.sqrt(1-.999**step)/(1-.5**step);
      for(let i=0;i<count;i++){
        const d=g[i]/batch;
        a[i]=.5*a[i]+.5*d;v[i]=.999*v[i]+.001*d*d;
        w[i]-=rate*a[i]/(Math.sqrt(v[i])+1e-7);g[i]=0;
      }
    }
    return {forward,back,adam,w};
  }
  function network(n,m){
    const one=layer(n,128),two=layer(128,m);
    function run(x){
      const h=one.forward(x);
      for(let i=0;i<h.length;i++)if(h[i]<0)h[i]*=.2;
      const y=two.forward(h);
      for(let j=0;j<m;j++)y[j]=1/(1+Math.exp(-y[j]));
      return {x,h,y};
    }
    function backward({x,h},delta,update){
      const dh=two.back(h,delta,update);
      for(let i=0;i<128;i++)if(h[i]<0)dh[i]*=.2;
      return one.back(x,dh,update);
    }
    return {run,backward,step:b=>{one.adam(b);two.adam(b)},weights:()=>[...one.w,...two.w]};
  }
  const G=network(100,22),D=network(22,1),noise=()=>Float64Array.from({length:100},normal);
  for(let epoch=0;epoch<1000;epoch++){
    for(let real=1;real>=0;real--){
      for(let s=0;s<32;s++){
        const x=real?corpus[Math.floor(rand()*16000)].map(v=>v+.01*normal()):G.run(noise()).y;
        const t=D.run(x);
        D.backward(t,[t.y[0]-(real*.9+.1*rand())],true);
      }
      D.step(32);
    }
    for(let s=0;s<64;s++){
      const f=G.run(noise()),d=D.run(f.y),delta=D.backward(d,[d.y[0]-1],false);
      for(let j=0;j<22;j++)delta[j]*=f.y[j]*(1-f.y[j]);
      G.backward(f,delta,true);
    }
    G.step(64);
  }
  const weights=new Float32Array(G.weights());
  if(!weights.every(Number.isFinite))throw Error('invalid generator');
  return new Uint8Array(weights.buffer);
}
const fs=require('node:fs');const weights=train(fs.readFileSync(process.argv[2],'utf8'));fs.writeFileSync(process.argv[3],Buffer.from(weights).toString('base64'));console.log(require('node:crypto').createHash('sha256').update(weights).digest('hex'));