import {esc,number,finite} from './format.mjs?v=20261022-assets-v1';

// Text is derived only from this fixture's serialized forecast and prior matches.
// It never changes model outputs and never uses the target match result.
export function editorialNarrative(model){
 const fixture=model?.fixture;
 if(!fixture||!model.home?.name||!model.away?.name)return null;
 const editorial=model.analysis?.reading?.matchExpectation;
 // Fixture-bound editorial copy, validated against prematch evidence by the
 // readings builder. A moved fixture requires a new editorial review.
 if(editorial?.fixtureId===fixture.id&&editorial.fixtureDate===fixture.date&&
  editorial.homeTeamId===model.home.id&&editorial.awayTeamId===model.away.id&&
  editorial.competition===model.competition&&editorial.reviewedAt<fixture.date&&
  Array.isArray(editorial.paragraphs)&&editorial.paragraphs.length&&
  editorial.paragraphs.every(t=>typeof t==='string'&&t.trim()))return editorial;
 return null;
}
export function matchNarrativeParagraphs(model){
 const fixture=model?.fixture,p=model?.prediction;
 if(!fixture||!model.home?.name||!model.away?.name)return [];
 const editorial=editorialNarrative(model);
 if(editorial)return editorial.paragraphs.slice();
 const sides=[model.home,model.away],projections=p?.teamProjections||[];
 const paragraphs=[];
 const goals=sides.map((s,i)=>p?.expectedGoals?.[i?'away':'home']??projections.find(t=>t.teamId===s.id)?.expectedGoals);
 if(goals.every(finite)){
  const gap=goals[0]-goals[1],fav=sides[gap>=0?0:1],other=sides[gap>=0?1:0];
  paragraphs.push(Math.abs(gap)<0.35
   ? `${sides[0].name}–${sides[1].name} si presenta con una produzione offensiva prevista vicina: il confronto resta aperto e un singolo episodio può pesare sul risultato.`
   : `La previsione di ${sides[0].name}–${sides[1].name} assegna più potenziale offensivo a ${fav.name}. Il vantaggio atteso riguarda la capacità di produrre gol; ${other.name} conserva possibilità di segnare e di contendere il risultato.`);
 }
 const history=model.analysis?.matches||[];
 for(const side of sides){
  const recent=history.filter(m=>m.id!==fixture.id&&m.status==='finished'&&m.date<fixture.date&&
   (!Number.isInteger(fixture.matchday)||!Number.isInteger(m.matchday)||m.matchday<fixture.matchday)&&
   (m.homeTeam===side.id||m.awayTeam===side.id)&&finite(m.score?.home)&&finite(m.score?.away))
   .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  if(!recent.length)continue;
  let scored=0,conceded=0,wins=0,draws=0;
  for(const m of recent){const home=m.homeTeam===side.id,gf=m.score[home?'home':'away'],ga=m.score[home?'away':'home'];scored+=gf;conceded+=ga;wins+=gf>ga;draws+=gf===ga;}
  paragraphs.push(`${side.name} arriva da ${wins} vittorie, ${draws} pareggi e ${recent.length-wins-draws} sconfitte nelle ultime ${recent.length} gare osservate prima di questo incontro, con ${scored} gol segnati e ${conceded} subiti. ${conceded>scored?'La tenuta difensiva è un punto da sorvegliare; questo bilancio, da solo, non determina l’esito della prossima partita.':scored>conceded?'Il saldo recente è favorevole, ma va letto insieme alla forza dell’avversario e alla formazione disponibile.':'Il bilancio dei gol è in equilibrio e non indica da solo una superiorità stabile.'}`);
 }
 if(goals.every(finite)) paragraphs.push(`La simulazione indica ${number(goals[0],2)} gol attesi per ${sides[0].name} e ${number(goals[1],2)} per ${sides[1].name}. Sono medie previsionali, non un punteggio da arrotondare né una garanzia sul numero di reti.`);
 const budget=p?.shooters?.starterSubstituteBudget;
 if(budget) {
  const incomplete=(budget.teams||[]).some(t=>t.status!=='COMPLETE'||budget.includesShotsOnTarget&&t.sotBudget?.status!=='COMPLETE');
  paragraphs.push(`Le proiezioni individuali ripartiscono i volumi tra titolari e possibili subentranti, tenendo conto dei minuti previsti. ${incomplete?'Alcuni budget non sono ricostruibili: le relative stime restano N/D. ':''}I volumi attesi non equivalgono alla probabilità di raggiungere una soglia; il modello resta preliminare.`);
 }
 if(!paragraphs.length)paragraphs.push(`${sides[0].name}–${sides[1].name}: i dati disponibili non consentono ancora una narrazione previsionale sufficientemente fondata. Il vantaggio atteso e lo sviluppo della gara restano N/D in attesa di una previsione utilizzabile.`);
 return paragraphs;
}
export function matchNarrativeMarkup(model){
 const paragraphs=matchNarrativeParagraphs(model),editorial=editorialNarrative(model);
 const authored=!!editorial;
 return paragraphs.map((text,i)=>{
  // Emphasis is an editorial choice, never an automatic whole-paragraph lead
  // or a keyword/number heuristic. Escape every fragment, including highlights.
  const selected=authored?(editorial.emphasis?.[i]||[]):i===0?[text]:[];
  const spans=selected.map(t=>({text:t,start:text.indexOf(t)})).filter(s=>s.text&&s.start>=0).sort((a,b)=>a.start-b.start);
  let html='',end=0;
  for(const s of spans){if(s.start<end)continue;html+=esc(text.slice(end,s.start))+'<strong>'+esc(s.text)+'</strong>';end=s.start+s.text.length;}
  const integrated=editorial?.tacticalCoverage?.some(c=>c.paragraph===i&&text.includes(c.excerpt));
  return `<p data-match-narrative${integrated?' data-documented-problem':''}>${html+esc(text.slice(end))}</p>`;
 }).join('');
}
