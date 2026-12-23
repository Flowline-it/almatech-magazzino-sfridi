# Guida per il responsabile — Magazzino sfridi e Inventario

Questa guida contiene solo ciò che riguarda il responsabile. Per l'uso quotidiano (contare, sfridi, Crea sfrido, unità di misura) leggi anche la **Guida per l'operatore**: il responsabile vede le stesse schermate più le funzioni qui sotto.

## Persone e accessi
**Utenti e accessi** (nella scelta iniziale):
- **Aggiungi persona**: email (e nome), ruolo **Operatore** o **Responsabile**, password proposta o tua (almeno 8 caratteri), **Crea persona**. La persona è subito attiva: **copia email e password** dalla finestra (la password non verrà più mostrata) e comunicale.
- Su ogni persona: **Email e password** (cambia l'accesso; chi è già entrato dovrà rientrare), **Elimina** (i movimenti e i conteggi già registrati restano; non puoi eliminare te stesso), nome e ruolo modificabili, **Togli accesso**. Il tuo ruolo non lo puoi cambiare da solo.
- Persone create da Supabase: compaiono in **In attesa di approvazione** (scrivi il nome, scegli il ruolo, **Approva** o **Rifiuta**). Rifiutati e bloccati si riattivano dall'elenco **Bloccati**. Se una persona nuova non compare: **Aggiorna elenco**.

## Magazzino sfridi
- **Materiali e prezzi**: modifica €/kg e peso specifico nella tabella, oppure **Scarica listino** → compila → **Importa listino** (prima di salvare vedi cosa cambia).
- **Da verificare**: controlla le righe ambigue del vecchio inventario e premi **Segna verificato**.
- **Scarica Excel**: fogli *Magazzino* (peso e valore per lotto), *Riepilogo* (per materiale) e *Movimenti*.
- Gli sfridi creati dall'inventario compaiono qui come gli altri e valgono peso × €/kg.

## Importare gli sfridi da Excel
1. Sfridi → **Importa sfridi** → **Scegli file…**: seleziona tutti i file Excel insieme, oppure lo zip.
2. Controlla l'anteprima: le righe dubbie si possono correggere o togliere; quelle non leggibili sono elencate in alto.
3. Scegli **Li tengo e aggiungo questi** (per caricare altri file) oppure **Cancello i vecchi** (tengo quelli creati dall'inventario e i loro avanzi), oppure **Cancello tutto** (riparte da zero). L'inventario non si tocca mai.
4. Premi il tasto in fondo. Se cancelli, prima si scarica da sola una copia in Excel.

## Preparare l'inventario
1. In G7 esporta l'elenco articoli in Excel, con queste colonne in quest'ordine: *Codice articolo, Descrizione articolo, UM, Esistenza, Costo un., Valore, Ubicazione Deposito, TipoArticolo, Ultima Data Acq, Ultimo Fornitore Acq*. Se non corrispondono l'app si ferma e mostra colonne trovate e attese.
2. **Inventario → Importa export G7…**, scegli il file (barra di avanzamento, circa 11.500 righe).
3. Controlla i numeri (articoli, depositi, valore totale, giacenze ≠ 0, negativi, senza costo): devono tornare con G7. Poi **Crea inventario**.

## Durante la conta
- **Cambia costo** su una riga: scrivi il nuovo costo e **Salva costo** (**Ripristina costo G7** torna all'originale). Vale solo nell'app: il foglio **Costi corretti** serve a chi aggiorna G7. L'operatore non può cambiare i costi.
- Controlla l'avanzamento dai filtri e dai totali per deposito.
- Le righe **trasformate in sfrido** mostrano i codici degli sfridi; **Modifica** e **Annulla** valgono anche per te.

## Riepilogo e chiusura
**Riepilogo e chiusura** mostra i **totali per deposito** (valore G7, contato, differenza, «di cui trasformato in sfridi», articoli verificati), le differenze e i riquadri:
- **con giacenza da correggere**: righe che cambiano in G7;
- **trasformati in sfrido**: pezzi tagliati e sfridi creati;
- **con unità di misura cambiata**: vedi sotto.

Pulsanti:
- **Scarica differenze (Excel)**: fogli *Differenze*, *Totali per deposito*, *Costi corretti*, *Sfridi creati*, *Unità di misura da correggere*, *Segnalazioni* (ci sono solo se servono). Colonne *Motivo* (Conteggio / Trasformato in sfrido) e *Sfridi creati*.
- **Scarica sfridi creati (Excel)**: codice, tipo, materiale, misura, quantità, origine (articolo e deposito), quota del costo G7 (indicativa), chi, quando.
- **Scarica unità di misura da correggere (Excel)**: vedi sotto.
- **Scarica copia di sicurezza**: Excel con lo stato di tutto l'inventario. Il piano gratuito di Supabase non fa copie giornaliere: scaricala ogni tanto, soprattutto a fine giornata di conta.
- **Chiudi inventario…**: da quel momento non si modifica più e l'app salva da sola una copia nell'archivio. Si rifiuta se ci sono conteggi non ancora inviati.
- **Scarica file per G7**: stessa struttura dell'export G7; cambia **solo la colonna Esistenza** degli articoli con differenza. Per le righe trasformate in sfrido c'è il numero di **pezzi interi rimasti**. Costo e Valore restano come nell'originale (G7 ricalcola il Valore). Gli articoli non verificati restano come in G7. Prima della chiusura il file si chiama “PROVVISORIO”: non reimportarlo.

## Unità di misura cambiata: cosa fare in G7
Se un operatore ha contato un articolo in un'altra unità (es. G7: 210 KG a 22 €/kg; contati 2 PZ):
1. Nel file per G7 quell'articolo ha la quantità nella **nuova** unità (2).
2. **Prima di reimportare**, in G7 cambia per quegli articoli l'unità (KG → PZ) **e il costo** (da €/kg a €/pezzo). L'elenco è nel foglio **Unità di misura da correggere**.
3. Poi reimporta il file. Se non cambi prima l'unità, G7 legge “2 kg”.
In app valore contato e differenza € di queste righe restano come in G7 (il costo è riferito alla vecchia unità).

## Dopo la chiusura
Il database registra chi ha cambiato cosa e quando (storico modifiche), ma non c'è ancora una schermata: per ora lo consulta Flowline da Supabase.
