'use strict';
const pages = [
  ['index.html','home','Home'],['statistiche-squadre.html','team-stats','Statistiche squadre'],
  ['statistiche-giocatori.html','player-stats','Statistiche giocatori'],['lettura.html','readings','Lettura'],
  ['coppa-italia.html','cup','Coppa Italia'],['champions-league.html','champions','Champions League'],
  ['personale.html','personal','Personale'],['schedina.html','betting','Schedina']
];
const navigation=(depth='',activeId='')=>pages.map(([file,id,label])=>`<a class="page-link${id===activeId?' active':''}" data-page-link="${id}" href="${depth}${file}">${id==='team-stats'?'Squadre':id==='player-stats'?'Giocatori':id==='cup'?'Coppa':id==='champions'?'Champions':label}</a>`).join('');
module.exports={pages,navigation};
