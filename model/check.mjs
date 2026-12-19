// Node 22+. Run from the root with: node model/check.mjs
// Execute only our checked-in JS. The external artifact remains numeric data.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
const engine=html.split('<script>')[1].split('const $=')[0];
const {readForest,transform,UPSTREAM,MODEL_HASH,TREES}=new Function(engine+';return {readForest,transform,UPSTREAM,MODEL_HASH,TREES}')();
const rows=JSON.parse(html.match(/const samples=(.*?);/)[1]);
const generator=Buffer.from(html.match(/const GENERATOR='([^']+)'/)[1],'base64');
assert.equal(createHash('sha256').update(generator).digest('hex'),'787d64961fa6f54c42ed9a6f7662e1befb9903969995bc3915148b1671a421f7');
assert.equal(TREES.length,100);
assert.equal(TREES.reduce((n,t)=>n+t[2],0),41362);
const data=process.argv[2]?new Uint8Array(await readFile(process.argv[2])).buffer:await (await fetch(UPSTREAM)).arrayBuffer();
const rf=await readForest(data);
const expected=[0,0.2592622950819672,1];
rows.forEach((row,i)=>{
 const x=transform(row),y=rf(x);
 assert.equal(x.length,22);
 assert.equal(y.model,MODEL_HASH);
 assert.equal(y.scores.length,100);
 assert.ok(Math.abs(y.score-expected[i])<1e-10);
 assert.deepEqual(y.prediction,[Number(expected[i]>.5)]);
});
assert.throws(()=>transform([]));
assert.throws(()=>transform([1e9,...rows[0].slice(1)]));
assert.throws(()=>rf(Array(21).fill(0)));
assert.throws(()=>rf(Array(22).fill(NaN)));
assert.throws(()=>rf(Array(22).fill(1.01)));
new Uint8Array(data)[8]^=1;
await assert.rejects(readForest(data),/integrity/);
console.log('All checks passed for '+MODEL_HASH);