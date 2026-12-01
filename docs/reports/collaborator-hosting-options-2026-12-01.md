# Hosting dell'area collaboratori — ricerca del 1 dicembre 2026

Ricerca su fonti ufficiali. Nessun account creato, acquisto, invito o deploy eseguito. I prezzi indicati non sono preventivi e vanno riconfermati nel checkout con paese fiscale, disponibilità e dimensionamento effettivi.

## Esito

Per il pannello attuale serve un processo Node persistente con disco e job in background. La scelta tecnica più aderente è un piccolo VPS Linux europeo con accesso riservato tramite Cloudflare Access. Render è l'alternativa gestita più semplice da avviare se si preferisce pagare di più e amministrare meno il sistema operativo. Railway resta interessante dopo aver ridotto gli archivi e introdotto una retention: il volume Hobby è troppo stretto per trasferire la versione attuale senza ottimizzazioni.

Questa è una valutazione architetturale, non una certificazione che uno specifico piano regga i calcoli: vanno ancora misurati RAM di picco, CPU e crescita del disco durante un calcolo Champions completo.

## Dimensioni locali rilevate nel task

Misurazione del checkout effettuata dall'agente principale: `data/` contiene 51.119 file e occupa circa 3,952 GiB; i 6.885 summary Champions compressi occupano circa 0,197 GiB. Il codice `scripts/` è circa 9 MiB. Un run reale Serie A occupa circa 0,479 GiB/1.662 file e uno Champions 0,582 GiB/8.402 file. I calcoli isolati materializzano ulteriori copie degli input e salvano gli output per run: lo spazio necessario cresce oltre il solo dataset iniziale. Il conteggio non equivale al pacchetto minimo da distribuire e non include una stima futura della retention.

## Confronto

| Soluzione | Costi pubblicati | Persistenza e regione | Valutazione per questo pannello |
|---|---|---|---|
| Render | Web service: $7/mese per 512 MB; $25/mese per 2 GB/1 CPU. Disco SSD: $0,25/GB/mese. | Disco sui servizi a pagamento; regione Francoforte disponibile. | Facile gestione. Non presumere che 512 MB bastino. Esempio aritmetico: servizio 2 GB + disco 20 GB = $30/mese, prima di altre voci e imposte. |
| Railway | Hobby minimo $5/mese, che copre i primi $5 di consumo; RAM $10/GB/mese, CPU $20/vCPU/mese, disco $0,15/GB/mese, egress $0,05/GB. | Volume Hobby massimo 5 GB; Pro $20 minimo e volumi maggiori. Regione UE Amsterdam. | Il costo è a consumo, non $5 tutto compreso. Con circa 4 GiB di input e copie per run, il volume Hobby richiede un lavoro di riduzione e retention prima del deploy. |
| Hetzner Cloud + Cloudflare Access | Listino ufficiale CX23 €5,49/mese, CX33 €8,49/mese, IVA e IPv4 esclusi. Primary IPv4 €0,50/mese. | Specifiche CX33: 4 vCPU condivise, 8 GB RAM, 80 GB NVMe; offerta UE. | Molto adatto a file e processi Node. Richiede manutenzione Linux, backup e monitoraggio. **La pagina ufficiale consultata mostra CX23/CX33 come non disponibili**: l'ordinabilità va confermata nella console; non è garantita dal listino. |

Fonti dei prezzi: [Render](https://render.com/pricing), [Railway](https://docs.railway.com/pricing/plans), [listino Hetzner del 15 giugno 2026](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/), [specifiche e disponibilità Hetzner](https://www.hetzner.com/cloud/cost-optimized/), [IPv4 Hetzner](https://docs.hetzner.com/general/infrastructure-and-availability/ipv4-pricing/). Regioni: [Render](https://render.com/docs/regions), [Railway](https://docs.railway.com/deployments/regions).

Un riferimento condizionato per CX33 + IPv4 è €8,99/mese prima di IVA, backup e dominio. Applicando il 22% italiano si ottengono circa €10,97: è solo un calcolo orientativo, non una quotazione fiscale o un'offerta acquistabile verificata. Non scegliere ARM soltanto per risparmiare prima di aver provato il runtime e le dipendenze su quell'architettura.

## Gratuiti: limiti che incidono sul progetto

Render Free sospende un web service dopo 15 minuti senza traffico. I file locali si perdono su riavvio, redeploy o sospensione e non si può collegare un persistent disk al servizio gratuito. Non è quindi una soluzione diretta per conservare le analisi attuali. [Documentazione Render Free](https://render.com/docs/free).

Railway Free offre $1 di risorse mensili, 0,5 GB RAM e volume 0,5 GB; il trial iniziale è distinto dal piano gratuito permanente. Questi limiti non contengono l'archivio attuale. [Piani Railway](https://docs.railway.com/pricing/plans).

Il salvataggio dei risultati deve risiedere in un volume persistente o database. Su Render il disco appartiene a una sola istanza e non è condiviso con altri servizi o one-off job; per il primo rilascio è coerente mantenere i calcoli come processi figli del medesimo servizio, con coda controllata. Scalare a un worker separato richiederebbe archivi condivisi e coordinamento. [Persistent disks Render](https://render.com/docs/disks).

## Accesso delle amiche

Cloudflare conferma nel changelog del 25 novembre 2026 che Zero Trust Free comprende fino a 50 utenti. Access supporta un codice monouso inviato soltanto agli indirizzi email ammessi: le amiche aprirebbero il link nel browser e userebbero il codice, senza accesso al repository o abbonamenti agli strumenti di sviluppo. [Quota gratuita attuale](https://developers.cloudflare.com/changelog/post/2026-11-25-activate-pay-as-you-go-cli-mcp/), [login OTP e allowlist email](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/).

Access protegge l'ingresso; l'applicazione deve comunque verificare l'identità ricevuta, associare bozze e analisi a un autore e gestire le autorizzazioni. Non basta cambiare il bind `127.0.0.1` del prototipo o renderlo raggiungibile con un tunnel. La proposta riguarda un backend ospitato separato e adattato per più utenti, non l'esposizione del server locale attuale.

## Prima della scelta definitiva

1. Preparare un pacchetto minimo degli input necessari ai motori, separato dal sito pubblico e privo di credenziali e artefatti di test.
2. Misurare il picco di RAM e la durata di una Serie A e una Champions complete su Linux; verificare i percorsi e il runtime Node.
3. Decidere se ogni amica vede solo le proprie prove oppure uno spazio condiviso; introdurre identificazione degli autori, controlli per fixture e coda dei calcoli.
4. Conservare una sola copia degli input immutabili dove possibile e definire una retention delle directory di run, mantenendo report e risultati salvati.
5. Configurare backup e provarne il ripristino: le snapshot Hetzner non includono i volumi aggiuntivi, quindi non vanno confuse con un backup completo di qualunque disposizione dei dati. [Backup Hetzner](https://docs.hetzner.com/cloud/servers/backups-snapshots/overview/).
6. Scegliere regione UE e dominio/sottodominio dedicato. Il normale sito Serie A/Champions resta separato; nessun processo del pannello deve poter pubblicare sul suo repository o deploy.

Raccomandazione pratica: verificare la disponibilità di un VPS x86 da 8 GB/80 GB o equivalente; se manca oppure si preferisce il servizio gestito, provare Render a pagamento dopo il benchmark RAM. Non basare la decisione su una promessa di hosting completamente gratuito per l'attuale archivio e i calcoli.

## Alternativa VPS da approfondire

La pagina ufficiale [netcup VPS](https://www.netcup.com/en/server/vps) presenta VPS 1000 G12.5 con 4 vCore x86, 8 GB RAM e 128 GB SSD. I prezzi visualizzati dipendono da paese IVA e durata contrattuale; la schermata consultata associa il prezzo promozionale a 12 mesi e mostra importi non direttamente confrontabili fra selettore e IVA. Non ne ricavo un totale italiano: occorre selezionare Italia e la durata desiderata nel configuratore. È un'alternativa da valutare se CX33 non è ordinabile; resta da amministrare come gli altri VPS e non è stata acquistata o testata.
