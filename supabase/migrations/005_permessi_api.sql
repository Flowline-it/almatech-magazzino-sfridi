-- =====================================================================
-- Permessi di accesso alle tabelle del magazzino sfridi per gli utenti che hanno fatto login.
--
-- Perché serve: i progetti Supabase nuovi NON danno più da soli l'accesso alle tabelle create
-- a mano. Senza questi permessi, dopo il login l'app non riesce nemmeno a leggere il profilo
-- ("permission denied for table profili"). Le regole per ruolo (RLS) restano quelle di 001_schema.sql:
-- qui si concede solo il passaggio, e ogni riga resta protetta dalle sue regole.
--
-- Da eseguire nel SQL Editor DOPO 001, 003 e 004, una volta sola (rieseguirlo non fa danni).
-- =====================================================================
grant usage on schema public to authenticated;

grant select on public.profili, public.materiali, public.lotti, public.movimenti, public.v_magazzino to authenticated;
grant insert on public.materiali to authenticated;
-- le colonne modificabili restano quelle decise in 001 (i pezzi cambiano solo con prelievo, carico e rettifica)
grant update (nome, ruolo, attivo) on public.profili to authenticated;
grant update on public.materiali to authenticated;
grant update (descrizione, ubicazione, verificato, segnalazioni) on public.lotti to authenticated;
