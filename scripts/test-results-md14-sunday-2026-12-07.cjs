'use strict';
const fs=require('./output-snapshot-fs.cjs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');const dir='output/md14-results-sunday-2026-12-07',read=f=>JSON.parse(fs.readFileSync(f,'utf8')),before=read(dir+'/matches-before.json'),baseline=read(dir+'/baseline.json'),matches=read('data/normalized/matches.json');
for(const [slug,h,a]of [['genoa-torino',2,2],['juventus-udinese',4,0],['lazio-atalanta',2,2],['milan-parma',1,0]]){const m=matches.find(m=>m.id===slug+'-2026-27-md-14');assert.equal(m.status,'finished');assert.deepEqual(m.score,{home:h,away:a});const goals={home:0,away:0};for(const g of m.scorers){let side=g.team===m.homeTeam?'home':'away';if(g.ownGoal)side=side==='home'?'away':'home';goals[side]++;}assert.deepEqual(goals,m.score);for(const side of ['home','away']){assert.equal(m.playerStats[side].filter(p=>p.starter).length,11);for(const [pf,tf]of [['shots','shots'],['shotsOnTarget','shotsOnTarget'],['foulsCommitted','fouls'],['hitWoodwork','hitWoodwork']])assert.equal(m.playerStats[side].reduce((n,p)=>n+p[pf],0),m.teamStats[side][tf]);}}
assert.deepEqual(matches.filter(m=>!baseline.matchIds.includes(m.id)),before.filter(m=>!baseline.matchIds.includes(m.id)));
const concurrent=process.argv.includes('--preserve-concurrent-venezia');
for(const [f,h]of Object.entries(baseline.protectedHashes)){
 const actual=crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');if(actual===h)continue;
 assert(concurrent,'Changed pre-match archive: '+f);
 const original=require('node:child_process').execFileSync('git',['show','HEAD:'+f],{maxBuffer:256*1024*1024});
 assert.equal(crypto.createHash('sha256').update(original).digest('hex'),h,'Concurrent baseline must match original HEAD');
 const prior=JSON.parse(original),next=read(f),other=rows=>rows.filter(r=>r.matchId!=='venezia-sassuolo-2026-27-md-14');
 if(f.endsWith('/predictions.json'))assert.deepEqual(other(next.predictions),other(prior.predictions));
 else if(f.endsWith('/readings.json'))assert.deepEqual(other(next),other(prior));
 else if(f.endsWith('/official-lineups-2026-27.json'))assert.deepEqual(other(next.fixtures),other(prior.fixtures));
 else if(next.marketCatalog){assert.deepEqual(other(next.marketCatalog.matches),other(prior.marketCatalog.matches));if(next.slips)assert.deepEqual(next.slips,prior.slips);}
 else assert.fail('Unexpected concurrent archive change: '+f);
}
const {calculateStandings}=require('./standings'),teams=read('data/normalized/teams.json'),prev=calculateStandings(teams,before),next=calculateStandings(teams,matches);assert.equal(next.reduce((n,t)=>n+t.played,0)-prev.reduce((n,t)=>n+t.played,0),8);assert.equal(next.reduce((n,t)=>n+t.points,0)-prev.reduce((n,t)=>n+t.points,0),10);assert.equal(matches.filter(m=>m.matchday===14&&m.status==='finished').length,8);console.log('PASS Sunday results MD14, own goals, player/team totals, identities, standings, frozen forecasts/quotes and unrelated fixtures');
