#!/bin/bash
# Database di prova con le migrazioni 001-009 + 011, poi le prove della 011.
set -e
D="$(cd "$(dirname "$0")" && pwd)"
"$D/carica_schema.sh" "$D/../../supabase/migrations/009_crea_sfridi_da_inventario.sql" "$D/../../supabase/migrations/011_importa_sfridi.sql" "$D/../../supabase/migrations/012_importa_tieni_inventario.sql" >/dev/null
psql -h /var/tmp/pgtest -p 5433 -U postgres -d sfridi_test -q -f "$D/prove_011.sql"
