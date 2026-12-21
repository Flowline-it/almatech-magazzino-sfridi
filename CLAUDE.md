# Almatech – Magazzino sfridi e inventario

Web app di Flowline per **Almatech Srl** (Busto Arsizio, meccanica di precisione CNC). Referente cliente: Marco Riotti.

## Chi lavora qui
Il team Flowline non ha un background tecnico. Spiega sempre in italiano semplice cosa hai cambiato e come provarlo. Prima di fare modifiche grosse proponi un piano breve. Niente gergo se non serve.

## Regole fisse
- Almatech usa il gestionale **G7 Suite** e lo tiene. **Non ci integriamo con G7**: i dati passano solo tramite file Excel esportati da G7 e reimportati in G7.
- I file da reimportare in G7 devono avere **la stessa struttura del file esportato** (stesse colonne, stesso ordine, stesse righe di intestazione), altrimenti G7 non li accetta.
- **Dati su Supabase**: l'app è la versione ufficiale e usa un progetto Supabase (indirizzo e chiave *publishable* in `config.js`: la chiave publishable è fatta per stare nella pagina; la `service_role` no, mai). Le modifiche allo schema vanno in un nuovo file `supabase/migrations/00N_….sql`, che il team esegue a mano nel SQL Editor (non abbiamo accesso diretto al database da qui).
- Non mettere mai chiavi, password o dati reali del cliente nel repository. I file Excel veri del cliente vanno in `dati-locali/`, che è escluso da git.
- Chi tocca il database deve provare anche i permessi per ruolo: l'operatore non deve poter fare le cose del responsabile, nemmeno chiamando direttamente il database.
- Tieni aggiornati il `README.md` e le guide `docs/GUIDA-OPERATORE.md` / `docs/GUIDA-RESPONSABILE.md` quando cambia qualcosa per l'utente.

## Moduli
1. **Magazzino sfridi** (fatto): ricerca dello sfrido, prelievo intero o con avanzo, carico, rettifica, listino €/kg, export Excel.
2. **Inventario** (fatto, in uso dal 22/12/2026): vedi `docs/SPEC-INVENTARIO.md` e `docs/BRIEF-INVENTARIO-SUPABASE.md`.

## Come lavoriamo
- **Regola del cliente (21/12/2026): ogni modifica deve essere subito visibile nell'app.** Dopo ogni richiesta si salva e si pubblica in `main` (branch, pull request e unione compresi) senza chiedere conferma, a meno che il team dica esplicitamente "prima facciamo le prove". Il team non guarda le prove: verifica direttamente sull'app.
- Di solito: un branch per ogni funzione, poi una pull request verso `main`, unita subito.
- Prima di dire "fatto", prova il percorso completo nel browser, anche su schermo da telefono.
- Fuori dal repository (preventivi, call, decisioni col cliente) si lavora nel progetto Claude "ALMATECH SRL".
- Quando cambi un file `.js` o `.css`, aggiorna il numero di versione `?v=…` negli indirizzi in `index.html`: altrimenti il browser può mescolare file vecchi e nuovi e una scheda si apre vuota.
