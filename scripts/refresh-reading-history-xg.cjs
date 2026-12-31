'use strict';
// Refresh observed xG in existing history projections without rebuilding forecasts.
const fs=require('node:fs'),path=require('node:path');
function refresh({matchday}={}){
 const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
 const matches=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.status==='finished'&&(matchday==null||m.matchday===matchday));
 const byId=new Map(matches.map(m=>[m.id,m]));
 const dir='data/generated/readings/matches';let files=0,values=0;
 for(const name of fs.readdirSync(path.join(root,dir)).filter(f=>f.endsWith('.json'))){
  const file=path.join(root,dir,name),data=JSON.parse(fs.readFileSync(file,'utf8'));let changed=false;
  const history=data.artifacts?.['data/generated/serie-a-team-history.json'];
  for(const [teamId,rows]of Object.entries(history?.teams||{}))for(const row of rows){
   const match=byId.get(row.id);if(!match||![match.homeTeam,match.awayTeam].includes(teamId))continue;
   const own=match.homeTeam===teamId?'home':'away',other=own==='home'?'away':'home';
   for(const [key,side]of [['stats',own],['statsAgainst',other]]){
    const xg=match.teamStats?.[side]?.expectedGoals;
    if(Number.isFinite(xg)&&row[key]&&row[key].expectedGoals!==xg){row[key].expectedGoals=xg;changed=true;values++;}
   }
  }
  if(changed){fs.writeFileSync(file,JSON.stringify(data)+'\n');files++;}
 }
 return {files,values};
}
module.exports={refresh};
if(require.main===module){const i=process.argv.indexOf('--matchday');const matchday=i<0?null:Number(process.argv[i+1]);if(matchday!==null&&(!Number.isInteger(matchday)||matchday<1||matchday>38))throw Error('Giornata non valida');console.log(JSON.stringify(refresh({matchday})));}
