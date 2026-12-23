-- =====================================================================
-- Importa sfridi: scelta "cancello i vecchi, tengo quelli creati dall'inventario".
--
-- Da eseguire UNA VOLTA nel SQL Editor di Supabase, dopo la 011 (si può rieseguire).
-- Questo file NON cancella nessuno sfrido: aggiorna solo la funzione importa_sfridi.
-- =====================================================================
drop function if exists public.importa_sfridi(jsonb, boolean, uuid);

create or replace function public.importa_sfridi(
  p_lotti       jsonb,
  p_sostituisci boolean default false,
  p_op          uuid default null,
  p_tieni_inventario boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s       jsonb;
  v_id    bigint;
  v_n     integer := 0;
  v_tieni text[] := '{}';
  v_forma text; v_grado text; v_pezzi integer;
  v_sp    numeric; v_la numeric; v_de numeric; v_di numeric; v_lu numeric;
begin
  if not public.is_responsabile() then
    raise exception 'Solo il responsabile può importare gli sfridi.' using errcode = '42501';
  end if;
  if p_lotti is null or jsonb_typeof(p_lotti) <> 'array' or jsonb_array_length(p_lotti) = 0 then
    raise exception 'Non c''è nessuno sfrido da caricare.';
  end if;
  if jsonb_array_length(p_lotti) > 3000 then
    raise exception 'Troppi sfridi in una volta (massimo 3000).';
  end if;

  -- un import alla volta; lo stesso invio ripetuto (rete che cade) non carica due volte
  perform pg_advisory_xact_lock(hashtext('importa_sfridi'));
  if p_op is not null then
    select caricati into v_n from sfridi_import where op = p_op;
    if found then return jsonb_build_object('caricati', v_n, 'gia_eseguito', true); end if;
    v_n := 0;
  end if;

  insert into sfridi_import (utente, op, sostituito) values (auth.uid(), p_op, coalesce(p_sostituisci, false))
  returning id into v_id;

  if p_sostituisci then
    lock table lotti, movimenti in share row exclusive mode;
    update sfridi_import
       set lotti_prima     = (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from lotti l),
           movimenti_prima = (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from movimenti m)
     where id = v_id;
    if p_tieni_inventario then
      -- si tengono gli sfridi creati dall'inventario e gli avanzi nati tagliandoli
      with recursive tieni as (
        select codice from lotti where origine_tipo = 'inventario'
        union
        select l.codice from lotti l join tieni t on l.origine like 'avanzo di ' || t.codice || ' (%'
      )
      select coalesce(array_agg(codice), '{}') into v_tieni from tieni;
    end if;
    delete from movimenti where codice <> all (v_tieni);
    delete from lotti where codice <> all (v_tieni);
  end if;

  for s in select * from jsonb_array_elements(p_lotti) loop
    v_forma := upper(s ->> 'forma');
    v_grado := nullif(trim(s ->> 'grado'), '');
    v_pezzi := nullif(s ->> 'pezzi', '')::integer;
    v_sp := nullif(s ->> 'spessore', '')::numeric;  v_la := nullif(s ->> 'larghezza', '')::numeric;
    v_de := nullif(s ->> 'diam_est', '')::numeric;  v_di := nullif(s ->> 'diam_int', '')::numeric;
    v_lu := nullif(s ->> 'lunghezza', '')::numeric;

    if v_forma is null or v_forma not in ('LASTRA', 'TONDO', 'TUBO') or v_grado is null
       or coalesce(v_pezzi, 0) < 1 or coalesce(v_lu, 0) <= 0
       or (v_forma = 'LASTRA' and (coalesce(v_sp, 0) <= 0 or coalesce(v_la, 0) <= 0))
       or (v_forma <> 'LASTRA' and coalesce(v_de, 0) <= 0)
       or (v_forma = 'TUBO' and (coalesce(v_di, 0) <= 0 or v_di >= v_de)) then
      raise exception 'Riga non valida (% del file %): non ho caricato né cancellato niente.', s ->> 'riga', s ->> 'file';
    end if;

    insert into lotti (codice, forma, grado, descrizione, spessore, larghezza, diam_est, diam_int,
                       lunghezza, pezzi, segnalazioni, origine)
    values (nuovo_codice(v_forma, v_grado), v_forma, v_grado,
            upper(coalesce(nullif(trim(s ->> 'descrizione'), ''), v_grado)),
            case when v_forma = 'LASTRA' then v_sp end,
            case when v_forma = 'LASTRA' then v_la end,
            case when v_forma <> 'LASTRA' then v_de end,
            case when v_forma = 'TUBO' then v_di end,
            v_lu, v_pezzi,
            array(select jsonb_array_elements_text(coalesce(s -> 'segnalazioni', '[]'))),
            coalesce('importato da ' || nullif(s ->> 'file', '') || ', riga ' || (s ->> 'riga'), 'importato da file'));
    v_n := v_n + 1;
  end loop;

  update sfridi_import set caricati = v_n where id = v_id;
  return jsonb_build_object('caricati', v_n);
end
$$;
revoke execute on function public.importa_sfridi(jsonb, boolean, uuid, boolean) from public, anon;
grant execute on function public.importa_sfridi(jsonb, boolean, uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
