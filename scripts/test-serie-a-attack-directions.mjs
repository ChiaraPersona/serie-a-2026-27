import assert from 'node:assert/strict';
import fs from 'node:fs';
import {attackDirectionProfile,attackDistributionsMarkup} from '../js/components/serie-a-attack-directions.mjs';
import {tacticsMarkup} from '../js/pages/reading-detail/tactics-history.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const source=read('data/sources/serie-a-attack-directions-2026-27.json'),shots=read('data/sources/serie-a-shot-distributions-2026-27.json'),data=read('data/generated/serie-a-attack-directions-2026-27.json');
const before=JSON.stringify(data),keys=['left','central','right'],zones=['sixYardBox','penaltyArea','outsideBox'];
assert.equal(data.profiles.length,20);assert.equal(new Set(data.profiles.map(p=>p.teamId)).size,20);
assert.equal(data.predictionEligible,false);assert.equal(data.coverage.against,0);
const fixture={status:'scheduled',season:'2026-27',date:'2027-01-02'};
for(const row of source.profiles){
 const p=attackDirectionProfile(data,row.teamId,fixture),s=shots.profiles.find(p=>p.teamId===row.teamId);
 assert.deepEqual(keys.map(k=>p.attackChannels[k]),row.percentages);
 assert.equal(p.attackChannelsAgainst,null);
 for(const [field,sourceField,columns] of [['shotDirections','directions',keys],['shotZones','zones',zones]])for(const side of ['for','against']){
  assert.deepEqual(columns.map(k=>p[field][side][k]),s[sourceField+(side==='for'?'For':'Against')]);
 }
 const html=attackDistributionsMarkup(p,{observedAt:data.observedAt});
 assert.equal((html.match(/data-distribution=/g)||[]).length,5);assert.equal((html.match(/role="img"/g)||[]).length,5);
 assert.equal((html.match(/ hidden/g)||[]).length,4);assert(!html.includes('<table'));
 assert(html.includes('data-attack-side="against" aria-pressed="false" disabled'));assert(!/WhoScored|https?:|provider|Fonti/.test(html));
 assert.equal(attackDirectionProfile(data,row.teamId,{...fixture,date:'2026-12-20'}),null);
 assert.equal(attackDirectionProfile(data,row.teamId,{...fixture,status:'finished'}),null);
 assert.equal(attackDirectionProfile(data,row.teamId,{...fixture,status:'live'}),null);
 assert.equal(attackDirectionProfile(data,row.teamId,{...fixture,season:'2025-26'}),null);
 assert(attackDirectionProfile(data,row.teamId,{status:'scheduled',date:null}));
}
assert.equal(attackDirectionProfile(data,'Atalanta'),null,'No approximate name joins');
assert.equal(attackDirectionProfile({...data,competition:'champions'},'atalanta'),null);
assert.equal(attackDirectionProfile(null,'atalanta'),null);
assert(attackDistributionsMarkup({attackChannels:{left:0}}).includes('data-zone-value>0%</text>'));
const model={competition:'serie-a',fixture,home:{id:'atalanta',name:'Atalanta'},away:{id:'bologna',name:'Bologna'},prediction:{teamProjections:[{attackChannels:{left:99}},{}]}};
const evidence={analysis:{matches:[]},attackDistributions:data};
const html=tacticsMarkup(model,evidence);
assert.equal((html.match(/data-distribution=/g)||[]).length,10);assert(html.includes('34%'));assert(!html.includes('99%'));
const missing=tacticsMarkup(model,{analysis:{matches:[]}});assert(!missing.includes('99%'));assert(missing.includes('N/D'));
const historical=tacticsMarkup({...model,fixture:{...fixture,date:'2026-12-01'}},evidence);assert(!historical.includes('data-distribution='));
assert.equal(JSON.stringify(data),before);
console.log('PASS: 20 exact team joins, 100 observed series, unknown/zero, cutoff, no prediction fallback, no public provenance.');
