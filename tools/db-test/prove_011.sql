-- Prove della 011 su un database di prova (NON su Supabase): tools/db-test/prove_011.sh
\set ON_ERROR_STOP on
\pset tuples_only on
insert into materiali (grado, famiglia, peso_specifico, prezzo_kg) values ('PP', 'PP', 0.91, 5) on conflict do nothing;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'resp@prova.it'), ('00000000-0000-0000-0000-0000000000a2', 'oper@prova.it');
update profili set attivo = true, ruolo = 'responsabile' where email = 'resp@prova.it';
update profili set attivo = true where email = 'oper@prova.it';
insert into inventari (id, nome_file, nome) values ('11111111-1111-1111-1111-111111111111', 'p.xlsx', 'p');
insert into inventario_righe (inventario_id, riga_excel, deposito, codice, descrizione, um, esistenza_g7, tipo_articolo)
 values ('11111111-1111-1111-1111-111111111111', 3, '01', 'A', 'LASTRA PP 10X1000X2000', 'PZ', 1, 'SEMILAVORATO');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select carica('{"forma":"TONDO","grado":"PP","diam_est":20,"lunghezza":100,"pezzi":2}');
select crea_sfridi_da_inventario((select id from inventario_righe limit 1), 0, '[{"forma":"LASTRA","grado":"PP","spessore":10,"larghezza":100,"lunghezza":100}]');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $$ begin
  perform importa_sfridi('[{"forma":"TONDO","grado":"PP","diam_est":30,"lunghezza":500,"pezzi":1}]', true);
  raise exception 'DOVEVA FALLIRE';
exception when insufficient_privilege then raise notice 'OK operatore rifiutato'; end $$;
select 'operatore vede copie: ' || count(*) from sfridi_import;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  perform importa_sfridi('[{"forma":"TONDO","grado":"PP","diam_est":30,"lunghezza":500,"pezzi":1},{"forma":"TONDO","grado":"PP","lunghezza":1,"pezzi":1}]', true);
  raise exception 'DOVEVA FALLIRE';
exception when others then if sqlerrm not like 'Riga non valida%' then raise; end if; raise notice 'OK riga sbagliata: tutto annullato'; end $$;
select 'prima: ' || count(*) from lotti;
select importa_sfridi('[{"forma":"TONDO","grado":"PP","diam_est":30,"lunghezza":500,"pezzi":1,"segnalazioni":["x"],"file":"a.xlsx","riga":3}]', true, '22222222-2222-2222-2222-222222222222');
select importa_sfridi('[{"forma":"TONDO","grado":"PP","diam_est":30,"lunghezza":500,"pezzi":1}]', true, '22222222-2222-2222-2222-222222222222');
select codice, pezzi, origine, segnalazioni from lotti;
select 'movimenti: ' || count(*) from movimenti;
select 'copia: ' || jsonb_array_length(lotti_prima) || ' lotti, ' || jsonb_array_length(movimenti_prima) || ' movimenti' from sfridi_import;
select 'righe inventario intatte: ' || count(*) || ' ' || max(stato) from inventario_righe;
select importa_sfridi('[{"forma":"TUBO","grado":"PP","diam_est":30,"diam_int":10,"lunghezza":500,"pezzi":1}]');
select 'dopo aggiunta: ' || count(*) from lotti;
-- 012: tieni quelli dell'inventario e i loro avanzi
reset role;
update inventario_righe set motivo_differenza = null;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select crea_sfridi_da_inventario((select id from inventario_righe limit 1), 0, '[{"forma":"TONDO","grado":"PP","diam_est":40,"lunghezza":900}]');
select preleva((select codice from lotti where origine_tipo = 'inventario'), 1, p_avanzo => '{"lunghezza":400}');
select importa_sfridi('[{"forma":"TONDO","grado":"PP","diam_est":30,"lunghezza":500,"pezzi":1}]', true, null, true);
select 'tenuti: ' || origine_tipo || ' ' || lunghezza || ' x' || pezzi from lotti order by creato_il, codice;
select 'movimenti rimasti: ' || count(*) from movimenti;
reset role;
set role anon;
do $$ begin perform importa_sfridi('[]'); raise exception 'DOVEVA FALLIRE'; exception when insufficient_privilege then raise notice 'OK anonimo rifiutato'; end $$;
