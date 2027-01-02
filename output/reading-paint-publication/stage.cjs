const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto');
const version=crypto.createHash('sha256').update(fs.readFileSync('js/core/app.js')).digest('hex').slice(0,12);
for(const file of ['lettura.html','champions-league.html']){
 const before=cp.execFileSync('git',['show','HEAD:'+file],{encoding:'utf8'});
 const after=before.replace(/(src="js\/app\.js\?v=)[^"]+/, '$1reading-paint-'+version);
 if(before===after)throw Error('Missing app entry: '+file);
 const temp='output/reading-paint-publication/'+file;fs.writeFileSync(temp,after);
 const blob=cp.execFileSync('git',['hash-object','-w',temp],{encoding:'utf8'}).trim();
 cp.execFileSync('git',['update-index','--cacheinfo','100644,'+blob+','+file]);
}
cp.execFileSync('git',['add','--','js/core/app.js','scripts/test-reading-first-paint.cjs']);
