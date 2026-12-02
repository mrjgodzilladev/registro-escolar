#!/bin/sh
set -eu
repo=$(mktemp -d)
trap 'rm -rf -- "$repo"' EXIT
cp .gitignore "$repo/"
git init -q "$repo"

cat > "$repo/esperado" <<'PATTERNS'
.env
.env.production.local
a.sqlite-wal
a.db-shm
data/arquivo
backups/copia
exports/ocorrencias.csv
logs/registro
cert.key
acesso.txt
registro-escolar.zip
PATTERNS
{
  cat "$repo/esperado"
  printf '%s\n' .env.example
} | git -C "$repo" check-ignore --stdin > "$repo/resultado"
diff -u "$repo/esperado" "$repo/resultado"
printf '%s\n' 'Git: 11 caminhos privados ignorados e .env.example permitido.'
