#!/bin/bash
# Ricrea il database di prova con le migrazioni (001-009) e lancia le prove della 009.
set -e
D="$(cd "$(dirname "$0")" && pwd)"
"$D/carica_schema.sh" "$D/../../supabase/migrations/009_crea_sfridi_da_inventario.sql" >/dev/null 2>&1
psql -h /var/tmp/pgtest -p 5433 -U postgres -d sfridi_test -q -f "$D/prove_009.sql" 2>&1 | grep -v "^$"
