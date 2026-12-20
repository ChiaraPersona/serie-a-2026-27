'use strict';
(() => {
  const source=document.currentScript.src;
  const fixtureUrl=new URL('../../data/generated/personal-fixtures.json',source);
  const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const state=(async()=>{
    if(local){try{const r=await fetch('/personal-api/catalog');if(r.ok){const catalog=await r.json();if(Array.isArray(catalog.fixtures))return {mode:'local',catalog};}}catch{}}
    const r=await fetch(fixtureUrl);if(!r.ok)throw Error('Le partite personali non sono disponibili.');return {mode:'browser',data:await r.json()};
  })();
  let database;
  function db(){if(!database)database=new Promise((resolve,reject)=>{const request=indexedDB.open('personal-lineups-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Salvataggio nel browser non disponibile.'));});return database;}
  async function stored(action,value){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('drafts',action==='put'?'readwrite':'readonly');const request=action==='put'?tx.objectStore('drafts').put(value):tx.objectStore('drafts').getAll();let result;request.onsuccess=()=>{result=request.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(Error('Salvataggio nel browser non riuscito.'));});}
  const future=f=>f&&Date.parse(f.kickoffAt)>Date.now();
  function fixture(data,id){const d=data.details[id];if(!d||!future(d.fixture))throw Error('Partita non disponibile: iniziata o conclusa.');return structuredClone(d);}
  function validate(data,input){
    const current=fixture(data,input.fixtureId);
    if(input.revision!==current.revision)throw Error('I dati sono cambiati. Ricarica la partita.');
    if(!['official','probable'].includes(input.status)||!Array.isArray(input.teams)||input.teams.length!==2||new Set(input.teams.map(t=>t.teamId)).size!==2)throw Error('Formazioni non valide.');
    for(const team of current.teams){const t=input.teams.find(t=>t.teamId===team.id);if(!t||!Array.isArray(t.starters)||t.starters.length!==11||!Array.isArray(t.bench))throw Error(`${team.name}: seleziona 11 titolari.`);
      const ids=[...t.starters,...t.bench];if(new Set(ids).size!==ids.length||ids.some(id=>!team.players.some(p=>p.id===id)))throw Error(`${team.name}: verifica i giocatori selezionati.`);
      if(!/^\d(?:-\d){2,4}$/.test(t.formation)||t.formation.split('-').reduce((n,v)=>n+Number(v),0)!==10)throw Error('Modulo non valido.');
      if(team.status==='official'&&input.status!=='official')throw Error('Una formazione ufficiale non può diventare probabile.');
    }
    return {...structuredClone(input),id:crypto.randomUUID(),createdAt:new Date().toISOString(),actor:'personal-browser',appliedToCanonical:false,published:false};
  }
  window.personalDataApi=async(url,payload)=>{
    const ready=await state;
    if(ready.mode==='local'){
      const r=await fetch(url.replace(/^\/api\//,'/personal-api/'),payload?{method:'POST',headers:{'Content-Type':'application/json','X-Lineup-Token':ready.catalog.token},body:JSON.stringify(payload)}:{});
      const result=await r.json();if(!r.ok)throw Error(result.error||'Operazione non riuscita.');return result;
    }
    const endpoint=new URL(url,location.href),data=ready.data;
    if(endpoint.pathname==='/api/catalog')return {fixtures:data.fixtures.filter(future),token:'',localOnly:false};
    if(endpoint.pathname==='/api/fixture'){
      const d=fixture(data,endpoint.searchParams.get('id'));
      d.fixture.previewOnlyMessage='Il calcolo online è in preparazione. Puoi modificare e salvare le formazioni su questo browser.';
      return d;
    }
    if(endpoint.pathname==='/api/drafts')return {drafts:(await stored('getAll')).filter(d=>d.fixtureId===endpoint.searchParams.get('fixtureId')).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,10)};
    if(endpoint.pathname==='/api/draft/rename'&&payload){
      if(typeof payload.name!=='string'||!payload.name.trim()||payload.name.trim().length>80)throw Error('Nome bozza non valido (1–80 caratteri).');
      const record=(await stored('getAll')).find(d=>d.id===payload.id&&d.fixtureId===payload.fixtureId);
      if(!record)throw Error('Bozza non trovata.');
      record.name=payload.name.trim();await stored('put',record);return record;
    }
    if(endpoint.pathname==='/api/latest-analysis')return {report:null};
    if(endpoint.pathname==='/api/draft'&&payload){const record=validate(data,payload);await stored('put',record);return record;}
    throw Error('Il calcolo online non è ancora disponibile. Le formazioni possono essere salvate su questo browser.');
  };
})();
