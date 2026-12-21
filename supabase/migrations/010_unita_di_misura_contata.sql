-- =====================================================================
-- 010 · Unità di misura contata (inventario)
--
-- Chi conta può indicare che l'articolo va contato in un'altra unità di misura rispetto a G7
-- (es. in G7 è a KG ma in magazzino si contano i pezzi). La nuova unità resta SOLO nell'app:
-- G7 non la legge, quindi per quelle righe il file per G7 non viene toccato e le righe finiscono
-- in un foglio a parte ("Unità di misura da correggere") per chi aggiorna G7 a mano.
--
-- Come si esegue: Supabase → SQL Editor → New query → incolla tutto → Run.
-- Si può rieseguire senza danni. Va eseguita DOPO la 009.
-- =====================================================================

alter table public.inventario_righe add column if not exists um_contata text;

-- niente valori vuoti o lunghissimi
alter table public.inventario_righe drop constraint if exists inventario_righe_um_contata_chk;
alter table public.inventario_righe add constraint inventario_righe_um_contata_chk
  check (um_contata is null or (length(btrim(um_contata)) between 1 and 12));

-- chi conta può scriverla, come gli altri campi del conteggio
grant update (um_contata) on public.inventario_righe to authenticated;

-- La nuova unità ha senso solo per una riga "diverso" e solo se è davvero diversa da quella di G7:
-- in tutti gli altri casi (da verificare, OK, non trovato, trasformata in sfrido) si azzera da sola.
create or replace function public.normalizza_um_contata() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.um_contata is not null then
    new.um_contata := upper(btrim(new.um_contata));
    if new.stato <> 'diverso' or new.motivo_differenza is not null or new.um_contata = upper(btrim(new.um)) then
      new.um_contata := null;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists inventario_righe_um_contata on public.inventario_righe;
create trigger inventario_righe_um_contata
  before insert or update on public.inventario_righe
  for each row execute function public.normalizza_um_contata();
