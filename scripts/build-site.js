const fs = require("fs");
const path = require("path");
const {applyStyleLinks} = require('./site-styles');
const {iconLinks} = require('./site-icons');
const presentationOnly = process.argv.includes('--presentation-only');
const root = path.resolve(__dirname, "..");
if(!process.argv.includes('--champions-page-only')&&!process.argv.includes('--champions-pages-only')&&!process.argv.includes('--cup-page-only')&&!process.argv.includes('--betting-page-only'))require('./build-serie-a-attack-directions.cjs').build();
if(!process.argv.includes('--champions-page-only')&&!process.argv.includes('--champions-pages-only')&&!process.argv.includes('--cup-page-only')&&!process.argv.includes('--team-pages-only'))require('node:child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-reading-production.mjs')],{cwd:root,stdio:'inherit'});
require('./build-sofascore-widgets.cjs').build();
require('./build-home-browser-data.cjs').build();
require('./build-serie-a-team-history.cjs').build();
if(fs.existsSync(path.join(root,'data/normalized/xgot-team-research-v2.json')))require('./build-xgot-operational-stats.cjs').build();
const writeHtml = (file, html) => {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== html) fs.writeFileSync(file, html);
};
// Presentation-only refresh: never recalculate forecasts or canonical archives.
const readingsIndexOnly = process.argv.includes('--readings-index-only');
const bettingPageOnly = process.argv.includes('--betting-page-only');
const championsPageOnly = process.argv.includes('--champions-page-only');
const md3PagesOnly = process.argv.includes('--md3-pages-only') || process.argv.includes('--champions-pages-only');
const readingPagesOnly = bettingPageOnly || md3PagesOnly || championsPageOnly || readingsIndexOnly || process.argv.includes('--reading-pages-only');
const teamPagesOnly = readingPagesOnly || process.argv.includes('--team-pages-only');
if (!process.argv.includes('--team-pages-only') && !readingsIndexOnly && !bettingPageOnly) require('./build-champions-lineup-references.cjs').build();
if (!teamPagesOnly && !presentationOnly) require('./apply-official-starter-policy.js').build();
if (!teamPagesOnly && !presentationOnly && fs.existsSync(path.join(root,'data/sources/reading-referee-match-history.json'))) require('./build-reading-referee-history.js').build();
// Readings consume a separate bench artifact; production starter forecasts stay untouched.
if (!readingsIndexOnly && !presentationOnly && !process.argv.includes('--team-pages-only')) {
  require('node:child_process').execFileSync(process.execPath, [path.join(root, 'scripts/build-reading-bench-forecasts.mjs'), '--if-needed'], {cwd:root,stdio:'inherit'});
}
// Remove retired public shells in every build mode; preserve internal data.
for (const retired of ['duelli.html', 'js/components/tactical-duels-availability.mjs', 'fantacalcio.html', 'fonti.html', 'arbitri.html', 'squadra.html', 'css/pages/team.css']) {
  const target = path.join(root, retired);
  if (fs.existsSync(target)) fs.unlinkSync(target);
}
const teams = JSON.parse(fs.readFileSync(path.join(root, "data/normalized/teams.json"), "utf8"));
const esc = value => String(value ?? "").replace(/[&<>\"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[character]));
const {pages,navigation} = require('./site-navigation.cjs');
const footer = (depth = "") => `<footer class="site-footer"><div class="site-footer-inner"><div class="site-footer-top"><div class="site-footer-intro"><a class="footer-brand" href="${depth}index.html"><span class="footer-brand-mark"><img src="${depth}assets/images/optimized/serie-a-logo-mark.webp" alt=""></span><span><strong>Prima del Fischio</strong><small>Statistiche, analisi e previsioni</small></span></a><p>Calendario, rose, statistiche e letture della stagione raccolti in un unico spazio.</p><span class="footer-season">Stagione 2026/27</span></div><nav class="footer-nav" aria-label="Navigazione nel footer"><div><strong>Campionato</strong><a href="${depth}index.html">Home</a><a href="${depth}statistiche-squadre.html">Squadre</a><a href="${depth}statistiche-giocatori.html">Giocatori</a></div><div><strong>Approfondimenti</strong><a href="${depth}lettura.html">Lettura</a><a href="${depth}coppa-italia.html">Coppa Italia</a><a href="${depth}champions-league.html">Champions League</a><a href="${depth}schedina.html">Schedina</a></div></nav></div><div class="site-footer-bottom"><p>Progetto statico indipendente</p><a href="#site-top">Torna su <span aria-hidden="true">↑</span></a></div></div></footer>`;
const fontLinks = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Newsreader:opsz,wght@6..72,400..750&display=swap" rel="stylesheet">';
const withFonts = input => {const html=applyStyleLinks(input);const prefix=(/<body[^>]*data-depth="team"/.test(html)?"../":"");const policyVersion='20261114-heading-punctuation-v2';return html.replace("</title>", `</title>${iconLinks(prefix)}${fontLinks}`).replace("</head>", `<script src="${prefix}js/public-presentation.js?v=${policyVersion}"></script></head>`)};
const version = "20260901-coppa-round16-calendar-v1";
const homeVersion = "20261112-home-upcoming-kickoffs-v1";
const teamVersion = "20261018-no-player-media-v1";
const leaderboardVersion = "20261013-md06-results-v1";
const bettingVersion = "20261230-serie-a-md17-schedina-v1";
const readingVersion = "20270101-narrative-problems-v1";
const cupVersion = "20261230-coppa-bologna-result-v1";
const championsVersion = "20261231-recurring-weaknesses-v4";
const headToHeadPath = path.join(root, "data/generated/head-to-head/first-leg-2026-27.json");
if (!teamPagesOnly && !presentationOnly && fs.existsSync(headToHeadPath)) {
  const headToHead = JSON.parse(fs.readFileSync(headToHeadPath, "utf8"));
  const summary = {
    schemaVersion: headToHead.schemaVersion,
    season: headToHead.season,
    scope: headToHead.scope,
    retrievedAt: headToHead.retrievedAt,
    fixtures: (headToHead.fixtures || []).map(fixture => ({ fixtureId: fixture.fixtureId, coverage: fixture.coverage }))
  };
  fs.writeFileSync(path.join(root, "data/generated/head-to-head/first-leg-2026-27-summary.json"), JSON.stringify(summary, null, 2));
}
for (const obsoletePage of ((teamPagesOnly || presentationOnly) ? [] : ["calendario.html", "classifica.html", "statistiche-squadra/index.html"])) {
  const obsoletePath = path.join(root, obsoletePage);
  if (fs.existsSync(obsoletePath)) fs.unlinkSync(obsoletePath);
}
const renderedPages = process.argv.includes('--cup-page-only') ? pages.filter(([,id])=>id==='cup') : readingPagesOnly ? pages.filter(([,id])=>bettingPageOnly?id==='betting':md3PagesOnly?['champions','betting'].includes(id):championsPageOnly?id==='champions':readingsIndexOnly?id==="readings":["readings","champions"].includes(id)) : teamPagesOnly ? [] : [...pages];
// Current-season tactical descriptions are a separate presentation projection.
if(renderedPages.some(([,id])=>['readings','champions'].includes(id)))require('./build-current-tactical-evidence.cjs').build();
// Rebuild the descriptive player projection from archived evidence, without any acquisition or forecast calculation.
if (renderedPages.some(([,id])=>id==='champions') && fs.existsSync(path.join(root,'data/sources/champions-senior-national-history-acquisition-2025-26.json'))) {
  require('./build-champions-player-history-context.cjs').main();
}
if(renderedPages.some(([,id])=>id==='champions'))require('node:child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-champions-pilot-predictions.js'),'--profiles-only'],{cwd:root,stdio:'inherit'});
if(renderedPages.some(([,id])=>id==='champions'))require('./build-champions-team-data.cjs').build();
// Refresh the browser projection from the existing archive, including during a
// presentation-only build. Never invoke the MD2 forecasting/integration builder.
if (renderedPages.some(([,id]) => id === 'readings')) {
  const dayIndex = process.argv.indexOf('--matchday');
  const matchday = dayIndex < 0 ? null : Number(process.argv[dayIndex + 1]);
  if (matchday !== null && (!Number.isInteger(matchday) || matchday < 1 || matchday > 38)) throw Error('Giornata non valida');
  require('./build-reading-browser-data.cjs').build({matchday});
}
if (renderedPages.some(([,id]) => id === 'champions')) {
  const bookingScopeIndex=process.argv.indexOf('--booking-fixtures');
  const retrospectivePrematch=process.argv.includes('--retrospective-prematch');
  if(retrospectivePrematch&&(process.argv[process.argv.indexOf('--matchday')+1]!=='6'||process.env.MODEL_PROSPECTIVE_DISABLED!=='1'))throw Error('MD6 reconstruction requires matchday 6 and MODEL_PROSPECTIVE_DISABLED=1');
  const bookings=require('./build-champions-booking-hypotheses.cjs').build({fixtureIds:bookingScopeIndex<0?null:process.argv[bookingScopeIndex+1].split(','),...(retrospectivePrematch?{matchday:6,asOf:'2026-12-08T00:00:00.000Z'}:{})});
  if(retrospectivePrematch){bookings.generatedAt=new Date().toISOString();bookings.reconstruction=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/schedina-champions-md06.json'),'utf8')).reconstruction;fs.writeFileSync(path.join(root,'data/generated/champions-booking-hypotheses.json'),JSON.stringify(bookings,null,2)+'\n');}
  require('./build-champions-team-history.cjs').build();
  require('./build-champions-md02-browser-data.cjs').build();
  require('./build-champions-player-match-history.cjs').build();
  require('./build-champions-player-statistics.cjs').build();
  require('node:child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-champions-reading-data.mjs')],{cwd:root,stdio:'inherit'});
}
if (renderedPages.some(([,id]) => id === 'betting')) require('node:child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-schedina-browser-data.mjs'),...(process.argv.includes('--matchday')?['--matchday',process.argv[process.argv.indexOf('--matchday')+1]]:[])],{cwd:root,stdio:'inherit'});
if (!process.argv.includes('--matchday') && renderedPages.some(([,id]) => id === 'betting')) require('node:child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-champions-md3-browser-data.mjs')],{cwd:root,stdio:'inherit'});
if (!teamPagesOnly) renderedPages.push(["download.html", "download", "Download"]);
for (const [file,id,label] of renderedPages) {
  if(id==='personal')require('./build-personal-panel.cjs').build();
  const pageVersion = id === "home" ? homeVersion : id === "betting" ? bettingVersion : id === "readings" ? readingVersion : id === "cup" ? cupVersion : id === "champions" ? championsVersion : id === "player-stats" ? "20261024-player-keepers-data-v12" : id === "team-stats" ? "20261025-team-heading-clean-v1" : version;
  const main = id === 'personal' ? require('./personal-page.cjs').personalMain() : id === "download" ? require("./download-page.cjs").downloadMain() : `<main id="app" tabindex="-1"><section class="loading"><p class="eyebrow">Caricamento</p><h1>${label}</h1></section></main>`;
  const scripts = id === 'personal' ? require('./personal-page.cjs').personalScripts() : id === 'download' ? require('./personal-page.cjs').menuScript : `${["home","team-stats"].includes(id) ? `<script src="scripts/standings.js?v=${pageVersion}"></script>` : ""}<script type="module" src="js/app.js?v=${pageVersion}"></script>`;
  const homeCalendarScript = id === 'home' ? '<script type="module" src="js/ninjascore-calendar.js?v=20261220-approved-v1"></script>' : '';
  const html = `<!doctype html>\n<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Serie A, Coppa Italia e Champions League · ${label}"><title>${label} | Prima del Fischio</title><link rel="stylesheet" href="css/styles.css?v=${pageVersion}"></head><body data-page="${id}"><header id="site-top" class="site-header"><a class="brand" aria-label="Prima del Fischio — Home" href="index.html"><span class="brand-mark"><img src="assets/images/optimized/serie-a-logo-mark.webp" alt=""></span><span><strong>Prima del Fischio</strong><small>Statistiche, analisi e previsioni</small></span></a><button class="menu-button" type="button" aria-controls="site-nav" aria-label="Apri menu" aria-expanded="false">Menu</button><nav id="site-nav" class="site-nav" aria-label="Navigazione principale">${navigation("", id)}</nav></header>${main}${footer()}${scripts}${homeCalendarScript}</body></html>`;
  writeHtml(path.join(root,file), withFonts(html));
}
require('./model-prospective/run.cjs').autoCapture(root);
if (bettingPageOnly || md3PagesOnly || championsPageOnly || readingsIndexOnly) { console.log("Generati i soli shell richiesti e relativi payload UI; archivi, previsioni e altre pagine invariati."); process.exit(0); }
// Retired public overview; analytical motivation builders and datasets remain active.
if (!teamPagesOnly) {
  const retiredPage = path.join(root, "champions-2026-27/motivazione.html");
  if (fs.existsSync(retiredPage)) fs.unlinkSync(retiredPage);
}
const squadDir = path.join(root, "statistiche-squadra");
fs.mkdirSync(squadDir, { recursive: true });
const squadPage = (team = null, version = teamVersion) => {
  const title = team ? `${team.name} | Rosa e statistiche` : "Rose e statistiche squadra";
  const depth = team ? "../" : "../";
  return `<!doctype html>\n<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${title} Â· Serie A 2026/27"><title>${title} | Prima del Fischio</title><link rel="stylesheet" href="${depth}css/styles.css?v=${version}"></head><body data-page="team-stats" data-depth="team"${team ? ` data-team="${team.id}"` : ""}><header id="site-top" class="site-header"><a class="brand" aria-label="Prima del Fischio — Home" href="${depth}index.html"><span class="brand-mark"><img src="${depth}assets/images/optimized/serie-a-logo-mark.webp" alt=""></span><span><strong>Prima del Fischio</strong><small>Statistiche, analisi e previsioni</small></span></a><button class="menu-button" type="button" aria-controls="site-nav" aria-label="Apri menu" aria-expanded="false">Menu</button><nav id="site-nav" class="site-nav" aria-label="Navigazione principale">${navigation(depth, "team-stats")}</nav></header><main id="team-squad-app" tabindex="-1"><section class="loading"><p class="eyebrow">Caricamento</p><h1>${title}</h1></section></main>${footer(depth)}<script src="${depth}scripts/standings.js?v=${version}"></script><script src="${depth}scripts/objective-metrics.js?v=${version}"></script><script src="${depth}js/team-squads.js?v=20261206-verified-roster-v1"></script><script>document.querySelector('.menu-button')?.addEventListener('click',e=>{const n=document.getElementById('site-nav'),open=e.currentTarget.getAttribute('aria-expanded')==='true';e.currentTarget.setAttribute('aria-expanded',String(!open));n.classList.toggle('open',!open)});</script></body></html>`;
};
for (const team of (readingPagesOnly ? [] : teams)) writeHtml(path.join(squadDir, `${team.id}.html`), withFonts(squadPage(team)));
console.log(readingPagesOnly ? "Generate 2 pagine Lettura, senza rigenerare dati o altre pagine." : teamPagesOnly ? `Generate ${teams.length} pagine squadra, senza rigenerare dati o altre pagine.` : `Generate ${pages.length + 1} pagine.`);


