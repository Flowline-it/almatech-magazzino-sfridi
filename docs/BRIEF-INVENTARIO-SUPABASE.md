# Brief per Claude Code: inventario con nuovo export G7, valore, Supabase e storico modifiche

Repository: `Flowline-it/almatech-magazzino-sfridi` (web app Almatech: modulo A Gestione sfridi, modulo B Inventario).
Data: 18/12/2026. Prima conta reale prevista: **lunedì 22/12/2026**.

Leggi prima il README e la specifica del modulo inventario già presente nel repo. Questo brief la aggiorna in 4 punti:
1. il file di G7 ha una nuova struttura, che è quella **definitiva**;
2. il cliente vuole vedere il valore (quantità × costo unitario), con totale generale e per deposito, e poter correggere il costo (solo il responsabile);
3. tutto passa su Supabase (niente più dati solo nel browser), con login;
4. serve la **base** dello storico delle modifiche (tabella e funzioni nel database). L'interfaccia per ora resta nascosta: verrà definita dopo, con il cliente.

Situazione d'uso per la prima conta: **una sola persona, con un solo dispositivo** (telefono o tablet). Non servono quindi, per ora, aggiornamenti in tempo reale tra dispositivi né la gestione dei conteggi contemporanei.

Fuori dallo scopo per ora: la prova di reimport in G7 (l'export per G7 va comunque fatto come descritto sotto).

Il file reale è `elenco_codici_18_12_2026.xlsx`. Contiene costi e fornitori del cliente: mettilo in una cartella esclusa da git (es. `dati-locali/`, aggiunta a `.gitignore`), non va committato.

---

## 1. Nuovo export G7: struttura definitiva

Un foglio solo, nome `Sheet`, 11.586 righe, 10 colonne (A–J).

| Col | Intestazione (esatta) | Tipo / formato | Note |
|---|---|---|---|
| A | `Codice articolo` | testo | 7 codici con spazi in fondo e 1 con spazio all'inizio (`" 4122073600"`): **conservarli così** |
| B | `Descrizione articolo` | testo | |
| C | `UM` | testo | PZ 10.603, KG 652, MT 316, MQ 3 (nessuna vuota) |
| D | `Esistenza` | numero, formato `#,##0.000` | decimali per KG/MT; **98 negativi**; **è la colonna da aggiornare** |
| E | `Costo un.` | numero | **nuova**. 161 righe con stringa vuota `''` invece del numero |
| F | `Valore` | numero, formato `#,##0.00` | **nuova**. È sempre D × E (verificato su tutte le righe). Vuota `''` dove manca il costo |
| G | `Ubicazione Deposito` | testo | piena solo in 14 righe (prima era la colonna E) |
| H | `TipoArticolo` | testo | **ora compilata**: PRODOTTO FINITO 6.656, PRODOTTO FINITO DA CONTO LAVORO 2.576, SEMILAVORATO 1.329, PRODOTTO FINITO DA CONTO LAVORO CLIENTE 634, STAMPO 339, PRODOTTO DA IMBALLO 19, INSERTI/COMPONENTI 17, vuoto 4 |
| I | `Ultima Data Acq` | data, formato `dd/MM/yy` | **nuova**. `''` sulle stesse 161 righe senza costo |
| J | `Ultimo Fornitore Acq` | testo | **nuova** |

Struttura delle righe:
- riga 1: intestazioni;
- **righe di sezione deposito**: solo colonna A piena, in grassetto, testo `Codice dep: 01 ` (prima era `Codice deposito: 01 `). Accetta entrambe le forme;
- **non ci sono più le righe `Gruppo: ...`**: il filtro per gruppo va sostituito con il filtro per **Tipo articolo** (colonna H);
- ultima riga: `D11586 = =SUBTOTAL(9,D3:D11585)` e `F11586 = =SUBTOTAL(9,F3:F11585)`.

Colonne sparite rispetto al file del 26/11: Lotto, Scadenza lotto, ScortaMinima, S/N, Obsoleto. Rimuovile da import, interfaccia, export e schema.

Numeri per i test:
- 11.574 righe articolo, 11.344 codici distinti;
- 10 depositi: 01 (11.344), 02 (147), 03 (44), 04 (26), 05 (5), 08 (3), 07 (2), 06, 09, 17 (1 ciascuno);
- chiave articolo = **codice + deposito**, nessun doppione (es. `BTPP100G` sta nel 01 e nel 17);
- 1.143 righe con esistenza ≠ 0;
- valore totale (somma colonna F) = **554.664,34 €**.

Cosa cambiare:
- controllo intestazioni all'import sulla lista esatta qui sopra; se non corrisponde, messaggio chiaro con le colonne trovate e quelle attese;
- filtri per dividere il lavoro: **deposito** e **tipo articolo** (confermato dal cliente); poi stato, negativi, costo mancante e "solo giacenza ≠ 0", che **non** è più attivo di default;
- si contano **tutti i depositi e tutti gli articoli, anche a giacenza zero** (confermato): l'avanzamento è "verificati / 11.574", con anche il dettaglio per deposito;
- nella scheda dell'articolo mostra anche costo unitario, valore, ultima data e ultimo fornitore d'acquisto.

**Giacenze negative (98 articoli).** L'operatore le corregge portandole a 0 o alla quantità contata (risposta del cliente). Quindi su una riga negativa il pulsante **OK non può confermare il valore negativo**: si può solo scegliere "Non trovato" (= 0) oppure inserire la quantità contata (≥ 0). La riga negativa va evidenziata.

## 2. Valore e totali (confermato dal cliente il 18/12)

Richiesta del cliente: "È possibile fare un totale, UM × Costo unitario?". Risposte di Riotti:

- **valore = quantità × costo unitario**, confermato;
- servono **entrambi** i valori, quello G7 e quello contato, e la **differenza in euro** ("assolutamente utile");
- servono il **totale generale** e i **totali per deposito** (non per tipo articolo);
- articoli **senza costo**: valore **zero**, con segnalazione;
- il costo unitario **si può correggere dall'app, ma solo dal responsabile** (Riotti), mai dall'operatore.

Da implementare:

- valore G7 di riga = esistenza G7 × costo; valore contato = quantità contata × costo (se la riga non è ancora contata, si usa l'esistenza G7 e il dato è segnato "non ancora verificato");
- in alto, sotto l'avanzamento: **Valore G7, Valore contato, Differenza €** per tutto l'inventario; questi numeri seguono i filtri attivi;
- una vista/riepilogo **Totali per deposito**: per ogni deposito Valore G7, Valore contato, Differenza €, articoli verificati / totali, più la riga del totale generale. Scaricabile in Excel insieme al riepilogo differenze;
- nel riepilogo differenze aggiungi le colonne Costo un., Valore G7, Valore contato, Differenza €;
- articoli senza costo: etichetta "costo mancante", valgono 0 nei totali; c'è un filtro per trovarli;
- **modifica del costo unitario**: campo modificabile **solo per il ruolo responsabile**, bloccato anche nel database (RLS o funzione che controlla il ruolo), non solo nascosto nell'interfaccia. Conserva sia il costo G7 originale (`costo_un_g7`) sia quello corretto (`costo_un`); mostra un'etichetta "costo corretto" sulle righe cambiate. Ogni modifica del costo finisce nello storico (sezione 4) e si può ripristinare. I totali usano il costo corretto;
- formato italiano: `554.664,34 €`.

**Export per G7.** G7 aggiorna solo l'Esistenza, abbinando codice articolo + deposito, e **ricalcola da solo il Valore** (confermato). Quindi nel file per G7 si cambia **solo la colonna D** delle righe contate con valore diverso; colonne E e F restano come nel file originale. Le formule SUBTOTAL in fondo restano com'erano. Non serve nessuna opzione per ricalcolare il Valore.

Attenzione: siccome G7 legge solo l'Esistenza, **i costi corretti nell'app non arrivano a G7**. Mostra questo avviso al responsabile quando modifica un costo ("Il nuovo costo vale solo nell'app: per cambiarlo in G7 va aggiornato lì") e aggiungi un foglio a parte scaricabile "Costi corretti" (codice, deposito, costo G7, costo corretto, chi, quando) da passare a chi aggiorna G7.

## 3. Supabase

Decisione: si lavora su Supabase per tutto, così i dati restano in cloud e nulla si perde chiudendo il browser o cambiando dispositivo.

- Per ora il progetto Supabase è sull'**account Flowline** (regione Francoforte); lo trasferiremo ad Almatech dopo. Tieni tutta la configurazione in `config.js` / variabili, così il passaggio a un altro progetto è solo un cambio di URL e chiave.
- Il modulo sfridi ha già una modalità Supabase pronta (schema, ruoli, funzioni): attivala e porta sullo stesso progetto anche l'inventario.
- Tabelle inventario (adatta i nomi a quelli già usati nel repo):
  - `inventari`: id, nome, data, creato_da, file_originale (percorso in Supabase Storage), stato (aperto/chiuso), creato_il, chiuso_il;
  - `inventario_righe`: id, inventario_id, riga_excel (numero della riga nel file originale), deposito, codice, descrizione, um, esistenza_g7, costo_un_g7, costo_un (corretto, modificabile solo dal responsabile), valore_g7, ubicazione, tipo_articolo, ultima_data_acq, ultimo_fornitore, quantita_contata, stato (da_verificare / ok / diverso / non_trovato), contato_da, contato_il, versione;
  - vincolo unico su (inventario_id, codice, deposito).
- Il file xlsx originale si carica in Storage alla creazione della sessione: l'export parte sempre da lì.
- Import di 11.574 righe: inserimento a blocchi (es. 1.000 righe per volta) con barra di avanzamento.
- Più dispositivi insieme: **non serve ora** (conta una persona sola). Niente Realtime e niente avviso di conflitto per adesso; lascia però la colonna `versione`, così si potranno aggiungere in seguito senza cambiare lo schema.
- **Login**: usa Supabase Auth con i ruoli già previsti. Crea per ora **due utenti provvisori** con email e password scelte da noi (un responsabile e un operatore), con la conferma via email disattivata. Lunedì verranno sostituiti con le email vere del cliente: spiega nel README come cambiarli o crearne di nuovi dal pannello di Supabase. Non scrivere password nel codice né nel repository.
- **Connessione instabile in magazzino**: ogni conteggio va prima in una coda locale e viene inviato appena c'è rete; in alto un indicatore chiaro "Tutto salvato" / "N conteggi in attesa di invio". Nessun conteggio deve andare perso se il telefono perde la rete.
- Permessi (RLS) con i ruoli già presenti: operatore conta; responsabile crea/chiude sessioni, **corregge il costo unitario**, esporta, ripristina dallo storico, gestisce utenti. Sessione chiusa = sola lettura per tutti.
- La lista deve restare fluida con 11.574 righe su telefono: carica a pagine o rendi solo le righe visibili, con filtri e ricerca lato database.

## 4. Storico modifiche: solo la base, interfaccia nascosta

Obiettivo finale: se qualcuno sbaglia, si trova subito chi, quando e cosa, e si torna indietro facilmente. **Per ora si prepara solo la base nel database**; come mostrarlo e chi potrà usarlo verrà deciso dopo, con il cliente.

Da fare adesso:
- tabella `storico_modifiche`, riempita da **trigger nel database** (non dal codice della pagina) su `inventario_righe` e sulle tabelle degli sfridi: id, quando, utente (id e nome), tabella, id_riga, codice, deposito, azione (inserimento/modifica/eliminazione/ripristino), dati_prima (jsonb), dati_dopo (jsonb). Registra sia i conteggi sia le correzioni del costo;
- lo storico non si può modificare né cancellare da nessun utente (RLS: lettura solo per il responsabile; scrive solo il trigger);
- funzioni nel database, atomiche, utilizzabili solo dal responsabile: `ripristina_modifica(id)` (rimette il valore precedente e registra il ripristino nello storico) e `ripristina_da(utente, da_quando)` (annulla le modifiche di una persona dopo una certa ora);
- nell'app **nessuna schermata Storico visibile**: metti un'opzione in `config.js`, `MOSTRA_STORICO: false`, e al massimo una schermata semplice dietro quell'opzione. Spiega nel README dove si trova e come attivarla.

Da fare dopo (non ora): schermata Storico con filtri per persona, articolo e giorno, pulsante Ripristina, "annulla le modifiche dopo le ore X", permessi definitivi.

Copia di sicurezza: il piano gratuito di Supabase non ha backup giornalieri. Aggiungi per il responsabile un pulsante "Scarica copia di sicurezza" (Excel con lo stato attuale della sessione) e salva automaticamente una copia in Storage alla chiusura della sessione.

## 5. Prove da fare prima di lunedì 22/12

Con il file reale:
1. import: 11.574 righe, 10 depositi, totale valore G7 554.664,34 €, totali per deposito che sommano al totale generale;
2. conteggi di prova: un articolo PZ, un articolo KG con decimali, un "non trovato", `BTPP100G` in un solo dei due depositi (01 e 17), un articolo a giacenza negativa (OK bloccato, si porta a 0 o al contato); controlla che Valore contato e Differenza € cambino nel totale e nel deposito giusto;
3. costo: il responsabile corregge un costo e i totali si aggiornano; l'operatore non può farlo né dall'interfaccia né chiamando direttamente il database;
4. export: confronta cella per cella con l'originale. Devono cambiare solo le celle D di quelle righe (anche dove il costo è stato corretto, E e F restano originali); restano uguali nome foglio, righe `Codice dep:`, formati numerici e data, formule SUBTOTAL, spazi nei codici;
5. login: entrano i due utenti provvisori; l'operatore non vede le funzioni del responsabile;
6. chiudo il browser a metà conta e riapro (anche da un altro dispositivo): ritrovo tutti i conteggi;
7. telefono in modalità aereo: i conteggi restano in coda e partono al ritorno della rete;
8. storico (da SQL, perché l'interfaccia è nascosta): dopo un conteggio e una correzione del costo ci sono le righe giuste in `storico_modifiche`; `ripristina_modifica` riporta il valore precedente; l'operatore non può chiamarla;
9. velocità su telefono con tutte le righe.

Aggiorna README e guida utente (login, indicatore di salvataggio, modifica costo per il responsabile, dove si attiva lo storico). Se lunedì Supabase non fosse pronto, la modalità locale attuale resta il piano di riserva per un solo dispositivo.

## 6. Da decidere dopo (non bloccano lo sviluppo)

- Email vere degli utenti: si creano lunedì 22/12.
- Interfaccia e permessi dello storico: da definire con il cliente.
- Più persone o dispositivi che contano insieme: per ora no.
- Reimport in G7: per ora fuori dallo scopo.
- I costi corretti nell'app vanno anche riportati in G7? Per ora c'è il foglio "Costi corretti" da scaricare.
