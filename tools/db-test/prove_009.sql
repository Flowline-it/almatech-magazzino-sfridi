-- Prove della migrazione 009 su un database di prova (NON su Supabase). Si lancia con tools/db-test/prove_009.sh
-- Ogni prova scrive "OK ..." oppure si ferma con un errore.
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

-- aiuto: la chiamata deve fallire con un messaggio che contiene il testo atteso
create or replace function pg_temp.deve_fallire(p_sql text, p_testo text) returns void language plpgsql as $$
declare v_fallita boolean := false; v_msg text;
begin
  begin execute p_sql; exception when others then v_fallita := true; v_msg := sqlerrm; end;
  if not v_fallita then raise exception 'DOVEVA FALLIRE ma è riuscita: %', p_sql; end if;
  if v_msg not ilike '%' || p_testo || '%' then raise exception 'Errore diverso dall''atteso. Atteso "%", ricevuto "%"', p_testo, v_msg; end if;
end $$;
create or replace function pg_temp.uguale(p_cosa text, p_ricevuto anyelement, p_atteso anyelement) returns void language plpgsql as $$
begin
  if p_ricevuto is distinct from p_atteso then raise exception 'FALLITA "%": ricevuto %, atteso %', p_cosa, p_ricevuto, p_atteso; end if;
  raise notice 'OK  %', p_cosa;
end $$;

-- dati di prova -------------------------------------------------------
insert into materiali (grado, famiglia, peso_specifico, prezzo_kg) values ('PP', 'PP', 0.91, 5), ('POM-C', 'POM', 1.41, 8), ('PA6', 'PA', 1.14, 9);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'resp@prova.it'), ('00000000-0000-0000-0000-0000000000a2', 'oper@prova.it'), ('00000000-0000-0000-0000-0000000000a3', 'nuovo@prova.it');
update profili set attivo = true, ruolo = 'responsabile', nome = 'Resp Prova' where email = 'resp@prova.it';
update profili set attivo = true, ruolo = 'operatore',    nome = 'Oper Prova' where email = 'oper@prova.it';
-- nuovo@prova.it resta NON attivo
insert into inventari (id, nome_file, nome) values ('11111111-1111-1111-1111-111111111111', 'prova.xlsx', 'prova'), ('22222222-2222-2222-2222-222222222222', 'chiuso.xlsx', 'chiuso');
update inventari set stato = 'chiuso', chiuso_il = now() where id = '22222222-2222-2222-2222-222222222222';
insert into inventario_righe (inventario_id, riga_excel, deposito, codice, descrizione, um, esistenza_g7, costo_un_g7, costo_un, valore_g7, tipo_articolo) values
 ('11111111-1111-1111-1111-111111111111',  3, '01', 'LAST1 ', 'LASTRA PP 10X1000X2000',          'PZ',  1, 40, 40, 40, 'SEMILAVORATO'),   -- prova 1
 ('11111111-1111-1111-1111-111111111111',  4, '01', 'LAST3',  'LASTRA POM-C 20X500X1000',        'PZ',  3, 30, 30, 90, 'SEMILAVORATO'),   -- prova 2
 ('11111111-1111-1111-1111-111111111111',  5, '01', 'LAST0',  'LASTRA PP 5X1000X1000',           'PZ',  1, 12, 12, 12, 'SEMILAVORATO'),   -- prova 3 (scarto)
 ('11111111-1111-1111-1111-111111111111',  6, '01', 'TOND1',  'BARRA TONDA PA6 DIAM.60 L.3000',  'PZ',  2, 90, 90, 180, 'SEMILAVORATO'),  -- prova 4
 ('11111111-1111-1111-1111-111111111111',  7, '01', 'NEG1',   'LASTRA PP 10X1000X2000',          'PZ', -2, 40, 40, -80, 'SEMILAVORATO'),  -- negativa
 ('11111111-1111-1111-1111-111111111111',  8, '01', 'SENZA',  'LASTRA PP 10X1000X2000',          'PZ',  1, null, null, null, 'SEMILAVORATO'), -- senza costo
 ('11111111-1111-1111-1111-111111111111',  9, '01', 'ILLEG',  'PEZZO STRANO XYZ',                'PZ',  1, 10, 10, 10, 'SEMILAVORATO'),   -- prova 5 (descrizione non leggibile)
 ('11111111-1111-1111-1111-111111111111', 10, '01', 'NORM1',  'VITE M8',                          'PZ',  5, 1, 1, 5, 'PRODOTTO FINITO'),  -- riga normale (conteggio)
 ('22222222-2222-2222-2222-222222222222',  3, '01', 'CHIUSA', 'LASTRA PP 10X1000X2000',          'PZ',  1, 40, 40, 40, 'SEMILAVORATO');
create or replace function pg_temp.riga(p_codice text) returns bigint language sql as $$ select id from inventario_righe where codice = p_codice order by id limit 1 $$;
grant execute on function pg_temp.riga(text) to public;
create temp table ids as select codice, id from inventario_righe;
grant select on ids to authenticated;
select pg_temp.uguale('colonne nuove: origine_tipo dei vecchi sfridi', (select count(*) from lotti where origine_tipo is null)::int, 0);

-- come operatore ----------------------------------------------------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);

-- PROVA 1: lastra PZ con esistenza 1 -> 0 interi + 1 sfrido
select crea_sfridi_da_inventario((select id from ids where codice = 'LAST1 '), 0,
  '[{"forma":"LASTRA","grado":"PP","descrizione":"LASTRA PP 10X500X1000","spessore":10,"larghezza":500,"lunghezza":1000,"pezzi":1,"ubicazione":"A1","misura_origine":{"larghezza":1000,"lunghezza":2000}}]'::jsonb,
  'aaaaaaaa-0000-0000-0000-000000000001');
reset role;
select pg_temp.uguale('P1 riga: contato 0',          (select quantita_contata from inventario_righe where codice = 'LAST1 '), 0::numeric);
select pg_temp.uguale('P1 riga: stato non_trovato',  (select stato from inventario_righe where codice = 'LAST1 '), 'non_trovato');
select pg_temp.uguale('P1 riga: motivo sfrido',      (select motivo_differenza from inventario_righe where codice = 'LAST1 '), 'sfrido');
select pg_temp.uguale('P1 riga: pezzi tagliati 1',   (select pezzi_tagliati from inventario_righe where codice = 'LAST1 '), 1::numeric);
select pg_temp.uguale('P1 riga: chi ha contato',     (select contato_da from inventario_righe where codice = 'LAST1 '), 'Oper Prova');
select pg_temp.uguale('P1 sfrido creato (1)',        (select count(*) from lotti where origine_codice = 'LAST1 ')::int, 1);
select pg_temp.uguale('P1 sfrido: tipo origine',     (select origine_tipo from lotti where origine_codice = 'LAST1 '), 'inventario');
select pg_temp.uguale('P1 sfrido: codice automatico',(select codice from lotti where origine_codice = 'LAST1 '), 'LA-PP-001');
select pg_temp.uguale('P1 sfrido: deposito origine', (select origine_deposito from lotti where origine_codice = 'LAST1 '), '01');
select pg_temp.uguale('P1 sfrido: collegato alla riga', (select origine_riga_id from lotti where origine_codice = 'LAST1 '), (select id from ids where codice = 'LAST1 '));
select pg_temp.uguale('P1 sfrido: chi', (select origine_creato_da from lotti where origine_codice = 'LAST1 '), 'Oper Prova');
-- quota: 40 € × (500×1000)/(1000×2000) = 10
select pg_temp.uguale('P1 quota costo G7 = 40 × area/area = 10', (select costo_quota_g7 from lotti where origine_codice = 'LAST1 '), 10::numeric);

-- PROVA 2: esistenza 3, 2 interi + 2 sfridi -> pezzi_tagliati = 1
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'LAST3'), 2,
  '[{"forma":"LASTRA","grado":"POM-C","descrizione":"POM-C 20X500X400","spessore":20,"larghezza":500,"lunghezza":400,"pezzi":1,"misura_origine":{"larghezza":500,"lunghezza":1000}},
    {"forma":"LASTRA","grado":"POM-C","descrizione":"POM-C 20X250X1000","spessore":20,"larghezza":250,"lunghezza":1000,"pezzi":1,"misura_origine":{"larghezza":500,"lunghezza":1000}}]'::jsonb);
reset role;
select pg_temp.uguale('P2 pezzi tagliati = 1',   (select pezzi_tagliati from inventario_righe where codice = 'LAST3'), 1::numeric);
select pg_temp.uguale('P2 contato = interi (2)', (select quantita_contata from inventario_righe where codice = 'LAST3'), 2::numeric);
select pg_temp.uguale('P2 stato diverso',        (select stato from inventario_righe where codice = 'LAST3'), 'diverso');
select pg_temp.uguale('P2 due sfridi',           (select count(*) from lotti where origine_codice = 'LAST3')::int, 2);
select pg_temp.uguale('P2 quote 30×0,4 e 30×0,5', (select array_agg(costo_quota_g7 order by codice) from lotti where origine_codice = 'LAST3'), array[12, 15]::numeric[]);
select pg_temp.uguale('P2 codici progressivi',   (select array_agg(codice order by codice) from lotti where origine_codice = 'LAST3'), array['LA-POM-001', 'LA-POM-002']);
-- nota: per l'export (colonna D) conta quantita_contata = 2 con g7 = 3: la riga "cambia" (diverso, q <> g7)

-- PROVA 3: 0 sfridi (scarto)
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'LAST0'), 0, '[]'::jsonb);
reset role;
select pg_temp.uguale('P3 riga a 0',          (select quantita_contata from inventario_righe where codice = 'LAST0'), 0::numeric);
select pg_temp.uguale('P3 motivo sfrido',     (select motivo_differenza from inventario_righe where codice = 'LAST0'), 'sfrido');
select pg_temp.uguale('P3 nessuno sfrido',    (select count(*) from lotti where origine_codice = 'LAST0')::int, 0);

-- PROVA 4: tondo, diametro fisso, quota proporzionale alla lunghezza (90 € × 750/3000 = 22,5)
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'TOND1'), 1,
  '[{"forma":"TONDO","grado":"PA6","descrizione":"BARRA TONDA PA6 DIAM.60","diam_est":60,"lunghezza":750,"pezzi":1,"misura_origine":{"lunghezza":3000}}]'::jsonb);
reset role;
select pg_temp.uguale('P4 tondo: quota 22,5', (select costo_quota_g7 from lotti where origine_codice = 'TOND1'), 22.5::numeric);
select pg_temp.uguale('P4 tondo: diametro resta 60', (select diam_est from lotti where origine_codice = 'TOND1'), 60::numeric);
select pg_temp.uguale('P4 tondo: forma', (select forma from lotti where origine_codice = 'TOND1'), 'TONDO');
select pg_temp.uguale('P4 tondo: tagliati 1 su 2', (select pezzi_tagliati from inventario_righe where codice = 'TOND1'), 1::numeric);

-- PROVA 5: descrizione non leggibile -> nessuna misura d'origine: si salva con le misure scritte a mano, quota vuota
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'ILLEG'), 0,
  '[{"forma":"LASTRA","grado":"PP","descrizione":"PEZZO STRANO","spessore":8,"larghezza":200,"lunghezza":300,"pezzi":1}]'::jsonb);
reset role;
select pg_temp.uguale('P5 quota vuota senza misure d''origine', (select costo_quota_g7 from lotti where origine_codice = 'ILLEG'), null::numeric);
select pg_temp.uguale('P5 sfrido salvato', (select count(*) from lotti where origine_codice = 'ILLEG')::int, 1);

-- senza costo: quota vuota; sfrido più grande dell'articolo: quota vuota
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'SENZA'), 0,
  '[{"forma":"LASTRA","grado":"PP","descrizione":"X","spessore":10,"larghezza":500,"lunghezza":1000,"misura_origine":{"larghezza":1000,"lunghezza":2000}}]'::jsonb);
reset role;
select pg_temp.uguale('articolo senza costo: quota vuota', (select costo_quota_g7 from lotti where origine_codice = 'SENZA'), null::numeric);

-- esistenza negativa: 0 interi + sfrido, tagliati 0
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'NEG1'), 0,
  '[{"forma":"LASTRA","grado":"PP","descrizione":"X","spessore":10,"larghezza":500,"lunghezza":1000,"misura_origine":{"larghezza":1000,"lunghezza":2000}}]'::jsonb);
reset role;
select pg_temp.uguale('negativa: contato 0', (select quantita_contata from inventario_righe where codice = 'NEG1'), 0::numeric);
select pg_temp.uguale('negativa: stato non_trovato', (select stato from inventario_righe where codice = 'NEG1'), 'non_trovato');
select pg_temp.uguale('negativa: pezzi tagliati 0 (solo la parte positiva conta)', (select pezzi_tagliati from inventario_righe where codice = 'NEG1'), 0::numeric);

-- IDEMPOTENZA (prova 7): la stessa operazione ripetuta non crea doppioni
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'LAST1 '), 0, '[{"forma":"LASTRA","grado":"PP","spessore":1,"larghezza":1,"lunghezza":1}]'::jsonb, 'aaaaaaaa-0000-0000-0000-000000000001');
reset role;
select pg_temp.uguale('P7 stessa operazione ripetuta: ancora 1 sfrido, non cambiato', (select count(*) from lotti where origine_codice = 'LAST1 ' and larghezza = 500)::int, 1);
select pg_temp.uguale('P7 stessa operazione ripetuta: nessun sfrido in più', (select count(*) from lotti where origine_codice = 'LAST1 ')::int, 1);

-- MODIFICA: sostituisce gli sfridi (codici nuovi, nessun doppione)
set role authenticated;
select crea_sfridi_da_inventario((select id from ids where codice = 'LAST3'), 1,
  '[{"forma":"LASTRA","grado":"POM-C","descrizione":"POM-C 20X500X300","spessore":20,"larghezza":500,"lunghezza":300,"misura_origine":{"larghezza":500,"lunghezza":1000}}]'::jsonb);
reset role;
select pg_temp.uguale('Modifica: sfridi sostituiti (1 e non 3)', (select count(*) from lotti where origine_codice = 'LAST3')::int, 1);
select pg_temp.uguale('Modifica: tagliati ora 2', (select pezzi_tagliati from inventario_righe where codice = 'LAST3'), 2::numeric);
select pg_temp.uguale('Modifica: contato ora 1', (select quantita_contata from inventario_righe where codice = 'LAST3'), 1::numeric);

-- PERMESSI E ERRORI ---------------------------------------------------
-- utente non attivo
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 0, '[{"forma":"LASTRA","grado":"PP","spessore":1,"larghezza":1,"lunghezza":1}]'::jsonb)$$, 'non è attivo');
select pg_temp.deve_fallire($$select annulla_sfridi_da_inventario((select id from ids where codice = 'LAST1 '))$$, 'non è attivo');
-- nessun login (anon)
reset role; set role anon;
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario(1, 0, '[]'::jsonb)$$, 'permission denied');
select pg_temp.deve_fallire($$select annulla_sfridi_da_inventario(1)$$, 'permission denied');
reset role;
-- operatore: nessuna scrittura diretta dei campi nuovi, né delle tabelle
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.deve_fallire($$update inventario_righe set motivo_differenza = null where codice = 'LAST1 '$$, 'permission denied');
select pg_temp.deve_fallire($$update inventario_righe set pezzi_tagliati = 9 where codice = 'LAST1 '$$, 'permission denied');
select pg_temp.deve_fallire($$insert into lotti (codice, forma, grado, descrizione, larghezza, spessore, lunghezza) values ('X', 'LASTRA', 'PP', 'x', 1, 1, 1)$$, 'permission denied');
select pg_temp.deve_fallire($$delete from lotti where origine_codice = 'LAST1 '$$, 'permission denied');
-- conteggio "a mano" su una riga trasformata: bloccato dal database
select pg_temp.deve_fallire($$update inventario_righe set stato = 'ok', quantita_contata = 1 where codice = 'LAST1 '$$, 'trasformata in sfrido');
-- ma una riga normale si conta come sempre
update inventario_righe set stato = 'diverso', quantita_contata = 4, contato_da = 'Oper Prova' where codice = 'NORM1';
reset role;
select pg_temp.uguale('conteggio normale ancora possibile', (select quantita_contata from inventario_righe where codice = 'NORM1'), 4::numeric);

-- errori di validazione
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 6, '[]'::jsonb)$$, 'non possono essere più dell''esistenza');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), -1, '[]'::jsonb)$$, '0 o più');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 5, '[{"forma":"LASTRA","grado":"PP","spessore":1,"larghezza":1,"lunghezza":1}]'::jsonb)$$, 'almeno un pezzo deve essere stato tagliato');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 5, '[]'::jsonb)$$, 'niente da registrare');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 0, '[{"forma":"LASTRA","grado":"PP","spessore":10,"larghezza":0,"lunghezza":500}]'::jsonb)$$, 'Misure non valide');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 0, '[{"forma":"TUBO","grado":"PP","diam_est":30,"diam_int":40,"lunghezza":500}]'::jsonb)$$, 'Misure non valide');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 0, '[{"forma":"LASTRA","grado":"NONESISTE","spessore":1,"larghezza":1,"lunghezza":1}]'::jsonb)$$, 'non trovato');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 0, '[{"forma":"LASTRA","grado":"PP","spessore":1,"larghezza":1,"lunghezza":1,"pezzi":0}]'::jsonb)$$, 'quantità');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'NORM1'), 0, '[{"forma":"CUBO","grado":"PP"}]'::jsonb)$$, 'Forma non valida');
-- inventario chiuso: sola lettura
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'CHIUSA'), 0, '[{"forma":"LASTRA","grado":"PP","spessore":1,"larghezza":1,"lunghezza":1}]'::jsonb)$$, 'chiuso');
select pg_temp.deve_fallire($$select annulla_sfridi_da_inventario((select id from ids where codice = 'CHIUSA'))$$, 'chiuso');
reset role;
select pg_temp.uguale('errori: niente è stato creato per sbaglio', (select count(*) from lotti where origine_riga_id = (select id from ids where codice = 'NORM1'))::int, 0);

-- ANNULLA (prova 6) ---------------------------------------------------
-- 6a: annullo la riga LAST1 (sfrido mai toccato)
set role authenticated;
select annulla_sfridi_da_inventario((select id from ids where codice = 'LAST1 '));
reset role;
select pg_temp.uguale('P6 riga di nuovo da verificare', (select stato from inventario_righe where codice = 'LAST1 '), 'da_verificare');
select pg_temp.uguale('P6 contato vuoto',               (select quantita_contata from inventario_righe where codice = 'LAST1 '), null::numeric);
select pg_temp.uguale('P6 motivo vuoto',                (select motivo_differenza from inventario_righe where codice = 'LAST1 '), null::text);
select pg_temp.uguale('P6 tagliati vuoto',              (select pezzi_tagliati from inventario_righe where codice = 'LAST1 '), null::numeric);
select pg_temp.uguale('P6 sfridi eliminati',            (select count(*) from lotti where origine_codice = 'LAST1 ')::int, 0);
-- annullare due volte non fa danni
set role authenticated;
select pg_temp.uguale('P6 annullo di nuovo: nessun errore', (select (annulla_sfridi_da_inventario((select id from ids where codice = 'LAST1 ')) ->> 'gia_annullata')::boolean), true);
reset role;
-- e dopo l'annullo si può contare normalmente
set role authenticated;
update inventario_righe set stato = 'ok', quantita_contata = 1, contato_da = 'Oper Prova' where codice = 'LAST1 ';
reset role;
select pg_temp.uguale('dopo l''annullo il conteggio normale funziona', (select stato from inventario_righe where codice = 'LAST1 '), 'ok');

-- 6b: uno sfrido di TOND1 viene prelevato nel modulo sfridi -> annulla e modifica rifiutati
set role authenticated;
select preleva((select codice from lotti where origine_codice = 'TOND1'), 1, 'COMM-1', 'Oper Prova', '', null);
select pg_temp.deve_fallire($$select annulla_sfridi_da_inventario((select id from ids where codice = 'TOND1'))$$, 'già prelevato o modificato');
select pg_temp.deve_fallire($$select crea_sfridi_da_inventario((select id from ids where codice = 'TOND1'), 0, '[]'::jsonb)$$, 'già prelevato o modificato');
reset role;
select pg_temp.uguale('P6 rifiutato: lo sfrido prelevato c''è ancora', (select count(*) from lotti where origine_codice = 'TOND1')::int, 1);
select pg_temp.uguale('P6 rifiutato: la riga non è cambiata', (select motivo_differenza from inventario_righe where codice = 'TOND1'), 'sfrido');

-- 6c: uno sfrido di LAST3 viene modificato dal responsabile (verificato) -> annulla rifiutato
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
update lotti set verificato = true where origine_codice = 'LAST3';
select pg_temp.deve_fallire($$select annulla_sfridi_da_inventario((select id from ids where codice = 'LAST3'))$$, 'già prelevato o modificato');
reset role;

-- STORICO (prova 9) ---------------------------------------------------
select pg_temp.uguale('P9 storico: creazione sfrido registrata', (select count(*) > 0 from storico_modifiche where tabella = 'lotti' and azione = 'inserimento' and dati_dopo ->> 'origine_tipo' = 'inventario'), true);
select pg_temp.uguale('P9 storico: modifica della riga registrata (chi)', (select utente_nome from storico_modifiche where tabella = 'inventario_righe' and codice = 'LAST1 ' and dati_dopo ->> 'motivo_differenza' = 'sfrido' order by id limit 1), 'Oper Prova');
select pg_temp.uguale('P9 storico: annullamento della riga registrato', (select count(*) from storico_modifiche where tabella = 'inventario_righe' and codice = 'LAST1 ' and dati_prima ->> 'motivo_differenza' = 'sfrido' and dati_dopo ->> 'motivo_differenza' is null)::int, 1);
select pg_temp.uguale('P9 storico: eliminazione dello sfrido registrata', (select count(*) from storico_modifiche where tabella = 'lotti' and azione = 'eliminazione' and dati_prima ->> 'origine_codice' = 'LAST1 ')::int, 1);

-- origine_tipo dei lotti creati dalle funzioni di prima (preleva con avanzo e carica)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select carica('{"forma":"TONDO","grado":"PA6","descrizione":"X","diam_est":30,"lunghezza":500,"pezzi":2}'::jsonb);
select preleva('TO-PA-002', 1, 'C', 'O', '', '{"lunghezza":100}'::jsonb);
reset role;
select pg_temp.uguale('carica a mano -> manuale', (select origine_tipo from lotti where origine = 'caricato a mano'), 'manuale');
select pg_temp.uguale('avanzo -> avanzo',         (select count(*) from lotti where origine_tipo = 'avanzo')::int, 1);
\echo TUTTE LE PROVE DEL DATABASE SONO ANDATE BENE
