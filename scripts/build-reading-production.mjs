import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {productionObservations} from '../js/pages/reading-detail/recent-production.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,''));
export function build(){
 const matches=read('data/normalized/matches.json'),assist=read('data/sources/serie-a-assist-observations-2026-27.json'),xg=read('data/sources/serie-a-goal-xg-observations-2026-27.json');
 const dir=path.join(root,'data/generated/reading-production');fs.mkdirSync(dir,{recursive:true});let count=0;
 for(const fixture of matches.filter(m=>m.competition==='serie-a')){
  const value={schemaVersion:1,competition:'serie-a',fixtureId:fixture.id,cutoffDate:fixture.date||null,rows:productionObservations(fixture,matches,assist,xg)};
  const file=path.join(dir,fixture.id+'.json'),text=JSON.stringify(value)+'\n';
  if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==text)fs.writeFileSync(file,text);count++;
 }
 console.log(`Produzione recente: ${count} proiezioni Serie A; nessun ricalcolo previsionale.`);
}
if(path.resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))build();
