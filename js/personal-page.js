'use strict';
(async()=>{
  const host=document.getElementById('personal-app');
  try{
    const response=await fetch('personal-panel.html');if(!response.ok)throw Error('Pannello non disponibile.');
    const template=new DOMParser().parseFromString(await response.text(),'text/html');
    const bundle=template.querySelector('meta[name="personal-bundle"]')?.content;if(!bundle)throw Error('Pannello da aggiornare.');
    const root=host.attachShadow({mode:'open'});host.replaceChildren();
    for(const sheet of template.querySelectorAll('head link[rel="stylesheet"]')){
      const link=document.createElement('link');link.rel='stylesheet';link.href=new URL(sheet.getAttribute('href'),response.url).href;root.append(link);
    }
    const content=document.createElement('div');content.innerHTML=template.body.innerHTML;root.append(content);
    const script=document.createElement('script');script.src=new URL(bundle,response.url).href;script.async=false;
    script.onerror=()=>{content.textContent='Impossibile caricare le formazioni. Ricarica la pagina.';};document.body.append(script);
  }catch(error){host.textContent=error.message;}
})();
