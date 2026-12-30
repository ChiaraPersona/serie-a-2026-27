'use strict';
const fs=require('node:fs'),path=require('node:path');
const core=require('./core.cjs');
const ROOT=path.resolve(__dirname,'../..');
function run({root=ROOT,capture=true,activate=false}={}){
 if(!activate&&!fs.existsSync(path.join(root,core.BASE,'protocol.json')))return {status:'INACTIVE'};
 const protocol=core.initialize(root),captured=capture?core.capture(root,protocol):null,evaluated=core.evaluate(root,protocol);
 const result={status:'ACTIVE',captured:captured?.captured.length||0,existing:captured?.existing.length||0,revisions:captured?.revisions.length||0,abstentions:captured?.abstentions.length||0,evaluated:evaluated.evaluatedFixtures,pending:evaluated.pending.length,quarantined:evaluated.quarantine.length,predictiveUseApproved:false};
 console.log('Validazione prospettica Opta/xGOT: '+JSON.stringify(result));return result;
}
function autoCapture(root=ROOT){
 if(process.env.MODEL_PROSPECTIVE_DISABLED==='1'||process.env.PDF_STAGING_ROOT)return {status:'DISABLED'};
 try{return run({root});}catch(error){core.save(root,'output/model-prospective-v1/last-error.json',{at:new Date().toISOString(),status:'BLOCKED',error:error.message});console.warn('Validazione prospettica Opta/xGOT bloccata: '+error.message);return {status:'BLOCKED',error:error.message};}
}
if(require.main===module){
 const args=process.argv.slice(2);if(args.length!==1||!['activate','capture','evaluate'].includes(args[0]))throw Error('Use activate, capture or evaluate. No clock override, replacement or retrospective capture.');
 run({activate:args[0]==='activate',capture:args[0]!=='evaluate'});
}
module.exports={run,autoCapture};
