-- =====================================================================
-- Storico modifiche — SOLO LA BASE nel database (nessuna schermata visibile nell'app, per ora).
--
-- Da eseguire nel SQL Editor DOPO 001_schema.sql e 003_inventario.sql, una volta sola.
--
-- Cosa fa:
--  - la tabella storico_modifiche viene riempita DA TRIGGER nel database (non dal codice della pagina),
--    quindi non si può dimenticare né aggirare dall'app. Registra i conteggi e le correzioni del costo
--    dell'inventario e le modifiche a lotti e materiali del magazzino sfridi;
--  - nessun utente può modificare o cancellare lo storico; lo legge solo il responsabile;
--  - due funzioni, solo per il responsabile, tornano indietro:
--      ripristina_modifica(id)            rimette il valore precedente di una modifica
--      ripristina_da(utente, da_quando)   annulla le modifiche di una persona da una certa ora in poi
--
-- Cosa si può ripristinare (una scelta prudente, da rivedere col cliente):
--  - inventario_righe: conteggio (stato, quantità, chi, quando) e costo corretto;
--  - lotti: descrizione, ubicazione, verificato, segnalazioni (NON i pezzi: quelli cambiano solo con
--    prelievo, carico e rettifica, che hanno già i loro movimenti);
--  - materiali: peso specifico, prezzo €/kg, prezzo di esempio, note.
--  Inserimenti ed eliminazioni si registrano ma non si ripristinano con queste funzioni.
--  I 11.574 inserimenti dell'import di un inventario NON vengono registrati riga per riga (appesantirebbero
--  il database senza utilità): l'import è già tracciato dalla riga in "inventari".
-- =====================================================================

create table public.storico_modifiche (
  id          bigint generated always as identity primary key,
  quando      timestamptz not null default now(),
  utente_id   uuid,
  utente_nome text not null default '',
  tabella     text not null,
  id_riga     text not null,
  codice      text,
  deposito    text,
  azione      text not null check (azione in ('inserimento', 'modifica', 'eliminazione', 'ripristino')),
  dati_prima  jsonb,
  dati_dopo   jsonb
);
create index storico_quando_idx   on public.storico_modifiche (quando desc);
create index storico_utente_idx   on public.storico_modifiche (utente_id, quando);
create index storico_riga_idx     on public.storico_modifiche (tabella, id_riga, quando);

-- Permessi: lettura solo al responsabile; nessuno può scrivere (scrive solo il trigger, che gira come proprietario).
alter table public.storico_modifiche enable row level security;
create policy storico_lettura on public.storico_modifiche for select to authenticated using (public.is_responsabile());
revoke all on public.storico_modifiche from anon, authenticated;
grant select on public.storico_modifiche to authenticated;

-- ---------------------------------------------------------------------
-- Trigger generico
-- ---------------------------------------------------------------------
create or replace function public.registra_storico()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old   jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new   jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_riga  jsonb := coalesce(v_new, v_old);
  v_id    text;
  v_cod   text;
  v_dep   text;
  v_nome  text;
  v_azione text;
begin
  if tg_table_name = 'inventario_righe' then
    -- l'import di migliaia di righe non si registra riga per riga
    if tg_op = 'INSERT' then return new; end if;
    v_id := v_riga ->> 'id'; v_cod := v_riga ->> 'codice'; v_dep := v_riga ->> 'deposito';
  elsif tg_table_name = 'lotti' then
    v_id := v_riga ->> 'codice'; v_cod := v_id;
  elsif tg_table_name = 'materiali' then
    v_id := v_riga ->> 'grado'; v_cod := v_id;
  else
    v_id := coalesce(v_riga ->> 'id', ''); v_cod := v_riga ->> 'codice';
  end if;

  if tg_op = 'UPDATE' then
    -- contano solo i cambi veri (non il solo numero di versione o la data di aggiornamento)
    if (v_old - 'versione' - 'aggiornato_il') = (v_new - 'versione' - 'aggiornato_il') then return new; end if;
    v_azione := case when current_setting('app.ripristino', true) = '1' then 'ripristino' else 'modifica' end;
  elsif tg_op = 'INSERT' then v_azione := 'inserimento';
  else v_azione := 'eliminazione';
  end if;

  select coalesce(nullif(nome, ''), email) into v_nome from public.profili where id = auth.uid();

  insert into public.storico_modifiche (utente_id, utente_nome, tabella, id_riga, codice, deposito, azione, dati_prima, dati_dopo)
  values (auth.uid(), coalesce(v_nome, case when auth.uid() is null then 'SQL Editor' else '' end), tg_table_name, v_id, v_cod, v_dep, v_azione, v_old, v_new);
  return coalesce(new, old);
end $$;

create trigger storico_inventario_righe after update or delete on public.inventario_righe
  for each row execute function public.registra_storico();
create trigger storico_lotti after insert or update or delete on public.lotti
  for each row execute function public.registra_storico();
create trigger storico_materiali after insert or update or delete on public.materiali
  for each row execute function public.registra_storico();

-- ---------------------------------------------------------------------
-- Ripristino di una modifica (atomico: o riesce tutto o non cambia niente)
-- ---------------------------------------------------------------------
create or replace function public.ripristina_modifica(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s       public.storico_modifiche;
  v_cols  text[];
  v_set   text;
  v_chiave text;
  v_n     integer;
begin
  if not public.is_responsabile() then
    raise exception 'Solo il responsabile può ripristinare.' using errcode = '42501';
  end if;
  select * into s from public.storico_modifiche where id = p_id;
  if not found then raise exception 'Modifica % non trovata nello storico.', p_id; end if;
  if s.azione not in ('modifica', 'ripristino') then
    raise exception 'Si ripristinano solo le modifiche, non gli inserimenti o le eliminazioni.';
  end if;

  if s.tabella = 'inventario_righe' then
    v_cols := array['stato', 'quantita_contata', 'contato_da', 'contato_il', 'costo_un', 'costo_corretto_da', 'costo_corretto_il'];
    v_chiave := 'id';
    if not public.inventario_aperto((s.dati_prima ->> 'inventario_id')::uuid) then
      raise exception 'Inventario chiuso: non si può più modificare.';
    end if;
  elsif s.tabella = 'lotti' then
    v_cols := array['descrizione', 'ubicazione', 'verificato', 'segnalazioni']; v_chiave := 'codice';
  elsif s.tabella = 'materiali' then
    v_cols := array['peso_specifico', 'prezzo_kg', 'prezzo_esempio', 'note']; v_chiave := 'grado';
  else
    raise exception 'Tabella % non ripristinabile.', s.tabella;
  end if;

  -- si rimettono a posto SOLO i campi che quella modifica aveva cambiato (e che si possono ripristinare),
  -- così non si cancella un conteggio o un costo fatti dopo
  select string_agg(format('%1$I = (jsonb_populate_record(null::public.%2$I, $1)).%1$I', c, s.tabella), ', ')
    into v_set from unnest(v_cols) c
    where s.dati_prima ? c and (s.dati_prima -> c) is distinct from (s.dati_dopo -> c);
  if v_set is null then raise exception 'Niente da ripristinare in questa modifica.'; end if;

  perform set_config('app.ripristino', '1', true);   -- il trigger la registra come "ripristino"
  execute format('update public.%I set %s where %I::text = $2', s.tabella, v_set, v_chiave) using s.dati_prima, s.id_riga;
  get diagnostics v_n = row_count;
  perform set_config('app.ripristino', '', true);
  if v_n = 0 then raise exception 'La riga non esiste più.'; end if;
  return jsonb_build_object('ripristinata', p_id, 'tabella', s.tabella, 'riga', s.id_riga);
end $$;

-- ---------------------------------------------------------------------
-- Annulla le modifiche di una persona da una certa ora in poi.
-- Si parte dall'ultima e si torna indietro. Se su una riga ha poi lavorato un'ALTRA persona,
-- quella riga si salta (si segnala nel risultato) per non cancellare il lavoro degli altri.
-- ---------------------------------------------------------------------
create or replace function public.ripristina_da(p_utente uuid, p_da timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s        public.storico_modifiche;
  v_fatte  integer := 0;
  v_saltate jsonb := '[]'::jsonb;
begin
  if not public.is_responsabile() then
    raise exception 'Solo il responsabile può ripristinare.' using errcode = '42501';
  end if;
  for s in
    select * from public.storico_modifiche
    where utente_id = p_utente and quando >= p_da and azione = 'modifica'
      and tabella in ('inventario_righe', 'lotti', 'materiali')
    order by quando desc, id desc
  loop
    if exists (select 1 from public.storico_modifiche x
               where x.tabella = s.tabella and x.id_riga = s.id_riga and x.id > s.id and x.azione = 'modifica'
                 and x.utente_id is distinct from p_utente) then
      v_saltate := v_saltate || jsonb_build_object('id', s.id, 'tabella', s.tabella, 'codice', s.codice, 'motivo', 'modificata poi da un altro utente');
      continue;
    end if;
    begin
      perform public.ripristina_modifica(s.id);
      v_fatte := v_fatte + 1;
    exception when others then
      v_saltate := v_saltate || jsonb_build_object('id', s.id, 'tabella', s.tabella, 'codice', s.codice, 'motivo', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('ripristinate', v_fatte, 'saltate', v_saltate);
end $$;

revoke execute on function public.ripristina_modifica(bigint) from public, anon;
revoke execute on function public.ripristina_da(uuid, timestamptz) from public, anon;
grant execute on function public.ripristina_modifica(bigint) to authenticated;
grant execute on function public.ripristina_da(uuid, timestamptz) to authenticated;
-- (chi non è responsabile può chiamarle ma riceve un errore: il controllo è dentro la funzione)
