/*
 * Impostazioni della web app.
 *
 * Collegamento al progetto Supabase.
 * Dove trovare i due valori: Supabase → il vostro progetto → Project Settings → API
 *   - SUPABASE_URL      = "Project URL"           (es. https://abcdefgh.supabase.co)
 *   - SUPABASE_ANON_KEY = chiave "anon" / "publishable" (una stringa che inizia con eyJ... oppure sb_publishable_...)
 *
 * La chiave "anon" è fatta per stare nel browser: i dati restano protetti dai
 * permessi del database e dal login. NON incollare mai qui la chiave "service_role".
 */
window.APP_CONFIG = {
  /*
   * MOSTRA_STORICO: lo storico delle modifiche (chi ha cambiato cosa e quando) è già registrato nel database
   * (tabella storico_modifiche, vedi supabase/migrations/004_storico_modifiche.sql), ma per ora l'app NON ha
   * una schermata per vederlo: resta false. Si consulta da SQL (vedi README). L'interfaccia, con filtri e
   * pulsante Ripristina, verrà definita con il cliente: quando ci sarà, si accenderà da qui.
   */
  MOSTRA_STORICO: false,

  // Collegamento al progetto Supabase
  SUPABASE_URL: 'https://ebzxvacdebqkejymqukv.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_sipPc09w8dd2IPJCZuRdPg_-qZYW4q7'
};
