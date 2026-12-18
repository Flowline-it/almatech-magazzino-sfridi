-- =====================================================================
-- Modulo Inventario — tabelle e permessi (Supabase / PostgreSQL)
-- Versione del 18/12/2026: nuovo export G7 (10 colonne), costo e valore, costo correggibile.
--
-- Da eseguire nel SQL Editor DOPO 001_schema.sql (usa le sue funzioni utente_attivo() e is_responsabile()).
-- Questo file non è mai stato eseguito su un progetto vero: eseguilo UNA volta sola.
-- Subito dopo si esegue 004_storico_modifiche.sql.
--
-- Chi può fare cosa:
--  - responsabile: importa l'export di G7, chiude, elimina, scarica il file per G7, CORREGGE IL COSTO
--  - tutti gli utenti attivi: contano gli articoli e fanno segnalazioni, finché l'inventario è aperto
--  - a inventario chiuso nessuno può più cambiare conteggi, costi e segnalazioni
-- =====================================================================

-- 1. Sessioni d'inventario (una per ogni export G7 importato)
create table public.inventari (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null default '',
  nome_file       text not null,
  data            date not null default current_date,
  file_originale  text,                    -- percorso del file xlsx nel Storage (bucket "inventari")
  creato_il       timestamptz not null default now(),
  creato_da       uuid default auth.uid() references auth.users (id) on delete set null,
  creato_da_nome  text not null default '',
  stato           text not null default 'aperto' check (stato in ('aperto', 'chiuso')),
  chiuso_il       timestamptz,
  chiuso_da_nome  text,
  n_righe         integer not null default 0,
  riepilogo       jsonb
);

-- 2. Righe articolo: una per ogni riga articolo del file G7.
--    riga_excel = numero di riga nel foglio (serve a riscrivere la colonna Esistenza).
--    Chiave dell'articolo: codice + deposito (il codice conserva gli spazi come in G7).
--    costo_un_g7 = costo originale di G7 (mai modificato); costo_un = costo in uso nell'app:
--    all'inizio uguale a quello di G7, lo cambia solo il responsabile con cambia_costo().
create table public.inventario_righe (
  id                   bigint generated always as identity primary key,
  inventario_id        uuid not null references public.inventari (id) on delete cascade,
  riga_excel           integer not null,
  deposito             text not null default '',
  codice               text not null,
  descrizione          text not null default '',
  um                   text not null default '',
  esistenza_g7         numeric not null default 0,
  costo_un_g7          numeric,            -- null = costo mancante in G7
  costo_un             numeric,
  valore_g7            numeric,            -- come scritto da G7 (esistenza × costo)
  ubicazione           text not null default '',
  tipo_articolo        text not null default '',
  ultima_data_acq      date,
  ultimo_fornitore     text not null default '',
  quantita_contata     numeric check (quantita_contata is null or quantita_contata >= 0),
  stato                text not null default 'da_verificare' check (stato in ('da_verificare', 'ok', 'diverso', 'non_trovato')),
  contato_da           text not null default '',
  contato_il           timestamptz,
  costo_corretto_da    text not null default '',
  costo_corretto_il    timestamptz,
  versione             integer not null default 1,
  unique (inventario_id, riga_excel),
  unique (inventario_id, codice, deposito),
  -- una giacenza negativa non si può confermare con OK: si porta a 0 o alla quantità contata
  constraint negativo_non_ok check (not (stato = 'ok' and esistenza_g7 < 0))
);
create index inventario_righe_deposito on public.inventario_righe (inventario_id, deposito);

-- ogni modifica alza il numero di versione (servirà per avvisare in caso di conteggi contemporanei)
create or replace function public.alza_versione()
returns trigger language plpgsql as $$
begin
  new.versione := old.versione + 1;
  return new;
end $$;
create trigger inventario_righe_versione before update on public.inventario_righe
  for each row execute function public.alza_versione();

-- 3. Articoli trovati in magazzino ma non presenti in G7 (solo segnalazioni)
create table public.inventario_segnalazioni (
  id            uuid primary key default gen_random_uuid(),
  inventario_id uuid not null references public.inventari (id) on delete cascade,
  codice        text not null default '',
  descrizione   text not null,
  quantita      numeric,
  um            text not null default '',
  deposito      text not null default '',
  nota          text not null default '',
  segnalato_da  text not null default '',
  creato_il     timestamptz not null default now()
);

-- 4. Elenco con il numero di articoli contati
create view public.inventari_conteggio with (security_invoker = true) as
select i.*, (select count(*) from public.inventario_righe r where r.inventario_id = i.id and r.stato <> 'da_verificare')::integer as contate
from public.inventari i;

-- 5. Dopo la chiusura niente più modifiche
create or replace function public.inventario_aperto(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.inventari where id = p_id and stato = 'aperto');
$$;

-- 6. Correzione del costo: SOLO il responsabile, controllata nel database (non basta nascondere il campo).
--    p_costo = null ripristina il costo di G7.
create or replace function public.cambia_costo(p_inventario uuid, p_riga_excel integer, p_costo numeric)
returns public.inventario_righe
language plpgsql security definer set search_path = public as $$
declare
  r public.inventario_righe;
  v_nome text;
begin
  if not public.is_responsabile() then
    raise exception 'Solo il responsabile può cambiare il costo.' using errcode = '42501';
  end if;
  if not public.inventario_aperto(p_inventario) then
    raise exception 'Inventario chiuso: non si può più modificare.' using errcode = '42501';
  end if;
  if p_costo is not null and p_costo < 0 then
    raise exception 'Il costo non può essere negativo.';
  end if;
  select coalesce(nullif(nome, ''), email) into v_nome from public.profili where id = auth.uid();
  update public.inventario_righe set
    costo_un = case when p_costo is null then costo_un_g7 else p_costo end,
    costo_corretto_da = case when p_costo is null or p_costo is not distinct from costo_un_g7 then '' else coalesce(v_nome, '') end,
    costo_corretto_il = case when p_costo is null or p_costo is not distinct from costo_un_g7 then null else now() end
  where inventario_id = p_inventario and riga_excel = p_riga_excel
  returning * into r;
  if not found then raise exception 'Riga non trovata.'; end if;
  return r;
end $$;
revoke execute on function public.cambia_costo(uuid, integer, numeric) from public, anon;
grant execute on function public.cambia_costo(uuid, integer, numeric) to authenticated;

-- 7. Permessi (RLS)
alter table public.inventari               enable row level security;
alter table public.inventario_righe        enable row level security;
alter table public.inventario_segnalazioni enable row level security;

create policy inventari_lettura on public.inventari for select to authenticated using (public.utente_attivo());
create policy inventari_inserimento on public.inventari for insert to authenticated with check (public.is_responsabile());
create policy inventari_chiusura on public.inventari for update to authenticated
  using (public.is_responsabile() and stato = 'aperto') with check (public.is_responsabile());
create policy inventari_elimina on public.inventari for delete to authenticated using (public.is_responsabile());

create policy righe_lettura on public.inventario_righe for select to authenticated using (public.utente_attivo());
create policy righe_inserimento on public.inventario_righe for insert to authenticated with check (public.is_responsabile());
create policy righe_conteggio on public.inventario_righe for update to authenticated
  using (public.utente_attivo() and public.inventario_aperto(inventario_id))
  with check (public.utente_attivo() and public.inventario_aperto(inventario_id));
create policy righe_elimina on public.inventario_righe for delete to authenticated using (public.is_responsabile());

create policy segn_lettura on public.inventario_segnalazioni for select to authenticated using (public.utente_attivo());
create policy segn_inserimento on public.inventario_segnalazioni for insert to authenticated
  with check (public.utente_attivo() and public.inventario_aperto(inventario_id));

-- Con un UPDATE diretto si possono cambiare solo i campi del conteggio, mai la giacenza di G7 né il costo
-- (il costo cambia solo con cambia_costo(), riservata al responsabile).
revoke update on public.inventario_righe from authenticated;
grant update (stato, quantita_contata, contato_da, contato_il) on public.inventario_righe to authenticated;
revoke update on public.inventari from authenticated;
grant update (stato, chiuso_il, chiuso_da_nome, file_originale) on public.inventari to authenticated;

revoke all on public.inventari, public.inventario_righe, public.inventario_segnalazioni, public.inventari_conteggio from anon;
grant select, insert, delete on public.inventari to authenticated;
grant select, insert, delete on public.inventario_righe to authenticated;
grant select, insert on public.inventario_segnalazioni to authenticated;
grant select on public.inventari_conteggio to authenticated;

-- 8. File Excel originale di G7 e copie di sicurezza: archivio privato, solo responsabile
insert into storage.buckets (id, name, public) values ('inventari', 'inventari', false) on conflict (id) do nothing;
create policy inventari_file_lettura on storage.objects for select to authenticated
  using (bucket_id = 'inventari' and public.is_responsabile());
create policy inventari_file_scrittura on storage.objects for insert to authenticated
  with check (bucket_id = 'inventari' and public.is_responsabile());
create policy inventari_file_elimina on storage.objects for delete to authenticated
  using (bucket_id = 'inventari' and public.is_responsabile());
