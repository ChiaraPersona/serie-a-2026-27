const fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
(async()=>{
 const url='https://www.datasport.it/calcio/arbitri/Sacchi-Juan-luca-30.html',res=await fetch(url);if(!res.ok)throw Error(res.status);const html=await res.text();
 const {clean,parseDatasport}=require('../../scripts/referee-stats/history-parsers.cjs');
 fs.writeFileSync('output/referee-md14-refresh/sacchi-datasport.html',html);
 if(!/Juan Luca Sacchi/i.test(clean(html)))throw Error('Identity mismatch');
 const matches=parseDatasport(html);if(!matches.length)throw Error('No matches');
 const rawPath='data/raw/referee-stats/md14-history-2026-12-05/juan-luca-sacchi-datasport.html.gz';fs.writeFileSync(rawPath,zlib.gzipSync(html));
 const path='data/raw/referee-stats/md14-history-2026-12-05/manifest.json',manifest=JSON.parse(fs.readFileSync(path));manifest.push({refereeId:'juan-luca-sacchi',provider:'datasport',url,rawPath,retrievedAt:new Date().toISOString(),sha256:crypto.createHash('sha256').update(html).digest('hex'),rows:matches.length});fs.writeFileSync(path,JSON.stringify(manifest,null,2)+'\n');console.log('Verified Sacchi: '+matches.length+' matches');
})().catch(e=>{console.error(e);process.exitCode=1});
