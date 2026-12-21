# Almatech – Guida all'inventario con l'app

A cura di Flowline · aggiornata al 21 dicembre 2026

Questa guida spiega come usare la sezione **A · Inventario** della web app Almatech: prima la **prova** da fare prima dell'inventario vero (22 dicembre), poi come si conta. In fondo c'è una **scheda rapida** per chi conta.

**Indirizzo dell'app:** https://flowline-it.github.io/almatech-magazzino-sfridi/
**Assistenza Flowline:** info@flowline.it · [NUMERO DI RIFERIMENTO]

---

## Come funziona, in breve

L'app **non si collega a G7 e non lo modifica**. Lavora sul file Excel che G7 esporta:

1. **Esportate** l'elenco articoli da G7 in Excel.
2. **Importate** il file nell'app.
3. **Contate** dal tablet o dal telefono: per ogni articolo si conferma o si corregge la quantità.
4. **Chiudete** l'inventario.
5. **Scaricate il file per G7** e lo reimportate in G7. È lo stesso file esportato, con le **sole quantità** (colonna *Esistenza*) corrette: costi e valori restano come sono, G7 ricalcola il valore da solo.

Oltre alle quantità, l'app mostra il **valore in euro** (quantità × costo unitario): quello di G7, quello contato e la differenza, con i totali per deposito.

## Chi può fare cosa

Ogni persona entra con la **propria email e password**. Ci sono due profili:

| | Responsabile | Operatore |
|---|:-:|:-:|
| Contare gli articoli | ✔ | ✔ |
| Importare l'export di G7, creare ed eliminare inventari | ✔ | – |
| Chiudere l'inventario | ✔ | – |
| Scaricare il file per G7 e la copia di sicurezza | ✔ | – |
| Correggere il costo di un articolo | ✔ | – |
| Scaricare le differenze (Excel) | ✔ | ✔ |

L'operatore non vede i pulsanti riservati al responsabile, e sono bloccati **anche nel database**: non si possono aggirare.

## Prima di iniziare: 5 cose da sapere

1. **I dati stanno nel cloud**: non dipendono dal dispositivo o dal browser che usate.
2. **Più dispositivi, stessa sessione.** Potete aprire lo stesso inventario da telefoni, tablet e computer diversi (ognuno con il proprio accesso). Quello che conta un dispositivo compare da solo sugli altri, in meno di un secondo.
3. **Guardate l'indicatore "Tutto salvato".** Ogni conteggio viene salvato da solo. Se la rete cade, potete continuare a contare: compare "N conteggi in attesa di invio" e partono da soli appena la rete torna. **Non chiudete e non ricaricate la pagina** finché non torna "Tutto salvato"; prima di cambiare dispositivo aspettate che lo dica.
4. **Serve internet per aprire l'inventario.** Una volta aperto, si può contare anche con la rete debole o assente. Se il wifi in magazzino è instabile, aprite l'inventario prima di entrare nelle zone scoperte e tenete la pagina aperta.
5. **Se due persone contano lo stesso articolo**, vale l'ultimo conteggio e chi arriva per secondo vede un avviso con il nome di chi aveva già contato. Meglio dividersi il lavoro per **deposito** o **tipo articolo**.

Il responsabile può scaricare, a fine giornata, una **copia di sicurezza** (*Riepilogo e chiusura → Scarica copia di sicurezza*). Alla chiusura dell'inventario l'app ne salva una da sola.

## Aprire l'app

1. Sul tablet o telefono che userete per contare, aprite il link dell'app con **Safari** (iPad/iPhone) o **Chrome** (Android).
2. *(Facoltativo)* Aggiungete l'icona alla schermata Home:
   - iPad/iPhone: Safari → tasto Condividi → *Aggiungi alla schermata Home*;
   - Android: Chrome → menu ⋮ → *Aggiungi a schermata Home*.
3. Accedete con email e password che vi ha dato Flowline. **Non usate la navigazione privata** (in incognito dovreste rifare l'accesso ogni volta).
4. Per cambiare la password: toccate il vostro nome (o le iniziali) in alto a destra → *Nuova password* → *Salva password*. Almeno 8 caratteri. Vi consigliamo di farlo al primo accesso.
5. Nella schermata iniziale scegliete **A · Inventario**.

> La **B** è la Gestione sfridi (il magazzino sfridi, che usate già). Per tornare alla scelta: su telefono toccate la pillola nera in alto; su PC il logo Almatech.

---

## La prova (prima del 22 dicembre)

Serve a verificare che **G7 accetti il file prodotto dall'app** e aggiorni solo le quantità giuste. Richiede circa 20 minuti. Va fatta dal **responsabile**.

> ⚠️ **Reimportare il file in G7 cambia le giacenze.** Se possibile usate un'azienda di prova in G7. Altrimenti, prima di iniziare, annotate i valori attuali dei 4 articoli che cambierete e rimetteteli dopo la prova.

**Passo 1 – Esportate da G7.** Esportate l'elenco articoli in Excel. Il file deve avere queste 10 colonne, in quest'ordine: *Codice articolo, Descrizione articolo, UM, Esistenza, Costo un., Valore, Ubicazione Deposito, TipoArticolo, Ultima Data Acq, Ultimo Fornitore Acq*. **Non aprite e non salvate il file** prima di importarlo.

**Passo 2 – Importate.** In **A · Inventario** premete **Importa export G7…** e scegliete il file. Compare una barra di avanzamento (circa 11.500 righe, meno di un minuto). Poi l'app mostra i numeri del file: articoli, codici diversi, depositi, valore totale, quanti con giacenza, quanti negativi, quanti senza costo. **Controllate che tornino con G7**, poi premete **Crea inventario**.

**Passo 3 – Cambiate 4 articoli scelti apposta.** Cercateli con la barra di ricerca e annotate codice e deposito:

| # | Che articolo | Cosa fare nell'app | Cosa verifichiamo |
|---|---|---|---|
| 1 | Un articolo a PZ (con giacenza positiva) | **Diverso** → scrivete una quantità diversa → *Salva* | Il numero cambia in G7 |
| 2 | Un articolo a KG | **Diverso** → scrivete un valore con decimali (es. 12,5), oppure *Calcola i kg da metri o pezzi…* | G7 accetta i decimali |
| 3 | Un articolo qualsiasi | **Non trovato** | In G7 va a 0 |
| 4 | Un codice presente in più depositi (es. BTPP100G, che sta nei depositi 01, 02, 03, 09 e 17) | **Diverso** solo nel deposito 17 | In G7 cambia solo il 17, non gli altri |

**Passo 4 – Chiudete l'inventario di prova.** Premete **Riepilogo e chiusura**: nell'elenco delle differenze devono comparire **esattamente i 4 articoli**. Premete **Chiudi inventario…** e confermate. (La chiusura è rifiutata se ci sono conteggi non ancora inviati: aspettate "Tutto salvato".)

**Passo 5 – Scaricate il file per G7.** Nella stessa finestra premete **Scarica file per G7**. Il file ha lo stesso nome dell'export, con "_contato" e la data.

**Passo 6 – Reimportate in G7** con la procedura che usate di solito.

**Passo 7 – Controllate in G7:**
- il reimport è andato a buon fine, senza errori;
- i 4 articoli hanno le nuove quantità (il n. 2 con i decimali giusti);
- il codice del n. 4 è cambiato **solo nel deposito 17**;
- il valore di questi articoli in G7 è stato ricalcolato con le nuove quantità (G7 lo fa da solo);
- tutti gli altri articoli sono rimasti uguali (controllatene qualcuno a caso).

**Passo 8 – Mandateci l'esito** a info@flowline.it, allegando:
- il file esportato da G7 (passo 1);
- il file per G7 scaricato dall'app (passo 5);
- due righe sull'esito: *tutto ok*, oppure cosa non ha funzionato e l'eventuale messaggio di errore di G7.

**Passo 9 – Fate pulizia.** Se avete usato l'azienda reale, rimettete i 4 valori originali in G7. Nell'app, nell'elenco degli inventari, premete **Elimina** sull'inventario di prova (solo il responsabile).

---

## Il giorno dell'inventario (22 dicembre)

### Preparazione (responsabile, 10 minuti)
1. Controllate che l'inventario di prova sia stato **eliminato**.
2. Fate un **export nuovo da G7**, dopo gli ultimi movimenti di magazzino. Non riusate il file della prova.
3. Nell'app: **A · Inventario → Importa export G7… →** controllate i numeri (compreso il valore totale) **→ Crea inventario**.
4. Chi conterà entra con la propria email e password.

### Il conteggio

Aprite l'inventario con **Continua a contare**. In alto vedete:
- l'**avanzamento** ("320 / 11.574 articoli verificati"), con il conto dei verificati per ogni deposito: **toccando un deposito**, l'elenco si filtra su di esso;
- il **Valore G7**, il **Valore contato** e la **Differenza** in euro. Seguono i filtri: se scegliete un deposito, sono i numeri di quel deposito. Gli articoli non ancora verificati valgono come in G7.

#### Muoversi nella lista (telefono e tablet)

- **All'apertura vedete solo gli articoli "Da verificare"**: quelli ancora da contare. Per vederli tutti scegliete *Tutti gli stati* nei filtri.
- **Barra fissa in basso**, sempre a portata di dito:
  - **Filtri**: si apre un foglio dal basso, da qualsiasi punto della lista. Il numero blu dice quanti filtri avete attivi. *Mostra N articoli* lo chiude.
  - **"Articolo 340 di 2.100"**: vi dice a che punto siete della lista.
  - **Freccia in su** (compare dopo che avete scorso un po'): vi riporta subito **in cima**, dove c'è la ricerca.
- **La posizione si ricorda.** Se uscite, vi squilla il telefono o ricaricate la pagina, riaprendo l'inventario tornate **dove eravate** e con gli **stessi filtri** (su quello stesso dispositivo).
- **Un articolo appena contato resta al suo posto** (diventa verde, giallo o rosso) e sparisce dall'elenco solo quando cambiate filtro o riaprite l'inventario. È voluto: così l'articolo dopo non vi "sale sotto il dito" e non lo contate per sbaglio.
- Su schermo largo (PC, tablet in orizzontale) i filtri stanno in alto, vicino alla ricerca.

#### Trovare gli articoli

- **Ricerca**: scrivete codice, descrizione o fornitore, anche solo in parte (maiuscole e spazi non contano).
- **Filtri**: deposito, tipo articolo (prodotto finito, semilavorato, stampo…), stato (da verificare, OK, diverso, non trovato), *Solo giacenza ≠ 0*, *Negativi*, *Costo mancante*.
- **Consiglio:** dividetevi il lavoro per **deposito** e **tipo articolo**, lasciando lo stato su *Da verificare*: vedete subito cosa manca.
- Vanno verificati **tutti** gli articoli, **anche quelli con giacenza 0**: per questo *Solo giacenza ≠ 0* parte spento. Potete accenderlo per fare prima quelli con giacenza.

#### Cosa vedete su ogni articolo

Codice, descrizione, giacenza di G7, costo unitario e valore, data dell'ultimo acquisto e ultimo fornitore. Se manca il costo compare l'etichetta **"costo mancante"** e il valore conta 0.

Per ogni articolo guardate la giacenza di G7 e premete:
- **OK** – la quantità è quella di G7;
- **Diverso** – si apre un tastierino: scrivete quanti ne avete contati e premete **Salva**. I decimali si usano solo per KG, MT, MQ;
- **Non trovato** – l'articolo non c'è: vale 0.

Dopo la scelta la riga diventa **verde** (OK), **gialla** (Diverso) o **rossa** (Non trovato) e i pulsanti spariscono, così non si cambia per sbaglio.

#### Giacenze negative (circa 100 articoli)

Alcuni articoli hanno in G7 una giacenza sotto zero: la riga è evidenziata in rosso con l'etichetta *negativa*. **Su queste righe il pulsante OK è bloccato**: non si può confermare un numero negativo. Scegliete:
- **Non trovato**, se non c'è niente (diventa 0);
- **Diverso**, e scrivete la quantità contata (zero o più).

#### Articoli a peso (KG)

In G7 sono in kg, ma non si pesano: per le **barre** si contano i **metri**, per le **lastre** i **pezzi**.
1. Premete **Diverso → Calcola i kg da metri o pezzi…**
2. L'app propone forma, misure e materiale leggendoli dalla descrizione: **controllateli**.
3. Scrivete i metri totali (barre e tubi) o il numero di pezzi (lastre).
4. L'app mostra i kg e la differenza con G7. Premete **Usa questo valore**, poi **Salva**.

Se il materiale non viene riconosciuto (succede per alcuni acciai), sceglietelo dall'elenco o scrivete il peso specifico. I pesi dei metalli che non erano nel magazzino sfridi sono **indicativi** e vanno confermati da Almatech. Se la quantità in kg di G7 corrisponde a quello che vedete, basta **OK**.

#### Correggere un errore

Premete **Modifica** sulla riga: tornano i pulsanti. *Lascia com'è* esce senza cambiare niente, *Rimetti da verificare* annulla il conteggio.

#### Un articolo che c'è in magazzino ma non in G7

Premete **+ Articolo non in G7** e compilate descrizione, quantità, deposito. Resta una **segnalazione**: non entra nel file per G7, va creato a mano in G7. La trovate nel file delle differenze, foglio *Segnalazioni*.

### Correggere un costo (solo responsabile)

Se un costo è sbagliato o manca, il responsabile preme **Cambia costo** sulla riga, scrive il nuovo costo e **Salva costo**. La riga riceve l'etichetta "costo corretto" e i totali usano il nuovo costo. *Ripristina costo G7* riporta il costo originale.

> ⚠️ **Il costo corretto vale solo nell'app.** G7 aggiorna solo le quantità: per cambiare un costo in G7 va aggiornato lì. Nel file delle differenze trovate il foglio *Costi corretti* (codice, deposito, costo G7, costo corretto, chi, quando) da passare a chi aggiorna G7.

### A fine giornata (se il conteggio dura più giorni)

*Riepilogo e chiusura →* **Scarica copia di sicurezza** (responsabile) e, se volete, **Scarica differenze**. Poi chiudete la finestra. **Non chiudete l'inventario**: il giorno dopo riprendete con *Continua a contare*, da qualsiasi dispositivo.

### Chiusura e reimport in G7 (responsabile)

1. **Riepilogo e chiusura**: controllate i totali per deposito (valore G7, valore contato, differenza, articoli verificati, con il totale generale) e l'elenco delle differenze con la differenza in euro. **Scarica differenze** le salva in Excel (fogli *Differenze, Totali per deposito, Costi corretti, Segnalazioni*).
2. **Chiudi inventario…** → conferma. Da qui nessuno può più cambiare conteggi o costi, e l'app salva da sola una copia di sicurezza.
3. **Scarica file per G7** e reimportatelo in G7. Il file cambia **solo la colonna Esistenza** degli articoli con quantità diversa: colonne Costo e Valore, intestazioni, righe dei depositi e formule dei totali restano uguali.

> Prima della chiusura il pulsante dice *Scarica file per G7 (provvisorio)* e il file ha "PROVVISORIO" nel nome: **non reimportatelo in G7**. Serve solo a dare un'occhiata.

Gli articoli **non verificati** mantengono la giacenza di G7.

---

## Se qualcosa non va

| Cosa succede | Cosa fare |
|---|---|
| All'import compare "File non valido" o "Le colonne del file non sono quelle dell'export G7 atteso" | Il file non è l'export articoli di G7, ha colonne diverse o è stato modificato. L'app mostra le colonne trovate e quelle attese. Rifate l'export da G7 e importatelo senza aprirlo e salvarlo prima. |
| L'elenco è vuoto o manca un articolo | Controllate i **filtri**: all'apertura c'è *Da verificare*, quindi gli articoli già contati non si vedono. Scegliete *Tutti gli stati*, controllate deposito, tipo, *Solo giacenza ≠ 0*, *Negativi*, *Costo mancante* e svuotate la ricerca. |
| Ho premuto il pulsante sbagliato | **Modifica** sulla riga e scegliete di nuovo. |
| Il pulsante OK non si preme | La giacenza di G7 è negativa: scegliete *Non trovato* oppure *Diverso* con la quantità contata. |
| In alto c'è scritto "N conteggi in attesa di invio" | Non c'è rete (o è debole). Potete continuare a contare: partono da soli quando torna. Non chiudete la pagina. |
| La pagina è bianca o non si carica | Controllate la connessione e ricaricate. I conteggi già inviati sono salvati; quelli in attesa restano nel telefono e partono alla riapertura. |
| Non riesco a entrare | Controllate email e password (si cambia dall'icona in alto a destra). Se non funziona, scriveteci: la password la reimposta Flowline. |
| Non vedo l'inventario | L'inventario lo crea il responsabile: controllate di essere entrati con il vostro account e riprovate. Con la rete assente l'elenco non si apre. |
| Non vedo "Cambia costo", "Importa", "Chiudi inventario" | Sono funzioni del responsabile: l'operatore non le ha. |
| La chiusura dice "Ci sono conteggi non ancora inviati" | Aspettate che in alto compaia "Tutto salvato" e riprovate. |
| Compare un avviso "… aveva già contato questo articolo" | Qualcun altro lo aveva contato prima di voi. Vale il vostro conteggio: se è sbagliato, premete *Modifica* e correggete. |
| Il file per G7 ha "PROVVISORIO" nel nome | L'inventario non è ancora chiuso. Chiudetelo e scaricate di nuovo il file. |
| Vedo ancora la versione vecchia dell'app | Chiudete la scheda del browser e riapritela (o ricaricate la pagina). |
| G7 non accetta il file | Non riprovate con modifiche a mano: mandateci il file e il messaggio di errore. |

Per tutto il resto: **info@flowline.it** · [NUMERO DI RIFERIMENTO]

---

## Scheda rapida per chi conta

1. Entra con la tua email e password. **A · Inventario → Continua a contare.**
2. Guarda l'indicatore **"Tutto salvato"**. Se dice "in attesa di invio", non chiudere la pagina.
3. Scegli **deposito** e **tipo articolo** (tasto **Filtri** in basso). Lo stato è già *Da verificare*.
4. Per ogni articolo:
   - c'è quello che dice G7 → **OK**;
   - quantità diversa → **Diverso**, scrivi il numero, **Salva**;
   - non c'è → **Non trovato**;
   - giacenza negativa (riga rossa) → OK non si può: **Non trovato** o **Diverso** con la quantità contata.
5. **KG:** barre = metri, lastre = pezzi → *Diverso → Calcola i kg… →* controlla le misure → *Usa questo valore → Salva*.
6. Errore? **Modifica** sulla riga.
7. Sei lontano dall'inizio? Freccia **In su** in basso per tornare alla ricerca. Se esci, riaprendo torni dove eri.
8. Articolo che non c'è in G7 → **+ Articolo non in G7**.
9. Costo sbagliato o mancante? Segnalalo al responsabile: lo corregge lui.
10. Fine giornata → il responsabile scarica la copia di sicurezza. **Non chiudere l'inventario** finché non avete finito tutto.
