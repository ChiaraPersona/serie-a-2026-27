'use strict';
// Reuse the canonical editor; publish only the roster/fixture projection, not Node inputs.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {catalog,fixtureData}=require('../tools/lineup-admin/model.cjs');
const root=path.resolve(__dirname,'..');
function build(){
 const write=(file,text)=>{const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==text)fs.writeFileSync(target,text);};
 const fixtures=catalog(),details={};
 for(const f of fixtures){const d=fixtureData(f.id);details[f.id]={...d,fixture:{...d.fixture,canRecalculate:false},teams:d.teams.map(t=>({...t,players:t.players.map(p=>({id:p.id,name:p.name,role:p.role}))}))};}
 write('data/generated/personal-fixtures.json',JSON.stringify({generatedAt:new Date().toISOString(),fixtures:fixtures.map(f=>({...f,canRecalculate:false})),details}));
 for(const file of ['app.js','pitch.js','analysis-view.js']){
  let text=fs.readFileSync(path.join(root,'tools/lineup-admin',file),'utf8');
  if(file==='pitch.js')text=text.replace("import('/js/components/lineup-kit.mjs')","import('../components/lineup-kit.mjs')");
  write('js/personal/'+file,text);
 }
 const editorFiles=['js/personal/api.js','js/personal/pitch.js','js/personal/analysis-view.js','js/personal/app.js'];
 const bundle=`(function(nativeDocument){const root=nativeDocument.getElementById('personal-app').shadowRoot;
 const document={createElement:nativeDocument.createElement.bind(nativeDocument),getElementById:root.getElementById.bind(root),querySelectorAll:root.querySelectorAll.bind(root),currentScript:nativeDocument.currentScript};
 ${editorFiles.map(file=>fs.readFileSync(path.join(root,file),'utf8')).join('\n')}
 })(document);`;
 const bundleVersion=createHash('sha256').update(bundle).digest('hex').slice(0,12);
 write('js/personal/panel.js',bundle);
 const panelCss=fs.readFileSync(path.join(root,'tools/lineup-admin/style.css'),'utf8');
 const themeCss=fs.readFileSync(path.join(root,'css/personal-theme.css'),'utf8');
 const styleVersion=createHash('sha256').update(panelCss).update(themeCss).update(fs.readFileSync(path.join(root,'css/tokens.css'))).digest('hex').slice(0,12);
 write('css/personal-panel.css',panelCss);
 let html=fs.readFileSync(path.join(root,'tools/lineup-admin/index.html'),'utf8')
  .replace('<title>Formazioni · Prima del Fischio</title>',`<title>Personale | Prima del Fischio</title><meta name="personal-bundle" content="js/personal/panel.js?v=${bundleVersion}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&amp;family=Newsreader:opsz,wght@6..72,400..750&amp;display=swap">`)
  .replace('<link rel="stylesheet" href="/style.css">',`<link rel="stylesheet" href="css/personal-panel.css?v=${styleVersion}"><link rel="stylesheet" href="css/personal-theme.css?v=${styleVersion}">`)
  .replace('src="/public-presentation.js"','src="js/public-presentation.js"')
  .replace(/src="\/(pitch|analysis-view|app)\.js"/g,'src="js/personal/$1.js"')
  .replace('<script src="js/personal/pitch.js"','<script src="js/personal/api.js?v=20261201-personal-v1" defer></script><script src="js/personal/pitch.js"')
  .replace(/<header>[\s\S]*?<\/header>/,'').replace(/<footer>[\s\S]*?<\/footer>/,'')
  .replace('<h1>Gli undici, al posto giusto.</h1>','<h1>Personale</h1>');
 write('personal-panel.html',html);
 return {fixtures:fixtures.length};
}
if(require.main===module)console.log(JSON.stringify(build()));
module.exports={build};
