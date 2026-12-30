// Local comparison only: index.html?calendar=sportbusy. No data builders involved.
if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('calendar') === 'sportbusy') {
  const mount = () => {
    const calendar = document.querySelector('.home-next');
    if (!calendar || calendar.dataset.sportbusyPreview) return;
    calendar.dataset.sportbusyPreview = 'true';
    const style = document.createElement('style');
    style.textContent = `.home-next[data-sportbusy-preview]{display:block;min-width:0}.sportbusy-calendar-preview iframe{display:block;width:100%;height:560px;border:0;border-radius:12px;background:#102541}.sportbusy-preview-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}.sportbusy-preview-controls a{font-size:13px}.sportbusy-preview-controls select{font:inherit;padding:8px;max-width:100%;border:1px solid #d5dce5;border-radius:8px;background:white;color:#102541}@media(max-width:600px){.sportbusy-calendar-preview iframe{height:540px}}`;
    document.head.append(style);
    // Keep the native DOM and its listeners intact for the rest of the home page.
    [...calendar.children].forEach(child => child.style.display = 'none');
    const preview = document.createElement('div');
    preview.className = 'sportbusy-calendar-preview';
    preview.innerHTML = `<div class="sportbusy-preview-controls"><select aria-label="Partite nel calendario"><option value="upcoming">Prossime partite</option><option value="all">Tutte le partite</option></select><a href="index.html">Confronta calendario attuale</a></div><iframe title="Calendario Serie A SportBusy — anteprima locale" data-required-attribution loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    calendar.prepend(preview);
    const update = () => {
      const url = new URL('https://www.sportbusy.com/embed/season');
      url.search = new URLSearchParams({league:'serie-a',filter:preview.querySelector('select').value,tz:'Europe/Rome',h:'560'});
      preview.querySelector('iframe').src = url.href;
    };
    preview.querySelector('select').addEventListener('change', update);
    update();
    observer.disconnect();
  };
  const observer = new MutationObserver(mount);
  observer.observe(document.querySelector('#app'), {childList:true,subtree:true});
  mount();
}
