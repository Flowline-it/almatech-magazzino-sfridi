/*
 * Impostazioni della web app.
 *
 * Collegamento a Supabase (solo per la modalità 'supabase').
 * Dove trovare i due valori: Supabase → il vostro progetto → Project Settings → API
 *   - SUPABASE_URL      = "Project URL"           (es. https://abcdefgh.supabase.co)
 *   - SUPABASE_ANON_KEY = chiave "anon" "public"  (una stringa lunga che inizia con eyJ...)
 *
 * La chiave "anon" è fatta per stare nel browser: i dati restano protetti dai
 * permessi del database e dal login. NON incollare mai qui la chiave "service_role".
 */
window.APP_CONFIG = {
  /*
   * MODALITA:
   *   'demo'     → nessun server: i dati partono dall'inventario al 13/10/2026 (demo-data.js)
   *                e restano solo nel browser di chi prova l'app. Per mostrare l'app al cliente.
   *   'supabase' → dati condivisi nel database Supabase, con login vero (vedi README).
   */
  MODALITA: 'supabase',

  /*
   * MOSTRA_STORICO: lo storico delle modifiche (chi ha cambiato cosa e quando) è già registrato nel database
   * (tabella storico_modifiche, vedi supabase/migrations/004_storico_modifiche.sql), ma per ora l'app NON ha
   * una schermata per vederlo: resta false. Si consulta da SQL (vedi README). L'interfaccia, con filtri e
   * pulsante Ripristina, verrà definita con il cliente: quando ci sarà, si accenderà da qui.
   */
  MOSTRA_STORICO: false,

  // Usati solo con MODALITA: 'supabase'
  SUPABASE_URL: 'https://ebzxvacdebqkejymqukv.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_sipPc09w8dd2IPJCZuRdPg_-qZYW4q7'
};
