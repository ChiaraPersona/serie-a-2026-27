// Local-only external LIVE embeds. Site data supplies only the initial round number.
if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('calendar') === 'ninjascore') {
  const mount = () => {
    const calendar = document.querySelector('.home-next');
    const currentRound = Number(calendar?.querySelector('[data-home-matchday-panel="current"] [data-home-matchday-label]')?.textContent);
    if (!calendar || !currentRound || calendar.dataset.ninjaPreview) return;
    calendar.dataset.ninjaPreview = 'true';
    const style = document.createElement('style');
    style.textContent = `.home-dashboard .home-next[data-ninja-preview]{display:block;padding:0;min-width:0}.ninja-calendar-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:60px;max-width:780px;margin-inline:auto}.ninja-calendar-column{min-width:0}.ninja-calendar-column iframe{display:block;width:100%;height:530px;border:1px solid #dfe4ea;border-radius:10px;background:white}@media(max-width:1000px){.ninja-calendar-grid{grid-template-columns:minmax(0,1fr)}.ninja-calendar-column[data-ninja-side="previous"]{display:none}}`;
    document.head.append(style);
    [...calendar.children].forEach(child => child.style.display = 'none');
    const preview = document.createElement('div');
    preview.innerHTML = `<div class="ninja-calendar-grid"><section class="ninja-calendar-column" data-ninja-side="previous"><iframe title="Serie A live — giornata precedente" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe></section><section class="ninja-calendar-column" data-ninja-side="current"><iframe title="Serie A live — giornata attuale" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe></section></div>`;
    calendar.prepend(preview);
    const activeRound = currentRound;
    const frames = [...preview.querySelectorAll('iframe')];
    const update = () => {
      frames.forEach((frame,index) => {
        const round = activeRound - 1 + index;
        frame.src = `https://ninjascore.com/embed/league/9/fixtures?lang=it&round=${round}#auto=1&density=compact&header=0&bg=ffffff&text=142b3b&accent=245a55`;
      });
    };
    // Documented resize protocol; accept only this provider and these two frames.
    window.addEventListener('message', event => {
      if (event.origin !== 'https://ninjascore.com') return;
      const frame = frames.find(item => item.contentWindow === event.source);
      const value = event.data;
      if (!frame || value?.ns !== 'ninjascore-widget' || value.type !== 'height' || !Number.isFinite(value.height)) return;
      if (value.height >= 100 && value.height <= 2000) frame.style.height = `${Math.ceil(value.height)}px`;
    });
    update();
    observer.disconnect();
  };
  const observer = new MutationObserver(mount);
  observer.observe(document.querySelector('#app'), {childList:true,subtree:true});
  mount();
}
