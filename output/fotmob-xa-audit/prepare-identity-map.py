import json,pathlib
root=pathlib.Path(__file__).resolve().parents[2]
read=lambda p:json.loads((root/p).read_text(encoding='utf-8-sig'))
candidates=read('output/fotmob-xa-audit/identity-candidates.json')
all_matches=read('data/normalized/matches.json')
# Individually reviewed contextual aliases; no approximate-name resolution in the importer.
reviewed={
'304733':'hakan-calhanoglu','362212':'piotr-zielinski','889535':'yann-bisseck','1367618':'pio-esposito','1382000':'petar-sucic','1410437':'aleksandar-stankovic',
'1577900':'manga-foe-ondoa','644738':'bayo-youssouf','1353289':'ivan-smolcic','1436270':'unai-gomez','1624039':'jesus-rodriguez','942193':'mikael-ellertsson','1215057':'vitinha','1354177':'benjamin-cremaschi','1393542':'christian-ordonez','746829':'giacomo-calo','857269':'bremer','1412132':'kenan-yildiz','651435':'toma-basic','1072710':'bartol-franjic','1130600':'filip-stankovic','1178314':'nikola-stulic','1352744':'joel-schingtienne','115067':'nemanja-matic','304345':'sead-kolasinac','446266':'mario-pasalic','760752':'arijanet-muric','833638':'nikola-krstovic','1050178':'lazar-samardzic','1316088':'benjamin-dominguez','1382375':'vasilije-adzic','557677':'nikola-vlasic','688278':'pervis-estupinan','1642351':'nicolo-fortini','478447':'adam-marusic','1203661':'radu-dragusin','1280082':'matias-soule','1712399':'victor-valdepenas','831474':'marin-pongracic','1135820':'daniel-birligea','1167529':'rafel-obrador','1301633':'emirhan-ilkhan','1233748':'jose-david-romero','1036182':'ivan-ilic','875133':'goncalves-p','1830551':'yvan-maye','939593':'thorir-johann-helgason','1024946':'tomas-bobcek','1110044':'zeballos','543021':'vanja-milinkovic-savic','1344246':'enem','1107280':'sarr-p','115591':'rodriguez-r','875672':'hamed-traore','1355574':'giovane','814398':'nicolo-casale','1518938':'jovanovic','1784631':'robinho-junior','1797278':'thomas-de-martis'}
entries=[];unresolved=[]
for c in candidates['mapped']+candidates['unmatched']:
    pid=c['canonicalIds'][0] if len(c['canonicalIds'])==1 else reviewed.get(c['providerPlayerId'])
    if not pid:
        unresolved.append(c);continue
    roster=read('data/teams/'+c['teamId']+'.json')['squad']
    canonical=next((p for p in roster if p['id']==pid),None)
    # Historical players can be absent from the current roster; require canonical match evidence.
    history=[m['id'] for m in all_matches for side in ['home','away'] if m[side+'Team']==c['teamId'] for p in m.get('playerStats',{}).get(side,[])+m.get('didNotPlay',{}).get(side,[]) if p.get('playerId')==pid]
    assert canonical or history or (root/f"data/players/{c['teamId']}/{pid}.json").exists(),(c,pid)
    entries.append({'teamId':c['teamId'],'providerPlayerId':c['providerPlayerId'],'providerName':c['providerName'],'playerId':pid,'canonicalName':canonical['name'] if canonical else None,'verification':'exact-contextual-name' if c['canonicalIds'] else 'reviewed-contextual-alias','canonicalEvidence':{'roster':'data/teams/'+c['teamId']+'.json','matchIds':list(dict.fromkeys(history))},'providerEvidence':'data/raw/serie-a-assists/2026-12-30/'})
data={'schemaVersion':1,'competition':'serie-a','season':'2026-27','provider':'FotMob','verifiedAt':'2026-12-30','interpretation':'Explicit provider ID to canonical ID registry, scoped to team. No fuzzy matching. Unresolved identities remain unavailable.','players':sorted(entries,key=lambda r:(r['teamId'],r['providerPlayerId'])),'unresolved':unresolved}
(root/'data/sources/serie-a-assist-player-identities-2026-27.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('VERIFIED',len(entries),'UNRESOLVED',json.dumps(unresolved,ensure_ascii=True))
