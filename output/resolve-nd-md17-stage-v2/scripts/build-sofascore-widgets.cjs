// Presentation-only crosswalk. Never imports scores or changes canonical fixtures.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,''));
const aliases={
 'AC Milan':'milan','AS Roma':'roma','SSC Napoli':'napoli',
 'Atlético Madrid':'Atlético de Madrid','Club Brugge KV':'Club Brugge',
 'FC Barcelona':'Barcelona','FC Bayern München':'Bayern München','FC Porto':'Porto',
 'LOSC Lille':'Lille','Liverpool FC':'Liverpool','RB Leipzig':'Leipzig','RC Lens':'Lens',
 'SK Slavia Praha':'Slavia Praha','Sabah FK':'Sabah','VfB Stuttgart':'Stuttgart',
 'Viking FK':'Viking','ŠK Slovan Bratislava':'Slovan Bratislava'
};
function completedRounds(matches){
 const counts=new Map();
 for(const match of matches){const day=counts.get(match.matchday)||{total:0,finished:0};day.total++;if(match.status==='finished')day.finished++;counts.set(match.matchday,day);}
 return [...counts].filter(([,d])=>d.total===d.finished).map(([day])=>day).sort((a,b)=>a-b);
}
function build(){
 const source=read('data/sources/sofascore-widget-fixtures-2026-27.json');
 const teams=read('data/normalized/teams.json');
 const canonical={'serie-a':read('data/normalized/matches.json'),champions:read('data/normalized/champions-league-2026-27.json').fixtures};
 const fixtures={},coverage={};
 for(const [competition,matches] of Object.entries(canonical)){
  const resolve=name=>competition==='serie-a'?(aliases[name]||name.toLowerCase()):(name==='AS Roma'?'Roma':name==='SSC Napoli'?'Napoli':aliases[name]||name);
  const index=new Map(matches.map(m=>[`${m.matchday}|${m.homeTeam}|${m.awayTeam}`,m]));
  const completedMatchdays=completedRounds(matches);
  let matched=0,eligible=0;
  for(const row of source.competitions[competition]){
   const sides=row.teams.replace(/^Favourite /,'').split(' - ');
   if(sides.length!==2)throw Error('Ambiguous sides: '+row.teams);
   const match=index.get(`${row.round}|${resolve(sides[0])}|${resolve(sides[1])}`);
   if(!match)throw Error(`Unmatched ${competition} MD${row.round}: ${row.teams}`);
   if(fixtures[match.id])throw Error('Duplicate fixture '+match.id);
   const url=new URL(row.url),eventId=Number(url.hash.replace('#id:',''));
   if(url.origin!=='https://www.sofascore.com'||!url.pathname.startsWith('/football/match/')||!Number.isSafeInteger(eventId)||eventId<=0)throw Error('Invalid event URL');
   const homeName=competition==='serie-a'?teams.find(t=>t.id===match.homeTeam)?.name:match.homeTeam;
   const awayName=competition==='serie-a'?teams.find(t=>t.id===match.awayTeam)?.name:match.awayTeam;
   if(!homeName||!awayName)throw Error('Unknown team identity '+match.id);
   const enabled=!completedMatchdays.includes(match.matchday);
   fixtures[match.id]={competition,matchday:match.matchday,homeName,awayName,eventId,url:row.url,enabled};
   matched++;if(enabled)eligible++;
  }
  if(matched!==matches.length)throw Error(`Incomplete ${competition}: ${matched}/${matches.length}`);
  coverage[competition]={total:matches.length,matched,eligible,completedMatchdays};
 }
 const output={schemaVersion:1,season:source.season,coverage,fixtures};
 const target=path.join(root,'data/generated/sofascore-widget-fixtures.json');
 const text=JSON.stringify(output,null,2)+'\n';
 if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==text)fs.writeFileSync(target,text);
 return output;
}
module.exports={build,completedRounds};
if(require.main===module)console.log(JSON.stringify(build().coverage));
