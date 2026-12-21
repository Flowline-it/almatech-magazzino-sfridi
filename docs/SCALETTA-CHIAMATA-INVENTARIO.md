# Scaletta della chiamata con Almatech – Inventario (SOLO FLOWLINE, non inviare al cliente)

Chiamata del 21 dicembre 2026 · Inventario vero: **22 dicembre** · Referente: Marco Riotti, più l'operatore che conterà.

**Obiettivo della chiamata:** alla fine loro devono saper fare da soli, il 22, tutto il percorso: importare l'export di G7, contare, chiudere e riportare il file in G7. La guida da dare a loro è `docs/GUIDA-INVENTARIO-ALMATECH.md`.

**Ordine scelto:** prima si scarica e si carica il file (si vede subito se "viene"), poi si spiegano le funzioni nell'ordine in cui le useranno.

---

## Prima di collegarci (10 minuti, noi)

- [ ] L'app online è aggiornata: apri il link da telefono, vedi **A · Inventario** (non B) e, dentro un inventario, la barra in basso con Filtri / posizione / freccia. Se vedi la versione vecchia: chiudi la scheda e riapri.
- [ ] Abbiamo **due account pronti**: uno **responsabile** (per noi, o per Marco) e uno **operatore** (per chi conta). Provati entrambi.
- [ ] Abbiamo un export di G7 di prova (o chiediamo a Marco di farlo in diretta). **Non** useremo l'export "vero" per la prova: l'inventario di prova va eliminato a fine chiamata.
- [ ] Abbiamo in mano il link dell'app e il numero di assistenza da scrivere nella guida (nella guida c'è ancora `[NUMERO DI RIFERIMENTO]`).
- [ ] Condivisione schermo pronta + un telefono nostro per mostrare la vista da telefono.

---

## Scaletta (durata prevista ~60 minuti)

### 1. Apertura (3 min)
- Cosa faremo oggi e cosa saprete fare alla fine.
- Ripetere la regola base: **l'app non tocca G7**. Passa tutto da file Excel: esportato da G7, reimportato in G7.

### 2. Accesso e scelta della sezione (5 min)
- Aprire il link, entrare con email e password. Far cambiare la password (≥ 8 caratteri).
- Mostrare la schermata iniziale: **A · Inventario** e **B · Gestione sfridi** (le lettere sono nuove: avvisarli, prima era al contrario).
- Aggiungere l'icona alla schermata Home (facoltativo).

### 3. Scaricare e caricare l'inventario (10 min) ← cuore della prova
1. In **G7** esportare l'elenco articoli in Excel (10 colonne, in quest'ordine). **Non aprire/salvare il file.**
2. In app: **Importa export G7…** → barra di avanzamento.
3. **Leggere insieme i numeri** che mostra l'app (articoli, depositi, valore totale, negativi, senza costo) e confrontarli con G7. Se non tornano, ci fermiamo qui.
4. **Crea inventario**.
- *Se il file viene rifiutato:* mostrare il messaggio con colonne trovate / attese, spiegare che significa "file diverso dall'export atteso".

### 4. Tour dell'inventario creato (8 min)
- In alto: avanzamento, **conto per deposito** (toccare un deposito = filtro), **Valore G7 / contato / Differenza**.
- **Da verificare di default**: vedono solo ciò che manca.
- Ricerca, filtri (deposito, tipo, stato, giacenza ≠ 0, negativi, costo mancante).
- **Da telefono:** barra in basso → **Filtri** (foglio dal basso), "Articolo X di N", freccia **In cima**. Scorrere un po' per far vedere la freccia comparire.
- **Posizione ricordata:** uscire e riaprire, si torna dov'erano.
- Spiegare perché l'articolo contato **non sparisce subito** (niente salti sotto il dito).

### 5. Contare: le funzioni (15 min) — far provare a loro, noi guardiamo
- **OK**, **Diverso** (tastierino), **Non trovato**. Colori delle righe.
- **Correggere:** Modifica → Lascia com'è / Rimetti da verificare.
- **Giacenza negativa:** OK bloccato → Non trovato o Diverso.
- **Articolo a KG:** Calcola i kg da metri o pezzi (barre = metri, lastre = pezzi). Dire che i pesi dei metalli nuovi sono indicativi e **vanno confermati da Almatech**.
- **+ Articolo non in G7:** è solo una segnalazione, va creato a mano in G7.
- **Tutto salvato / conteggi in attesa:** non chiudere la pagina finché non è "Tutto salvato".
- **Più dispositivi:** far entrare l'**operatore** dal suo telefono sullo stesso inventario, contare un articolo e vedere comparire il conteggio sull'altro schermo. Mostrare l'avviso "aveva già contato".
- **Divisione del lavoro:** consiglio per deposito e tipo articolo.

### 6. Responsabile vs operatore (4 min)
- L'operatore **non vede** Importa, Chiudi, Cambia costo, file per G7, copia di sicurezza (e sono bloccati anche nel database).
- Il responsabile: **Cambia costo** (vale solo nell'app; foglio *Costi corretti* da passare a chi aggiorna G7).

### 7. Chiusura e file per G7 (8 min)
- **Riepilogo e chiusura:** totali per deposito, differenze in euro, **Scarica differenze** (4 fogli), **Scarica copia di sicurezza**.
- Mostrare il file **PROVVISORIO** (non va in G7).
- **Chiudi inventario…** → **Scarica file per G7** (nome con "_contato" + data).
- Ricordare: cambia **solo la colonna Esistenza**.

### 8. La prova in G7 (da fare con loro o subito dopo) (5 min per spiegarla)
- Passare in rassegna i **4 articoli** (PZ, KG con decimali, Non trovato, codice in più depositi cambiato solo nel 17).
- Reimport in G7 → controllo → pulizia (eliminare l'inventario di prova).
- **Accordarsi su quando ci mandano l'esito** e su quale azienda G7 usano (di prova o reale). Il 22 dicembre è domani: chiedere l'esito **entro stasera / prima delle conte**.

### 9. Domande e passi finali (5 min)
- Chi conta domani, con quali dispositivi, in quali depositi.
- Dove è il wifi debole: aprire l'inventario prima.
- Lasciare la guida e la scheda rapida; numero di assistenza per domani.

---

## Cose da chiedere a Marco (decisioni aperte)

1. **Barra laterale per scorrere veloce** (come nella galleria foto)? Per noi non conviene: con migliaia di articoli è poco precisa. Chiedere se sono contenti con la freccia "In cima" + "Articolo X di N".
2. **Scansione del codice con la fotocamera:** la teniamo per dopo. Chiedere solo se **le etichette degli articoli hanno un codice a barre / QR** (serve per valutarla).
3. **Tablet o telefoni** per contare? Quali modelli e browser?
4. Chi è il **responsabile** per domani e chi gli **operatori** (servono gli account).

## Se qualcosa va storto durante la chiamata

| Problema | Cosa facciamo |
|---|---|
| Vedono la versione vecchia | Chiudere la scheda del browser e riaprire. |
| File G7 rifiutato | Leggere colonne trovate / attese; rifare l'export senza aprire/salvare il file. |
| I numeri dell'import non tornano con G7 | Fermarsi: non creare l'inventario. Raccogliere file e numeri e guardarli dopo. |
| Rete lenta | Ricordare che serve rete per aprire, poi si può contare anche senza. |
| "Account in attesa di attivazione" | Il responsabile attiva la persona da **Utenti e accessi**. |

## Dopo la chiamata

- [ ] Inviare la guida (`GUIDA-INVENTARIO-ALMATECH.md`) con il numero di assistenza compilato.
- [ ] Ricevere l'esito della prova in G7; se G7 non accetta il file, **non toccare a mano**: ci mandano file e messaggio di errore.
- [ ] Eliminare l'inventario di prova.
- [ ] Disponibili il 22 per assistenza.
