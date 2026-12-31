# Audit spazio locale - 31 dicembre 2026

Audit in sola lettura con tre subagent. Nessuna cancellazione dei candidati elencati. Dimensioni logiche dei file, non misura dei blocchi fisici del filesystem; valori rilevati durante il lavoro e soggetti alle nuove run.

## Priorita

| Area | Byte | Valutazione |
|---|---:|---|
| `output/` totale | 21.893.452.508 | Circa 20,39 GiB; non interamente eliminabile |
| `output/lineup-admin/runs/`: preview-test, completed e failed | 5.042.144.435 | Circa 4,70 GiB; principale candidato. Verificare assenza di run attive e conservare eventuali evidenze necessarie |
| Stessa area: local-admin failed | 1.018.150.605 | Potenzialmente recuperabile dopo controllo delle dipendenze e delle esigenze diagnostiche |
| Stessa area: run senza report | 513.434.568 | Verificare prima che non siano in corso; stato incompleto non equivale a obsoleto |
| Stessa area: local-admin completed | 4.488.124.151 | Conservare almeno le ultime analisi per fixture e relativi input richiesti dall'API |
| Blocchi snapshot orfani | 793.337 | 43 blocchi individuati da `migrate-output-snapshots.cjs --prune`, senza `--write`, dopo verifica dello store |
| Due baseline Champions comprimibili | 294.520.017 recuperabili | Compressione senza perdita misurata in memoria; occorre adattare i consumer prima di comprimere |

I primi tre gruppi di run totalizzano 6.573.729.608 byte, circa 6,12 GiB. E' un potenziale condizionato, non un'autorizzazione alla rimozione indistinta. L'API `latest-analysis` cerca report completati delle bozze local-admin per fixture; in alcuni casi legge ancora `input.json` e `preview-predictions.json`. Il controllo completo dei processi attivi tramite CIM non era disponibile durante l'audit.

## Copie grandi da trattare con un piano esplicito

- `output/official-venezia-sassuolo-2026-12-07/`: 2.611.812.747 byte complessivi; baseline 2.606.723.899 byte tracciata Git.
- `output/official-lazio-atalanta-2026-12-06/`: 2.230.117.509 byte complessivi; collateral 2.227.164.264 byte tracciato Git.
- `output/resolve-nd-md17-stage-v2/`: 1.308.184.830 byte tracciati Git.
- `output/resolve-nd-md17-stage/`: 440.360.216 byte tracciati Git.
- `output/cagliari-torino-md17-recovery/stage/`: circa 632 MB tracciati Git.

La rimozione produrrebbe modifiche versionate e non ridurrebbe automaticamente lo storico Git. Valutare conservazione e deduplicazione prima di agire.

## Altri risparmi e materiali da preservare

- `data/analysis/champions/official-seven-2026-10-20/before.json`: 152.293.168 byte, comprimibili a 5.062.525.
- `data/analysis/champions/official-2026-10-21/before.json`: 152.362.510 byte, comprimibili a 5.073.136. I test e gli script report/capture leggono attualmente JSON nativo: il codec va integrato prima della migrazione.
- Duplicati esatti >= 1 MB in report/baseline: 9.406.038 byte ridondanti. Conservare l'immutabilita delle baseline; evitare collegamenti ai file correnti che cambieranno.
- `assets/images/serie-a-logo.png` e `serie-a-logo-cropped.png`: identici, 226.985 byte ciascuno, nessun riferimento rilevato nei consumer esaminati. Entrambi tracciati Git.
- `node_modules/`: 24.192.443 byte rigenerabili, ma contiene dipendenze necessarie ai builder.
- Git segnala 9 oggetti temporanei inutili, 16.541 KiB. Nessuna operazione di manutenzione Git eseguita.
- Conservare `seria-a-2026-27-raw-archive-2026-08-24/` (221.524.101 byte): ancora usato come fallback dai builder.
- Conservare gli originali immagini della pipeline WebP (8.115.359 byte), i dati normalizzati, le previsioni storiche e i referti temporanei ancora letti dai builder. Il nome `tmp` non basta a dichiarare eliminabile un file.

## Pulizia CSS completata

Rimosse 7 dichiarazioni superate nelle sorgenti CSS e compattato lo spazio superfluo nei bundle generati: 51.131 byte in meno complessivamente nei dieci fogli di pagina. Aggiornati i riferimenti versionati nelle pagine pubbliche. Test dei moduli CSS e generazione di 31 pagine superati. Confronto di stili e geometrie superato in 8 casi: Home, Schedina, Giocatori e squadra Inter a 390 e 1440 px. Il vecchio test dei dettagli Lettura non ha trovato la shell attesa: equivalenza dei dettagli non certificata da quel test.

Evidenze: `output/css-cleanup/report.json`, `output/css-cleanup/sizes.json` e screenshot nella stessa directory. Eliminati soltanto 91.102.660 byte di log diagnostici transitori prodotti durante questa sessione; mantenuto il report finale. Nessun commit, push o deploy.

## Pulizia run autorizzata ed eseguita

Su richiesta esplicita dell'utente, eliminate 16 run inattive: 12 `preview-test`, 2 `local-admin` fallite e 2 `local-admin` senza report. Prima della rimozione sono stati controllati i processi Node con relativa riga di comando, le dipendenze esplicite nelle bozze e nei report conservati, l'assenza di file tracciati Git nelle run, i percorsi risolti e l'assenza di reparse point. Nessun processo del progetto risultava attivo; il server Python di anteprima non esegue ricalcoli e non e stato arrestato.

Rimossi 6.573.729.608 byte di copie di staging. Conservati 8.286.819 byte di report e altri file al livello principale delle run eliminate, con verifica SHA-256, in `output/lineup-run-cleanup-2026-12-31/retained-metadata/`. Recupero netto circa 6,11 GiB, al netto di questi file conservati e prima del piccolo costo dei manifest di audit.

Verifica finale superata: tutte le 97 bozze immutate (SHA-256), 57.911 file sotto `data/` con inventario di percorsi, dimensioni e date di modifica identico, 8 run locali completate interamente conservate con inventario identico. Identiche anche la selezione delle ultime analisi per fixture e le impronte dei relativi report. Nessuna rimozione di log esterni alle run, dati canonici, bozze, analisi locali completate o altri candidati dell'audit.

Evidenze: `output/lineup-run-cleanup-2026-12-31/plan.json`, `processes-before-removal.json`, `removed-paths.json` e `result.json`. Nessun commit, push o deploy.
