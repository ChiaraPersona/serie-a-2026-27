import json,subprocess,pathlib
id='fiorentina-bologna-2026-27-md-16'
def stage(p,d):
 h=subprocess.check_output(['git','hash-object','-w','--stdin'],input=(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()).decode().strip();subprocess.run(['git','update-index','--add','--cacheinfo','100644',h,p],check=True)
for p in ['data/teams/index.json','data/generated/readings/wire/serie-a-reading-shared-manifest.json']:
 d=json.load(open(p,encoding='utf8'));h=json.loads(subprocess.check_output(['git','show','HEAD:'+p]))
 if 'officialLineups' in d:
  h['officialLineups'].update({k:v for k,v in d['officialLineups'].items() if k.startswith(id+':')})
 else:
  h['entries'].update({k:v for k,v in d['entries'].items() if id in k})
  for key in ['inputs','outputs']:
   by={x['path']:x for x in h[key]};by.update({x['path']:x for x in d[key] if id in x['path'] or '/shared/' in x['path']});h[key]=list(by.values())
  h['active']=list(dict.fromkeys(h['active']+d['active']));h['retained']=list({x['hash']:x for x in h['retained']+d['retained']}.values());h['hints']=d['hints']
 stage(p,h)
paths=['data/sources/official-lineups-2026-27.json','data/normalized/official-starter-registry.json','data/normalized/predictions.json','data/normalized/reading-md16-market-catalog.json','data/normalized/schedina-md16.json','data/normalized/readings.json','data/technical-archive/official-nonstarter-markets.json','data/sources/readings/'+id+'.json']
paths+=['data/generated/readings/'+k+'/'+id+'.json' for k in ['matches','catalogs','wire']]
paths += [str(p).replace('\\','/') for p in pathlib.Path('data/sources/official-lineup-evidence/'+id).glob('*.png')]
paths += [str(p).replace('\\','/') for p in pathlib.Path('data/generated/readings/shared').glob('*.json') if p.stem in d['active']]
paths += ['scripts/'+s for s in ['update-official-fiorentina-bologna-2026-12-20.cjs','test-official-fiorentina-bologna-2026-12-20.cjs','check-official-fiorentina-bologna.cjs']]
subprocess.run(['git','add','--']+paths,check=True)
