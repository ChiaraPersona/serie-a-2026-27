const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const root=process.cwd(),target='data/sources/probable-lineups-md17-2026-27.json',before=JSON.parse(fs.readFileSync(target)),snapshot='data/raw/lineups/2027-01-02/sosfanta-probabili.html';
const importer=require(path.join(root,'scripts/import-sosfanta-probable-lineups.cjs'));
const parsed=importer.parse(fs.readFileSync(snapshot,'utf8'));const start=parsed.findIndex(f=>f.sides[0].team==='Monza'&&f.sides[1].team==='Milan');assert.equal(start,4);
const teamNames=new Set(parsed.slice(start).flatMap(f=>f.sides.map(s=>s.team)));const ids=new Set(before.teams.filter(t=>teamNames.has(t.team)).map(t=>t.matchId));assert.equal(ids.size,6);
fs.writeFileSync('output/probable-md17-2027-01-02/before.json',JSON.stringify(before,null,2));
let code=fs.readFileSync('scripts/import-sosfanta-probable-lineups.cjs','utf8').replace('for(const fixture of parsed){','for(const fixture of parsed.slice(4)){');
code=code.replace("if(!args.includes('--dry-run'))fs.writeFileSync", "if(!args.includes('--dry-run'))fs.writeFileSync");
const file=path.join(root,'scripts/import-sosfanta-probable-lineups.cjs'),mod=new Module(file,module);mod.filename=file;mod.paths=module.paths;mod._compile(code+'\nmodule.exports.run=main;',file);
const write=fs.writeFileSync;let captured;
fs.writeFileSync=function(file,body,...rest){if(path.resolve(file)===path.resolve(target)){captured=JSON.parse(body);return;}return write.call(fs,file,body,...rest);};
process.argv=['node',file,'--matchday','17','--input',snapshot];try{mod.exports.run();}finally{fs.writeFileSync=write;}
assert.equal(captured.coverage.unmatched,0);assert.equal(captured.coverage.starters,132);
const merged={...captured,teams:before.teams.map(t=>ids.has(t.matchId)?captured.teams.find(n=>n.teamId===t.teamId):t),omittedNonRoster:[...before.omittedNonRoster.filter(p=>!teamNames.has(p.team)),...captured.omittedNonRoster]};
const players=merged.teams.flatMap(t=>t.players);merged.coverage={...captured.coverage,teams:20,players:players.length,starters:players.filter(p=>p.lineupStatus==='starter').length,reserves:players.filter(p=>p.lineupStatus==='reserve').length,linkedPlayers:players.filter(p=>p.playerId).length,verifiedAliases:players.filter(p=>p.playerId).length,unmatched:players.filter(p=>!p.playerId).length,omittedNonRoster:merged.omittedNonRoster.length};
for(const t of before.teams.filter(t=>!ids.has(t.matchId)))assert.deepEqual(merged.teams.find(n=>n.teamId===t.teamId),t);
write(target,JSON.stringify(merged,null,2)+'\n');
const changes=captured.teams.map(t=>({team:t.team,matchId:t.matchId,formation:t.formation,added:t.players.filter(p=>p.lineupStatus==='starter'&&!before.teams.find(b=>b.teamId===t.teamId).players.some(b=>b.lineupStatus==='starter'&&b.playerId===p.playerId)).map(p=>p.currentName||p.sourceName)}));
write('output/probable-md17-2027-01-02/summary.json',JSON.stringify({fixtures:[...ids],coverage:captured.coverage,changes,preservedTeams:8},null,2));console.log(JSON.stringify(changes));
