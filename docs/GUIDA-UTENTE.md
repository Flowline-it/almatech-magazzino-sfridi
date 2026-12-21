# Guida rapida — Magazzino sfridi

## Entrare

Apri l'indirizzo del magazzino, inserisci email e password.
Se non ricordi la password: scrivi l'email e premi **“Ricevi un link di accesso via email”**. Dopo essere entrato puoi impostare una nuova password da **Account**.

Se vedi “Account in attesa di approvazione”, il responsabile deve ancora approvarti: lascia la pagina aperta, entri da solo appena ti approva. Se vedi “Accesso non autorizzato”, parlane con il responsabile.

## Muoversi nell'app

Dopo l'accesso scegli dove lavorare:

- **A · Gestione sfridi**: trovare, prelevare e caricare sfridi;
- **B · Inventario**: contare le giacenze esportate da G7.

Per cambiare sezione: su telefono tocca la pillola nera in alto (torni alla scelta), su PC usa il selettore **A Inventario / B Sfridi** in alto oppure il logo Almatech.
Su telefono le schede della sezione sono nella barra in basso e il pulsante tondo **+** serve a caricare uno sfrido.
Luna e sole, in alto su PC, scelgono il tema scuro o chiaro.

## Trovare uno sfrido

**Trova lo sfrido giusto**: scegli forma (lastra, tondo, tubo), materiale e le misure **minime** del pezzo da ricavare, poi **Cerca**.
Il primo risultato, evidenziato in verde, è quello con meno materiale da togliere.

In alternativa usa i filtri (Lastre, Tondi, Tubi) o la ricerca libera per codice, materiale o misura (es. `20x120`).

## Prelevare

Premi **Preleva** sulla riga del lotto:

- **Pezzi interi**: indica quanti pezzi prendi.
- **Taglio con avanzo**:
  - tondo o tubo: scrivi la lunghezza che usi (lo scarto lama è 3 mm, modificabile). L'avanzo viene calcolato e ricaricato da solo;
  - lastra: scrivi la misura della parte che avanza. Se non avanza niente di utile, lascia vuota la lunghezza.
- Indica la **commessa**. L'operatore è già compilato con il tuo nome.

L'avanzo riceve un nuovo codice (es. `TO-POM-025`), che compare nel messaggio in basso: scrivilo sul pezzo.

## Caricare uno sfrido

**+ Carica sfrido**: forma, materiale, descrizione (colore/variante), misure, pezzi, ubicazione e provenienza.
Prima di confermare vedi il peso e il codice che verrà assegnato.

## Correggere dopo un conteggio

**Preleva → Correggi conteggio**: scrivi quanti pezzi ci sono davvero e, se serve, l'ubicazione.
La differenza viene registrata come **rettifica** nello storico.

## Solo per il responsabile

- **Materiali e prezzi**: modifica €/kg e peso specifico direttamente nella tabella, oppure **Scarica listino** → compila → **Importa listino** (prima di salvare vedi cosa cambia).
- **Da verificare**: controlla le righe ambigue del vecchio inventario e premi **Segna verificato**.
- **Utenti e accessi** (nella scelta iniziale): per far entrare una persona nuova premi **Aggiungi persona**, scrivi l'email (e il nome), scegli **Operatore** o **Responsabile** e usa la password proposta oppure scrivine una tua (almeno 8 caratteri); premi **Crea persona**. La persona è subito attiva: **copia email e password** dalla finestra che compare e comunicale (la password non verrà più mostrata). Su ogni persona, **Email e password** cambia l'email di accesso o imposta una nuova password (chi è già entrato dovrà rientrare con quella nuova); **Elimina** cancella la persona (i movimenti e i conteggi che ha registrato restano; non puoi eliminare te stesso). Se qualcuno è stato creato da Supabase, in **In attesa di approvazione** scrivi il nome, scegli **Operatore** o **Responsabile** e premi **Approva** (oppure **Rifiuta**). Se una persona appena creata non compare, premi **Aggiorna elenco**. Per gli attivi puoi cambiare nome e ruolo o premere **Togli accesso**; rifiutati e bloccati si riattivano dall'elenco **Bloccati**. Il tuo ruolo non lo puoi cambiare da solo.

## Inventario di fine anno

**Scarica Excel** produce un file con tre fogli: *Magazzino* (ogni lotto con peso e valore), *Riepilogo* (per materiale) e *Movimenti* (storico completo).

## Inventario con l'export di G7

Dalla scelta iniziale apri **B · Inventario**.

**Entrare (versione con Supabase).** Si entra con email e password. Il responsabile vede anche le funzioni riservate (costi, chiusura, utenti); l'operatore no.

**Il responsabile prepara l'inventario**
1. In G7 esporta l'elenco articoli in Excel. Il file deve avere queste colonne, in quest'ordine: *Codice articolo, Descrizione articolo, UM, Esistenza, Costo un., Valore, Ubicazione Deposito, TipoArticolo, Ultima Data Acq, Ultimo Fornitore Acq*. Se non corrispondono, l'app si ferma e ti mostra le colonne trovate e quelle attese.
2. In **Inventario** premi **Importa export G7…** e scegli il file. Con Supabase c'è una barra di avanzamento (circa 11.500 righe).
3. Controlla i numeri (articoli, depositi, valore totale, giacenze ≠ 0, negativi, articoli senza costo): devono tornare con G7. Poi **Crea inventario**.

**Chi conta (anche da telefono)**
1. Apri l'inventario con **Continua a contare**.
2. Per dividere il lavoro usa i filtri **deposito** e **tipo articolo**, oppure tocca un deposito nella riga dei depositi (vedi anche quanti ne hai già verificati). Si cerca per codice, descrizione o fornitore. Quando apri un inventario vedi solo gli articoli **ancora da verificare**: per vederli tutti scegli “Tutti gli stati”. Un articolo appena contato resta dov'è finché non cambi filtro o riapri l'inventario (così non ti scappa da sotto il dito). In basso c'è una barra fissa con **Filtri** (si apre un foglio dal basso, il numero dice quanti ne hai attivi), la posizione (“Articolo 340 di 2.100”) e la freccia **In cima** per tornare subito alla ricerca. Se esci e riapri, l'app ti riporta dove eri e con gli stessi filtri (su questo telefono). Vanno verificati **tutti** gli articoli, anche quelli con giacenza 0. Per vedere solo quelli con giacenza accendi “Solo giacenza ≠ 0”; “Negativi” e “Costo mancante” mostrano i casi particolari.
3. Per ogni articolo guarda quanto c'è davvero:
   - **OK**: la quantità è quella di G7;
   - **Diverso**: scrivi la quantità contata col tastierino (i decimali si usano solo per KG, MT, MQ…);
   - **Non trovato**: non c'è, vale 0.
   - **Giacenza negativa** (riga evidenziata in rosso): in G7 il numero è sotto zero e **OK non si può usare**. Scegli **Non trovato** (= 0) oppure **Diverso** e scrivi la quantità contata (zero o più).
   - **Articoli a peso (KG)**: in G7 sono in kg, ma si contano i **metri** (barre) o i **pezzi** (lastre). Premi **Diverso → Calcola i kg da metri o pezzi…**: l'app propone forma, misure e materiale leggendoli dalla descrizione, tu scrivi i metri o i pezzi e controlli le misure. Il peso specifico è quello del magazzino sfridi; per i metalli che lì non ci sono è un valore indicativo, segnalato come “da confermare”. Con **Usa questo valore** i kg vanno nel conteggio.
   Dopo la scelta la riga si **chiude**: diventa tutta verde (OK), gialla (Diverso) o rossa (Non trovato) e i pulsanti spariscono, così non si cambia per sbaglio. Per correggere premi **Modifica** sulla riga. Con **Lascia com'è** si esce senza cambiare niente, con **Rimetti da verificare** si annulla il conteggio.
4. In alto vedi l'avanzamento e i valori in euro: **Valore G7**, **Valore contato** e **Differenza**. Cambiano con i filtri: se filtri un deposito, sono i numeri di quel deposito. Gli articoli non ancora verificati valgono come in G7. Valore = quantità × costo unitario; senza costo il valore è 0 (riga con l'etichetta “costo mancante”).
5. Ogni riga mostra costo, valore, data dell'ultimo acquisto e ultimo fornitore.
6. **Più dispositivi**: puoi aprire lo stesso inventario da telefoni e tablet diversi. Quello che conta un dispositivo compare da solo sugli altri. Se qualcuno ha già contato l'articolo che stai per contare, compare un avviso e vale l'ultimo conteggio.
7. Un articolo trovato ma non presente in G7: **+ Articolo non in G7** (è solo una segnalazione).

**Unità di misura diversa da G7.** Se in G7 l'articolo ha un'unità (es. KG) ma tu lo conti in un'altra (es. pezzi): premi **Diverso**, scegli l'unità in **Unità di misura che stai usando** (o **Altra…** per scriverla) e digita la quantità in quell'unità. La riga mostra «UNITÀ CAMBIATA». G7 non legge le unità: per queste righe il file per G7 **non cambia**, e valore e differenza restano come in G7. Il responsabile scarica dal riepilogo l'elenco **Unità di misura da correggere** e le corregge in G7 (insieme al costo) **prima** di reimportare. Per tornare all'unità di G7 premi **Modifica → Diverso** e scegli di nuovo l'unità di G7.

**Semilavorati tagliati: Crea sfrido.** In G7 una lastra o una barra tagliata risulta ancora intera. Se durante la conta trovi che il pezzo è stato tagliato, usa **✂ Sfrido** sulla riga, accanto a ✓ (OK), Diverso e ✕ (Non trovato). È blu pieno sui SEMILAVORATI a pezzi, ma c'è su tutte le righe: usalo anche per qualunque altro articolo tagliato. Il pezzo intero resta in G7, il pezzo tagliato va nel magazzino sfridi.
1. **Pezzi interi rimasti**: quanti pezzi interi ci sono ancora (l'app propone uno in meno rispetto a G7). Se non ne resta nessuno, metti 0.
2. **Sfridi ricavati**: per ogni sfrido scrivi solo le **misure nuove** (per una lastra larghezza e lunghezza; per tondi e tubi la lunghezza). Tipo, materiale e le altre misure sono già compilati dalla descrizione di G7: controllali e correggili se serve. **+ Aggiungi sfrido** se ne sono nati più di uno; nessuno sfrido se il pezzo è stato buttato. Se la descrizione non si legge, i campi restano vuoti: compilali a mano.
3. In fondo leggi il riepilogo (es. «In G7: da 3 a 2 pezzi. Creati 2 sfridi.») e premi **Conferma**.
La riga diventa «Trasformata in sfrido» con i codici degli sfridi nuovi (li trovi anche nel magazzino sfridi). **Modifica** cambia i dati e rifà gli sfridi; **Annulla** cancella gli sfridi e rimette la riga «da verificare». Non si può annullare se uno sfrido è già stato prelevato o cambiato nel magazzino sfridi: l'app lo dice, e va sistemato prima lì. Senza rete l'operazione resta nel telefono («in attesa di invio») e parte quando la rete torna. A inventario chiuso il pulsante non c'è. Il file per G7 cambia solo la colonna *Esistenza* con i pezzi interi; nel riepilogo c'è il totale «di cui trasformato in sfridi» e il foglio **Sfridi creati**. Lo sfrido entra nel magazzino sfridi come tutti gli altri e vale peso × €/kg.

**L'indicatore “Tutto salvato” (versione con Supabase).** Ogni conteggio viene prima messo da parte nel telefono e poi inviato. Se in magazzino cade la rete, puoi continuare a contare: in alto compare “N conteggi in attesa di invio” e partono da soli appena la rete torna. Non chiudere né ricaricare la pagina finché non torna “Tutto salvato”. Se la rete manca anche quando riapri l'app, l'elenco non si carica: serve la rete per aprire l'inventario, poi si può contare anche senza.

**Il responsabile corregge un costo**
- Su una riga premi **Cambia costo**, scrivi il nuovo costo e **Salva costo**. La riga riceve l'etichetta “costo corretto” e i totali usano il nuovo costo. **Ripristina costo G7** riporta il costo originale.
- Il costo corretto **vale solo nell'app**: G7 legge solo l'Esistenza. Per cambiarlo in G7 va aggiornato lì: nel file *differenze* c'è il foglio **Costi corretti** (codice, deposito, costo G7, costo corretto, chi, quando) da passare a chi aggiorna G7.
- L'operatore non può cambiare i costi (non vede il pulsante, e il blocco c'è anche nel database).

**Il responsabile chiude**
1. **Riepilogo e chiusura** mostra i **totali per deposito** (valore G7, valore contato, differenza, articoli verificati) con il totale generale, e le differenze, con la differenza in euro. **Scarica differenze** le salva in Excel (fogli *Differenze*, *Totali per deposito*, *Costi corretti*).
2. **Scarica copia di sicurezza**: un Excel con lo stato attuale di tutto l'inventario. Il piano gratuito di Supabase non fa copie giornaliere: scaricala ogni tanto, soprattutto alla fine di una giornata di conta.
3. **Chiudi inventario…**: da quel momento non si può più modificare, e l'app salva da sola una copia di sicurezza nell'archivio. La chiusura si rifiuta se ci sono conteggi non ancora inviati.
4. **Scarica file per G7**: ha la stessa struttura dell'export di G7 e cambia **solo la colonna Esistenza** degli articoli con differenza. Costo e Valore restano come nel file originale (G7 ricalcola il Valore da solo). Gli articoli non verificati restano come in G7.

Prima della chiusura il file per G7 si chiama “PROVVISORIO”: non reimportarlo in G7.

*Lo storico delle modifiche (chi ha cambiato cosa e quando) viene già registrato nel database, ma non ha ancora una schermata: per ora lo consulta Flowline da Supabase.*
