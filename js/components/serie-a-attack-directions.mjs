// Descriptive observations only. Never feed these into forecast projections.
export function attackDirectionProfile(dataset,teamId,fixture=null){
 if(dataset?.competition!=='serie-a'||dataset.season!=='2026-27')return null;
 if(fixture){
  if(fixture.status&&fixture.status!=='scheduled')return null;
  if(fixture.season&&fixture.season!==dataset.season)return null;
  if(fixture.date&&fixture.date.slice(0,10)<dataset.observedAt)return null;
 }
 return dataset.profiles.find(p=>p.teamId===teamId)||null;
}

const pct=value=>Number.isFinite(value)?`${value}%`:'N/D';
const metrics=[['attack-channels','Fasce d’attacco'],['shot-directions','Provenienza dei tiri'],['shot-zones','Zone di tiro']];
const directions=[['left','Sinistra'],['central','Centro'],['right','Destra']];
const zones=[['sixYardBox','Area piccola'],['penaltyArea','Area di rigore¹'],['outsideBox','Fuori area']];
const fieldLines=`<g class="attack-pitch-lines"><rect x="14" y="14" width="332" height="208" rx="2"/><path d="M180 14v208"/><circle cx="180" cy="118" r="30"/><circle cx="180" cy="118" r="2"/><path d="M14 54h57v128H14m0-96h23v64H14M346 54h-57v128h57m0-96h-23v64h23"/></g>`;
const halfLines=`<g class="attack-pitch-lines"><rect x="14" y="14" width="332" height="208" rx="2"/><path d="M90 14v92h180V14m-131 0v38h82V14M156 14V6h48v8M134 106a58 58 0 0 0 92 0M150 222a30 30 0 0 1 60 0"/><circle cx="180" cy="83" r="2"/></g>`;
function pitchMarkup(metric,side,values){
 const title=metrics.find(([key])=>key===metric)[1],labels=metric==='shot-zones'?zones:directions;
 const valueText=labels.map(([key,label])=>`${label}: ${pct(values?.[key])}`).join(', ');
 const label=(key,name,x,y,gap=14)=>`<g class="attack-pitch-value" data-zone="${key}"><text x="${x}" y="${y}" class="attack-pitch-percent" data-zone-value>${pct(values?.[key])}</text><text x="${x}" y="${y+gap}" class="attack-pitch-label">${name}</text></g>`;
 const shade=key=>Number.isFinite(values?.[key])?(0.08+values[key]/100*.42).toFixed(3):'0';
 let drawing;
 if(metric==='attack-channels'){
  drawing=directions.map(([key],i)=>`<rect x="14" y="${14+i*69.33}" width="332" height="69.33" fill="white" opacity="${shade(key)}"/>`).join('')+fieldLines+`<path class="attack-pitch-divider" d="M14 83.3h332M14 152.7h332"/>`+directions.map(([key,name],i)=>`${label(key,name,112,50+i*69.33)}<path class="attack-pitch-arrow" d="M219 ${43.67+i*69.33}h39v-5l14 10-14 10v-5h-39z"/>`).join('');
 }else if(metric==='shot-directions'){
  drawing=`<path d="M14 14h113l-21 208H14z" fill="white" opacity="${shade('left')}"/><path d="M127 14h106l21 208H106z" fill="white" opacity="${shade('central')}"/><path d="M233 14h113v208h-92z" fill="white" opacity="${shade('right')}"/>${halfLines}<path class="attack-pitch-divider" d="M127 14l-21 208M233 14l21 208"/>${directions.map(([key,name],i)=>label(key,name,68+i*112,164)).join('')}`;
 }else{
  drawing=`<path d="M14 14h332v208H14zM90 14v92h180V14z" fill-rule="evenodd" fill="white" opacity="${shade('outsideBox')}"/><path d="M90 14h180v92H90zM139 14v38h82V14z" fill-rule="evenodd" fill="white" opacity="${shade('penaltyArea')}"/><rect x="139" y="14" width="82" height="38" fill="white" opacity="${shade('sixYardBox')}"/>${halfLines}${label('sixYardBox','Area piccola',180,31,12)}${label('penaltyArea','Area di rigore¹',180,75,20)}${label('outsideBox','Fuori area',180,168)}`;
 }
 return `<figure class="attack-pitch-view" data-distribution="${metric}" data-side="${side}"${metric!=='attack-channels'||side!=='for'?' hidden':''}><svg class="attack-pitch" viewBox="0 0 360 236" role="img" aria-label="${title} · ${side==='for'?'A favore':'Contro'}. ${valueText}"><title>${title} · ${side==='for'?'A favore':'Contro'}</title><rect class="attack-pitch-grass" x="0" y="0" width="360" height="236" rx="8"/>${drawing}</svg></figure>`;
}
export function attackDistributionsMarkup(profile,{observedAt=null}={}){
 const views=[pitchMarkup('attack-channels','for',profile?.attackChannels),pitchMarkup('shot-directions','for',profile?.shotDirections?.for),pitchMarkup('shot-directions','against',profile?.shotDirections?.against),pitchMarkup('shot-zones','for',profile?.shotZones?.for),pitchMarkup('shot-zones','against',profile?.shotZones?.against)].join('');
 return `<div class="attack-distributions" data-metric="attack-channels" data-side="for"><p class="attack-distributions-period">Serie A 2026/27${observedAt?` · al ${observedAt.split('-').reverse().join('/')}`:''}</p><div class="attack-distributions-metrics" role="group" aria-label="Statistica da visualizzare">${metrics.map(([key,label])=>`<button type="button" class="attack-distributions-choice" data-attack-metric="${key}" aria-pressed="${key==='attack-channels'}">${label}</button>`).join('')}</div><div class="attack-distributions-sides" role="group" aria-label="Tiri prodotti o subiti"><button type="button" class="attack-distributions-choice" data-attack-side="for" aria-pressed="true">A favore</button><button type="button" class="attack-distributions-choice" data-attack-side="against" aria-pressed="false" disabled>Contro</button></div><div class="attack-distributions-fields">${views}</div><p class="attack-distributions-note" data-attack-note>Fasce d’attacco subite N/D. Percentuali arrotondate.</p></div>`;
}
const installed=new WeakMap();
export function installAttackDistributions(root){
 installed.get(root)?.();
 const click=event=>{
  const button=event.target.closest('button[data-attack-metric],button[data-attack-side]');
  if(!button||button.disabled||!root.contains(button))return;
  const panel=button.closest('.attack-distributions');if(!panel)return;
  const metric=button.dataset.attackMetric||panel.dataset.metric;
  const side=metric==='attack-channels'?'for':button.dataset.attackSide||panel.dataset.side;
  panel.dataset.metric=metric;panel.dataset.side=side;
  panel.querySelectorAll('[data-attack-metric]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.attackMetric===metric)));
  panel.querySelectorAll('[data-attack-side]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.attackSide===side));b.disabled=b.dataset.attackSide==='against'&&metric==='attack-channels';});
  panel.querySelectorAll('.attack-pitch-view').forEach(view=>{view.hidden=view.dataset.distribution!==metric||view.dataset.side!==side;});
  panel.querySelector('[data-attack-note]').textContent=metric==='attack-channels'?'Fasce d’attacco subite N/D. Percentuali arrotondate.':metric==='shot-zones'?'¹ Area di rigore esclusa l’area piccola. Contro: tiri subiti. Percentuali arrotondate.':'Contro: tiri subiti. Percentuali arrotondate.';
 };
 root.addEventListener('click',click);
 const cleanup=()=>{root.removeEventListener('click',click);installed.delete(root);};installed.set(root,cleanup);return cleanup;
}
