// Propagate completed Cup results without rebuilding pre-match forecasts or prices.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const write=(f,d)=>{const p=path.join(root,f),old=fs.readFileSync(p,'utf8');const s=JSON.stringify(d,null,old.includes('\n  "')?2:0)+'\n';if(s!==old)fs.writeFileSync(p,s);};
function build(){
 const cup=read('data/normalized/coppa-italia-2026-27.json');
 const completed=new Map(cup.matches.filter(m=>m.status==='finished').map(m=>[m.id,m]));
 const merge=m=>completed.has(m.id)?{...m,...completed.get(m.id)}:m;
 const file='data/normalized/coppa-readings-2026-27.json',readings=read(file);
 for(const f of readings.fixtures){if(!completed.has(f.match.id))continue;f.match=merge(f.match);const p=`data/generated/readings/matches/${f.match.id}.json`;write(p,{cupReading:f});}
 write(file,readings);
 const indexFile='data/generated/readings/index.json',index=read(indexFile);index.matches=index.matches.map(merge);write(indexFile,index);
 const slipFile='data/normalized/schedina-coppa-ottavi.json',slip=read(slipFile);slip.fixtures=slip.fixtures.map(merge);write(slipFile,slip);
 console.log('Coppa: risultati sincronizzati; pronostici e cataloghi preservati.');
}
module.exports={build};if(require.main===module)build();
