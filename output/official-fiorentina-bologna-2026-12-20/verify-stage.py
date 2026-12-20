import json,subprocess,pathlib
id='fiorentina-bologna-2026-27-md-16';p='data/teams/index.json';d=json.loads(subprocess.check_output(['git','show',':'+p]));b=(json.dumps(d,ensure_ascii=False,indent=2)+'\n').encode();h=subprocess.check_output(['git','hash-object','-w','--stdin'],input=b).decode().strip();subprocess.run(['git','update-index','--cacheinfo','100644',h,p],check=True)
# Include every shared block referenced by the staged manifest, including retained blocks.
m=json.loads(subprocess.check_output(['git','show',':data/generated/readings/wire/serie-a-reading-shared-manifest.json']));paths=[str(p).replace('\\','/') for p in pathlib.Path('data/generated/readings/shared').glob('*.json') if p.stem in json.dumps(m)];subprocess.run(['git','add','--']+paths,check=True)
# Ensure canonical prediction and catalog changes belong only to the requested fixture.
for p,key in [('data/normalized/predictions.json','predictions'),('data/normalized/reading-md16-market-catalog.json','matches'),('data/normalized/schedina-md16.json','matches')]:
 a=json.loads(subprocess.check_output(['git','show','HEAD:'+p]));b=json.loads(subprocess.check_output(['git','show',':'+p]));a=a[key] if key=='predictions' else a['marketCatalog'][key];b=b[key] if key=='predictions' else b['marketCatalog'][key];assert [x for x in a if x['matchId']!=id]==[x for x in b if x['matchId']!=id],p
print('PASS staged fixture scope')
