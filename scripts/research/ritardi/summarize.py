"""Summarize the frozen exploratory audit; never edits production inputs."""
import collections, json, pathlib, random
ROOT=pathlib.Path(__file__).resolve().parents[3]
OUT=ROOT/'output/ritardi-validation'
data=json.loads((OUT/'results.json').read_text(encoding='utf-8'))
rounds=data['rounds']
def stats(rows):
    known=[r for r in rows if r['outcome']['hit'] is not None]
    played=[r for r in known if r['outcome']['played'] is True]
    return {'named':len(rows),'known':len(known),'hits':sum(r['outcome']['hit'] for r in known),'rate':sum(r['outcome']['hit'] for r in known)/len(known) if known else None,'playedKnown':len(played),'playedHits':sum(r['outcome']['hit'] for r in played),'playedRate':sum(r['outcome']['hit'] for r in played)/len(played) if played else None,'nonappearances':sum(r['outcome']['played'] is False for r in rows),'unknownParticipation':sum(r['outcome']['played'] is None for r in rows),'missingOrDisputedOutcomes':sum(r['outcome']['played'] is True and r['outcome']['hit'] is None for r in rows)}
def rows(category,method,selected_rounds=rounds):
    return [p for r in selected_rounds for p in (r['selections'][category].get(method) or r['baselines'][category].get(method) or [])]
summary={}
for category in ['goals','assists','cards']:
    methods=list(rounds[0]['selections'][category])+list(rounds[0]['baselines'][category])
    summary[category]={method:stats(rows(category,method)) for method in methods}
    for method,s in summary[category].items():
        s['namedRateBounds']=[s['hits']/s['named'],(s['hits']+s['named']-s['known'])/s['named']] if s['named'] else None
def ratio(ps):
    s=stats(ps);return s['rate']
def paired_delta(category,a,b,sample):
    rates=[]
    for method in [a,b]:
        counts=[round_counts[(r['day'],category,method)] for r in sample]
        hits=sum(x[0] for x in counts);known=sum(x[1] for x in counts)
        rates.append(hits/known if known else None)
    return rates[0]-rates[1] if all(r is not None for r in rates) else None
def percentile(v,p):
    v=sorted(v);x=(len(v)-1)*p;lo=int(x);hi=min(lo+1,len(v)-1);return v[lo]+(v[hi]-v[lo])*(x-lo)
round_counts={}
for r in rounds:
    for category in ['goals','assists','cards']:
        for method in list(r['selections'][category])+list(r['baselines'][category]):
            s=stats(rows(category,method,[r]));round_counts[(r['day'],category,method)]=(s['hits'],s['known'])
comparisons=[]
for category in ['goals','assists','cards']:
    pairs=[('current','delayOnly'),('current','productionOnly'),('current','allProbableOutfield'),('current','eligiblePool')]
    if category=='goals':pairs.append(('sharedXg','sharedSot'))
    for a,b in pairs:
        rng=random.Random(20261230)
        boot=[paired_delta(category,a,b,[rounds[rng.randrange(len(rounds))] for _ in rounds]) for _ in range(10000)]
        boot=[x for x in boot if x is not None]
        comparisons.append({'category':category,'a':a,'b':b,'difference':paired_delta(category,a,b,rounds),'bootstrap95':[percentile(boot,.025),percentile(boot,.975)],'clusters':len(rounds),'replicates':len(boot)})
splits={label:{category:stats(rows(category,'current',[r for r in rounds if predicate(r['day'])])) for category in ['goals','assists','cards']} for label,predicate in [('MD4-10',lambda n:n<=10),('MD11-16',lambda n:n>=11)]}
xa_groups={'complete':[],'unavailable':[]}
for p in rows('assists','current'):xa_groups['complete' if isinstance(p['values']['xa'],(float,int)) else 'unavailable'].append(p)
xa_coverage={k:stats(v) for k,v in xa_groups.items()}
drought_coverage={c:{label:stats([p for p in rows(c,'current') if (p['drought']['status']!='incomplete')==complete]) for label,complete in [('exact',True),('incomplete',False)]} for c in ['goals','assists','cards']}
per_round=[{'day':r['day'],'categories':{c:{m:stats(r['selections'][c][m]) for m in r['selections'][c]} for c in ['goals','assists','cards']}} for r in rounds]
result={'summary':summary,'comparisons':comparisons,'splits':splits,'xaCoverage':xa_coverage,'droughtCompleteness':drought_coverage,'perRound':per_round,'excluded':data['excluded']}
(OUT/'summary.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
names={'goals':'Gol','assists':'Assist','cards':'Cartellini'}
methods={'current':'Ritardi attuali','delayOnly':'Solo ritardo esatto','productionOnly':'Produzione senza filtro ritardo','allProbableOutfield':'Tutti i probabili di movimento','eligiblePool':'Pool eleggibile attuale','sharedSot':'SOT top6, pool xG comune','sharedXg':'xG top6, pool xG comune'}
def pct(x):return 'N/D' if x is None else f'{100*x:.1f}%'
lines=['# Test esplorativo della struttura Ritardi','', 'Verifica retrospettiva del 30 dicembre 2026. Nessuna modifica al sito, ai motori, alle soglie o alle selezioni operative. Non e una valutazione di rendimento economico.','', '## Campione e metodo','',f'- {len(rounds)} giornate: '+', '.join(str(r['day']) for r in rounds)+'.', '- Probabili archiviate con timestamp antecedente al primo calcio d\'inizio; la giornata 9 e esclusa per snapshot tardivo.', '- In ogni simulazione solo referti di giornate precedenti e con data prima del turno. Nessun aggiornamento retroattivo con gli undici reali.', '- Regole e ordinamento attuali riutilizzati senza modifiche: max sei profili/categoria. Gli xG oggi sono descrittivi; il confronto di un ordinamento per xG e esclusivamente sperimentale.', '- Denominatore principale: profili nominati con esito noto nella fixture indicata. Non presenza documentata = nessun evento statistico; esito o partecipazione ignoti esclusi e conteggiati. Non equivale a perdita di una scommessa.', '- I file delle probabili e i referti sono quelli oggi archiviati: i timestamp supportano il cutoff ma non provano che i contenuti fossero immutati. Le regole sono state definite conoscendo la stessa stagione. Nessuna pretesa di validazione prospettica.','', '## Risultati','', '| Categoria / criterio | Esiti positivi / noti | Frequenza | Tra chi ha giocato | Assenze | Esiti ignoti |', '|---|---:|---:|---:|---:|---:|']
for c in ['goals','assists','cards']:
    for m,s in summary[c].items():
        lines.append(f"| {names[c]} - {methods[m]} | {s['hits']}/{s['known']} | {pct(s['rate'])} | {s['playedHits']}/{s['playedKnown']} ({pct(s['playedRate'])}) | {s['nonappearances']} | {s['unknownParticipation']+s['missingOrDisputedOutcomes']} |")
lines+=['', 'Ogni lista top6 contiene 72 nominativi complessivi. I denominatori inferiori a 72 dipendono da partecipazioni o esiti non certificabili: non vengono convertiti in esiti negativi. La revisione ha reso conservativi i casi assenti dal referto ma senza DNP esplicito, lasciandoli N/D.','', 'Il confronto con tutti i probabili riguarda un universo diverso da quello filtrato per ritardo. Il pool eleggibile e una frequenza aggregata pesata per numero di candidati, non una simulazione esatta di sei estrazioni casuali per giornata. La baseline solo ritardo richiede un conteggio esatto, mentre la pagina puo includere una finestra recente valida con ritardo esatto N/D: i due universi non coincidono. Le frequenze aggregate non dimostrano un effetto causale del ritardo.','', '## Differenze e incertezza','', 'Intervalli indicativi al 95% da 10.000 bootstrap appaiati per giornata, seed 20261230. Dodici soli cluster, correlazione tra giocatori ripetuti e confronti multipli: nessuna proclamazione di significativita o di metodo vincente. Gli intervalli escludono gli esiti N/D e non risolvono eventuali distorsioni dovute ai mancanti.','', '| Categoria | Confronto A - B | Differenza punti percentuali | Intervallo 95% |','|---|---|---:|---:|']
for c in comparisons:lines.append(f"| {names[c['category']]} | {methods[c['a']]} - {methods[c['b']]} | {c['difference']*100:+.1f} | [{c['bootstrap95'][0]*100:+.1f}; {c['bootstrap95'][1]*100:+.1f}] |")
lines+=['', '## Stabilita temporale','', '| Campione | Gol | Assist | Cartellini |', '|---|---:|---:|---:|']
for label,values in splits.items():lines.append('| '+label+' | '+' | '.join(f"{values[c]['hits']}/{values[c]['known']} ({pct(values[c]['rate'])})" for c in ['goals','assists','cards'])+' |')
lines+=['', '## Copertura xA','']
for label,s in xa_coverage.items():lines.append(f"- Finestre {label}: {s['named']} profili; {s['hits']}/{s['known']} esiti positivi noti.")
lines+=['', '## Ritardi esatti e incompleti','', '| Categoria | Ritardo esatto | Ritardo incompleto |','|---|---:|---:|']
for c,groups in drought_coverage.items():lines.append('| '+names[c]+' | '+' | '.join(f"{groups[k]['named']} nominati, {groups[k]['hits']}/{groups[k]['known']} esiti positivi noti" for k in ['exact','incomplete'])+' |')
lines+=['', '## Sensibilita agli esiti ignoti','', 'Limiti aritmetici sui 72 nominativi assumendo, soltanto per misurare l\'incertezza, nessun esito oppure un esito positivo per ogni caso N/D. Questi limiti non imputano valori ai dati.','', '| Categoria / criterio | Limite inferiore | Limite superiore |','|---|---:|---:|']
for c in ['goals','assists','cards']:
    for method in rounds[0]['selections'][c]:
        s=summary[c][method];bounds=s['namedRateBounds'];lines.append(f"| {names[c]} - {methods[method]} | {pct(bounds[0])} | {pct(bounds[1])} |")
lines+=['', '## Come interpretare la solidita','', '- La correttezza della pipeline e verificabile con ID, cutoff, N/D e test riproducibili. Questo non certifica capacita predittiva.', '- Il ritardo non assegna al giocatore un credito da recuperare. Un profilo puo essere da molte gare senza esito semplicemente perche lo produce raramente.', '- La graduatoria Gol attuale usa i tiri in porta; mostrare xG non equivale a utilizzarli nell\'ordinamento.', '- Quote, combinabilita, probabilita calibrate, EV e liquidazioni certificate non sono stati valutati. Non e possibile dedurre convenienza o rendimento da queste frequenze.', '- Il passo successivo e congelare le liste prima dei prossimi turni, conservare tutte le astensioni e valutare su nuove gare senza aggiustare i criteri dopo ogni risultato.','', '## Riproducibilita','', '- Comando: node scripts/research/ritardi/run.mjs', '- Riepilogo: python scripts/research/ritardi/summarize.py', '- protocol.md: metodo fissato prima di estrarre gli esiti.', '- results.json: profili per turno, feature, evidenze, esiti e ragioni dei mancanti.', '- summary.json: conteggi, denominatori, split e bootstrap.', '- scope.json: hash degli input e conferma che i dati di produzione sono invariati.', '- method-review.md: revisione indipendente del metodo.']
(OUT/'report.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print(json.dumps({'summary':summary,'sharedXgVsSot':next(c for c in comparisons if c['a']=='sharedXg'),'splits':splits,'xaCoverage':xa_coverage},ensure_ascii=True))
