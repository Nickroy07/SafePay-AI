// Reproduce the synthetic replay and compare both model representations. Node 22+.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
const engine=html.split('<script>')[1].split('const $=')[0];
const {readForest,readNumericForest,transform,UPSTREAM,REF,MODEL_VERSION,NUMERIC_MODEL_HASH}=
  new Function(engine+';return {readForest,readNumericForest,transform,UPSTREAM,REF,MODEL_VERSION,NUMERIC_MODEL_HASH}')();
const source='https://raw.githubusercontent.com/Shabopp/FraudDetectionUsingGAN/'+REF+'/AI_model_Py_Scripts/fraud_dataset_Generator_using_numpy.csv';
async function get(url,file){
  if(file)return new Uint8Array(await readFile(file)).buffer;
  const res=await fetch(url,{signal:AbortSignal.timeout(45000)});
  if(!res.ok)throw Error(url+' returned '+res.status);
  return res.arrayBuffer();
}
const [raw,original,numeric]=await Promise.all([get(source,process.argv[2]),
  get(UPSTREAM,process.argv[3]).then(readForest),
  get(null,new URL('../docs/model/safepay-rf-100.bin',import.meta.url)).then(readNumericForest)]);
const hash=createHash('sha1').update('blob '+raw.byteLength+'\0').update(new Uint8Array(raw)).digest('hex');
assert.equal(hash,'dfbe36ed61fc8d0edfdc68f2ca0ce12a173f384d','Unexpected upstream CSV');
const lines=new TextDecoder().decode(raw).trim().split(/\r?\n/);
assert.equal(lines.shift().split(',').at(-1),'Label');
assert.equal(lines.length,20000);
const sweep=[.1,.2,.3,.4,.5,.6,.7,.8,.9].map(threshold=>({threshold,tp:0,tn:0,fp:0,fn:0}));
let compared=0;
const pairs=[];
for(const line of lines){
  const row=line.split(',').map((v,i)=>i===2||i===6?v:Number(v));
  assert.equal(row.length,21);
  const label=row.pop();
  assert.ok(label===0||label===1);
  const features=transform(row),a=numeric(features),b=original(features);
  pairs.push({features,label});
  assert.equal(a.score,b.score);
  assert.deepEqual(a.scores,b.scores);
  assert.deepEqual(a.paths,b.paths);
  compared++;
  for(const counts of sweep)counts[a.score>counts.threshold?(label?'tp':'fp'):(label?'fn':'tn')]++;
}
// Pair each record with the next record's complete location encoding.
// Keep the original target to measure sensitivity to a misattached signal.
const swapped=sweep.map(({threshold})=>({threshold,tp:0,tn:0,fp:0,fn:0}));
let changedLocations=0;
for(const [i,{features,label}] of pairs.entries()){
  const x=features.slice(0,20).concat(pairs[(i+1)%pairs.length].features.slice(20));
  if(x[20]!==features[20]||x[21]!==features[21])changedLocations++;
  const a=numeric(x);
  for(const counts of swapped)counts[a.score>counts.threshold?(label?'tp':'fp'):(label?'fn':'tn')]++;
}
const report={version:MODEL_VERSION,numericHash:NUMERIC_MODEL_HASH,source,csvBlob:hash,compared,changedLocations,sweep,swapped};
console.log('METRICS '+JSON.stringify(report));
const embedded=html.match(/const replayEvidence=(.*?);/);
assert.ok(embedded,'Missing evidence snapshot');
assert.deepEqual(JSON.parse(embedded[1]),report,'Rebuild the evidence snapshot after any model or data change');
console.log('PASS 20,000 exact tree and path comparisons, 20,000 location swaps and both threshold sweeps');
