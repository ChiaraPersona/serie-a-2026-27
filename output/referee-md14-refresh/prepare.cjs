const fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {identity,parseMatches}=require('../../scripts/referee-stats/import-reading-history');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
async function main(){
 const dir='output/referee-md14-refresh';
 for(const p of ['data/normalized/matches.json','data/generated/reading-referee-history.json','data/sources/referee-assignments-2026-27.json','data/sources/reading-referee-match-history.json'])fs.copyFileSync(p,dir+'/'+p.split('/').at(-1));
 const protectedFiles=['data/normalized/predictions.json',...fs.readdirSync('data/normalized').filter(p=>/^schedina.*\.json$/.test(p)).map(p=>'data/normalized/'+p)];
 write(dir+'/protected-hashes.json',Object.fromEntries(protectedFiles.filter(p=>fs.existsSync(p)).map(p=>[p,crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')])));
 const rows=[
 ['bologna-roma','Matteo Marcenaro',['ZINGARELLI','MORO'],'DI BELLO','GARIGLIO','MAGGIONI'],
 ['monza-como','Edoardo Manedo Mazzoni',['IMPERIALE','FONTEMURATO'],'MASSA','MAZZOLENI','PAGANESSI'],
 ['frosinone-inter','Livio Marinelli',['CECCONI','BERCIGLI'],'MARIANI','CAMPLONE','PATERNA'],
 ['napoli-lecce','Luca Zufferli',['LAUDATO','MINIUTTI'],'DI MARCO','PAIRETTO','GARIGLIO'],
 ['genoa-torino','Marco Di Loreto',['COLAROSSI','BAHRI'],'COLOMBO','MARESCA','MAZZOLENI'],
 ['lazio-atalanta','Juan Luca Sacchi',['COSTANZO','MONDIN'],'AYROLDI','PATERNA','DIONISI'],
 ['juventus-udinese','Rosario Abisso',['ROSSI C.','FONTANI'],'CREZZINI','GHERSINI','CAMPLONE'],
 ['milan-parma','Daniele Chiffi',['MASTRODONATO','GARZELLI'],'MANGANIELLO','PRONTERA','PAIRETTO'],
 ['venezia-sassuolo','Daniele Doveri',['ROSSI M.','BIANCHINI'],'FELICIANI','DIONISI','MERAVIGLIA'],
 ['fiorentina-cagliari','Kevin Bonacina',['ROSSI L.','POLITI'],'GUIDA','DI PAOLO','RUTELLA']];
 const url='https://www.aia-figc.it/news/serie-a-enilive-designazioni-14a-giornata-28895/';
 const response=await fetch(url);if(!response.ok)throw Error('AIA '+response.status);fs.mkdirSync('data/raw/referee-stats/md14-history-2026-12-05',{recursive:true});fs.writeFileSync('data/raw/referee-stats/md14-history-2026-12-05/aia-designations.html.gz',zlib.gzipSync(await response.text()));
 const s=read('data/sources/referee-assignments-2026-27.json');if(s.matchdays.some(d=>d.matchday===14))throw Error('MD14 already exists');
 s.matchdays.push({matchday:14,publishedAt:'2026-12-02',retrievedAt:'2026-12-05',source:{name:'Associazione Italiana Arbitri',sourceType:'aia-figc-designations',url},assignments:rows.map(([fixture,name,assistants,fourthOfficial,varName,avar])=>({matchId:fixture+'-2026-27-md-14',referee:{name,slug:name.toLowerCase().replaceAll(' ','-')},assistants,fourthOfficial,var:varName,avar}))});
 let h=await (await fetch('https://www.calciotel.it/arbitri/?lettera=S')).text();
 const pages=new Set([...h.matchAll(/arbitri\.php\?lettera=S(?:&amp;|&)page=(\d+)/g)].map(m=>Number(m[1])));
 for(const page of pages)if(page!==1)h+=await(await fetch('https://www.calciotel.it/arbitri.php?lettera=S&page='+page)).text();
 fs.writeFileSync('output/referee-md14-refresh/index-s.html',h);
 const links=[...h.matchAll(/<a\b[^>]*href="(\/arbitro\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/gi)].filter(m=>identity(m[2].replace(/<[^>]*>/g,' '))===identity('Juan Luca Sacchi'));
 const profiles=read('data/sources/reading-referee-match-history.json');
 for(const [name,url] of [['Edoardo Manedo Mazzoni','https://www.calciotel.it/arbitro/2786/mazzoni-edoardo-manedo'],['Marco Di Loreto','https://www.calciotel.it/arbitro/2728/di-loreto-marco']]){
  const res=await fetch(url);if(!res.ok)throw Error(res.status+' '+url);const html=await res.text();
  const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().replace(/^Scheda Arbitro:\s*/i,'').replace(/\s*\(Sezione.*$/i,'');if(identity(heading)!==identity(name))throw Error('Identity '+name+' heading='+heading);
  const matches=parseMatches(html).filter(m=>m.date<='2026-12-05');if(!matches.length)throw Error('Empty '+name);
  const slug=name.toLowerCase().replaceAll(' ','-'),rawPath='data/raw/referee-stats/md14-history-2026-12-05/'+slug+'-seed.html.gz';fs.writeFileSync(rawPath,zlib.gzipSync(html));
  if(!profiles.profiles.some(p=>p.refereeSlug===slug))profiles.profiles.push({refereeSlug:slug,name,matches,source:{provider:'Calciotel',url,rawPath,retrievedAt:'2026-12-05',sha256:crypto.createHash('sha256').update(html).digest('hex')}});
 }
 write('data/sources/referee-assignments-2026-27.json',s);write('data/sources/reading-referee-match-history.json',profiles);console.log('Prepared ten official assignments and three exact profile identities');
}
main().catch(e=>{console.error(e);process.exitCode=1});
