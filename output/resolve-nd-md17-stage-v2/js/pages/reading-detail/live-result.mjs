// Official iframe only. Results stay at Sofascore and never enter our forecasts.
export function widgetFixture(model,registry){
 if(!['serie-a','champions'].includes(model.competition))return null;
 const row=registry?.fixtures?.[model.fixture.id];
 if(!row?.enabled||row.competition!==model.competition||row.matchday!==Number(model.fixture.matchday)||row.homeName!==model.home.name||row.awayName!==model.away.name)return null;
 if(!Number.isSafeInteger(row.eventId)||row.eventId<=0)return null;
 try{const url=new URL(row.url);if(url.origin!=='https://www.sofascore.com'||!url.pathname.startsWith('/football/match/')||url.hash!==`#id:${row.eventId}`)return null;}catch{return null;}
 return row;
}

export function createLiveResult(model,registry){
 const row=widgetFixture(model,registry);if(!row)return null;
 const header=document.createElement('header');
 header.className='rd-hero rd-live-result';header.id='lettura-testata';
 header.dataset.liveEvent=String(row.eventId);header.dataset.requiredAttribution='';
 const title=document.createElement('h1');title.className='rd-accessible-title';title.textContent=`${model.home.name} – ${model.away.name}`;
 const space=document.createElement('div');space.className='rd-live-space';
 const canvas=document.createElement('div');canvas.className='rd-live-canvas';
 const frame=document.createElement('iframe');frame.id=`sofa-live-result-embed-${row.eventId}`;
 frame.title=`${model.home.name} – ${model.away.name}: risultato e minuto live`;
 frame.width='100%';frame.height='460';frame.setAttribute('frameborder','0');frame.setAttribute('scrolling','no');
 // Match the reading theme using the provider's own theme parameter.
 frame.src=`https://widgets.sofascore.com/en/embed/liveResult?id=${row.eventId}&widgetTheme=${model.competition==='champions'?'dark':'light'}`;
 const link=document.createElement('a');link.className='rd-live-link';link.href=row.url;link.target='_blank';link.rel='noreferrer noopener';
 link.textContent=`${model.home.name} - ${model.away.name} Live Score`;
 link.setAttribute('aria-label',`${link.textContent} su Sofascore (si apre in una nuova scheda)`);
 const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='↗';link.append(arrow);
 canvas.append(frame);space.append(canvas);header.append(title,space,link);
 return header;
}
