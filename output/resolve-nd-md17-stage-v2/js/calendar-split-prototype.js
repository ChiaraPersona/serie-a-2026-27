// Layout study only. Football Mania's tested filters do not isolate matchdays.
// Reuse the site's exact matchdays and navigation; this is not a live embed.
if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('calendar') === 'split-preview') {
  const mount = () => {
    const calendar = document.querySelector('.home-next');
    if (!calendar || calendar.dataset.splitPreview) return;
    calendar.dataset.splitPreview = 'true';
    const style = document.createElement('style');
    style.textContent = `
      .home-dashboard .home-next[data-split-preview]{padding:0;gap:14px;align-items:start}
      .home-next[data-split-preview] .home-next-panel{min-width:0;background:#fff;border:1px solid #dfe4ea;border-radius:10px;overflow:hidden;padding:0 12px}
      body[data-page="home"] #app .home-next[data-split-preview] h3{margin:0 -12px 0;padding:10px 40px;background:#f2f4f7;min-height:44px}
      body[data-page="home"] #app .home-next[data-split-preview] h3>strong{font:600 14px/1.3 Inter,sans-serif;color:#142b3b}
      .home-next[data-split-preview] .home-match-row{padding:7px 0;gap:6px;grid-template-columns:minmax(0,1fr) 18px;min-height:48px}
      .home-next[data-split-preview] .home-match-teams{grid-column:1;grid-row:1;display:grid;grid-template-columns:minmax(0,1fr) 42px minmax(0,1fr);column-gap:5px;width:100%;min-width:0}.home-next[data-split-preview] .home-match-reading{grid-column:2;grid-row:1}.home-next[data-split-preview] .home-match-teams .team-logo{width:20px;height:20px;flex:0 0 20px}.home-next[data-split-preview] .home-match-teams .team-logo img{width:18px;height:18px}.home-next[data-split-preview] .home-match-row .team-name{font-size:12px;line-height:1.35}
      .home-next[data-split-preview] .home-match-meta time{font-size:10px}
      .home-next[data-split-preview] .home-match-date-heading{padding:7px 0;font-size:10px}
      .home-next[data-split-preview] .home-match-reading svg{width:15px;height:15px}
      .home-next[data-split-preview] .home-matchday-nav{margin:4px 8px}
      .home-next[data-split-preview] .home-matchday-button{width:30px;height:30px;min-height:30px}
      .split-preview-note{font-size:12px;color:#526777;text-align:center;margin:0 0 16px}
      @media(min-width:1001px){
        .home-dashboard .home-next[data-split-preview]{grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:18px}
        .home-next[data-split-preview] [data-home-matchday-panel="previous"]{grid-area:1 / 1}
        .home-next[data-split-preview] [data-home-matchday-panel="current"]{grid-area:1 / 2}
        .home-next[data-split-preview] .home-matchday-nav{grid-area:1 / 1 / 2 / 3}
      }
      @media(max-width:580px){
        .home-next[data-split-preview] .home-match-meta{grid-column:1;grid-row:1}
        .home-next[data-split-preview] .home-match-teams{grid-column:1;grid-row:1}
        .home-next[data-split-preview] .home-match-reading{grid-column:2;grid-row:1}
      }
    `;
    document.head.append(style);
    const note = document.createElement('p');
    note.className = 'split-preview-note';
    note.textContent = 'Anteprima grafica · giornate del sito · senza aggiornamento live';
    calendar.closest('.home-dashboard-grid').before(note);
    observer.disconnect();
  };
  const observer = new MutationObserver(mount);
  observer.observe(document.querySelector('#app'), {childList:true,subtree:true});
  mount();
}
