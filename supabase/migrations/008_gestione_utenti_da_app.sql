-- =====================================================================
-- 008 · Gestione utenti direttamente dalla web app
--
-- Cosa permette (SOLO al responsabile attivo, controllato dal database):
--   - crea_utente(email, password, nome, ruolo)  → crea il login e lo attiva subito;
--   - cambia_email_utente(id, email)             → cambia l'email di accesso;
--   - cambia_password_utente(id, password)       → imposta una nuova password
--                                                  (se non è la propria, chiude le sessioni aperte);
--   - elimina_utente(id)                         → cancella il login e il profilo.
--                                                  I movimenti e i conteggi già registrati restano
--                                                  (il nome dell'operatore è salvato come testo).
--
-- Perché così: la chiave "service_role" non può stare nella pagina. Queste funzioni girano
-- dentro il database con i permessi giusti, ma rifiutano chiunque non sia un responsabile
-- attivo: un operatore che le chiama a mano riceve un errore.
--
-- Da eseguire nel SQL Editor DOPO 001…007, una volta sola (rieseguirlo non fa danni).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Controlli comuni
-- ---------------------------------------------------------------------
create or replace function public._solo_responsabile()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_responsabile() then
    raise exception 'Solo il responsabile può gestire gli utenti.';
  end if;
end
$$;

create or replace function public._controlla_email(p_email text)
returns text
language plpgsql
immutable
as $$
declare v text := lower(btrim(coalesce(p_email, '')));
begin
  if v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'L''email non sembra valida.';
  end if;
  return v;
end
$$;

create or replace function public._controlla_password(p_password text)
returns void
language plpgsql
immutable
as $$
begin
  if p_password is null or length(p_password) < 8 then
    raise exception 'La password deve avere almeno 8 caratteri.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1. Crea una persona (login + profilo già attivo)
-- ---------------------------------------------------------------------
create or replace function public.crea_utente(p_email text, p_password text, p_nome text, p_ruolo text)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_email text;
  v_id    uuid := gen_random_uuid();
  v_nome  text := btrim(coalesce(p_nome, ''));
begin
  perform public._solo_responsabile();
  v_email := public._controlla_email(p_email);
  perform public._controlla_password(p_password);
  if p_ruolo not in ('operatore', 'responsabile') then
    raise exception 'Il ruolo deve essere operatore o responsabile.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Esiste già una persona con questa email.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nome', v_nome), now(), now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_id,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', v_id::text, now(), now(), now()
  );

  -- Il profilo lo crea da solo il trigger di 001 (disattivato): qui lo attiviamo subito.
  update public.profili
     set attivo = true, bloccato = false, ruolo = p_ruolo,
         nome = case when v_nome <> '' then v_nome else nome end
   where id = v_id;
  return v_id;
end
$$;

-- ---------------------------------------------------------------------
-- 2. Cambia email
-- ---------------------------------------------------------------------
create or replace function public.cambia_email_utente(p_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare v_email text;
begin
  perform public._solo_responsabile();
  v_email := public._controlla_email(p_email);
  if not exists (select 1 from auth.users where id = p_id) then
    raise exception 'Persona non trovata.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email and id <> p_id) then
    raise exception 'Esiste già un''altra persona con questa email.';
  end if;
  update auth.users set email = v_email, updated_at = now() where id = p_id;
  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
   where user_id = p_id and provider = 'email';
  update public.profili set email = v_email where id = p_id;
end
$$;

-- ---------------------------------------------------------------------
-- 3. Imposta una nuova password
-- ---------------------------------------------------------------------
create or replace function public.cambia_password_utente(p_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  perform public._solo_responsabile();
  perform public._controlla_password(p_password);
  if not exists (select 1 from auth.users where id = p_id) then
    raise exception 'Persona non trovata.';
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_id;
  -- Chi aveva già una sessione aperta (telefono, PC) deve rientrare con la nuova password.
  -- La propria sessione resta aperta.
  if p_id <> auth.uid() then
    delete from auth.sessions where user_id = p_id;
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 4. Elimina una persona
-- ---------------------------------------------------------------------
create or replace function public.elimina_utente(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  perform public._solo_responsabile();
  if p_id = auth.uid() then
    raise exception 'Non puoi eliminare te stesso: deve farlo un altro responsabile.';
  end if;
  if not exists (select 1 from auth.users where id = p_id) then
    raise exception 'Persona non trovata.';
  end if;
  -- Chi chiama è un responsabile attivo diverso da p_id, quindi ne resta sempre almeno uno.
  delete from auth.users where id = p_id; -- il profilo sparisce da solo; movimenti e conteggi restano
end
$$;

-- ---------------------------------------------------------------------
-- Permessi: le funzioni "interne" non si chiamano dall'app;
-- le quattro azioni le possono chiamare solo gli utenti con login (e poi controllano il ruolo).
-- ---------------------------------------------------------------------
revoke execute on function public._solo_responsabile()               from public, anon, authenticated;
revoke execute on function public._controlla_email(text)             from public, anon, authenticated;
revoke execute on function public._controlla_password(text)          from public, anon, authenticated;

revoke execute on function public.crea_utente(text, text, text, text)  from public, anon;
revoke execute on function public.cambia_email_utente(uuid, text)      from public, anon;
revoke execute on function public.cambia_password_utente(uuid, text)   from public, anon;
revoke execute on function public.elimina_utente(uuid)                 from public, anon;
grant  execute on function public.crea_utente(text, text, text, text)  to authenticated;
grant  execute on function public.cambia_email_utente(uuid, text)      to authenticated;
grant  execute on function public.cambia_password_utente(uuid, text)   to authenticated;
grant  execute on function public.elimina_utente(uuid)                 to authenticated;
