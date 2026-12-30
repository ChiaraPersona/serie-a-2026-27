// Local comparison: index.html?calendar=footballmania. Does not change site data.
if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('calendar') === 'footballmania') {
  const mount = () => {
    const calendar = document.querySelector('.home-next');
    if (!calendar || calendar.dataset.footballManiaPreview) return;
    calendar.dataset.footballManiaPreview = 'true';
    const style = document.createElement('style');
    style.textContent = `.home-next[data-football-mania-preview]{display:block;min-width:0}.football-mania-preview iframe{display:block;width:100%;height:650px;border:1px solid #dfe4ea;border-radius:12px;background:white}.football-mania-preview-controls{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;font-size:13px}.football-mania-credit{display:block;font-size:12px;margin-top:8px}@media(max-width:600px){.football-mania-preview iframe{height:620px}}`;
    document.head.append(style);
    [...calendar.children].forEach(child => child.style.display = 'none');
    const preview = document.createElement('div');
    preview.className = 'football-mania-preview';
    preview.innerHTML = `<div class="football-mania-preview-controls"><span>Dirette e prossime partite · Ora italiana</span><a href="index.html">Confronta calendario attuale</a></div><iframe title="Calendario Serie A — anteprima locale" loading="eager" referrerpolicy="strict-origin-when-cross-origin" src="https://football-mania.com/widget?league=ItalySerieA&amp;lang=it&amp;theme=light&amp;tz=Europe%2FRome"></iframe><a class="football-mania-credit" data-required-attribution href="https://football-mania.com/it/fixtures/ItalySerieA" target="_blank" rel="noopener noreferrer">Serie A: risultati in diretta di Football Mania</a>`;
    calendar.prepend(preview);
    observer.disconnect();
  };
  const observer = new MutationObserver(mount);
  observer.observe(document.querySelector('#app'), {childList:true,subtree:true});
  mount();
}
