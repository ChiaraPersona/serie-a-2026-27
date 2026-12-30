# Recupero numeri di maglia Serie A — 30 dicembre 2026

Integrati i **19 numeri mancanti**, collegati allo storico delle Letture i **15 numeri già presenti nelle rose** e recuperati altri **13 numeri** per identità canoniche delle probabili MD17 assenti dalle rose locali. Nessuna modifica alla composizione delle rose, alle identità, allo stato ufficiale/probabile, alle statistiche o ai motori.

## Numeri inizialmente mancanti

| Squadra | Giocatori e numeri |
|---|---|
| Bologna | Enem 22; Marco Libra 18 |
| Cagliari | Sugawara 28; Gennaro Borrelli 29; Nzola 18 |
| Frosinone | Eldin Lolic 12 |
| Genoa | Drameh 16 |
| Lazio | Patric 4; Gudmundsson A. 80; Diogo Leite 2 |
| Lecce | Hjalte Morel Lærke 34 |
| Monza | Zeballos 22 |
| Parma | Ghidotti 22 |
| Sassuolo | Alessandro Russo 64; Rafel Obrador 33 |
| Torino | Alberto Paleari 1; Faustino Anjorin 14 |
| Udinese | Edoardo Piana 99; Jovanovic 91 |

Alcune identità sono conservate nella rosa locale pur essendo assenti dalla rosa ufficiale attuale. Le relative registrazioni hanno `assignmentScope: historical-number`: il numero verificato non certifica un tesseramento attuale. Lolic conserva il 12 attestato nello snapshot ESPN del 27 luglio 2026; il 12 di Pisseri resta invariato. Il conflitto storico è documentato e non viene risolto inventando un nuovo numero.

## Numeri già nelle rose, ora nello storico delle Letture

| Squadra | Giocatori e numeri |
|---|---|
| Napoli | Andrea Chiummariello 38; Claudio Lieto 40; David Spinelli 41; Francisco Baridó 18; Milton Pereyra 36; Mykyta Melnyk 39; Claudio Pugliese 12 |
| Parma | Abdou Salam Konaté 47; Vincent Sierro 4; Alessandro Mazzocchi 75; Djibril Diallo 70; Ludovico Varali 73; Karlo Pajsar 71; Gabriele Casentini 67 |
| Venezia | Lamine Fanne 8 |

## Ulteriori identità delle probabili MD17

| Squadra | Giocatori e numeri |
|---|---|
| Atalanta | Mattia Sonzogni 51; Relja Obrić 40 |
| Cagliari | Nicola Grandu 36 |
| Genoa | Samuel Wiafe 71 |
| Torino | Pietro Pellegri 9 |
| Roma | Devis Vásquez 32 |
| Frosinone | Paulos Abraham 19 |
| Sassuolo | Laurs Skjellerup 19 |
| Udinese | Sandi Lovrić 4; David Alaba 5; Giulio Vinciati 45 |
| Lecce | Paco Esteban 22 |
| Juventus | Norberto Neto 33 |

Queste 13 associazioni usano gli ID già canonici delle probabili. Non aggiungono profili o giocatori alle rose. Il numero di Darmian, già nello storico, era disponibile e non richiedeva recupero.

## Evidenze e integrazione

- Fonte canonica: `data/sources/team-pages/shirt-numbers-2026-27.json`, con associazioni per team/player ID e storico datato.
- Audit dettagliato: `data/sources/team-pages/shirt-number-recovery-2026-12-30.json`: 47 identità e 134 conferme, date, snapshot, URL e identificativi esatti.
- Nuove acquisizioni: `data/raw/shirt-number-recovery/2026-12-30/`, con manifest e hash dei byte originali; mantenuti gli snapshot precedenti di Napoli, Parma ed ESPN.
- Numeri correnti confermati sulle [rose della Lega Serie A](https://www.legaseriea.it/team/CAGLIARI/squad); recuperi storici confermati da referti ufficiali già canonici e snapshot datati.
- Libra è presente anche nel [comunicato ufficiale del 21 agosto](https://images.legaseriea.it/image/private/fl_attachment/prd/iemie7278cw5kgsjii2k.pdf), numero 18.
- Anjorin 14 è attestato nell'[elenco del Torino del 3 settembre](https://www.toro.it/toro/primo-piano/numeri-maglia-torino-2026-2027/1430447/).
- Per Abraham: identità e trasferimento nell'[annuncio del Frosinone](https://www.frosinonecalcio.com/abraham-e-giallazzurro/), numero 19 nell'[articolo del 29 dicembre](https://www.derbyderbyderby.it/calciomercato/frosinone-ufficiale-paulos-abraham-e-un-nuovo-calciatore-dei-ciociari-contratto-fino-al-2031/).
- Integratore offline ripetibile: `node scripts/refresh-serie-a-shirt-numbers.cjs`. Sincronizza solo metadati numerici e proiezioni esistenti, quindi usa il compilatore condiviso delle Letture. Non invoca builder di previsioni o mercati.

La data dello storico è quella della prima prova disponibile per il numero. Una conferma odierna non viene retrodatata. Le Letture continuano a usare `shirtNumberAt` e `fixture.date || fixture.matchdayDate` per titolari, panchine e fixture future senza data definitiva. Nessuna nuova sezione pubblica sulle fonti.

## Verifiche

- `node scripts/test-serie-a-shirt-number-recovery.mjs`: PASS; tutti i 550 giocatori nelle rose locali hanno un numero; controllati i 47 recuperi, 134 conferme, join titolari/panchina, isolamento delle date e 220 proiezioni.
- `node scripts/test-no-shirt-numbers.js`: PASS; numerazioni canoniche, eccezione storica esplicita, nessuna dipendenza nei motori previsionali.
- `node scripts/test-reading-browser-data.mjs`: PASS su 220 fixture; risultati, previsioni, contratti pubblicati e cataloghi salvati preservati.
- `node scripts/test-reading-shared-data.mjs`: PASS; 220 ricostruzioni esatte e 26 blocchi verificati.
- `node scripts/check-serie-a-shirt-number-recovery.cjs`: PASS; 22 controlli desktop/mobile (1440 e 390 px), tutte le 10 gare MD17 e Bologna–Parma MD38 senza data definitiva; 484 numeri sul campo e 908 verifiche sui giocatori, zero errori JS e zero overflow.
- Audit di scopo rispetto ai byte presenti a inizio lavoro: 357 file protetti invariati, inclusi dati normalizzati, formazioni ufficiali, alias e cataloghi salvati. Nei 254 file di rose/profili/proiezioni modificati cambiano soltanto numeri e relativo storico incorporato. Evidenze: `output/shirt-number-recovery-2026-12-30/scope-audit.json` e `browser.json`.

Controllate visivamente la panchina Parma–Napoli su mobile e la formazione Bologna–Parma MD38 su desktop. Nessun commit, push o deploy eseguito.
