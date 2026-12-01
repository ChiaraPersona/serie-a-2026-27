// Home-kit presentation only. Research: docs/serie-a-kits-2026-27.md.
// Deliberately independent of club branding palettes and statistical inputs.
export const serieAKits = Object.freeze({
  atalanta: {primary:'#1262ad',secondary:'#14171b',pattern:'vertical',trim:'#14171b',accent:'#bec4ca'},
  bologna: {primary:'#17304f',secondary:'#b31f37',pattern:'vertical',trim:'#17304f'},
  cagliari: {primary:'#a91632',secondary:'#102640',pattern:'halves',trim:'#102640',collar:'polo'},
  como: {primary:'#1746a0',secondary:'#ffffff',pattern:'solid',trim:'#ffffff',collar:'polo',shoulders:true},
  fiorentina: {primary:'#5b2b87',secondary:'#ffffff',pattern:'solid',trim:'#ffffff'},
  frosinone: {primary:'#ffdc16',secondary:'#124795',pattern:'solid',trim:'#124795',sides:true},
  genoa: {primary:'#a81930',secondary:'#142b49',pattern:'halves',trim:'#142b49',collar:'polo'},
  inter: {primary:'#1260b0',secondary:'#101318',pattern:'vertical',trim:'#101318',accent:'#e9be48',collar:'polo'},
  juventus: {primary:'#faf9f3',secondary:'#151515',pattern:'vertical',trim:'#faf9f3',accent:'#c9ae69',collar:'polo',shoulders:true},
  lazio: {primary:'#91cbe6',secondary:'#ffffff',pattern:'solid',trim:'#ffffff',collar:'polo'},
  lecce: {primary:'#f7d528',secondary:'#c51d2f',pattern:'vertical',trim:'#172d50',collar:'polo',shoulders:true},
  milan: {primary:'#c51d32',secondary:'#111318',pattern:'vertical',trim:'#111318',accent:'#ffffff',stripeWidth:8},
  monza: {primary:'#d91b36',secondary:'#ffffff',pattern:'solid',trim:'#ffffff',collar:'polo'},
  napoli: {primary:'#479aca',secondary:'#ffffff',pattern:'solid',trim:'#ffffff',collar:'polo'},
  parma: {primary:'#f7f4e9',secondary:'#141619',pattern:'cross',trim:'#141619',accent:'#edcd2d'},
  roma: {primary:'#8e1830',secondary:'#f2bb36',pattern:'solid',trim:'#f2bb36',shoulders:true},
  sassuolo: {primary:'#21894d',secondary:'#121917',pattern:'vertical',trim:'#121917'},
  torino: {primary:'#701d32',secondary:'#ffffff',pattern:'solid',trim:'#ffffff'},
  udinese: {primary:'#faf9f5',secondary:'#151515',pattern:'vertical',trim:'#151515',accent:'#bfa566'},
  venezia: {primary:'#151b1a',secondary:'#ea762e',pattern:'venice',trim:'#151b1a',accent:'#16805b',collar:'polo'}
});

const outline='M16 5 7 9 2 21 10 25 14 19 13 43Q24 46 35 43L34 19 38 25 46 21 41 9 32 5 28 8H20Z';
const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

export function renderSerieAKit(kit, number, id) {
  const {primary:p,secondary:s,trim:t,accent:a=t}=kit;
  let decoration='';
  if(kit.pattern==='vertical') {
    const width=kit.stripeWidth||6;
    for(let x=24-width/2-4*width;x<48;x+=2*width) decoration+=rect(x,0,width,48,s);
  }
  if(kit.pattern==='halves') decoration=rect(24,0,24,48,s);
  if(kit.pattern==='cross') {
    decoration=`<path d="M24 7V45M12 23H36" fill="none" stroke="#243d82" stroke-width="10"/><path d="M24 7V45M12 23H36" fill="none" stroke="${a}" stroke-width="8.5"/><path d="M24 7V45M12 23H36" fill="none" stroke="${s}" stroke-width="6.5"/>`;
  }
  if(kit.pattern==='venice') decoration=rect(16,0,5,48,s)+rect(27,0,5,48,a);
  if(kit.sides) decoration+=`<path d="M13 18 16 22 17 45H12ZM35 18 32 22 31 45H36Z" fill="${s}"/>`;
  if(kit.shoulders) for(const offset of [0,1.8,3.6]) decoration+=`<path d="M${15-offset} 6.5 ${7-offset} 11M${33+offset} 6.5 ${41+offset} 11" stroke="${kit.pattern==='solid'?s:a}" stroke-width=".8" fill="none"/>`;
  const collar=kit.collar==='polo'
    ? `<path d="m17 5 7 5-4 5-4-7Zm14 0-7 5 4 5 4-7Z" fill="${t}"/><path d="M24 10v6" stroke="${a}" stroke-width=".7"/>`
    : `<path d="M18 6Q24 15 30 6" fill="none" stroke="${t}" stroke-width="2.3"/>`;
  const n=Number.isInteger(number)&&number>=1&&number<=99
    ? `<text x="24" y="35" text-anchor="middle" fill="#fff" stroke="#111c26" stroke-width="1.7" paint-order="stroke" style="font:700 15px sans-serif">${number}</text>`:'';
  return `<svg class="reading-kit-shirt" data-serie-a-kit data-kit-pattern="${kit.pattern}" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><path d="${outline}"/></clipPath><linearGradient id="${id}-light" x2="1" y2=".2"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs><g clip-path="url(#${id})"><path d="${outline}" fill="${p}"/>${decoration}<path d="M14 20 15 43M34 20 33 43" stroke="#000" stroke-opacity=".12" stroke-width=".7"/><path d="${outline}" fill="url(#${id}-light)"/><path d="M3 20 10 23.5M38 23.5 45 20" stroke="${t}" stroke-width="2.6"/>${collar}</g><path d="${outline}" fill="none" stroke="#e7edf1" stroke-opacity=".7" stroke-width=".65"/>${n}</svg>`;
}
