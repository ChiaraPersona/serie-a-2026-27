'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'pages-reading-preparation-'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const write=(p,d)=>{const file=path.join(temp,p);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(d)+'\n');};
const read=p=>JSON.parse(fs.readFileSync(path.join(temp,p)));
const base='data/generated/readings/',manifest=base+'wire/serie-a-reading-shared-manifest.json';
const run=()=>execFileSync(process.execPath,[path.join(temp,'scripts/prepare-pages-readings.cjs')],{cwd:temp,stdio:'pipe'});
try{
 for(const p of ['scripts/prepare-pages-readings.cjs','scripts/build-reading-shared-data.cjs','scripts/reading-shared-storage.cjs','js/services/reading-shared.js']){
  fs.mkdirSync(path.dirname(path.join(temp,p)),{recursive:true});fs.copyFileSync(path.join(root,p),path.join(temp,p));
 }
 const matches=Array.from({length:4},(_,i)=>({id:'fixture-'+i,competition:'serie-a',status:'scheduled'}));
 write('data/normalized/matches.json',matches);write(base+'index.json',{fixtureIds:matches.map(m=>m.id)});
 const original={teams:[{id:'home',details:'x'.repeat(5000)}],forecastDataset:{probability:62,odds:1.9}};
 for(const m of matches)write(base+'matches/'+m.id+'.json',original);
 // Inputs outside presentation compilation must remain byte-identical.
 for(const p of ['data/normalized/predictions.json','data/normalized/odds.json'])write(p,{frozen:true});
 const protectedFiles=['data/normalized/matches.json','data/normalized/predictions.json','data/normalized/odds.json'];
 const before=new Map(protectedFiles.map(p=>[p,fs.readFileSync(path.join(temp,p))]));
 run();
 for(const m of matches)write(base+'matches/'+m.id+'.json',{...original,teams:[{id:'home',details:'y'.repeat(5000)}]});
 run();
 // Preserve unrelated fixture projections after the day-wide build.
 for(const m of matches.slice(1))write(base+'matches/'+m.id+'.json',original);
 const stale=read(manifest),file=base+'matches/fixture-1.json';
 assert.notEqual(sha(fs.readFileSync(path.join(temp,file))),stale.entries[file].sourceSha256);
 const storage=require(path.join(temp,'scripts/reading-shared-storage.cjs'));
 assert.throws(()=>storage.publicWire(file,fs.readFileSync(path.join(temp,file))),/Rebuild reading shared projections/);
 const sources=new Map(matches.map(m=>{const p=base+'matches/'+m.id+'.json';return [p,fs.readFileSync(path.join(temp,p))];}));
 run();
 const current=read(manifest),{hydrateSync}=require(path.join(temp,'js/services/reading-shared.js'));
 for(const [p,bytes] of sources){
  assert.deepEqual(fs.readFileSync(path.join(temp,p)),bytes,'Canonical fixture changed');
  assert.equal(sha(bytes),current.entries[p].sourceSha256);
  const wire=JSON.parse(storage.publicWire(p,bytes));
  assert.deepEqual(hydrateSync(wire,h=>read(base+'shared/'+h+'.json')),JSON.parse(bytes));
 }
 for(const [p,bytes] of before)assert.deepEqual(fs.readFileSync(path.join(temp,p)),bytes,p+' changed');
 const stable=fs.readFileSync(path.join(temp,manifest));run();assert.deepEqual(fs.readFileSync(path.join(temp,manifest)),stable,'Preparation must be idempotent');
 console.log('PASS Pages preparation repairs restored fixtures, preserves canonical data and is idempotent');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
