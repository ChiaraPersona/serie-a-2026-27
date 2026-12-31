import collections, json, pathlib, unicodedata
root = pathlib.Path(__file__).resolve().parents[2]
read=lambda p: json.loads((root/p).read_text(encoding='utf-8-sig'))
key=lambda s: unicodedata.normalize('NFC', s).casefold().strip()
matches=read('data/normalized/matches.json')
names=collections.defaultdict(lambda: collections.defaultdict(set))
for team in read('data/teams/index.json')['teams']:
    for p in read('data/teams/'+team['id']+'.json')['squad']:
        names[team['id']][key(p['name'])].add(p['id'])
for m in matches:
    for side in ['home','away']:
        t=m[side+'Team']
        for p in m.get('playerStats',{}).get(side,[])+m.get('didNotPlay',{}).get(side,[]):
            if p.get('player') and p.get('playerId'): names[t][key(p['player'])].add(p['playerId'])
for a in read('data/sources/player-identity-aliases-2026-27.json')['players']:
    for n in a.get('aliases',[])+[a.get('canonicalName','')]:
        if n: names[a['teamId']][key(n)].add(a['playerId'])
rows=read('output/fotmob-xa-audit/matches.json')
seen={};unmatched=[];mapped=[]
for m in rows:
    for p in m['rows']:
        # Provider team labels were independently verified in audit.
        teams={6504:'monza',7881:'venezia',7943:'sassuolo',8524:'atalanta',8529:'cagliari',8535:'fiorentina',8543:'lazio',8564:'milan',8600:'udinese',8636:'inter',8686:'roma',9804:'torino',9857:'bologna',9875:'napoli',9885:'juventus',9888:'lecce',9891:'frosinone',10167:'parma',10171:'como',10233:'genoa'}
        t=teams[p['teamId']];pk=(t,p['playerId'])
        if pk in seen:continue
        seen[pk]=True;c=names[t].get(key(p['name']),set())
        entry={'teamId':t,'providerPlayerId':p['playerId'],'providerName':p['name'],'canonicalIds':sorted(c)}
        (mapped if len(c)==1 else unmatched).append(entry)
report={'mapped':mapped,'unmatched':unmatched}
(root/'output/fotmob-xa-audit/identity-candidates.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print('MAPPED',len(mapped),'UNMATCHED',len(unmatched));print(json.dumps(unmatched,ensure_ascii=True))
