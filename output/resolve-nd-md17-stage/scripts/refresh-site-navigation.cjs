'use strict';
// Refresh navigation shells without invoking data or forecast builders.
const fs=require('node:fs'),path=require('node:path');
const {navigation}=require('./site-navigation.cjs');
const {personalMain,personalScripts}=require('./personal-page.cjs');
const {applyStyleLinks}=require('./site-styles');
const root=path.resolve(__dirname,'..');
function build(){
  require('./build-personal-panel.cjs').build();
  let personal=fs.readFileSync(path.join(root,'index.html'),'utf8')
    .replace(/<title>[\s\S]*?<\/title>/,'<title>Personale | Prima del Fischio</title>')
    .replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="Formazioni e analisi personali">')
    .replace('data-page="home"','data-page="personal"')
    .replace(/<main\b[\s\S]*?<\/main>/,personalMain())
    .replace(/<script[^>]*src="(?:scripts\/standings\.js|js\/app\.js)[^"]*"[^>]*><\/script>/g,'')
    .replace('</body>',personalScripts()+'</body>');
  fs.writeFileSync(path.join(root,'personale.html'),applyStyleLinks(personal));
  const files=fs.readdirSync(root).filter(f=>f.endsWith('.html')).concat(fs.readdirSync(path.join(root,'statistiche-squadra')).filter(f=>f.endsWith('.html')).map(f=>'statistiche-squadra/'+f));
  let changed=0;
  for(const name of files){const file=path.join(root,name),before=fs.readFileSync(file,'utf8');const id=before.match(/<body[^>]*data-page="([^"]+)"/)?.[1]||'';
    const depth=name.includes('/')?'../':'';
    const after=before.replace(/(<nav\b[^>]*id="site-nav"[^>]*>)[\s\S]*?(<\/nav>)/,(_,open,close)=>open+navigation(depth,id)+close);
    if(after!==before){fs.writeFileSync(file,after);changed++;}
  }
  return {changed,personal:'personale.html'};
}
if(require.main===module)console.log(JSON.stringify(build()));
module.exports={build};
