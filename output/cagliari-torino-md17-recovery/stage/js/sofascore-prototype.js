// Local prototype A: official live-result widget replaces the match header.
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  const isGenoa = new URLSearchParams(location.search).get('match') === 'genoa-udinese-2026-27-md-16';
  const eventId = isGenoa ? '16285130' : '16285136';
  const matchPath = isGenoa ? 'genoa-udinese/Vdbsneb' : 'cagliari-torino/Wdbsueb';
  const matchLabel = isGenoa ? 'Genoa - Udinese Live Score' : 'Torino - Cagliari Live Score';
  const style = document.createElement('style');
  style.textContent = `.live-prototype{margin:18px auto;padding:0;background:transparent;border:0;min-width:0;width:100%;max-width:none}.live-prototype iframe{display:block;margin:auto;border:0;width:100%}.live-prototype a{color:#234bbd}`;
  document.head.append(style);
  const widget = document.createElement('section');
  widget.className = 'live-prototype';
  // Visual-only experiment: blend the white iframe surface with the host page.
  widget.style.mixBlendMode = 'multiply';
  widget.innerHTML = `<div data-live-embed data-required-attribution><iframe id="sofa-live-result-embed-${eventId}" title="Live result" width="100%" height="460" src="https://widgets.sofascore.com/en/embed/liveResult?id=${eventId}&widgetTheme=light" frameborder="0" scrolling="no" style="max-width:100%"></iframe><div style="font-size:12px;font-family:Arial,sans-serif"><a href="https://www.sofascore.com/football/match/${matchPath}#id:${eventId}" target="_blank" rel="noreferrer">${matchLabel}</a></div></div>`;
  const externalLink = widget.querySelector('[data-live-embed] > div > a');
  externalLink.style.cssText = 'display:table;width:fit-content;max-width:100%;box-sizing:border-box;margin:12px auto 0;padding:13px 18px;border:1px solid #cbd6db;border-radius:12px;background:#edf3f3;color:#193e46;text-decoration:none;text-align:center;font:600 13px Inter,sans-serif;transition:background .15s';
  externalLink.setAttribute('aria-label', `${matchLabel} su Sofascore (si apre in una nuova scheda)`);
  externalLink.insertAdjacentHTML('beforeend', ' <span aria-hidden="true" style="margin-left:8px">↗</span>');
  function mount(hero) {
    hero.hidden = true;
    hero.after(widget);
  }
  // Scale the outer container; preserve the provider's iframe contents and attribution.
  const frame = widget.querySelector('iframe');
  const frameSpace = document.createElement('div');
  const frameCanvas = document.createElement('div');
  frame.before(frameSpace); frameSpace.append(frameCanvas); frameCanvas.append(frame);
  frameSpace.style.overflow = 'hidden';
  frameCanvas.style.cssText = 'width:540px;transform-origin:top left;margin:auto';
  new ResizeObserver(() => {
    const width = frameSpace.getBoundingClientRect().width;
    if (!width) return;
    const canvasWidth = Math.max(540, width);
    frameCanvas.style.width = `${canvasWidth}px`;
    const scale = Math.min(1, width / canvasWidth);
    frameCanvas.style.transform = `scale(${scale})`;
    frameSpace.style.height = `${460 * scale}px`;
  }).observe(frameSpace);
  const observer = new MutationObserver(() => {
    const found = document.querySelector('.rd-match-hero, .rd-hero');
    if (found) { observer.disconnect(); mount(found); }
  });
  observer.observe(document.querySelector('#app'), {childList:true,subtree:true});
}
