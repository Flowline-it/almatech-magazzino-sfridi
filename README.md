# Magazzino sfridi Almatech

Web app per gestire il magazzino degli sfridi (lastre, tondi e tubi in plastica e metallo) di **Almatech srl**.
Sostituisce i 25 file Excel “INVENTARIO SEMILAVORATI PLASTICI-METALLICI” con un unico archivio.

Realizzata da **Flowline**.

> **Stato attuale: versione ufficiale.** L'app usa un database condiviso (Supabase) con login per ogni persona. I dati si salvano da soli nel cloud: si può lavorare da più dispositivi sulla stessa sessione (vedi “Più dispositivi” nell'inventario).

## Aprire l'app

- **Indirizzo**: quello del sito pubblicato su Netlify (vedi punto 5 della configurazione sotto). Si apre da telefono, tablet o computer.
- **Accesso**: email e password create dal pannello Supabase (*Authentication → Users*) e attivate dal responsabile (scheda *Utenti*). Non c'è registrazione libera.
- **In locale** (per sviluppare): dalla cartella `python3 -m http.server 8000` e apri `http://localhost:8000`. Serve la connessione a internet (Supabase, caratteri e librerie Excel arrivano da internet). Per collegarsi si usa `config.js`.

Dopo l'accesso, la **home** propone *A · Inventario*, *B · Gestione sfridi* (e *Utenti e accessi* per il responsabile). Il logo Almatech riporta sempre qui; da PC si passa da una sezione all'altra anche con il selettore A/B in alto.

## Cosa fa

- **Peso automatico** di ogni lotto (volume × peso specifico del materiale).
- **Valore di magazzino** per materiale (peso × €/kg).
- **Trova lo sfrido giusto**: dalla misura del pezzo da ricavare, propone lo sfrido con meno spreco.
- **Prelievo** a pezzi interi o **taglio con avanzo**: l'avanzo rientra da solo come nuovo lotto con il suo codice.
- **Carico** di nuovi sfridi e **modifica della quantità** (tasto *Quantità* su ogni riga, registrata come rettifica).
- **Importa sfridi** da Excel (solo responsabile): si scelgono tutti i file insieme o lo zip, con colonne *TIPO, MATERIALE, MISURA, QT* e note; anteprima con le righe dubbie da correggere; si possono **aggiungere** agli sfridi esistenti oppure **cancellare i vecchi tenendo quelli creati dall'inventario** (e i loro avanzi), oppure **cancellare tutto** (l'inventario non si tocca mai). Prima di cancellare scarica una copia Excel; il database ne tiene un'altra in `sfridi_import`. Serve `supabase/migrations/011_importa_sfridi.sql`, da eseguire a mano nel SQL Editor (dopo la 009), poi `012_importa_tieni_inventario.sql`. Prove: `node tools/test_sfridi_import.js` e `tools/db-test/prove_011.sh`.
- **Listino prezzi** da Excel: scarica il listino, compila i €/kg, reimportalo (con anteprima delle modifiche).
- **Scarica Excel** di tutto il magazzino, con riepilogo e storico movimenti.
- **Due ruoli**: *operatore* (prelievi, carichi, correzioni) e *responsabile* (anche prezzi, verifiche, utenti).

Non è collegata a G7 Suite (scelta concordata, ottobre 2026).

## Inventario (sezione **B · Inventario**)

Flusso: **export da G7 → import nell'app → conteggio da telefono → chiusura → Excel per G7**. Specifica in `docs/SPEC-INVENTARIO.md`, brief del 18/12/2026 in `docs/BRIEF-INVENTARIO-SUPABASE.md`.

- **Il file di G7 (struttura definitiva, 18/12/2026)**: foglio `Sheet`, 10 colonne: *Codice articolo, Descrizione articolo, UM, Esistenza, Costo un., Valore, Ubicazione Deposito, TipoArticolo, Ultima Data Acq, Ultimo Fornitore Acq*. Righe di sezione `Codice dep: 01` (accetta anche `Codice deposito:`). Se le colonne non corrispondono l'import si ferma e mostra quelle trovate e quelle attese.
- **Import**: il responsabile carica l'export; l'app mostra i numeri da confrontare con G7 (articoli, codici, depositi, valore totale, giacenze ≠ 0, negativi, senza costo). Chiave dell'articolo: **codice + deposito** (i codici si conservano con gli spazi, come in G7).
- **Conteggio**: filtri per **deposito** e **tipo articolo**, stato, negativi, costo mancante e “solo giacenza ≠ 0” (spento di default: si contano tutti gli articoli, anche a giacenza 0); ricerca per codice, descrizione o fornitore. All'apertura il filtro è **Da verificare**; barra fissa in basso con *Filtri*, posizione (“Articolo X di N”) e *In cima*; filtri e posizione si ricordano per inventario sul dispositivo (`localStorage`, chiave `alm-inv-pos-<id>`). Per ogni articolo: **OK**, **Diverso** (tastierino) o **Non trovato** (= 0). **Giacenze negative: OK è bloccato** (anche nel database): si sceglie Non trovato o la quantità contata (≥ 0). Si annota chi ha contato e quando. Articoli trovati ma assenti in G7: solo segnalazioni.
- **Valore**: valore = quantità × costo unitario. In alto *Valore G7*, *Valore contato*, *Differenza €* (seguono i filtri), più i **totali per deposito** nel riepilogo (scaricabili in Excel con le differenze). Articoli senza costo: valore 0 e etichetta “costo mancante”. Formato italiano `554.664,34 €`. Il *Valore G7* è quello scritto da G7 nel file, così il totale torna al centesimo.
- **Costo corretto**: solo il **responsabile** può correggere il costo di una riga (bottone “Cambia costo”). Si conservano sia il costo G7 (`costo_un_g7`) sia quello corretto (`costo_un`); i totali usano quello corretto. Il blocco è nel database (funzione `cambia_costo`), non solo nell'interfaccia. Il costo corretto **non arriva a G7**: c'è il foglio “Costi corretti” da passare a chi aggiorna G7.
- **Articoli a peso (KG)**: si contano metri o pezzi e l'app calcola i kg dal peso specifico (`inventario-peso.js`). I pesi specifici dei metalli non presenti nel magazzino sfridi sono indicativi e vanno confermati da Almatech.
- **Chiusura ed export**: riepilogo (totali per deposito, differenze con la differenza in €) e **file per G7**. Il file parte dall'originale e cambia **solo la colonna D (Esistenza)** degli articoli con giacenza diversa: colonne Costo e Valore, righe di sezione, ordine, stili, formule SUBTOTAL e nome del foglio restano uguali (G7 ricalcola il Valore da solo). A inventario chiuso non si modifica più.
- **Copia di sicurezza**: il piano gratuito di Supabase non ha backup giornalieri. Il responsabile ha il pulsante **Scarica copia di sicurezza** (Excel con lo stato attuale) e alla chiusura l'app ne salva una da sola nell'archivio.
- **Salvataggio**: login con email e password. I conteggi passano da una **coda nel telefono** e partono appena c'è rete; in alto l'indicatore “Tutto salvato” / “N conteggi in attesa di invio”. **Più dispositivi**: i dati sono nel cloud e **si aggiornano in tempo reale**: se un altro dispositivo conta un articolo, corregge un costo o chiude l'inventario, la riga cambia da sola (serve `006_ping_e_tempo_reale.sql`). Se due persone contano lo stesso articolo vale l'ultimo conteggio inviato e chi conta per secondo riceve un avviso con chi aveva già contato. Se la rete cade e poi torna, l'app ricarica da sola ciò che si è perso. I conteggi fatti senza rete restano nel telefono finché non partono. L'elenco si carica quando si apre l'inventario (serve la rete); la lista è “a finestra”, quindi resta fluida con 11.574 righe.

### Semilavorati tagliati: Crea sfrido

In G7 un semilavorato (es. lastra PP 10x1000x2000, UM PZ) risulta intero anche quando è stato tagliato e ne resta uno sfrido. Regola: **il pezzo intero resta in G7, il pezzo tagliato va nel magazzino sfridi**. Durante la conta, su **ogni** riga c'è **✂ Sfrido** (blu pieno per TipoArticolo SEMILAVORATO con UM PZ, con il solo bordo blu per tutte le altre righe, così nessun caso particolare resta scoperto). I pulsanti della riga sono in un'unica fila compatta: **✓** (OK), **Diverso**, **✕** (Non trovato), **✂ Sfrido**.

- **Pannello** (adatto al telefono): *Pezzi interi rimasti* (di partenza esistenza G7 − 1, mai sotto 0; negativa → 0) e *Sfridi ricavati* (da 0 a N, **+ Aggiungi sfrido**). Ogni sfrido parte già compilato dall'articolo G7: tipo (Lastra/Tondo/Tubo dalla descrizione), materiale e misure (`inventario-sfrido.js` legge forme come `10X1000X2000`, `Ø60`, `D.60`, `L.1000`, `60x40`); si chiedono in evidenza solo le **misure che cambiano** (Lastra: larghezza e lunghezza; Tondo e Tubo: lunghezza), le altre sono già lì e si possono correggere. Se la descrizione non si legge i campi restano vuoti. Il riepilogo dice «In G7: da 3 a 2 pezzi. Creati 2 sfridi.». Il codice sfrido è automatico (come nel prelievo con avanzo).
- **Dopo la conferma** la riga diventa «Trasformata in sfrido (N)» con i codici, **Modifica** (sostituisce gli sfridi già creati) e **Annulla** (li cancella e la riga torna «da verificare»; rifiutato con un messaggio chiaro se uno sfrido è già stato prelevato o modificato nel modulo sfridi).
- **Conteggio**: la quantità contata è il numero di **pezzi interi rimasti**, quindi lo stato è quello di sempre (diverso; non trovato se 0). Nel file per G7 cambia solo la colonna D, con i pezzi interi. 0 sfridi è ammesso (pezzo scartato): la riga va a 0 con motivo «sfrido».
- **Senza rete**: l'operazione entra nella coda dei conteggi come **un'unica voce** (conta in «in attesa di invio») e parte al ritorno della rete, una volta sola. Quando una conferma viene rifiutata dal database l'app lo dice con una finestra.
- **Totali ed Excel**: in alto e per deposito compare «di cui trasformato in sfridi (€)» (valore G7 dei pezzi tagliati); la differenza totale non cambia. Il Riepilogo differenze ha le colonne *Motivo* e *Sfridi creati*, e c'è il foglio scaricabile **Sfridi creati** (codice, tipo, materiale, misura, quantità, origine, quota costo G7 indicativa, chi, quando).
- **Valore degli sfridi**: deciso col cliente (21/12/2026) il metodo del magazzino sfridi, **peso × €/kg**, che resta invariato. La «quota costo G7» (costo articolo × misura sfrido / misura articolo) viene solo salvata nel database e riportata nel foglio «Sfridi creati» come dato indicativo; non compare nei totali. Nessuna misura minima: ogni pezzo che non corrisponde alle misure di G7 è uno sfrido.
- **Database** (`supabase/migrations/009_crea_sfridi_da_inventario.sql`, **da eseguire a mano nel SQL Editor**, si può rieseguire): su `lotti` nuovi campi `origine_tipo` ('inventario'/'manuale'/'avanzo'; il nome è questo perché `origine` esisteva già come testo libero), `origine_inventario_id`, `origine_riga_id`, `origine_codice`, `origine_deposito`, `costo_quota_g7`, `origine_creato_da`; su `inventario_righe` `motivo_differenza` e `pezzi_tagliati`. Le funzioni `crea_sfridi_da_inventario` e `annulla_sfridi_da_inventario` fanno tutto in una sola transazione, sono riservate a utenti attivi, rifiutano inventari chiusi e finiscono nello storico modifiche. Una riga trasformata non si cambia con un conteggio normale: si usa Modifica o Annulla. Gli sfridi creati così non hanno righe in `movimenti` (come quelli del file iniziale). Se la `009` non è ancora stata eseguita, l'app funziona come prima e il pulsante non compare.
- **Prove**: `node tools/test_inventario_sfrido.js` (lettura misure, bozza, quota); `node tools/test_inventario_coda.js` (anche la coda offline); `tools/db-test/prove_009.sh` prova le funzioni e i permessi su un Postgres locale (vedi l'intestazione dello script; non va mai usato su Supabase).

### Unità di misura diversa da G7

Premendo **Diverso** compare «Unità di misura che stai usando» (PZ, KG, MT, MQ o **Altra…**, scritta a mano). Serve quando in G7 l'articolo ha un'unità e in magazzino si conta in un'altra (es. G7 in KG, contato in pezzi). La quantità si scrive nella **nuova** unità (nessuna conversione automatica).

- La nuova unità resta **solo nell'app** (G7 non legge le unità). Nel file per G7 la colonna D riceve la quantità **nella nuova unità**: deciso con Marco (21/12/2026), che **prima di reimportare cambia unità e costo in G7**. Il riepilogo lo ricorda con un avviso e il foglio «Unità di misura da correggere» elenca gli articoli.
- Valore e differenze: il costo di G7 è riferito alla vecchia unità, quindi per queste righe il valore contato resta uguale a quello G7 (differenza 0).
- La riga mostra «≠ UNITÀ CAMBIATA 5 PZ (G7: KG)». Nel riepilogo c'è il riquadro «con unità di misura cambiata» e il pulsante **Scarica unità di misura da correggere (Excel)**; il foglio «Unità di misura da correggere» è anche nei file *differenze* e *copia di sicurezza*. 
- Qualunque operatore può usarla. Se si torna all'unità di G7, o si sceglie OK / Non trovato / Rimetti da verificare, la nuova unità si azzera da sola (anche nel database).
- Serve `supabase/migrations/010_unita_di_misura_contata.sql` (a mano nel SQL Editor, dopo la 009, rieseguibile). Senza la 010 la scelta dell'unità non compare e il resto funziona come prima.

### Storico modifiche (solo base, schermata nascosta)

Nel database (`supabase/migrations/004_storico_modifiche.sql`) ogni conteggio, correzione di costo e modifica a lotti e materiali viene registrata **da trigger** nella tabella `storico_modifiche` (chi, quando, tabella, articolo, valore prima e dopo). Nessun utente può modificarla o cancellarla; la legge solo il responsabile. Due funzioni, solo per il responsabile, tornano indietro: `ripristina_modifica(id)` e `ripristina_da(utente, da_quando)` (se su una riga ha lavorato poi un'altra persona, quella riga si salta e viene segnalata).

**Nell'app non c'è nessuna schermata Storico**: in `config.js` c'è `MOSTRA_STORICO: false`, riservato per quando la schermata sarà definita col cliente (verrà accesa da lì). Per ora si consulta dal **SQL Editor** di Supabase:

```sql
-- ultime 50 modifiche, con chi e cosa
select id, quando, utente_nome, tabella, codice, deposito, azione,
       dati_prima ->> 'stato' as stato_prima, dati_dopo ->> 'stato' as stato_dopo,
       dati_prima ->> 'quantita_contata' as contato_prima, dati_dopo ->> 'quantita_contata' as contato_dopo,
       dati_prima ->> 'costo_un' as costo_prima, dati_dopo ->> 'costo_un' as costo_dopo
from storico_modifiche order by id desc limit 50;

-- per tornare indietro: vedi sotto (ripristina_modifica / ripristina_da)
```
Le due funzioni controllano che chi chiama sia il responsabile. Dal SQL Editor non c'è nessun login, quindi vanno chiamate "facendo finta" di essere il responsabile, nella **stessa esecuzione** (prendi l'id del responsabile da *Authentication → Users*):

```sql
select set_config('request.jwt.claim.sub', 'ID-DEL-RESPONSABILE', true);
select set_config('request.jwt.claims', '{"sub":"ID-DEL-RESPONSABILE"}', true);
select ripristina_modifica(123);
-- oppure: annulla le modifiche di una persona da una certa ora in poi
select ripristina_da('ID-DELL-UTENTE', '2026-12-22 14:30+01');
```
Si ripristinano solo conteggi, costi corretti, descrizione/ubicazione/verifica dei lotti e peso specifico/prezzi dei materiali (non i pezzi dei lotti, che hanno già i movimenti). L'import di un inventario non registra le 11.574 righe una per una.

Prove automatiche sul file vero (non è nel repository, sta in `dati-locali/`) e sulla coda dei conteggi:

```
npm i jszip
node tools/test_inventario_xlsx.js dati-locali/elenco_codici_18_12_2026.xlsx
node tools/test_inventario_coda.js
node tools/test_inventario_sfrido.js
```

## Aspetto e navigazione

- **Home con due sezioni**: *A · Inventario* e *B · Gestione sfridi* (Magazzino, Movimenti, Materiali e prezzi, Da verificare). *Utenti* è una terza voce, solo per il responsabile. L'indirizzo cambia con la sezione (`#sfridi`, `#inventario`, `#utenti`), quindi il tasto Indietro del telefono e i preferiti funzionano.
- **Stile**: card bianche su fondo chiaro, menu a pillole, numeri grandi, barre a segmenti; colori e logo Almatech (`img/`). C'è il tema scuro (luna/sole in alto; senza scelta segue il telefono o il PC).
- **Telefono** (sotto 760 px): menu della sezione in basso, pulsante tondo “+” per caricare uno sfrido, lotti come schede, finestre che salgono dal basso. Nell'inventario, sopra i 900 px gli articoli diventano righe compatte con i pulsanti a destra (comodo su iPad orizzontale e PC).

## Com'è fatta

| Parte | File | Cosa |
|---|---|---|
| Pagina web | `index.html`, `style.css`, `app.js` | Sito statico, nessuna compilazione. Librerie da CDN: SheetJS 0.18.5 (Excel), supabase-js 2.45.4 |
| Impostazioni | `config.js` | Indirizzo e chiave del progetto Supabase, e `MOSTRA_STORICO` |
| Inventario | `inventario.js`, `inventario-xlsx.js`, `inventario-peso.js`, `inventario-sfrido.js`, `inventario-store.js` | Sezione **A · Inventario**: schermate, lettura/scrittura del file G7 (JSZip 3.10.1 da CDN), salvataggio dati (tabelle e Storage di Supabase, con coda dei conteggi) |
| Database | `supabase/migrations/001_schema.sql` | Tabelle, permessi per ruolo, funzioni di prelievo/carico/rettifica |
| Database inventario | `supabase/migrations/003_inventario.sql` | Tabelle `inventari`, `inventario_righe`, `inventario_segnalazioni`, funzione `cambia_costo`, archivio privato `inventari` e permessi. Si lancia dopo `001` |
| Storico modifiche | `supabase/migrations/004_storico_modifiche.sql` | Tabella `storico_modifiche`, trigger e funzioni di ripristino (schermata nascosta). Si lancia dopo `003` |
| Approvazione utenti | `supabase/migrations/007_approvazione_utenti.sql` | Colonna `bloccato` nei profili e regole: nessuno cambia il proprio ruolo o accesso, resta sempre almeno un responsabile attivo |
| Crea sfrido da inventario | `supabase/migrations/009_crea_sfridi_da_inventario.sql` | Nuovi campi su `lotti` e `inventario_righe`, funzioni `crea_sfridi_da_inventario` e `annulla_sfridi_da_inventario` (vedi «Semilavorati tagliati») |
| Gestione utenti dall'app | `supabase/migrations/008_gestione_utenti_da_app.sql` | Quattro funzioni riservate al responsabile attivo: `crea_utente`, `cambia_email_utente`, `cambia_password_utente`, `elimina_utente`. Un operatore che le chiama a mano riceve un errore |
| Dati iniziali | `supabase/seed/002_dati_iniziali.sql` | Gli stessi 22 materiali e 278 lotti, per Supabase |
| Strumenti | `tools/` | Script Python usati per leggere i 25 Excel originali e generare i dati |
| Guide d'uso | `docs/GUIDA-OPERATORE.md`, `docs/GUIDA-RESPONSABILE.md` (indice in `docs/GUIDA-UTENTE.md`) | Istruzioni per chi lavora in magazzino e per il responsabile |

### Tabelle

- `materiali`: grado (es. POM-C), famiglia, peso specifico g/cm³, prezzo €/kg, flag “prezzo di esempio”.
- `lotti`: codice (es. `TO-POM-012`), forma, grado, descrizione, misure in mm, pezzi, ubicazione, segnalazioni dall'import.
- `movimenti`: storico di prelievi, carichi e rettifiche, con commessa, operatore e utente.
- `profili`: un profilo per ogni utente, con ruolo e stato: **in attesa** (appena creato), **attivo**, **bloccato** (rifiutato o con accesso tolto; colonna `bloccato`, da `007`).
- `v_magazzino`: vista con peso e valore già calcolati, utile per report dal pannello Supabase.

### Regole

- Un nuovo utente resta **in attesa** finché un responsabile non lo attiva.
- I pezzi cambiano **solo** con prelievo, carico e correzione: ogni modifica lascia un movimento.
- Prezzi, verifiche e utenti li modifica solo il responsabile.

---

## Configurare Supabase e il sito (nuovo progetto)

Questa è la procedura per creare da zero un progetto (per esempio quando passerà dall'account Flowline a quello di Almatech). Il progetto attuale è già configurato.
Servono un account [Supabase](https://supabase.com) e uno [Netlify](https://netlify.com). Tempo: circa 30 minuti.

### 1. Crea il progetto Supabase

1. Supabase → **New project**.
2. Nome: `almatech-magazzino`. Password database: generala e salvala nel gestore password.
3. Region: **Central EU (Frankfurt)**, per tenere i dati in Europa.
4. Attendi che il progetto sia pronto (1-2 minuti).

### 2. Crea tabelle e carica i dati

1. Supabase → **SQL Editor** → **New query**.
2. Copia tutto il contenuto di `supabase/migrations/001_schema.sql`, incollalo e premi **Run**. Deve finire con “Success”.
3. Nuova query: copia tutto `supabase/seed/002_dati_iniziali.sql`, incolla e **Run**.
4. Per l'inventario: nuova query con tutto `supabase/migrations/003_inventario.sql` e **Run** (crea anche l'archivio privato `inventari` per il file di G7).
5. Storico modifiche: nuova query con tutto `supabase/migrations/004_storico_modifiche.sql` e **Run**.
6. Permessi di accesso: nuova query con tutto `supabase/migrations/005_permessi_api.sql` e **Run** (i progetti Supabase nuovi non danno da soli l'accesso alle tabelle: senza questo file, dopo il login compare “permission denied”).
7. Tempo reale e “tieni sveglio”: nuova query con tutto `supabase/migrations/006_ping_e_tempo_reale.sql` e **Run**.
7 bis. Approvazione utenti: nuova query con tutto `supabase/migrations/007_approvazione_utenti.sql` e **Run** (questo si può rieseguire senza danni).
7 ter. Gestione utenti dall'app: nuova query con tutto `supabase/migrations/008_gestione_utenti_da_app.sql` e **Run** (si può rieseguire senza danni). **Si fa una volta sola**: dopo, il responsabile aggiunge, modifica ed elimina le persone dall'app, senza più toccare Supabase.
7 quinquies. Unità di misura contata: nuova query con tutto `supabase/migrations/010_unita_di_misura_contata.sql` e **Run** (dopo la 009; rieseguibile).
7 quater. Crea sfrido dall'inventario: nuova query con tutto `supabase/migrations/009_crea_sfridi_da_inventario.sql` e **Run** (si può rieseguire senza danni; da fare **prima** di usare il pulsante «Crea sfrido»).
8. Controllo: esegui `select count(*), sum(pezzi) from lotti;` → deve dare **278** e **580**.

Esegui ogni file **una sola volta**: rieseguirlo darebbe errore perché le tabelle esistono già.

### 3. Collega la pagina al database

1. Supabase → **Project Settings** → **API**.
2. Copia **Project URL** e la chiave **anon public**.
3. Su GitHub apri `config.js` → icona matita → sostituisci `SUPABASE_URL` e `SUPABASE_ANON_KEY` con i due valori → **Commit changes**.

La chiave *anon* (o *publishable*) è fatta per stare nella pagina: i dati restano protetti da login e permessi.
**Non usare mai la chiave `service_role`** in questo file.

### 4. Impostazioni di accesso in Supabase

1. **Authentication** → **Sign In / Providers**: lascia attivo **Email**; disattiva **Allow new users to sign up** (gli utenti li crea solo Flowline o il responsabile).
2. Il dettaglio “Confirm email” può restare attivo: gli utenti creati dal pannello con *Auto Confirm* non devono confermare.

### 5. Pubblica il sito su Netlify

1. Netlify → **Add new project** (o *Add new site*, a seconda della versione) → **Import an existing project** → **GitHub** → scegli `Flowline-it/almatech-magazzino-sfridi`. Se il repository non compare, autorizza Netlify ad accedere all'organizzazione Flowline-it.
2. Build command: **lascia vuoto**. Publish directory: **`.`** (un punto).
3. **Deploy**. Netlify assegna un indirizzo tipo `https://almatech-magazzino.netlify.app` (si può rinominare in *Site configuration → Change site name*).
4. Ogni modifica salvata su GitHub (branch `main`) viene ripubblicata da sola.

### 6. Comunica a Supabase l'indirizzo del sito

Supabase → **Authentication** → **URL Configuration**:
- **Site URL**: l'indirizzo Netlify (es. `https://almatech-magazzino.netlify.app`)
- **Redirect URLs**: aggiungi lo stesso indirizzo.

Serve per i link di accesso via email e per gli inviti.

### 7. Crea il primo responsabile

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Email e password del responsabile (es. Marco Riotti), spunta **Auto Confirm User** → **Create user**.
3. SQL Editor, sostituendo l'email:

   ```sql
   update profili set attivo = true, ruolo = 'responsabile', nome = 'Marco Riotti'
   where email = 'marco.riotti@almatech.it';
   ```

4. Apri il sito e accedi: deve comparire il magazzino con 278 lotti.

### 7 bis. Utenti provvisori per la prima conta (22/12/2026)

Per la prima conta bastano **due utenti provvisori**, con email e password scelte da Flowline (le password non vanno scritte nel codice né nel repository):
1. **Authentication** → **Users** → **Add user** → **Create new user**: email e password, spunta **Auto Confirm User** (la conferma via email resta disattivata). Ripeti per il secondo utente.
2. In **SQL Editor** attiva i due profili (sostituisci le email):

   ```sql
   update profili set attivo = true, ruolo = 'responsabile', nome = 'Responsabile (prova)' where email = 'responsabile-prova@esempio.it';
   update profili set attivo = true, ruolo = 'operatore',    nome = 'Operatore (prova)'    where email = 'operatore-prova@esempio.it';
   ```
3. **Sostituirli con le email vere del cliente**: crea i nuovi utenti come al punto 1 e attivali con lo stesso `update` (cambiando email e nome). Poi **Authentication → Users**: sul vecchio utente → **Delete user** (il profilo sparisce da solo) oppure, per tenerlo ma non farlo entrare, nella sezione *Utenti* dell'app premi **Togli accesso**. Per cambiare una password: **Users** → i tre puntini → **Send password recovery** oppure, per impostarla subito, **Update user**.

### 8. Aggiungere altre persone

**Dall'app (consigliato, richiede la migrazione `008`):** il responsabile apre **Utenti e accessi** → **Aggiungi persona**, scrive email e nome, sceglie il ruolo e usa la password proposta (o la scrive lui, almeno 8 caratteri). La persona è subito attiva. L'app mostra email e password una sola volta, con il pulsante **Copia**, da comunicare alla persona. Su ogni persona ci sono anche **Email e password** (cambia l'email di accesso e/o imposta una nuova password; se non è la propria, la persona viene scollegata e deve rientrare) ed **Elimina** (cancella il login; movimenti e conteggi già registrati restano). Non si può eliminare sé stessi.

**Da Supabase (alternativa, o se la `008` non c'è ancora):**

1. Supabase → **Authentication** → **Users** → **Add user**:
   - **Create new user** con password (comoda per un PC o tablet di magazzino condiviso), oppure
   - **Send invitation**: la persona riceve un'email, entra dal link e poi imposta una password da **Account**.
2. Il responsabile apre **Utenti e accessi** nella web app (dalla home; se c'è qualcuno in attesa la scheda è evidenziata). Se la persona non compare, preme **Aggiorna elenco**.
3. Nella sezione **In attesa di approvazione**: scrive il nome, sceglie il ruolo (**Operatore** o **Responsabile**) e preme **Approva**. Oppure **Rifiuta**.
4. Chi è in attesa vede “Account in attesa di approvazione”; la sua pagina controlla da sola ogni 20 secondi ed entra appena viene approvato.

Dalla stessa sezione il responsabile cambia nome e ruolo degli attivi e, con **Togli accesso**, blocca chi non deve più entrare (conteggi e movimenti restano). Rifiutati e bloccati finiscono nell'elenco **Bloccati**, da cui si riattivano. Regole controllate dal database (`007`): nessuno può cambiare il proprio ruolo o togliersi l'accesso da solo, e resta sempre almeno un responsabile attivo. Dal SQL Editor (senza login) i profili si possono sempre sistemare a mano.

Finché `007` non è stato eseguito l'approvazione funziona lo stesso, ma **Rifiuta** avvisa che manca l'aggiornamento del database.

---

## Tenere sveglio Supabase (piano gratuito)

Il piano gratuito mette in pausa il progetto dopo un periodo senza attività. Per evitarlo ci sono due controlli, entrambi basati sulla funzione `ping()` creata da `006_ping_e_tempo_reale.sql`:
- **Nell'app**: una volta al giorno (quando qualcuno la apre) manda una richiesta leggera.
- **Su GitHub** (`.github/workflows/tieni-sveglio-supabase.yml`): lo fa ogni giorno alle 06:17 UTC anche se nessuno usa l'app. Si legge indirizzo e chiave da `config.js`, quindi passando al progetto di Almatech non c'è niente da cambiare. Si può provare a mano da **Actions → Tieni sveglio Supabase → Run workflow**: deve finire in verde. GitHub sospende le attività programmate dopo 60 giorni senza modifiche al repository: se succede, basta riattivarle dalla stessa pagina.
- Se il progetto va comunque in pausa: Supabase → il progetto → **Restore project** (i dati si conservano).

## Da sapere

- **Prezzi di esempio.** I €/kg caricati sono indicativi (segnati “esempio”): finché non vengono sostituiti, il valore di magazzino non è reale. Il responsabile li aggiorna dalla scheda *Materiali e prezzi* o con *Importa listino*.
- **AFV 300** non ha peso specifico: 2 lotti risultano senza peso finché non viene inserito.
- **Da verificare.** 21 righe del vecchio inventario erano ambigue (quantità mancanti, possibili doppioni, lunghezze scritte in forma non chiara). Sono elencate nella scheda omonima, con il testo originale.
- **Piano Supabase gratuito.** Un progetto gratuito viene messo in pausa dopo un periodo di inattività e non ha backup automatici giornalieri. Per l'uso quotidiano in produzione valutare il piano a pagamento; nel frattempo usare **Scarica Excel** come copia di sicurezza periodica. Verificare i limiti aggiornati su supabase.com/pricing.
- **Movimenti.** La scheda Movimenti mostra gli ultimi 500; lo storico completo è nel file di *Scarica Excel*.

## Modificare l'app

- Pagina: `index.html` (struttura), `style.css` (aspetto), `app.js` (logica). Non c'è nulla da compilare: si modifica il file e si salva su GitHub.
- Database: le modifiche allo schema vanno scritte in un nuovo file `supabase/migrations/002_....sql` ed eseguite nel SQL Editor, senza toccare `001_schema.sql` già applicato.
- Prova in locale: dalla cartella `python3 -m http.server 8000` e apri `http://localhost:8000` (si entra con un utente reale del progetto Supabase).

## Rigenerare i dati iniziali (solo se servisse)

```bash
python3 tools/genera_seed.py tools/dati/inventario_iniziale.json tools/dati/materiali.json supabase/seed/002_dati_iniziali.sql
```

`tools/importa_excel.py` e `tools/segnala_doppioni.py` sono gli script usati per leggere i 25 file Excel originali (non inclusi nel repository) e produrre `tools/dati/inventario_iniziale.json`.
