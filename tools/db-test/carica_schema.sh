#!/bin/bash
# Ricrea il database di prova "sfridi_test" con le migrazioni esistenti. Uso: tools/db-test/carica_schema.sh [file_migrazione_extra.sql ...]
set -e
P="psql -h /var/tmp/pgtest -p 5433 -U postgres -v ON_ERROR_STOP=1 -q"
R="$(cd "$(dirname "$0")/../.." && pwd)"
$P -d postgres -c "drop database if exists sfridi_test" -c "create database sfridi_test"
P="$P -d sfridi_test"
$P -f "$R/tools/db-test/00_finto_supabase.sql"
for f in 001_schema 003_inventario 004_storico_modifiche 005_permessi_api 006_ping_e_tempo_reale 007_approvazione_utenti; do $P -f "$R/supabase/migrations/$f.sql" >/dev/null; done
for f in "$@"; do $P -f "$f" >/dev/null; done
echo "schema pronto"
