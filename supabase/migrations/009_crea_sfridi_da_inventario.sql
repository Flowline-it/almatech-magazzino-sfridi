-- =====================================================================
-- 009 · "Crea sfrido" dall'inventario (semilavorati tagliati)
--
-- Il problema: in G7 una lastra (es. PP 10x1000x2000, UM PZ) risulta intera, ma in realtà è stata
-- tagliata e ne resta uno sfrido più piccolo. Regola: un pezzo intero sta in G7, un pezzo tagliato
-- sta nel magazzino sfridi.
--
-- Cosa aggiunge:
--   1. Nella tabella degli sfridi (lotti) i campi di ORIGINE: da dove arriva lo sfrido e quanto "valeva" in G7.
--   2. Nelle righe dell'inventario (inventario_righe) il motivo della differenza e i pezzi tagliati.
--   3. Due funzioni atomiche (o riesce tutto o non cambia niente):
--        crea_sfridi_da_inventario(riga, pezzi_interi, sfridi, op)   crea (o sostituisce) gli sfridi di una riga
--        annulla_sfridi_da_inventario(riga, op)                       li elimina e rimette la riga "da verificare"
--      Le possono usare operatori e responsabili attivi, solo a inventario aperto. Le modifiche passano dai
--      trigger già previsti (004) e finiscono in storico_modifiche.
--   4. Una protezione: una riga trasformata in sfrido non si ricontra "a mano" per aggirare le funzioni.
--
-- Da eseguire nel SQL Editor DOPO 001…008, una volta sola (si può rilanciare senza danni).
--
-- Nota sul nome: nella tabella lotti la colonna "origine" esiste già ed è un TESTO libero ("caricato a mano",
-- "avanzo di TO-POM-012 (…)"). Per non rompere quello che c'è, il nuovo tipo di origine
-- ('inventario' | 'manuale' | 'avanzo') si chiama origine_tipo.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Sfridi: da dove arrivano
-- ---------------------------------------------------------------------
alter table public.lotti
  add column if not exists origine_tipo          text,
  add column if not exists origine_inventario_id uuid references public.inventari (id) on delete set null,
  add column if not exists origine_riga_id       bigint references public.inventario_righe (id) on delete set null,
  add column if not exists origine_codice        text,
  add column if not exists origine_deposito      text,
  add column if not exists costo_quota_g7        numeric,
  add column if not exists origine_creato_da     text;

-- gli sfridi che già ci sono: "avanzo" se nati da un taglio, altrimenti "manuale"
update public.lotti
   set origine_tipo = case when origine like 'avanzo di %' then 'avanzo' else 'manuale' end
 where origine_tipo is null;

-- da qui in poi il tipo si riempie da solo quando non lo scrive chi inserisce (prelievo con avanzo, carico a mano)
create or replace function public.imposta_origine_tipo()
returns trigger
language plpgsql
as $$
begin
  if new.origine_tipo is null then
    new.origine_tipo := case when new.origine like 'avanzo di %' then 'avanzo' else 'manuale' end;
  end if;
  return new;
end
$$;
drop trigger if exists lotti_origine_tipo on public.lotti;
create trigger lotti_origine_tipo before insert on public.lotti
  for each row execute function public.imposta_origine_tipo();

alter table public.lotti alter column origine_tipo set not null;
do $$
begin
  alter table public.lotti add constraint lotti_origine_tipo_valido check (origine_tipo in ('inventario', 'manuale', 'avanzo'));
exception when duplicate_object then null;
end $$;

create index if not exists lotti_origine_riga_idx on public.lotti (origine_riga_id) where origine_riga_id is not null;
create index if not exists lotti_origine_inventario_idx on public.lotti (origine_inventario_id) where origine_inventario_id is not null;

-- ---------------------------------------------------------------------
-- 2. Righe dell'inventario: motivo della differenza
--    motivo_differenza = null (conteggio normale) | 'sfrido' (il pezzo è stato tagliato)
--    pezzi_tagliati    = esistenza G7 (se positiva) − pezzi interi rimasti
--    sfrido_op         = codice dell'ultima operazione (serve a non farla due volte se la rete fa ripartire l'invio)
-- ---------------------------------------------------------------------
alter table public.inventario_righe
  add column if not exists motivo_differenza text,
  add column if not exists pezzi_tagliati    numeric,
  add column if not exists sfrido_op         uuid;
do $$
begin
  alter table public.inventario_righe add constraint righe_motivo_valido check (motivo_differenza is null or motivo_differenza = 'sfrido');
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.inventario_righe add constraint righe_pezzi_tagliati_valido check (pezzi_tagliati is null or pezzi_tagliati >= 0);
exception when duplicate_object then null;
end $$;
-- (le colonne nuove NON si possono scrivere con un UPDATE diretto: restano valide le colonne permesse in 003)

-- Protezione: su una riga trasformata in sfrido stato e quantità cambiano solo con le due funzioni qui sotto.
-- Altrimenti un conteggio "a mano" lascerebbe sfridi creati e riga che non tornano.
create or replace function public.proteggi_riga_sfrido()
returns trigger
language plpgsql
as $$
begin
  if old.motivo_differenza is not null
     and coalesce(current_setting('app.sfridi_op', true), '') <> '1'
     and (new.stato is distinct from old.stato or new.quantita_contata is distinct from old.quantita_contata) then
    raise exception 'Questa riga è stata trasformata in sfrido: per cambiarla usa "Modifica" o "Annulla" nel pannello Crea sfrido, non il conteggio normale.';
  end if;
  return new;
end
$$;
drop trigger if exists inventario_righe_proteggi_sfrido on public.inventario_righe;
create trigger inventario_righe_proteggi_sfrido before update on public.inventario_righe
  for each row execute function public.proteggi_riga_sfrido();

-- ---------------------------------------------------------------------
-- 3. Aiuto: quali sfridi di una riga sono già stati toccati nel modulo sfridi?
--    "Toccato" = c'è un movimento (prelievo, rettifica…) oppure una modifica (descrizione, ubicazione, verifica…)
--    fatta dopo la loro creazione. Serve a non cancellare uno sfrido che qualcuno sta già usando.
-- ---------------------------------------------------------------------
create or replace function public.sfridi_inventario_toccati(p_riga_id bigint)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(l.codice order by l.codice), '{}')
    from public.lotti l
   where l.origine_riga_id = p_riga_id
     and l.origine_tipo = 'inventario'
     and (exists (select 1 from public.movimenti m where m.codice = l.codice)
          or exists (select 1 from public.storico_modifiche s
                      where s.tabella = 'lotti' and s.id_riga = l.codice
                        and s.azione in ('modifica', 'ripristino') and s.quando >= l.creato_il));
$$;
revoke execute on function public.sfridi_inventario_toccati(bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Crea (o sostituisce) gli sfridi di una riga
--
--    p_riga_id       id della riga in inventario_righe
--    p_pezzi_interi  quanti pezzi interi sono rimasti (0 o più, al massimo l'esistenza G7 positiva)
--    p_sfridi        array di sfridi (anche vuoto: 0 sfridi = tutto usato o scartato). Ogni sfrido:
--                    {forma: LASTRA|TONDO|TUBO, grado, descrizione, spessore, larghezza, diam_est, diam_int,
--                     lunghezza, pezzi, ubicazione,
--                     misura_origine: {larghezza, lunghezza}   (lastra: misure dell'articolo G7)
--                                  o  {lunghezza}              (tondo e tubo)}
--                    misura_origine serve solo a calcolare costo_quota_g7 (può mancare: la quota resta vuota).
--    p_op            codice dell'operazione, scelto dall'app: se la stessa operazione arriva due volte
--                    (rete che cade e riparte) la seconda volta non fa niente.
--
--    Se la riga ha già sfridi creati dall'inventario li sostituisce (è la "Modifica"), a meno che uno
--    sia già stato prelevato o modificato nel modulo sfridi.
-- ---------------------------------------------------------------------
create or replace function public.crea_sfridi_da_inventario(
  p_riga_id      bigint,
  p_pezzi_interi integer,
  p_sfridi       jsonb default '[]'::jsonb,
  p_op           uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r         public.inventario_righe;
  v_nome    text;
  v_pos     numeric;
  v_tag     numeric;
  v_toccati text[];
  v_stato   text;
  s         jsonb;
  v_forma   text;
  v_grado   text;
  v_pezzi   integer;
  v_sp      numeric; v_la numeric; v_de numeric; v_di numeric; v_lu numeric;
  v_o_la    numeric; v_o_lu numeric;
  v_ratio   numeric;
  v_quota   numeric;
  v_costo   numeric;
  v_codice  text;
  v_creati  jsonb := '[]'::jsonb;
begin
  if not public.utente_attivo() then
    raise exception 'Il tuo utente non è attivo: chiedi al responsabile di attivarlo.' using errcode = '42501';
  end if;

  select * into r from public.inventario_righe where id = p_riga_id for update;
  if not found then raise exception 'Riga dell''inventario non trovata.'; end if;
  if not public.inventario_aperto(r.inventario_id) then
    raise exception 'Inventario chiuso: non si può più modificare.' using errcode = '42501';
  end if;

  -- stessa operazione già eseguita (invio ripetuto dopo un problema di rete): non si rifà
  if p_op is not null and r.sfrido_op = p_op then
    return jsonb_build_object('riga_id', r.id, 'gia_eseguita', true, 'stato', r.stato,
                              'quantita_contata', r.quantita_contata, 'pezzi_tagliati', r.pezzi_tagliati);
  end if;

  p_sfridi := coalesce(p_sfridi, '[]'::jsonb);
  if jsonb_typeof(p_sfridi) <> 'array' then raise exception 'Elenco sfridi non valido.'; end if;
  if jsonb_array_length(p_sfridi) > 50 then raise exception 'Troppi sfridi in una volta (massimo 50).'; end if;
  if p_pezzi_interi is null or p_pezzi_interi < 0 then
    raise exception 'I pezzi interi rimasti devono essere 0 o più.';
  end if;

  -- pezzi tagliati = esistenza G7 positiva − pezzi interi rimasti
  v_pos := greatest(r.esistenza_g7, 0);
  if p_pezzi_interi > v_pos then
    raise exception 'I pezzi interi rimasti (%) non possono essere più dell''esistenza in G7 (%).', p_pezzi_interi, v_pos;
  end if;
  v_tag := v_pos - p_pezzi_interi;
  if v_tag = 0 and jsonb_array_length(p_sfridi) = 0 then
    raise exception 'Non è stato tagliato nessun pezzo e non c''è nessuno sfrido: non c''è niente da registrare. Se è tutto a posto usa OK.';
  end if;
  if v_tag = 0 and r.esistenza_g7 > 0 then
    raise exception 'Per creare uno sfrido almeno un pezzo deve essere stato tagliato: i pezzi interi rimasti devono essere meno dell''esistenza in G7 (%).', r.esistenza_g7;
  end if;

  select coalesce(nullif(nome, ''), email, '') into v_nome from public.profili where id = auth.uid();
  v_nome := coalesce(v_nome, '');

  -- "Modifica": gli sfridi già creati da questa riga si sostituiscono, se nessuno li ha toccati
  v_toccati := public.sfridi_inventario_toccati(r.id);
  if array_length(v_toccati, 1) > 0 then
    raise exception 'Non posso sostituire gli sfridi: % già prelevato o modificato nel modulo sfridi (%). Sistema prima lì.',
      case when array_length(v_toccati, 1) = 1 then 'uno è' else 'alcuni sono' end, array_to_string(v_toccati, ', ');
  end if;
  delete from public.lotti where origine_riga_id = r.id and origine_tipo = 'inventario';

  v_costo := r.costo_un;   -- il costo corretto, se c'è (all'inizio è uguale a quello di G7)

  for s in select * from jsonb_array_elements(p_sfridi) loop
    v_forma := upper(s ->> 'forma');
    v_grado := nullif(trim(s ->> 'grado'), '');
    v_pezzi := coalesce(nullif(s ->> 'pezzi', '')::integer, 1);
    v_sp := nullif(s ->> 'spessore', '')::numeric;   v_la := nullif(s ->> 'larghezza', '')::numeric;
    v_de := nullif(s ->> 'diam_est', '')::numeric;   v_di := nullif(s ->> 'diam_int', '')::numeric;
    v_lu := nullif(s ->> 'lunghezza', '')::numeric;

    if v_forma is null or v_forma not in ('LASTRA', 'TONDO', 'TUBO') then
      raise exception 'Forma non valida: scegli lastra, tondo o tubo.';
    end if;
    if v_grado is null then raise exception 'Scegli il materiale di ogni sfrido.'; end if;
    if v_pezzi < 1 or v_pezzi > 1000 then raise exception 'La quantità di ogni sfrido deve essere tra 1 e 1000.'; end if;
    if coalesce(v_lu, 0) <= 0
       or (v_forma = 'LASTRA' and (coalesce(v_sp, 0) <= 0 or coalesce(v_la, 0) <= 0))
       or (v_forma <> 'LASTRA' and coalesce(v_de, 0) <= 0)
       or (v_forma = 'TUBO' and (coalesce(v_di, 0) <= 0 or v_di >= v_de)) then
      raise exception 'Misure non valide: completa tutte le misure di ogni sfrido (nel tubo il Ø interno deve essere minore dell''esterno).';
    end if;

    -- quota del costo G7: costo × misura sfrido / misura articolo (area per le lastre, lunghezza per tondi e tubi).
    -- Se le misure dell'articolo non sono note, o lo sfrido risulta più grande dell'articolo, resta vuota.
    v_quota := null;
    if v_costo is not null then
      v_o_la := nullif(s -> 'misura_origine' ->> 'larghezza', '')::numeric;
      v_o_lu := nullif(s -> 'misura_origine' ->> 'lunghezza', '')::numeric;
      if v_forma = 'LASTRA' and coalesce(v_o_la, 0) > 0 and coalesce(v_o_lu, 0) > 0 then
        v_ratio := (v_la * v_lu) / (v_o_la * v_o_lu);
      elsif v_forma <> 'LASTRA' and coalesce(v_o_lu, 0) > 0 then
        v_ratio := v_lu / v_o_lu;
      else
        v_ratio := null;
      end if;
      if v_ratio is not null and v_ratio <= 1 then v_quota := round(v_costo * v_ratio * v_pezzi, 4); end if;
    end if;

    v_codice := public.nuovo_codice(v_forma, v_grado);
    insert into public.lotti (codice, forma, grado, descrizione, spessore, larghezza, diam_est, diam_int, lunghezza, pezzi,
                              ubicazione, origine, origine_tipo, origine_inventario_id, origine_riga_id,
                              origine_codice, origine_deposito, costo_quota_g7, origine_creato_da)
    values (v_codice, v_forma, v_grado,
            upper(coalesce(nullif(trim(s ->> 'descrizione'), ''), v_grado)),
            case when v_forma = 'LASTRA' then v_sp end,
            case when v_forma = 'LASTRA' then v_la end,
            case when v_forma <> 'LASTRA' then v_de end,
            case when v_forma = 'TUBO' then v_di end,
            v_lu, v_pezzi,
            coalesce(trim(s ->> 'ubicazione'), ''),
            'da inventario: ' || trim(r.codice) || case when r.deposito <> '' then ' · dep. ' || r.deposito else '' end,
            'inventario', r.inventario_id, r.id, r.codice, r.deposito, v_quota, v_nome);
    v_creati := v_creati || jsonb_build_object('codice', v_codice, 'costo_quota_g7', v_quota);
  end loop;

  -- la riga: contato = pezzi interi rimasti; stato come nella logica esistente (uguale a G7 = ok, zero = non trovato, altro = diverso)
  v_stato := case when p_pezzi_interi = r.esistenza_g7 then 'ok' when p_pezzi_interi = 0 then 'non_trovato' else 'diverso' end;
  perform set_config('app.sfridi_op', '1', true);
  update public.inventario_righe
     set quantita_contata = p_pezzi_interi, stato = v_stato,
         contato_da = v_nome, contato_il = now(),
         motivo_differenza = 'sfrido', pezzi_tagliati = v_tag, sfrido_op = p_op
   where id = r.id;
  perform set_config('app.sfridi_op', '', true);

  return jsonb_build_object('riga_id', r.id, 'stato', v_stato, 'quantita_contata', p_pezzi_interi,
                            'pezzi_tagliati', v_tag, 'sfridi', v_creati);
end
$$;

-- ---------------------------------------------------------------------
-- 5. Annulla: elimina gli sfridi creati da quella riga e la rimette "da verificare".
--    Si rifiuta, con un messaggio chiaro, se uno sfrido è già stato prelevato o modificato nel modulo sfridi.
-- ---------------------------------------------------------------------
create or replace function public.annulla_sfridi_da_inventario(
  p_riga_id bigint,
  p_op      uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r         public.inventario_righe;
  v_toccati text[];
  v_n       integer;
begin
  if not public.utente_attivo() then
    raise exception 'Il tuo utente non è attivo: chiedi al responsabile di attivarlo.' using errcode = '42501';
  end if;

  select * into r from public.inventario_righe where id = p_riga_id for update;
  if not found then raise exception 'Riga dell''inventario non trovata.'; end if;
  if not public.inventario_aperto(r.inventario_id) then
    raise exception 'Inventario chiuso: non si può più modificare.' using errcode = '42501';
  end if;

  -- già annullata (o mai trasformata): niente da fare, così un invio ripetuto non fa danni
  if r.motivo_differenza is null and not exists (select 1 from public.lotti where origine_riga_id = r.id and origine_tipo = 'inventario') then
    return jsonb_build_object('riga_id', r.id, 'gia_annullata', true);
  end if;

  v_toccati := public.sfridi_inventario_toccati(r.id);
  if array_length(v_toccati, 1) > 0 then
    raise exception 'Non posso annullare: % già prelevato o modificato nel modulo sfridi (%). Sistema prima lì.',
      case when array_length(v_toccati, 1) = 1 then 'uno sfrido è' else 'alcuni sfridi sono' end, array_to_string(v_toccati, ', ');
  end if;

  delete from public.lotti where origine_riga_id = r.id and origine_tipo = 'inventario';
  get diagnostics v_n = row_count;

  perform set_config('app.sfridi_op', '1', true);
  update public.inventario_righe
     set quantita_contata = null, stato = 'da_verificare', contato_da = '', contato_il = null,
         motivo_differenza = null, pezzi_tagliati = null, sfrido_op = p_op
   where id = r.id;
  perform set_config('app.sfridi_op', '', true);

  return jsonb_build_object('riga_id', r.id, 'sfridi_eliminati', v_n);
end
$$;

revoke execute on function public.crea_sfridi_da_inventario(bigint, integer, jsonb, uuid) from public, anon;
revoke execute on function public.annulla_sfridi_da_inventario(bigint, uuid) from public, anon;
grant execute on function public.crea_sfridi_da_inventario(bigint, integer, jsonb, uuid) to authenticated;
grant execute on function public.annulla_sfridi_da_inventario(bigint, uuid) to authenticated;
-- (chi non è un utente attivo può chiamarle ma riceve un errore: il controllo è dentro le funzioni)
