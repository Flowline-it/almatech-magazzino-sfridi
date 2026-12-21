-- =====================================================================
-- 007 · Approvazione dei nuovi utenti dalla web app
--
-- Cosa aggiunge:
--   1. Colonna "bloccato" nei profili. Ogni persona ha uno di tre stati:
--        - in attesa  (attivo = false, bloccato = false): appena creata, aspetta il responsabile;
--        - attiva     (attivo = true):  può entrare;
--        - bloccata   (bloccato = true): rifiutata dal responsabile o con accesso tolto.
--      Prima chi veniva disattivato tornava "in attesa" insieme ai nuovi: ora resta separato.
--   2. Regole di sicurezza, controllate dal database (non solo dalla pagina):
--        - nessuno può cambiare il proprio ruolo o togliersi l'accesso da solo;
--        - deve restare sempre almeno un responsabile attivo (così nessuno resta chiuso fuori).
--      Dal SQL Editor di Supabase (senza login) queste regole sui "sé stessi" non valgono,
--      così il team può sempre sistemare un profilo a mano.
--
-- Da eseguire nel SQL Editor DOPO 001…006, una volta sola (rieseguirlo non fa danni).
-- =====================================================================

alter table public.profili add column if not exists bloccato boolean not null default false;

do $$
begin
  alter table public.profili add constraint profili_attivo_o_bloccato check (not (attivo and bloccato));
exception when duplicate_object then null;
end $$;

-- Il responsabile può cambiare nome, ruolo e stato (attivo / bloccato). Le righe restano protette
-- dalla regola profili_modifica di 001 (solo il responsabile attivo può modificare i profili).
grant update (nome, ruolo, attivo, bloccato) on public.profili to authenticated;

create or replace function public.proteggi_profili()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 1. Nessuno cambia il proprio ruolo o il proprio accesso (il nome sì).
  if auth.uid() is not null and new.id = auth.uid()
     and (new.ruolo is distinct from old.ruolo
          or new.attivo is distinct from old.attivo
          or new.bloccato is distinct from old.bloccato) then
    raise exception 'Non puoi cambiare il tuo ruolo o il tuo accesso: deve farlo un altro responsabile.';
  end if;

  -- 2. Deve restare almeno un responsabile attivo.
  if old.attivo and old.ruolo = 'responsabile'
     and not (new.attivo and new.ruolo = 'responsabile')
     and not exists (select 1 from public.profili p
                     where p.attivo and p.ruolo = 'responsabile' and p.id <> old.id) then
    raise exception 'Deve restare almeno un responsabile attivo.';
  end if;

  return new;
end
$$;

drop trigger if exists proteggi_profili on public.profili;
create trigger proteggi_profili
  before update on public.profili
  for each row execute function public.proteggi_profili();

-- La funzione serve solo al trigger: nessuno la chiama direttamente.
revoke execute on function public.proteggi_profili() from public, anon, authenticated;
