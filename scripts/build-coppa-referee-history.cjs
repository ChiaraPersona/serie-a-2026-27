const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {analyze}=require('./referee-stats/reading-analysis');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const plain=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ').trim();
function build(){
 const assignments=read('data/sources/coppa-referee-assignments-2026-27.json'),manifest=read('data/raw/coppa-referees/2026-12-01/manifest.json');
 const fixtures=assignments.fixtures.map(a=>{
  const sources=manifest.filter(s=>s.slug===a.referee.slug&&!s.error);assert.equal(sources.length,2);
  const html=provider=>zlib.gunzipSync(fs.readFileSync(path.join(root,sources.find(s=>s.provider===provider).file))).toString();
  const secondary=new Map(html('statcaddie').split('Latest first.')[1].split(/<div role="row"/).slice(2).flatMap(row=>{
   const cells=row.split(/<div[^>]*role="cell"[^>]*>/).slice(1).map(plain);if(cells.length!==6)return [];
   const d=cells[0].match(/(\d{1,2}) (Aug|Sep|Oct|Nov|Dec)$/);if(!d)return [];
   const months={Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'},date=`2026-${months[d[2]]}-${d[1].padStart(2,'0')}`;
   return [[date,{fouls:/^\d+$/.test(cells[4])?Number(cells[4]):null,cardDisplay:cells[1],dismissals:Number(cells[2]),penaltiesAwarded:cells[5].match(/^\d+/)?Number(cells[5].match(/^\d+/)[0]):null}]];
  }));
  const primary=html('calciotel').split('Elenco generale gare dirette')[1];
  const rows=[...primary.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].flatMap(([,row])=>{
   const c=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>plain(m[1]));
   if(c.length!==8||c[0]!=='2026/27'||!['Serie A','Serie B'].includes(c[2]))return [];
   const [day,month,year]=c[1].split('/'),date=`${year}-${month}-${day}`,teams=c[3].split(/\s+-\s+/),score=c[4].match(/(\d+)\s*-\s*(\d+)/),other=secondary.get(date);
   assert(score&&teams.length===2);if(!(date<a.date))return [];
   const reds=Number(c[6]);if(other){assert.equal(reds,other.dismissals);assert.equal(Number(c[7]),other.penaltiesAwarded);}
   return [{date,season:'2026/27',competition:c[2],home:teams[0],away:teams[1],score:{home:Number(score[1]),away:Number(score[2])},yellowCards:Number(c[5]),dismissals:reds,secondYellowCards:reds?null:0,directRedCards:reds?null:0,penaltiesAwarded:Number(c[7]),fouls:other?.fouls??null,notes:other?.cardDisplay&&other.cardDisplay.split('-').map(Number).reduce((a,b)=>a+b,0)!==Number(c[5])?['Il display secondario conta anche la seconda ammonizione: mantenuti i gialli ordinari del registro primario.']:[]}];
  }).sort((a,b)=>b.date.localeCompare(a.date));
  assert(rows.length>=7);assert.equal(new Set(rows.map(r=>r.date)).size,rows.length);
  const analysis=analyze(rows,a.date);analysis.seasonLabel=`2026/27 · Serie A + Serie B · ${rows.length} gare`;analysis.seasonCoverage='LEAGUE_MATCHES_RECONCILED';analysis.limitations='Campionati Serie A e Serie B separati dalla Coppa Italia. Secondi gialli non sommati due volte; dettaglio espulsioni N/D quando non esposto.';
  return {fixtureId:a.matchId,competition:'coppa-italia',refereeSlug:a.referee.slug,refereeName:a.referee.name,cutoffDate:a.date,rows,analysis,competitionSamples:['Serie A','Serie B'].map(competition=>({competition,...analyze(rows.filter(r=>r.competition===competition),a.date).seasonal})),sources,informationalOnly:true,predictionEligible:false};
 });
 const output={schemaVersion:1,asOf:'2026-12-01',fixtures};fs.writeFileSync(path.join(root,'data/normalized/coppa-referee-history-2026-27.json'),JSON.stringify(output,null,2)+'\n');
 console.log(fixtures.map(f=>({name:f.refereeName,n:f.rows.length,yellows:f.analysis.seasonal.yellowCards.average,reds:f.analysis.seasonal.dismissals.average,fouls:f.analysis.seasonal.fouls.average,penalties:f.analysis.seasonal.penaltiesAwarded.average})));return output;
}
module.exports={build};if(require.main===module)build();
