# Pannello locale formazioni

Su questo computer puoi aprire `tools/lineup-admin/avvia-pannello.cmd` con un
doppio clic e mantenere aperta la finestra. In alternativa, dalla radice:

```powershell
& 'C:/Program Files/nodejs/node.exe' tools/lineup-admin/server.cjs
```

Aprire <http://127.0.0.1:8787>. Il processo deve rimanere attivo.
Non richiede installazioni o dipendenze aggiuntive.

## Integrazione nella pagina Personale

`personale.html` integra il pannello nel documento tramite uno Shadow Root aperto,
senza iframe o area di scorrimento separata. Il template è `personal-panel.html`;
`js/personal/panel.js` è il bundle generato con i selettori confinati al pannello.
`scripts/build-personal-panel.cjs`
genera il pannello riusando HTML, CSS e JavaScript di questa directory, oltre alla
proiezione leggera `data/generated/personal-fixtures.json` (fixture, rose e undici;
nessun archivio statistico o credenziale). Eseguire
`node scripts/refresh-site-navigation.cjs` per aggiornare pagina, pannello e navbar
senza rigenerare previsioni. Il build completo del sito aggiorna lo stesso pannello.

Nell'anteprima `scripts/local-preview-server.py` collega le sole route
`/personal-api/` al motore locale sulla porta 8787; le scritture richiedono
origine locale, token e validazione del backend. La pagina usa quindi le analisi
e le bozze già salvate. Non esporre questo server di anteprima alla rete.

Su hosting statico il pannello permette compilazione e bozze personali IndexedDB.
Il calcolo online resta disabilitato e dichiarato in preparazione, fino al porting
completo dei motori nel browser. Nessun fallback inventa previsioni o simula Node.
Gli asset generati sono sotto `js/personal/` e `css/personal-panel.css`; modificare
la sorgente in questa directory e rigenerare, evitando divergenze tra le due UI.

## Funzioni disponibili

- Serie A e Champions: gare future con stato scheduled, rose e ID canonici,
  compilazione di entrambi gli undici e panchine, modulo, stato e nota interna.
- Controllo di undici titolari, duplicati, appartenenza alla squadra, modulo,
  revisione dei dati e calcio d'inizio. Le formazioni ufficiali già acquisite
  non possono essere declassate a probabili.
- Campo interattivo con modulo iniziale 4-3-3 (o quello già salvato), undici
  posizioni e scelta dalla rosa tramite pulsante +. Il cambio di modulo
  ridispone i giocatori preservando la sequenza dall'area del portiere all'attacco.
  Ricerca per nome, sostituzione e rimozione di un titolare; panchina sotto il
  campo. Un giocatore promosso dalla panchina viene rimosso da essa; i titolari
  già assegnati ad altre posizioni non possono essere duplicati.
- Modulo e undici sono precompilati: precedenza a ufficiali/probabili della
  partita. In assenza, per Serie A si usa l'ultima probabile disponibile con
  ID ancora in rosa, oppure un undici ufficiale precedente compatibile;
  per Champions si usa il registro dei riferimenti precedenti. Questi casi
  restano probabili e sono segnalati come riferimenti da verificare, senza
  trasferire panchine storiche. Nessuna risoluzione approssimativa dei nomi.
- Bozze immutabili, recuperabili dal pannello, in `output/lineup-admin/drafts/`.
  Sono inserimenti dell'operatore, non certificazioni di una fonte esterna.
- Calcola: analisi provvisoria della singola fixture Serie A o Champions.
  Usa i moduli correnti del repository: builder previsioni Serie A e scenario
  condiviso Champions con le policy Opta/xGOT attive. Nessuna formula duplicata.
  Gli undici scelti sono integrati nella copia isolata con ID canonici esatti.
  Panchine facoltative: quelle non confermate non entrano negli input di analisi.
  Nessuna quota, probabilità DUO o nuova selezione operativa viene inventata.
- Ogni ricalcolo crea `output/lineup-admin/runs/<id>/`, con input materializzati
  dall'adattatore di staging esistente, report e log. Non promuove file nel checkout,
  non modifica dati canonici e non esegue commit, push o deploy.
- A fine ricalcolo mostra prima/dopo per gol attesi, probabilità 1/X/2 e
  risultato centrale, conservando i limiti statistici del modello e gli N/D.
- L'analisi include risultati esatti, scenari disponibili, tiri/SOT, corner,
  falli/cartellini e canali delle squadre; tutti i 22 titolari con minuti,
  tiri/SOT e soglie individuali; indici cartellini separati dalle probabilità;
  mercati valutati dai moduli esistenti con quote verificate o N/D.
  La panchina entra solo se confermata. Durante il calcolo viene mostrata la
  fase corrente e il tempo trascorso. Nessun risultato è promosso sul sito.

## Limiti espliciti

È un'applicazione locale, non un'area collaboratrice già disponibile online.
Il listener accetta soltanto 127.0.0.1, controlla Host, Origin e token per le
scritture e non serve i file del repository. Non è un sistema di autenticazione
multiutente: l'autore è `local-admin`. Non esporlo tramite tunnel o sulla rete.

Il risultato compare solo nel pannello. `stage.cjs` avvia `preview-stage.cjs`,
che copia il codice in `output/lineup-admin/runs/<id>/` e avvia `compute.cjs`
con il guard di scrittura `scripts/staging-inputs.cjs`. I file canonici vengono
materializzati in sola copia; non viene costruito o pubblicato il sito.
Il report conserva versione motore, fixture, undici usati e stato provvisorio.
I dati mancanti rimangono N/D; il calcolo non aggiorna statistiche o quote online.

Il report conferma l'esecuzione dei comandi; non certifica esiti, liquidazioni
né approvazione statistica di nuove selezioni. Prima di introdurre promozione
automatica serviranno confronti completi su quote/contratti e fixture estranee,
suite delle competizioni e verifiche Lettura/Schedina/Preferiti/MyCombo.

Passi successivi: confronto completo delle selezioni,
identità con permessi limitati, archivio remoto e processo di
pubblicazione autorizzato. Le credenziali tecniche dovranno rimanere sul server.

## Verifiche

```powershell
& 'C:/Program Files/nodejs/node.exe' tools/lineup-admin/test.cjs
```

Il test verifica validazione, revisioni, scadenza gara e protezioni HTTP senza
salvare formazioni di esempio nei dati canonici. Il pannello e i suoi file
sono sotto `tools/`, esclusi dalla whitelist del pacchetto pubblico Pages.

`check-browser.cjs` verifica desktop/mobile e salvataggio/ripresa delle bozze.
Con `--recalculate` esegue anche la pipeline reale sulla formazione canonica
già presente nella prima fixture Champions disponibile. Crea soltanto bozze,
log e copie isolate in `output/lineup-admin/`. Richiede il runtime Playwright
locale già usato dagli altri controlli browser del repository.
