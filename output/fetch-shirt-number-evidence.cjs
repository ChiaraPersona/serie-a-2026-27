const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto');
const dir='data/raw/shirt-number-recovery/2026-12-30';
fs.mkdirSync(dir,{recursive:true});
const urls={
 'numbering-august.pdf':'https://images.legaseriea.it/image/private/fl_attachment/prd/iemie7278cw5kgsjii2k.pdf',
 'numbering-october.pdf':'https://images.legaseriea.it/image/private/fl_attachment/prd/qlcieh0knwzbdcpvihtj.pdf',
 'torino-numbers.html':'https://www.toro.it/toro/primo-piano/numeri-maglia-torino-2026-2027/1430447/',
 'lazio-numbers.html':'https://www.sololalazio.it/2026/09/04/lazio-i-numeri-ufficiali-della-stagione-2026-2027/',
 'russo.html':'https://www.iamcalcio.it/vco/giocatore/68324-alessandro-russo',
 'lolic.html':'https://www.footmercato.net/club/frosinone-calcio/effectif/',
 'udinese-uefa.html':'https://www.uefa.com/nationalassociations/teams/51310--udinese/squad/',
 'borrelli-report.pdf':'https://images.legaseriea.it/image/private/fl_attachment/prd/mv8whwg0uq9wt2ndixnj.pdf',
 'lecce-numbers.html':'https://www.leccesette.it/news/187056950790/lecce-ufficiali-i-numeri-di-maglia-per-la-serie-a-202627',
 'sugawara-update.html':'https://www.agenziagiornalisticaopinione.it/opinionmix/lega-serie-a-aggiornamenti-numerazioni-maglie-2026-2027-nuovi-numeri-per-14-calciatori/'
};
for(const team of ['bologna','cagliari','genoa','lazio','lecce','monza','parma','udinese','sassuolo','frosinone'])urls[team+'.html']='https://www.legaseriea.it/team/'+team.toUpperCase()+'/squad';
(async()=>{
 const results=await Promise.all(Object.entries(urls).map(async([name,url])=>{
  try{const response=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('HTTP '+response.status);const bytes=Buffer.from(await response.arrayBuffer()),rawSnapshot=dir+'/'+name+'.gz';fs.writeFileSync(rawSnapshot,z.gzipSync(bytes));return {url,rawSnapshot,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),retrievedAt:new Date().toISOString()};}
  catch(e){return {url,error:e.message};}
 }));
 fs.writeFileSync(dir+'/manifest.json',JSON.stringify(results,null,2)+'\n');
 console.log(JSON.stringify(results.map(r=>({file:r.rawSnapshot,error:r.error,bytes:r.bytes})),null,2));
})();
