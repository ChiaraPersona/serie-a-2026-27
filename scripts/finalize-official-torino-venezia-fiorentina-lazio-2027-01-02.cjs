'use strict';
process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';
const fs=require('node:fs'),cp=require('node:child_process');const ids=['torino-venezia-2026-27-md-17','fiorentina-lazio-2026-27-md-17'];const preserved=new Map();for(const kind of ['matches','catalogs'])for(const f of fs.readdirSync('data/generated/readings/'+kind))if(!ids.includes(f.replace(/\.json$/,'')))preserved.set('data/generated/readings/'+kind+'/'+f,fs.readFileSync('data/generated/readings/'+kind+'/'+f));
const run=(p,args=[])=>cp.execFileSync(process.execPath,['--experimental-require-module',p,...args],{stdio:'inherit'});
run('scripts/apply-official-starter-policy.js');
try{run('scripts/build-site.js',['--presentation-only','--readings-index-only','--matchday','17']);run('scripts/build-site.js',['--presentation-only','--betting-page-only','--matchday','17']);}finally{for(const [p,b]of preserved)fs.writeFileSync(p,b);}
run('scripts/prepare-pages-readings.cjs');
