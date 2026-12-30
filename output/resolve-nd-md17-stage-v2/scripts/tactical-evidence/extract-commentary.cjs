'use strict';
// Read-only extraction of explicit current-season commentary. No inference from coordinates.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=(root,file)=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
const DATE=/^\d{4}-\d{2}-\d{2}/;
const shotType=type=>/^(?:shot-|goal(?:$|-)|penalty---)/.test(type||'');
function categoryEvidence(text,type){
 const categories=[];
 const add=(category,pattern)=>{const phrase=pattern.exec(text)?.[0];if(phrase)categories.push({category,phrase});};
 add('transition',/following a fast break/i);
 add('set-piece',/following a (?:corner|set piece)|from a direct free kick|from a free kick/i);
 if(type==='goal---free-kick'&&!categories.some(c=>c.category==='set-piece'))categories.push({category:'set-piece',phrase:'Goal - Free-kick (event type)'});
 add('cross',/with a cross/i);
 add('central',/with a through ball/i);
 add('distance',/from outside the box|from more than \d+ yards|from long range/i);
 return categories;
}
function rawPayload(root,source){
 const bytes=fs.readFileSync(path.join(root,source.rawPath)),text=source.rawPath.endsWith('.gz')?zlib.gunzipSync(bytes).toString('utf8'):bytes.toString('utf8');
 if(source.uncompressedSha256&&hash(Buffer.from(text))!==source.uncompressedSha256)throw Error('RAW_HASH_MISMATCH '+source.rawPath);
 const wrapper=JSON.parse(text);return {raw:wrapper.payload||wrapper,wrapper,sha256:hash(bytes)};
}
function extractReport(root,fixture,source){
 const base={fixtureId:fixture.id,date:fixture.date,competition:fixture.competition,season:fixture.season,
  homeTeam:fixture.homeTeam,awayTeam:fixture.awayTeam,acquiredAt:source.acquiredAt||null,
  source:{rawPath:source.rawPath||null,url:source.url||null,provider:source.provider||null},teams:[]};
 const canonicalShots=side=>fixture.teamStats?.[side]?.shots??fixture.matchReport?.observedTeamStatistics?.[side]?.totalShots??fixture.matchReport?.statistics?.shots?.[side==='home'?0:1]??null;
 const empty=reason=>({...base,status:'UNAVAILABLE',reason,teams:['home','away'].map(side=>({teamId:fixture[side+'Team'],canonicalShots:canonicalShots(side),contextShots:[],usable:false,coverage:{status:reason,observedAttempts:null,contextAttempts:null}}))});
 if(source.provider!=='ESPN'||!source.rawPath||!fs.existsSync(path.join(root,source.rawPath)))return empty('NO_EXPLICIT_COMMENTARY');
 const {raw,wrapper,sha256}=rawPayload(root,source),c=raw.header?.competitions?.[0];
 base.source.sha256=sha256;
 base.acquiredAt=wrapper.retrievedAt||source.acquiredAt||null;
 const expectedId=source.providerFixtureId||(()=>{try{return new URL(source.url).searchParams.get('event');}catch{return null;}})()||/^(\d+)\.json/.exec(path.basename(source.rawPath))?.[1];
 const expectedLeague=fixture.competition==='serie-a'?'ita.1':'uefa.champions';
 const valid=c&&String(raw.header.id)===String(expectedId)&&c.date?.slice(0,10)===fixture.date&&raw.header.season?.year===2026&&raw.header.league?.slug===expectedLeague&&c.status?.type?.completed===true&&
  ['home','away'].every(side=>number(c.competitors?.find(t=>t.homeAway===side)?.score)===fixture.score?.[side]);
 if(!valid)return empty('RAW_FIXTURE_ID_DATE_SEASON_OR_SCORE_MISMATCH');
 if(!Array.isArray(raw.commentary)||!raw.commentary.length)return empty('NO_EXPLICIT_COMMENTARY');
 const competitors=new Map(c.competitors.map(t=>[String(t.team.id),t])),nameIds=new Map();
 const addName=(name,id)=>{if(!name)return;const set=nameIds.get(name)||new Set();set.add(String(id));nameIds.set(name,set);};
 for(const [id,t]of competitors){for(const name of [t.team.displayName,t.team.shortDisplayName,t.team.name])addName(name,id);}
 for(const r of raw.rosters||[])if(competitors.has(String(r.team?.id)))for(const name of [r.team.displayName,r.team.shortDisplayName,r.team.name])addName(name,r.team.id);
 const mapped=[],unmapped=[],duplicates=[],seen=new Set();
 for(const entry of raw.commentary){
  const play=entry.play||{},type=play.type?.type||'',text=entry.text||play.text||'';
  if(type==='own-goal'||!shotType(type))continue;
  const id=String(play.id||'');
  if(!id){unmapped.push({sequence:entry.sequence,reason:'MISSING_EVENT_ID'});continue;}
  if(seen.has(id)){duplicates.push(id);continue;}seen.add(id);
  let team=play.team?.id?competitors.get(String(play.team.id)):null;
  if(!team){const ids=nameIds.get(play.team?.displayName);if(ids?.size===1)team=competitors.get([...ids][0]);}
  if(!team){unmapped.push({id,reason:'UNRESOLVED_EXACT_PROVIDER_TEAM'});continue;}
  const teamId=fixture[team.homeAway+'Team'],penalty=type.startsWith('penalty---');
  const evidence=penalty?[]:categoryEvidence(text,type),categories=evidence.map(c=>c.category);
  mapped.push({id,teamId,providerTeamId:String(team.team.id),minute:play.clock?.displayValue||entry.time?.displayValue||null,
   period:play.period?.number||null,type,penalty,isGoal:type.startsWith('goal')||type==='penalty---scored',
   categories,contextEvidence:evidence,text});
 }
 base.teams=['home','away'].map(side=>{
  const teamId=fixture[side+'Team'],events=mapped.filter(e=>e.teamId===teamId),canonical=canonicalShots(side);
  const box=raw.boxscore?.teams?.find(t=>t.homeAway===side||String(t.team?.id)===String(c.competitors.find(t=>t.homeAway===side)?.team?.id));
  const stat=box?.statistics?.find(s=>s.name==='totalShots'),providerShots=number(stat?.value??stat?.displayValue);
  const usable=Number.isInteger(canonical)&&canonical>=0&&canonical===events.length&&providerShots===canonical&&!unmapped.length&&!duplicates.length;
  return {teamId,canonicalShots:canonical,usable,contextShots:usable?events.filter(e=>e.categories.length):[],
   coverage:{status:usable?'RECONCILED':'ATTEMPT_TOTAL_OR_TEAM_JOIN_MISMATCH',observedAttempts:events.length,providerShots,
    contextAttempts:usable?events.filter(e=>e.categories.length).length:null,unmappedEvents:unmapped.length,duplicateEventIds:duplicates.length,
    interpretation:'Categories are overlapping explicit commentary labels; unlabelled attempts have UNKNOWN phase, not open play or zero context.'}};
 });
 base.status=base.teams.every(t=>t.usable)?'RECONCILED':'PARTIAL_OR_UNRECONCILED';
 base.reason=base.status==='RECONCILED'?null:'SEE_TEAM_COVERAGE';
 base.audit={commentaryRows:raw.commentary.length,unmapped,duplicates};
 return base;
}
function extract(root){
 const sa=read(root,'data/normalized/matches.json').filter(f=>f.competition==='serie-a'&&f.season==='2026-27'&&f.status==='finished');
 const manifests=read(root,'data/sources/serie-a-shot-events-manifest-2026-27.json');
 const registry=read(root,'data/sources/champions-pilot-match-stats-2025-27.json').teams;
 const cl=read(root,'data/normalized/champions-league-2026-27.json').fixtures.filter(f=>f.status==='finished').map(f=>{
  const home=registry.find(t=>t.name===f.homeTeam),away=registry.find(t=>t.name===f.awayTeam);
  if(!home||!away)throw Error('UNRESOLVED_CANONICAL_CHAMPIONS_TEAM '+f.id);
  return {...f,homeTeam:home.id,awayTeam:away.id};
 });
 const sources=new Map();
 for(const f of sa){const s=manifests.sources.find(s=>s.fixtureId===f.id);sources.set(f.id,{provider:s?.provider,providerFixtureId:s?.providerFixtureId,url:s?.url||f.resultSource?.url,rawPath:s?.rawSnapshot,
  uncompressedSha256:s?.sha256,acquiredAt:f.resultSource?.retrievedAt||null});}
 for(const f of cl){const file=`data/sources/champions-results-md${String(f.matchday).padStart(2,'0')}-2026-27.json`,d=fs.existsSync(path.join(root,file))?read(root,file):{};
  const row=d.fixtures?.find(r=>r.fixtureId===f.id),report=f.matchReport||row||{};
  sources.set(f.id,{provider:report.rawPath?.endsWith('.json.gz')?'ESPN':null,rawPath:report.rawPath,url:report.sourceUrl,acquiredAt:d.verifiedAt||null});}
 const matches=[...sa,...cl].map(f=>extractReport(root,f,sources.get(f.id)));
 return {schemaVersion:1,season:'2026-27',informationalOnly:true,productionModelInput:false,
  policy:{phase:'Explicit commentary labels only',missing:'Unknown phases stay unknown; unavailable/referee/score conflicts never count as zero',
   identities:'Canonical fixture home/away mapping after raw fixture/date/season/score checks. Provider team IDs or exact declared provider names only.',
   overlappingCategories:true,acquisition:'Explicit raw retrievedAt or canonical results verifiedAt/retrievedAt; null remains null. Consumer must enforce acquiredAt strictly before target fixture.'},matches,
  summary:{fixtures:matches.length,reconciledFixtures:matches.filter(m=>m.status==='RECONCILED').length,
   unavailableFixtures:matches.filter(m=>m.status==='UNAVAILABLE').length,partialFixtures:matches.filter(m=>m.status==='PARTIAL_OR_UNRECONCILED').length,
   usableTeams:matches.flatMap(m=>m.teams).filter(t=>t.usable).length,contextAttempts:matches.flatMap(m=>m.teams).reduce((s,t)=>s+t.contextShots.length,0)}};
}
module.exports={extract,extractReport,categoryEvidence};
if(require.main===module){const root=path.resolve(__dirname,'../..');console.log(JSON.stringify(extract(root).summary,null,2));}
