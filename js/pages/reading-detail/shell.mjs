import {loadExtraCounts} from './extra-count-forecasts.mjs';
import {recentProductionMarkup} from './recent-production.mjs?v=20261230-serie-a-v2';
import {documentedProblemMarkup} from './tactical-matchups.mjs?v=20270101-narrative-problems-v1';
import {editorialNarrative} from './match-narrative.mjs?v=20270101-narrative-problems-v1';
import {icon} from '../../components/icon.mjs';
import {imageSource} from '../../core/image-source.mjs?v=20261022-assets-v1';
import {installForecasts} from './forecasts.mjs?v=20270102-extra-count-v1';
import {installScenario} from './scenario.mjs?v=20261210-european-md15';
import {loadEvidence,readArtifact} from './evidence.mjs?v=20270101-attack-distributions-v1';
import {installPeople} from './people.mjs?v=20261201-coppa-season';
import {installTacticsHistory} from './tactics-history.mjs?v=20270101-pitches-v3';
import {loadHistoryRows} from './head-to-head.mjs?v=20261121-clean-reading-copy';
import {mountRefereeHistory} from './referee-history.mjs?v=20261104-tactical-profiles-v3';
import {teamMatchHistoryMarkup} from '../../components/team-match-history.mjs?v=20261119-history-results-v6';
import {bookingsMarkup} from './bookings.mjs?v=20261119-booking-hypotheses';
import {bookingTacticalCopy} from './booking-tactical-copy.mjs';
import {projectedArtifact} from './projected-artifacts.mjs?v=20261022-assets-v1';
import {createLiveResult} from './live-result.mjs?v=20261220-live-result-v1';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const definitions=[
  ['scenario','Scenario','01','TrendingUp'],
  ['aspettativa','Aspettativa Gara','','FileText'],
  ['pronostici','Pronostici','02','List'],
  ['formazioni','Formazioni','03','Users'],
  ['giocatori','Giocatori','04','UserRound'],
  ['produzione','Produzione recente','','TrendingUp'],
  ['disciplina','Disciplina','05','RectangleVertical'],
  ['tattica','Analisi tattica','06','Waypoints'],
  ['storico','Precedenti','07','History'],
  ['verifica','Tabellino e risultati','08','ClipboardCheck'],
  ['fonti','Fonti e metodo','09','FileText']
];

export function readingSections(model,{matchExpectation=false,extraCounts=null}={}){
  return definitions.filter(([key])=>!['verifica','fonti'].includes(key)&&(key!=='produzione'||model.competition==='serie-a')&&(key!=='aspettativa'||matchExpectation)&&(key!=='pronostici'||model.competition==='champions'||model.forecasts?.length>0||extraCounts?.evaluations?.length>0))
    .map(([key,title,,path],i)=>[key,title,String(i+1).padStart(2,'0'),path]);
}

export async function readingResultsDestination(model,read=readArtifact){
  if(model.fixture.status!=='finished')return null;
  try{
    // These are the existing result-capable routes, not an extension of market gates.
    if(model.competition==='serie-a'&&[6,8].includes(Number(model.fixture.matchday))){
      const day=Number(model.fixture.matchday),code=String(day).padStart(2,'0');
      const available=projectedArtifact('data/generated/reading-result-availability.json')?.value;
      if(available?.fixtureId===model.fixture.id&&Number(available.matchday)===day&&typeof available.selectionsAvailable==='boolean')return available.selectionsAvailable?`schedina.html?giornata=${day}`:null;
      const data=await read(`data/normalized/schedina-md${code}.json`);
      const fixture=data.marketCatalog?.matches?.find(f=>f.matchId===model.fixture.id);
      if(Number(data.matchday)===day&&fixture?.selections?.length)return `schedina.html?giornata=${day}`;
    }
    if(model.competition==='champions'&&Number(model.fixture.matchday)===2){
      const data=await read('data/normalized/champions-md02-audit-display.json');
      const fixture=data.fixtures?.find(f=>f.fixtureId===model.fixture.id);
      if(Number(data.matchday)===2&&fixture?.status==='finished'&&fixture.contractIds?.length)return 'schedina.html?giornata=2&competizione=champions';
    }
  }catch{/* An unavailable archive must not produce a misleading link. */}
  return null;
}

function classify(node){
  if(node.matches('.reading-shared-forecasts'))return 'pronostici';
  if(node.matches('.reading-post-match,.reading-archive-banner,.champions-match-report'))return 'verifica';
  if(node.matches('.prediction-v2-numbers,.prediction-v2-why,.champions-reading-volume'))return 'scenario';
  if(node.matches('.reading-info-grid'))return 'formazioni';
  if(node.matches('.prediction-v2-shooters,.prediction-v2-outsiders'))return 'giocatori';
  if(node.matches('.prediction-booked-panel,.champions-player-predictions:has(.prediction-booked-panel),.reading-referee-assignment'))return 'disciplina';
  if(node.matches('.reading-tactical-baseline,.reading-pilot-evidence'))return 'tattica';
  if(node.matches('.reading-h2h-section'))return 'storico';
  return null;
}

export function heroMarkup(model){
  const label=model.competition==='coppa-italia'?'Coppa Italia':model.theme==='champions'?'UEFA Champions League':'Serie A';
  const date=model.fixture.date?new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'}).format(new Date(model.fixture.date+'T12:00:00Z')):'Data N/D';
  const side=(team,position)=>`<div class="rd-team rd-team--${position}">${team.logo?`<img src="${imageSource(`${escape(team.logo)}`)}" alt="" width="100" height="100">`:''}<span class="rd-side">${position==='home'?'Casa':'Ospite'}</span><span class="rd-team-name">${escape(team.name)}</span></div>`;
  const score=model.fixture.status==='finished'&&model.fixture.score?`<span class="rd-result">Finale <b>${escape(model.fixture.score.home)} — ${escape(model.fixture.score.away)}</b></span>`:'';
  return `<header class="rd-hero" id="lettura-testata"><div class="rd-overline"><span class="rd-edition">${escape(label)} <i aria-hidden="true">/</i> ${model.competition==='coppa-italia'?escape(model.fixture.roundLabel||'Turno N/D'):'Giornata '+escape(model.fixture.matchday??'N/D')}</span><span class="rd-status">${model.fixture.status==='finished'?'Partita conclusa':['live','in_progress'].includes(model.fixture.status)?'In corso':model.fixture.status==='postponed'?'Rinviata':model.fixture.status==='cancelled'?'Annullata':'Analisi prepartita'}</span></div><div class="rd-match-meta"><time datetime="${escape(model.fixture.date||'')}">${escape(date)}</time><span>${escape(model.fixture.kickoff||'Orario N/D')}</span>${model.fixture.stadium?`<span>${escape(model.fixture.stadium)}</span>`:''}</div><h1 class="rd-accessible-title">${escape(model.home.name)} – ${escape(model.away.name)}</h1><div class="rd-matchup">${side(model.home,'home')}<div class="rd-versus">${score||'<span class="rd-vs">VS</span>'}</div>${side(model.away,'away')}</div><div class="rd-editorial-note"><span>LA LETTURA</span></div></header>`;
}

export async function prepareReadingShell(model){
  const [evidence,resultsHref,refereeHistory,refereeTeams]=await Promise.all([loadEvidence(model),readingResultsDestination(model),readArtifact('data/generated/reading-referee-history.json').catch(error=>{console.warn('Storico arbitrale non disponibile',error);return null}),readArtifact('data/normalized/champions-league-2026-27.json').then(d=>(d.teamBranding||[]).map(t=>({name:t.team,logo:t.logo}))).catch(()=>[])]);
  const liveRegistry=['serie-a','champions'].includes(model.competition)?await readArtifact('data/generated/sofascore-widget-fixtures.json').catch(error=>{console.warn('Risultato live non disponibile',error);return null}):null;
  return {extraCounts:await loadExtraCounts(model,evidence,readArtifact),evidence:{...evidence,historyRows:await loadHistoryRows(model,evidence,readArtifact)},resultsHref,refereeHistory,refereeTeams,liveRegistry};
}

export async function mountReadingShell(model,root=document.querySelector('#app'),options={}){
  if(!root||root.querySelector('.rd-shell'))return;
  const {evidence,resultsHref,refereeHistory,refereeTeams=[],liveRegistry,extraCounts}=options.prepared||await prepareReadingShell(model);
  const problemMarkup=documentedProblemMarkup(model,evidence,editorialNarrative(model));
  const visibleDefinitions=readingSections(model,{...options,extraCounts,matchExpectation:options.matchExpectation||!!problemMarkup});
  const original=[...root.childNodes];
  const oldHero=root.querySelector('.reading-match-hero');
  if(!oldHero)return;
  const shell=document.createElement('div');shell.className='rd-shell';shell.dataset.readingFixture=model.fixture.id;
  const hero=document.createElement('div');hero.innerHTML=heroMarkup(model);
  const nav=document.createElement('nav');nav.className='rd-nav';nav.setAttribute('aria-label','Sezioni della lettura');
  const linkStrip=document.createElement('div');linkStrip.className='rd-nav-links';nav.append(linkStrip);
  const groups=new Map(definitions.map(([key,title,number,path])=>{
    const collapsible=key==='pronostici';
    const section=document.createElement(collapsible?'details':'section');section.className='rd-section';section.id='lettura-'+key;
    const heading=collapsible?'summary':'header';
    section.innerHTML=`<${heading} class="rd-section-heading"><span class="rd-section-number">${number}</span>${icon(path)}<h2>${title}</h2>${collapsible?`<span class="rd-forecast-toggle" aria-hidden="true">${icon('ChevronDown')}</span>`:''}</${heading}><div class="rd-section-content"></div>`;
    return [key,section];
  }));
  const placements=[];
  const undo=[];
  const move=(node,parent)=>{placements.push({node,parent:node.parentNode,next:node.nextSibling});parent.append(node)};
  try{
    const back=root.querySelector('.reading-back');
    if(back){back.classList.add('rd-back');move(back,shell);}
    const liveHeader=createLiveResult(model,liveRegistry);
    shell.append(liveHeader||hero.firstElementChild);
    if(resultsHref){
      const results=document.createElement('p');results.className='rd-footnote';
      results.innerHTML=`<a data-reading-results-link href="${escape(resultsHref)}">Esiti nella Schedina · ${model.competition==='champions'?'Champions League':'Serie A'} · Giornata ${escape(model.fixture.matchday)} ↗</a>`;
      shell.append(results);
    }
    shell.append(nav);
    const summary=oldHero.querySelector('.reading-summary');
    if(summary){summary.classList.add('rd-original-summary');move(summary,groups.get('scenario').lastElementChild);}
    const referee=oldHero.querySelector('.reading-referee-assignment');
    if(referee)move(referee,groups.get('disciplina').lastElementChild);
    // The Champions report is nested inside the scenario in the original renderer.
    const report=root.querySelector('.champions-match-report');
    if(report)move(report,groups.get('verifica').lastElementChild);
    for(const node of original){
      if(node===oldHero||node===back||node===report)continue;
      if(node.nodeType!==1)continue;
      const key=node.dataset.readingSection||classify(node);
      if(key)move(node,groups.get(key).lastElementChild);
      else if(node.matches('[data-required-attribution],[data-legal-notice]')||node.querySelector('[data-required-attribution],[data-legal-notice]'))move(node,shell);
    }
    for(const [key,title,number] of visibleDefinitions){
      const group=groups.get(key);
      group.querySelector('.rd-section-number').textContent=number;
      shell.append(group);
      const link=document.createElement('a');link.href='#'+group.id;link.textContent=title;link.dataset.sectionLink=key;linkStrip.append(link);
    }
    if(['serie-a','coppa-italia'].includes(model.competition)&&visibleDefinitions.some(([key])=>key==='pronostici')){const forecasts=installForecasts(model,groups.get('pronostici').lastElementChild,shell,options.store,extraCounts);undo.push(forecasts.undo);}
    undo.push(installScenario(model,groups.get('scenario').lastElementChild));
    if(model.competition==='serie-a')groups.get('produzione').lastElementChild.innerHTML=await recentProductionMarkup(model,evidence,readArtifact);
    undo.push(installPeople(model,evidence,Object.fromEntries([...groups].map(([key,group])=>[key,group.lastElementChild])),shell));
    if(model.competition==='champions'&&!groups.get('disciplina').querySelector('.prediction-booked-panel')){
      const bookings=document.createElement('div');bookings.innerHTML=bookingsMarkup(model,evidence);
      groups.get('disciplina').lastElementChild.prepend(bookings.firstElementChild);
    }
    const bookingCandidates=model.prediction?.likelyBooked||[];
    groups.get('disciplina')?.querySelectorAll('.prediction-booked-panel li').forEach(row=>{
      const rank=row.querySelector(':scope > span')?.textContent?.trim();
      const candidate=bookingCandidates.find(p=>String(p.rank??'—')===rank);
      const copy=row.querySelector('em');
      if(candidate&&copy){const previous=copy.textContent;copy.textContent=bookingTacticalCopy(candidate,evidence.lineups);undo.push(()=>{copy.textContent=previous});}
    });
    undo.push(installTacticsHistory(model,evidence,Object.fromEntries([...groups].map(([key,group])=>[key,group.lastElementChild]))));
    if(['serie-a','champions'].includes(model.competition)){
      const history=await readArtifact(`data/generated/${model.competition==='champions'?'champions':'serie-a'}-team-history.json`);
      const node=document.createElement('div');
      node.innerHTML=[model.home,model.away].map(team=>teamMatchHistoryMarkup(history,team.id,{name:team.name,before:model.fixture.date})).join('');
      groups.get('storico').lastElementChild.append(node);undo.push(()=>node.remove());
    }
    if(options.extend){root.replaceChildren(shell);document.body.dataset.readingDetailTheme=model.theme;await options.extend({shell,groups,evidence});}
    if(problemMarkup){
      const prose=document.createElement('div');prose.innerHTML=problemMarkup;
      groups.get('aspettativa').lastElementChild.append(...prose.childNodes);
    }
    // An unavailable informational archive must not prevent the existing reading from mounting.
    try{undo.push(mountRefereeHistory(model,groups.get('disciplina').lastElementChild,refereeHistory,[...(evidence.directory?.teams||[]),...refereeTeams]));}catch(error){console.warn('Storico arbitrale non disponibile',error);}
    // Keep the existing booking markets in the referee column without recreating them.
    const discipline=groups.get('disciplina').lastElementChild;
    const refereeColumn=discipline.querySelector('.rf-column-main');
    if(refereeColumn){
      for(const bookings of discipline.querySelectorAll('.prediction-booked-panel')){
        const heading=bookings.querySelector('h2,h3,h4');
        if(heading){
          const previousTitle=heading.textContent;heading.textContent='Probabili ammoniti';
          undo.push(()=>{heading.textContent=previousTitle;});
        }else{
          const title=document.createElement('h4');title.textContent='Probabili ammoniti';
          bookings.prepend(title);undo.push(()=>title.remove());
        }
        const placeholder=document.createComment('booking-panel-position');
        bookings.before(placeholder);
        refereeColumn.append(bookings);
        undo.push(()=>{placeholder.replaceWith(bookings);});
      }
    }
    if(model.fixture.status==='finished'){
      // Existing player/discipline references now lead to the result archive, never a missing section.
      shell.querySelectorAll('[data-market-link]').forEach(button=>{
        if(resultsHref)button.addEventListener('click',()=>location.assign(resultsHref));
        else button.disabled=true;
      });
    }
    // Build navigation from mounted, nonempty sections, after component installation.
    linkStrip.replaceChildren();let sectionNumber=0;
    for(const [key,title] of visibleDefinitions){
      const group=groups.get(key);
      if(!group.lastElementChild.textContent.trim()&&!group.lastElementChild.children.length){group.remove();continue;}
      group.querySelector('.rd-section-number').textContent=String(++sectionNumber).padStart(2,'0');
      const link=document.createElement('a');link.href='#'+group.id;link.textContent=title;link.dataset.sectionLink=key;linkStrip.append(link);
    }
    root.replaceChildren(shell);document.body.dataset.readingDetailTheme=model.theme;
    const siteHeader=document.querySelector('.site-header');
    const headerOffset=()=>siteHeader?siteHeader.getBoundingClientRect().height+(parseFloat(getComputedStyle(siteHeader).top)||0):0;
    const resize=()=>shell.style.setProperty('--rd-header-height',`${Math.ceil(headerOffset())}px`);
    resize();const sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;if(siteHeader)sizeObserver?.observe(siteHeader);
    nav.addEventListener('click',event=>{
      const link=event.target.closest('[data-section-link]');
      if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const target=groups.get(link.dataset.sectionLink);if(!target)return;
      event.preventDefault();nav.classList.add('is-condensed');
      nav.querySelectorAll('[data-section-link]').forEach(item=>{if(item===link)item.setAttribute('aria-current','location');else item.removeAttribute('aria-current')});
      const offset=headerOffset()+nav.getBoundingClientRect().height+18;
      history.pushState(null,'',link.hash);
      window.scrollTo({top:window.scrollY+target.getBoundingClientRect().top-offset,behavior:'instant'});
      target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
    });
    const heroObserver=new IntersectionObserver(([entry])=>nav.classList.toggle('is-condensed',!entry.isIntersecting&&entry.boundingClientRect.top<0),{threshold:0});heroObserver.observe(shell.querySelector('.rd-hero'));
    const sectionObserver=new IntersectionObserver(entries=>{const active=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0];if(active)nav.querySelectorAll('[data-section-link]').forEach(link=>{if(link.hash==='#'+active.target.id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')})},{rootMargin:'-20% 0px -65% 0px'});
    groups.forEach(group=>{if(group.isConnected)sectionObserver.observe(group)});
    window.addEventListener('pagehide',()=>{heroObserver.disconnect();sectionObserver.disconnect();sizeObserver?.disconnect()},{once:true});
    shell.dataset.readingReady='true';
  }catch(error){
    undo.reverse().forEach(fn=>fn());
    // Restore moved nodes to their original parents in reverse order.
    for(const item of placements.reverse())item.parent.insertBefore(item.node,item.next?.parentNode===item.parent?item.next:null);
    root.replaceChildren(...original);delete document.body.dataset.readingDetailTheme;
    root.querySelector('.rd-fallback')?.remove();root.querySelector('.rd-back')?.classList.remove('rd-back');
    root.querySelector('.rd-original-summary')?.classList.remove('rd-original-summary');
    throw error;
  }
}
