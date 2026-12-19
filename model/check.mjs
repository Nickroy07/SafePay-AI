// Node 22+. Run from the root with: node model/check.mjs
// Execute only our checked-in JS. The external artifact remains numeric data.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
const engine=html.split('<script>')[1].split('const $=')[0];
const {readForest,readNumericForest,transform,UPSTREAM,MODEL_HASH,NUMERIC_MODEL_HASH,NUMERIC_MODEL_BYTES,MODEL_VERSION,RESULT_STATES,TREES}=new Function(engine+';return {readForest,readNumericForest,transform,UPSTREAM,MODEL_HASH,NUMERIC_MODEL_HASH,NUMERIC_MODEL_BYTES,MODEL_VERSION,RESULT_STATES,TREES}')();
const rows=JSON.parse(html.match(/const samples=(.*?);/)[1]);
const generator=Buffer.from(html.match(/const GENERATOR='([^']+)'/)[1],'base64');
assert.equal(createHash('sha256').update(generator).digest('hex'),'787d64961fa6f54c42ed9a6f7662e1befb9903969995bc3915148b1671a421f7');
assert.equal(TREES.length,100);
assert.equal(TREES.reduce((n,t)=>n+t[2],0),41362);

// Verify self-hosted pure-numeric forest (primary artifact)
const numBuf=await readFile(new URL('../docs/model/safepay-rf-100.bin',import.meta.url));
assert.equal(numBuf.byteLength,NUMERIC_MODEL_BYTES);
assert.equal(createHash('sha256').update(numBuf).digest('hex'),NUMERIC_MODEL_HASH);
const numAb=numBuf.buffer.slice(numBuf.byteOffset,numBuf.byteOffset+numBuf.byteLength);
const numRf=await readNumericForest(numAb);

// Verify upstream pinned artifact (fallback)
const data=process.argv[2]?new Uint8Array(await readFile(process.argv[2])).buffer:await (await fetch(UPSTREAM)).arrayBuffer();
const rf=await readForest(data);
const expected=[0,0.2592622950819672,1];
rows.forEach((row,i)=>{
 const x=transform(row),y=rf(x),yn=numRf(x);
 assert.equal(x.length,22);
 assert.equal(y.model,MODEL_HASH);
 assert.equal(yn.numericModel,NUMERIC_MODEL_HASH);
 assert.equal(yn.version,MODEL_VERSION);
 assert.equal(y.scores.length,100);
 assert.equal(yn.scores.length,100);
 assert.ok(Math.abs(y.score-expected[i])<1e-10);
 assert.equal(yn.score,y.score);
 assert.deepEqual(yn.scores,y.scores);
 assert.deepEqual(y.prediction,[Number(expected[i]>.5)]);
 assert.equal(yn.state,expected[i]>.5?RESULT_STATES.elevated:RESULT_STATES.low);
});

// Input validation checks (must name offending field / fail loudly)
assert.throws(()=>transform([]),/Expected 20/);
assert.throws(()=>transform([1e9,...rows[0].slice(1)]),/Amount/);
assert.throws(()=>transform([NaN,...rows[0].slice(1)]),/Amount/);
assert.throws(()=>transform([rows[0][0],1.5,...rows[0].slice(2)]),/Frequency.*whole/);
assert.throws(()=>transform([rows[0][0],rows[0][1],'bogus',...rows[0].slice(3)]),/Recipient status/);
assert.throws(()=>rf(Array(21).fill(0)));
assert.throws(()=>rf(Array(22).fill(NaN)));
assert.throws(()=>rf(Array(22).fill(1.01)));
assert.throws(()=>numRf(Array(22).fill(-0.01)));

// Tamper rejection checks on BOTH numeric and upstream artifacts
const badNum=new Uint8Array(numAb.slice(0));
badNum[40]^=1;
await assert.rejects(readNumericForest(badNum.buffer),/integrity/);
new Uint8Array(data)[8]^=1;
await assert.rejects(readForest(data),/integrity/);
console.log('All checks passed for '+MODEL_VERSION+' (numeric '+NUMERIC_MODEL_HASH.slice(0,12)+'... / upstream '+MODEL_HASH.slice(0,12)+'...)');