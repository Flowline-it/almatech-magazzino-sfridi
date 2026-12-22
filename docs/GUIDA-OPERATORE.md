# Guida per l'operatore — Magazzino sfridi e Inventario

Questa guida serve a chi lavora in magazzino (anche da telefono). Le cose riservate al responsabile sono nella **Guida per il responsabile**.

## Entrare

Apri l'indirizzo dell'app, inserisci email e password. Se non ricordi la password: scrivi l'email e premi **“Ricevi un link di accesso via email”**; dopo essere entrato puoi impostarne una nuova.
Se vedi “Account in attesa di approvazione”, il responsabile deve ancora approvarti: lascia la pagina aperta, entri da solo appena ti approva.

## Muoversi nell'app

Dopo l'accesso scegli dove lavorare:

- **A · Gestione sfridi**: trovare, prelevare e caricare sfridi;
- **B · Inventario**: contare le giacenze esportate da G7.

Su telefono tocca la pillola nera in alto per tornare alla scelta; le schede della sezione sono nella barra in basso e il pulsante tondo **+** carica uno sfrido. Su PC usa il selettore in alto. Luna e sole scelgono il tema scuro o chiaro.

---

# A · Gestione sfridi

## Trovare uno sfrido
**Trova lo sfrido giusto**: scegli forma (lastra, tondo, tubo), materiale e le misure **minime** del pezzo da ricavare, poi **Cerca**. Il primo risultato, in verde, è quello con meno materiale da togliere. In alternativa usa i filtri (Lastre, Tondi, Tubi) o la ricerca libera per codice, materiale o misura (es. `20x120`).

## Prelevare
Premi **Preleva** sulla riga del lotto:
- **Pezzi interi**: indica quanti pezzi prendi.
- **Taglio con avanzo**: per tondi e tubi scrivi la lunghezza che usi (lo scarto lama è 3 mm, modificabile) e l'avanzo viene ricaricato da solo; per le lastre scrivi la misura della parte che avanza (se non avanza niente di utile, lascia vuota la lunghezza).
- Indica la **commessa**. L'operatore è già compilato con il tuo nome.

L'avanzo riceve un nuovo codice (es. `TO-POM-025`): **scrivilo sul pezzo**.

## Caricare uno sfrido
**+ Carica sfrido**: forma, materiale, descrizione (colore/variante), misure, pezzi, ubicazione e provenienza. Prima di confermare vedi peso e codice assegnato.

## Modificare la quantità
Sulla riga dello sfrido premi **Quantità**: scrivi quanti pezzi ci sono davvero (o usa **−** e **+**) e, se serve, l'ubicazione, poi **Conferma**. La differenza viene registrata nei Movimenti come **rettifica**. Vale anche per gli sfridi esauriti (filtro **Esauriti**).

---

# B · Inventario (conta con l'export di G7)

Il responsabile ha già caricato l'elenco degli articoli di G7. Tu apri **B · Inventario → Continua a contare**.

## Trovare gli articoli
- Filtri per **deposito** e **tipo articolo** (o tocca un deposito nella riga dei depositi). Ricerca per codice, descrizione o fornitore.
- Quando apri l'inventario vedi solo gli articoli **ancora da verificare**; per vederli tutti scegli “Tutti gli stati”.
- Barra fissa in basso: **Filtri**, la posizione (“Articolo 340 di 2.100”) e la freccia **In cima**. Se esci e riapri, l'app ti riporta dove eri.
- Vanno verificati **tutti** gli articoli, anche quelli con giacenza 0.

## Contare un articolo
Sulla riga ci sono quattro pulsanti: **✓ · Diverso · ✕ · ✂ Sfrido**.

- **✓ (OK)**: la quantità è quella di G7.
- **Diverso**: scrivi la quantità contata col tastierino (decimali solo per KG, MT, MQ…).
- **✕ (Non trovato)**: non c'è, vale 0.
- **✂ Sfrido**: il pezzo è stato tagliato (vedi sotto).
- **Giacenza negativa** (riga rossa): **✓ non si può usare**. Scegli ✕ oppure **Diverso** con la quantità contata (zero o più).

Dopo la scelta la riga si **chiude** (verde, gialla o rossa) e i pulsanti spariscono. Per correggere premi **Modifica**: con **Lascia com'è** si esce senza cambiare, con **Rimetti da verificare** si annulla il conteggio.

In alto vedi avanzamento e valori in euro (**Valore G7**, **Valore contato**, **Differenza**): cambiano con i filtri. Gli articoli non ancora verificati valgono come in G7.

## Articoli a peso (KG)
In G7 sono in kg, ma si contano i **metri** (barre) o i **pezzi** (lastre). Premi **Diverso → Calcola i kg da metri o pezzi…**: l'app propone forma, misure e materiale dalla descrizione, tu scrivi metri o pezzi e controlli le misure. Con **Usa questo valore** i kg vanno nel conteggio. Per i metalli non presenti nel magazzino sfridi il peso specifico è indicativo e segnalato “da confermare”.

## Unità di misura diversa da G7
Se in G7 l'articolo è in un'unità (es. KG) ma tu lo conti in un'altra (es. pezzi): premi **Diverso**, scegli in **Unità di misura che stai usando** PZ, KG, MT, MQ oppure **Altra…** (scrivila), e digita la quantità **in quell'unità**. La riga mostra «UNITÀ CAMBIATA 2 PZ (G7: KG)». Il responsabile poi cambia l'unità in G7. Per tornare all'unità di G7 premi **Modifica → Diverso** e scegli di nuovo l'unità di G7.

## Semilavorati tagliati: Crea sfrido
In G7 una lastra o una barra tagliata risulta ancora intera. Se trovi che il pezzo è stato tagliato, premi **✂ Sfrido** (blu pieno sui semilavorati a pezzi, ma c'è su tutte le righe). Il pezzo intero resta in G7, il pezzo tagliato va nel magazzino sfridi.

1. **Pezzi interi rimasti**: quanti pezzi interi ci sono ancora (l'app propone uno in meno rispetto a G7; 0 se non ne resta nessuno).
2. **Sfridi ricavati**: per ogni sfrido scrivi solo le **misure nuove** (lastra: larghezza e lunghezza; tondo e tubo: lunghezza). Tipo, materiale e le altre misure sono già compilati dalla descrizione G7: controllali. **+ Aggiungi sfrido** se ne sono nati più di uno; nessuno sfrido se il pezzo è stato buttato. Se la descrizione non si legge i campi restano vuoti: compilali tu.
3. Leggi il riepilogo («In G7: da 3 a 2 pezzi. Creati 2 sfridi.») e premi **Conferma**.

La riga diventa «Trasformata in sfrido» con i codici nuovi (**scrivili sui pezzi**; li trovi anche nel magazzino sfridi). **Modifica** rifà gli sfridi; **Annulla** li cancella e rimette la riga “da verificare” (non si può se uno sfrido è già stato prelevato o cambiato: l'app lo dice).

## Articolo trovato ma non in G7
**+ Articolo non in G7**: è solo una segnalazione, non va in G7.

## Più dispositivi e senza rete
- Puoi aprire lo stesso inventario da più telefoni: quello che conta un dispositivo compare da solo sugli altri. Se qualcuno ha già contato lo stesso articolo compare un avviso e vale l'ultimo conteggio.
- In alto c'è **“Tutto salvato”**. Se cade la rete puoi continuare: compare “N conteggi in attesa di invio” e partono da soli al ritorno della rete. **Non chiudere né ricaricare la pagina finché non torna “Tutto salvato”.** La rete serve per aprire l'inventario; poi si può contare anche senza.
