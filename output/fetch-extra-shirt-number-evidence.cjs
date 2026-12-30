const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto');
const dir='data/raw/shirt-number-recovery/2026-12-30';
const urls={
 'atalanta.html':'https://www.legaseriea.it/team/ATALANTA/squad',
 'roma.html':'https://www.legaseriea.it/team/ROMA/squad',
 'juventus.html':'https://www.legaseriea.it/team/JUVENTUS/squad',
 'neto-club.html':'https://www.juventus.com/en/teams/first-team-men/squad/norberto-murara-neto',
 'abraham-announcement.html':'https://www.frosinonecalcio.com/abraham-e-giallazzurro/',
 'abraham-number.html':'https://www.derbyderbyderby.it/calciomercato/frosinone-ufficiale-paulos-abraham-e-un-nuovo-calciatore-dei-ciociari-contratto-fino-al-2031/'
};
(async()=>{const results=await Promise.all(Object.entries(urls).map(async([name,url])=>{try{const response=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('HTTP '+response.status);const bytes=Buffer.from(await response.arrayBuffer()),rawSnapshot=dir+'/'+name+'.gz';fs.writeFileSync(rawSnapshot,z.gzipSync(bytes));return {url,rawSnapshot,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),retrievedAt:new Date().toISOString()};}catch(e){return {url,error:e.message};}}));fs.writeFileSync(dir+'/extra-manifest.json',JSON.stringify(results,null,2)+'\n');console.log(results.map(r=>({file:r.rawSnapshot,error:r.error})));})();
