# Area collaboratori sul sito esistente, senza nuove iscrizioni

Ricerca del 1 dicembre 2026. Requisito: nessun nuovo account per la proprietaria o per le amiche; apertura del pannello dal sito principale; analisi completa provvisoria con gli undici scelti, senza modificare le previsioni pubblicate. Ricerca e verifica tecnica, nessuna pubblicazione o attivazione di servizi.

## Esito

La strada coerente con tutti i requisiti è una versione del pannello che calcoli nel browser e usi il GitHub Pages già esistente soltanto per distribuire pagina, codice e input statici. Una prova locale del nucleo originale ha superato il confronto Node/Worker in due casi; il programma Node attuale non può comunque essere pubblicato senza adattamenti. Il porting completo e la parità della pipeline restano da provare.

Non occorrono nuove iscrizioni per visitare il sito pubblico o per usare API locali del browser. Un Web Worker può eseguire JavaScript in un thread separato e comunicare con la pagina; non è un server Node e non fornisce automaticamente le sue API. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers).

## Matrice delle alternative

| Soluzione | Nuove iscrizioni | Calcolo degli undici scelti | Salvataggio | Valutazione |
|---|---|---|---|---|
| Pagina attuale copiata su Pages | No | No: Pages non esegue il backend Node | Il servizio locale attuale non esiste online | Non basta aggiungere il link |
| Motori adattati al browser con Web Worker | No | Potenzialmente completo, da dimostrare con le stesse formule e gli stessi input | IndexedDB sul singolo browser; export/import possibile | Prima strada da prototipare |
| GitHub Actions avviato da ogni visitatore anonimo | Non realizzabile direttamente senza credenziali autorizzate o un intermediario | Node potrebbe eseguire i job, ma manca un trigger anonimo autorizzato | Richiede progettare input e risultati remoti | Non risolve da solo il requisito |
| WebContainers: Node virtuale nel browser | Da verificare anche la licenza d'uso | Offre filesystem e processi, ma compatibilità del progetto non provata | Filesystem virtuale da esportare/persistire | Non è la scorciatoia consigliata per il primo rilascio mobile |
| Backend sul computer già posseduto | Nessun nuovo account in teoria; dipende dalla connessione disponibile | Può conservare Node | Disco del computer | Richiede macchina accesa, indirizzamento e servizio di produzione; non esporre il prototipo locale |

Le righe sono valutazioni applicate al progetto. Le capacità e i vincoli delle piattaforme sono documentati di seguito.

## GitHub Pages: ciò che offre realmente

Pages distribuisce HTML, CSS e JavaScript come sito statico: il build può generare i file, ma un clic del visitatore non avvia un processo Node sul server. L'account GitHub della proprietaria è già presente; le amiche possono visitare il sito senza accedere a GitHub. [Che cos'è Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

Il sito pubblicato non può superare 1 GB. La banda ha una soglia morbida di 100 GB/mese. Il limite di 10 build/ora non riguarda i build personalizzati con GitHub Actions; il limite di dimensione del sito resta distinto. Non trasferire indiscriminatamente l'archivio completo: serve misurare il pacchetto minimo e il margine residuo del sito attuale. [Limiti ufficiali](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Il codice e i dati distribuiti devono essere considerati accessibili ai visitatori. Una pagina non elencata nel menu non è un'area riservata. La documentazione avverte che Pages pubblica il sito su Internet anche quando il repository sorgente è privato, salvo configurazioni di accesso specifiche non adottate qui. [Visibilità del sito](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).

## Calcolo e salvataggio nel browser

Un Worker permette di spostare l'elaborazione dalla UI e caricare dati con `fetch`; lo scambio con la pagina avviene mediante messaggi. Questo rende plausibile il pannello anonimo, ma non elimina il lavoro necessario per separare i calcoli dalle letture di file, dai processi figli e dagli script di build. [Funzioni dei Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers).

IndexedDB conserva oggetti strutturati localmente ed è disponibile anche nei Worker. I risultati resterebbero nel browser/dispositivo usato: non è un archivio condiviso tra le amiche. Per trasferirli senza backend si può progettare un export/import di formazioni e risultati. [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API).

Le quote sono gestite dal browser; i dati possono essere rimossi se l'utente li cancella o se viene applicata la politica di espulsione. `localStorage` è troppo piccolo per archivi consistenti: la documentazione indica 5 MiB per origine. Un'app può controllare lo spazio disponibile e richiedere storage persistente, ma non promettere la stessa concessione su ogni dispositivo. La persistenza locale non sostituisce un backup esportato. [Quote e rimozione dei dati](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

## Perché GitHub Actions non è un backend anonimo già pronto

`workflow_dispatch` richiede autenticazione con un token che abbia il permesso repository Actions in scrittura. `repository_dispatch` richiede Contents in scrittura. Le API di lettura di risorse pubbliche possono avere accesso anonimo; questo non autorizza gli endpoint di scrittura. [Workflow dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event), [Repository dispatch](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event).

Non inserire il PAT della proprietaria nel JavaScript pubblico: sarebbe una credenziale consegnata ai visitatori. GitHub prescrive di non codificare token e segreti nel codice. Un intermediario che custodisca la credenziale sarebbe un backend da ospitare e amministrare; non nasce semplicemente aggiungendo un file HTML. [Custodia delle credenziali API](https://docs.github.com/en/rest/authentication/keeping-your-api-credentials-secure).

Actions rimane utile per preparare periodicamente gli input statici con l'account già esistente, se autorizzato. Tale preparazione non equivale al calcolo su richiesta di ciascuna amica: il calcolo interattivo resterebbe nel browser. Questa è una proposta di architettura, non un workflow già configurato.

## WebContainers: possibile runtime, molti vincoli da verificare

L'API espone un runtime Node nel browser, un filesystem virtuale, il montaggio di file e l'avvio di processi con `spawn`. Non costituisce una prova di compatibilità con tutti gli script Node del repository. Il boot ha un costo e può esistere una sola istanza concorrente per pagina. [API ufficiale](https://webcontainers.io/api), [processi](https://webcontainers.io/guides/running-processes).

Richiede `SharedArrayBuffer` e isolamento cross-origin mediante COOP/COEP. L'hosting deve quindi fornire gli header o un'integrazione alternativa da dimostrare. Le guide aggiornate a ottobre 2026 indicano Chromium come piattaforma più completa, con Safari/Firefox ancora soggetti a differenze; non presumere equivalenza su tutti i telefoni. Il produttore ha documentato specifici problemi di memoria su iOS, ma il relativo articolo è del 2023 e non certifica la situazione di ogni versione attuale. [Header richiesti](https://webcontainers.io/guides/configuring-headers), [supporto browser](https://webcontainers.io/guides/browser-support), [nota storica sul mobile](https://blog.stackblitz.com/posts/webcontainers-are-now-supported-on-safari/).

L'uso in produzione commerciale richiede una licenza; prototipi e prove di concetto ne sono esclusi. Non dedurre che il caso del progetto richieda o meno quella licenza senza classificarne l'uso. Per questo la prima proposta evita di dipendere da WebContainers. [Licenza](https://webcontainers.io/enterprise).

## Verifica necessaria prima di promettere il pannello completo

1. Identificare un confine tra moduli matematici e I/O Node, includendo il vero percorso 4.16.0 e le policy Opta/xGOT attive.
2. Costruire un pacchetto statico minimo per le sole fixture necessarie, con identità canoniche, cutoff e campi sufficienti al ricalcolo; nessun archivio o segreto aggiunto automaticamente al pacchetto pubblico.
3. Eseguire la stessa fixture e gli stessi undici nel motore Node e nel Worker. Confrontare gol, esiti, volumi, minutaggi, tiri/SOT, indici cartellini, soglie e criteri di ammissione; conservare N/D e qualifiche sperimentali.
4. Cambiare almeno un titolare e un modulo per entrambe le competizioni; provare anche panchina assente e identità non risolta. Nessuna previsione deve essere semplicemente copiata dal giocatore escluso.
5. Misurare download, memoria, durata, reattività, refresh e salvataggio su desktop e su telefono reale. La sola emulazione della larghezza non dimostra la capacità di calcolo del telefono.
6. Scegliere esplicitamente tra archivio personale nel browser e condivisione tramite file. Un archivio centrale anonimo persistente richiede un servizio che riceva scritture, anche se non si chiedessero account alle amiche.

Il criterio di successo è un calcolo browser completo numericamente equivalente al percorso Node per le fixture di prova, con dati pubblicabili e dimensione sostenibile. La soluzione non è ancora dimostrata e non è stata applicata al sito.

## Evidenza locale

Verifiche nel codice effettuate dall'agente principale:

- `scripts/predictions/engine.js` è alla versione 4.16.0 e non importa direttamente `fs` o `process`, ma l'import di `betting-selection-contract.js` avvia `buildRegistry()`, che legge le fonti tramite `apply-official-starter-policy.js`. Va separata l'inizializzazione Node dal nucleo matematico; non basta convertire l'estensione del file.
- `player-identity.js` usa `fs/path`, mentre `normalizePlayerName` è una funzione pura riutilizzabile. `build-predictions.js` prepara l'input di `predictMatch` con squadre, rose, storici, statistiche correnti, volumi, quote, arbitro e contesto xGOT. Un pacchetto statico per fixture è plausibile, ma deve preservare questi input e i rispettivi cutoff.
- Champions `shared-scenario.cjs` legge policy JSON e contesti Opta/xGOT da file; la raccolta per stimare i minuti legge summary compressi. La preparazione dei dati può essere spostata prima della pubblicazione soltanto mantenendo la stessa aggregazione e le stesse evidenze: non sostituire i campioni con valori sintetici.
- `scripts/package-pages.cjs` applica un budget di 950.000.000 byte e non pubblica automaticamente `tools/`, `scripts/`, raw, quote normalizzate e archivi interni. Il pacchetto degli input browser sarebbe quindi una nuova proiezione esplicita, non la rimozione generale delle esclusioni.
- `tools/lineup-admin/compute.cjs` legge file Node; `preview-stage.cjs` usa `fs`, `path` ed `execFileSync`. Il backend locale non è direttamente eseguibile come una pagina Pages.

Prova locale completata, esito **PASS**:

- Harness isolato: `output/no-signup-research/worker-smoke.cjs`; risultato: `output/no-signup-research/worker-smoke-report.json`.
- Motore originale `predictMatch`, versione 4.16.0, eseguito in un vero Web Worker Chromium/Edge. Il loader di ricerca usa le sorgenti originali e la funzione originale `normalizePlayerName`; l'inizializzazione file-based del registro ufficiale è sostituita soltanto dal medesimo registro già calcolato con Node. Il contesto xGOT è preparato da Node e passato come dato.
- Input: Bologna–Roma MD14, rose e profili locali; un caso con gli undici iniziali e uno con una sostituzione. Non sono gli input completi del builder di produzione: parte delle aggregazioni rimane fuori dalla prova.
- Tutto l'output di `predictMatch` è stato confrontato ricorsivamente con Node: oggetti e valori non numerici identici, tolleranza relativa numerica `1e-10`. Entrambi i casi producono 20 giocatori di movimento modellati. Nessuna formula modificata.
- Nel desktop di prova: circa 516 ms per i due calcoli nel Worker, inclusi avvio e messaggi; circa 584.158 byte per sorgenti/input della prova. Queste cifre non misurano il caricamento della pipeline completa o le prestazioni dei telefoni.
- Non provati: intera pipeline Champions/Opta, tutti gli arricchimenti individuali e i criteri dei mercati, input completi di produzione, memoria e durata su iPhone/Android. Il loader temporaneo usa `new Function`: una versione di produzione dovrà essere un bundle statico compatibile con la policy del sito.

La prova dimostra che il nucleo originale non richiede necessariamente un server per calcolare; non dimostra ancora la parità dell'intera analisi locale. Il sito, i motori e i dati canonici non sono stati modificati da questa ricerca.
