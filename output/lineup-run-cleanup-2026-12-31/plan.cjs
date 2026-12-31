'use strict';
// Inventory, archive small run-level artifacts and verify preservation. No deletion.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),base=path.join(root,'output/lineup-admin'),runs=path.join(base,'runs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=f=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):null;
const relative=f=>path.relative(root,f).replaceAll('\\','/');
function walk(dir){return fs.existsSync(dir)?fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
 const file=path.join(dir,e.name);if(e.isSymbolicLink()||(fs.lstatSync(file).mode&0o170000)===0o120000)throw Error('Link refused: '+file);
 return e.isDirectory()?walk(file):[file];
}):[];}
function inventory(dir,content=false){const digest=crypto.createHash('sha256');let bytes=0,count=0,latest=0;
 for(const f of walk(dir)){const s=fs.statSync(f);bytes+=s.size;count++;latest=Math.max(latest,s.mtimeMs);digest.update(JSON.stringify([relative(f),s.size,s.mtimeMs,...(content?[hash(fs.readFileSync(f))]:[])]));}
 return {bytes,count,latest,digest:digest.digest('hex')};
}
function latestAnalyses(){const result={};for(const d of walk(path.join(base,'drafts')).map(read).filter(d=>d&&d.actor!=='preview-test').sort((a,b)=>b.createdAt.localeCompare(a.createdAt))){
 if(result[d.fixtureId])continue;const r=read(path.join(runs,d.id,'lineup-admin-report.json'));if(r?.status==='completed'&&r.fixtureId===d.fixtureId&&r.after)result[d.fixtureId]={id:d.id,reportHash:hash(Buffer.from(JSON.stringify(r)))};
 }return result;}
function preservation(kept){return {data:inventory(path.join(root,'data')),drafts:inventory(path.join(base,'drafts'),true),calculationInputs:inventory(path.join(base,'calculation-inputs'),true),kept:Object.fromEntries(kept.map(id=>[id,inventory(path.join(runs,id))])),latestAnalyses:latestAnalyses()};}
if(process.argv.includes('--verify')){
 const plan=read(path.join(__dirname,'plan.json'));const after=preservation(plan.kept.map(r=>r.id));
 if(JSON.stringify(after)!==JSON.stringify(plan.preserved))throw Error('Preservation fingerprint changed');
 const remaining=fs.readdirSync(runs).sort();if(JSON.stringify(remaining)!==JSON.stringify(plan.kept.map(r=>r.id).sort()))throw Error('Unexpected remaining runs');
 for(const row of plan.candidates)for(const a of row.archived){if(hash(fs.readFileSync(path.join(__dirname,a.target)))!==a.sha256)throw Error('Archive mismatch');}
 const result={verifiedAt:new Date().toISOString(),removedRuns:plan.candidates.length,removedBytes:plan.candidates.reduce((s,r)=>s+r.bytes,0),archivedBytes:plan.candidates.flatMap(r=>r.archived).reduce((s,r)=>s+r.bytes,0),preservedDrafts:after.drafts.count,preservedDataFiles:after.data.count,preservedCompletedRuns:plan.kept.length,preservationVerified:true,latestAnalyses:after.latestAnalyses};
 fs.writeFileSync(path.join(__dirname,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}else{
 const drafts=walk(path.join(base,'drafts')).map(read),rows=fs.readdirSync(runs,{withFileTypes:true}).map(e=>{
 if(!e.isDirectory()||!/^[-a-f0-9]{36}$/.test(e.name))throw Error('Unexpected run entry');const id=e.name,dir=path.join(runs,id),report=read(path.join(dir,'lineup-admin-report.json')),input=read(path.join(dir,'input.json')),draft=drafts.find(d=>d.id===id)||input?.draft;
 if(!draft)throw Error('Missing run identity');const info=inventory(dir);return {id,path:dir,actor:draft.actor,status:report?.status||'no-report',fixtureId:draft.fixtureId,...info,eligible:(draft.actor==='preview-test'||['failed','no-report'].includes(report?.status||'no-report'))&&!report?.published&&!report?.promoted};
 });
 const candidates=rows.filter(r=>r.eligible),kept=rows.filter(r=>!r.eligible),ids=candidates.map(r=>r.id),references=[];
 // Saved reports and explicit draft dependencies must not point into deleted runs.
 function inspect(value,owner,field=''){if(typeof value==='string'){for(const id of ids)if(value.includes(id)&&!(['id','draftId'].includes(field)&&owner===id))references.push({owner,field,id});}else if(Array.isArray(value))value.forEach(v=>inspect(v,owner,field));else if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))inspect(v,owner,k);}
 drafts.forEach(d=>inspect(d,d.id));for(const row of kept){for(const f of ['lineup-admin-report.json','input.json','preview.json']){const obj=read(path.join(row.path,f));if(obj)inspect(obj,row.id);}}
 if(references.length)throw Error('External run dependencies: '+JSON.stringify(references));
 if(cp.execFileSync('git',['ls-files','--','output/lineup-admin/runs'],{cwd:root,encoding:'utf8'}).trim())throw Error('Tracked run files detected');
 for(const row of candidates){if(Date.now()-row.latest<3600000)throw Error('Recently changed run');row.archived=[];
  for(const entry of fs.readdirSync(row.path,{withFileTypes:true}).filter(e=>e.isFile())){const source=path.join(row.path,entry.name),bytes=fs.readFileSync(source),target='retained-metadata/'+row.id+'/'+entry.name;
   fs.mkdirSync(path.dirname(path.join(__dirname,target)),{recursive:true});fs.writeFileSync(path.join(__dirname,target),bytes);row.archived.push({target,bytes:bytes.length,sha256:hash(bytes)});
  }
 }
 const plan={createdAt:new Date().toISOString(),root,runsRoot:runs,candidates,kept,references,preserved:preservation(kept.map(r=>r.id))};fs.writeFileSync(path.join(__dirname,'plan.json'),JSON.stringify(plan,null,2));
 console.log(JSON.stringify({candidates:candidates.map(r=>({id:r.id,actor:r.actor,status:r.status,bytes:r.bytes})),kept:kept.length,bytes:candidates.reduce((s,r)=>s+r.bytes,0),archiveBytes:candidates.flatMap(r=>r.archived).reduce((s,r)=>s+r.bytes,0),drafts:plan.preserved.drafts.count,latestAnalyses:plan.preserved.latestAnalyses},null,2));
}
