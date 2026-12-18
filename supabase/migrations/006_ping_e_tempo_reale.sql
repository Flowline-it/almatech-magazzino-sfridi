-- =====================================================================
-- 006 — Tiene sveglio il progetto e attiva l'aggiornamento in tempo reale tra dispositivi.
-- Da eseguire nel SQL Editor DOPO 001–005, una volta sola (si può rilanciare senza danni).
-- =====================================================================

-- 1. ping(): una richiesta leggera che legge davvero dal database. Serve a tenere sveglio il progetto del piano gratuito
--    (la chiama l'app una volta al giorno e un controllo automatico su GitHub). Non restituisce dati degli utenti.
create or replace function public.ping()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from public.profili;
$$;
revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- 2. Tempo reale: i cambiamenti di conteggio, di costo e di chiusura arrivano subito agli altri dispositivi.
--    Ognuno riceve solo ciò che i suoi permessi (RLS) gli fanno vedere.
do $$
begin
  begin alter publication supabase_realtime add table public.inventario_righe; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.inventari;        exception when duplicate_object then null; end;
end $$;
