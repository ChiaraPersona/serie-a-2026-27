const fs=require('fs');const file='js/pages/reading-detail/recent-production.mjs';let s=fs.readFileSync(file,'utf8');const start=s.indexOf(' const metric=');const end=s.indexOf(' return `<div class="rd-production">',start);s=s.slice(0,start)+` const metric=(p,key)=>\`<td><strong data-production-metric="\${key}">\${number(p[key])}</strong><span data-production-metric="\${key}Per90">\${number(per90(p,key))}</span></td>\`;
 const sections=[['goals','Gol','xg','xG','sot','Tiri in porta'],['assists','Assist','xa','xA','chancesCreated','Occasioni create']].map(([category,title,key,label,extra,extraLabel])=>\`<section class="rd-production-category" data-production-category="\${category}"><header class="rd-production-heading"><h3>\${title}</h3><span>Ordine per \${label}/90</span></header>\${lists[category].length?\`<table class="rd-production-table" aria-label="Produzione recente: \${title}"><thead><tr><th scope="col">Giocatore</th><th scope="col">\${label}<small>Totale · /90</small></th><th scope="col">\${extraLabel}<small>Totale · /90</small></th></tr></thead><tbody>\${lists[category].map(p=>\`<tr data-production-player="\${esc(p.playerId)}"><th scope="row"><strong>\${esc(p.name)}</strong><span>\${esc(p.team)}</span><small>\${p.appearances} presenze · \${p.minutes} min</small></th>\${metric(p,key)}\${metric(p,extra)}</tr>\`).join('')}</tbody></table>\`:'<p class="rd-missing">Nessun profilo con produzione recente sufficiente.</p>'}</section>\`).join('');
`+s.slice(end);fs.writeFileSync(file,s);
const cssFile='css/reading-detail.css';let css=fs.readFileSync(cssFile,'utf8');const boundary=css.indexOf('.rd-spatial-continuity');css=`/* Shared reading presentation, isolated from calendars and the betslip. */
.rd-production{min-width:0}
.rd-production-note{font-size:12px;line-height:1.6;color:var(--rd-muted);margin:0 0 18px;max-width:90ch}
.rd-production-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px;align-items:start}
.rd-production-category{min-width:0}
.rd-production-heading{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 0 8px}
.rd-production-heading h3{margin:0;font-size:21px;color:var(--rd-accent)}
.rd-production-heading>span{font-size:11px;color:var(--rd-muted)}
.rd-shell .rd-production-table{width:100%;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:0}
.rd-shell .rd-production-table :is(th,td){background:transparent!important;box-shadow:none;border:0;text-align:right;padding:8px 0 8px 10px;vertical-align:middle}
.rd-shell .rd-production-table tr>:first-child{width:46%;text-align:left;padding-left:0}
.rd-shell .rd-production-table tr>:last-child{width:29%}
.rd-shell .rd-production-table thead th{font-size:11px;font-weight:500;line-height:1.3;color:var(--rd-muted);text-transform:none;letter-spacing:0;border-bottom:1px solid var(--rd-line)}
.rd-production-table small{display:block;font-size:10px;font-weight:400;line-height:1.5;color:var(--rd-muted)}
.rd-shell .rd-production-table tbody tr{border-bottom:1px solid var(--rd-line)}
.rd-production-table tbody th strong{display:block;font-size:13px;font-weight:600;line-height:1.35;overflow-wrap:anywhere;color:var(--rd-ink)}
.rd-production-table tbody th>span{display:block;font-size:10px;font-weight:400;line-height:1.5;color:var(--rd-muted)}
.rd-production-table td strong{font-size:14px;font-weight:600;color:var(--rd-ink)}
.rd-production-table td>span{display:block;font-size:12px;line-height:1.5;color:var(--rd-accent)}
@media(max-width:850px){.rd-production-grid{grid-template-columns:1fr;gap:24px}}
`+css.slice(boundary);fs.writeFileSync(cssFile,css);
const {applyStyleLinks}=require('../../scripts/site-styles');for(const file of ['lettura.html','champions-league.html'])fs.writeFileSync(file,applyStyleLinks(fs.readFileSync(file,'utf8')));
