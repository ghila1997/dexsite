#!/usr/bin/env bash
# Accende o spegne la pagina di presentazione su dexsite.it (domini del progetto Vercel "dexsite").
#   bash scripts/sito-online.sh on    -> dexsite.it mostra la pagina, www.dexsite.it rimanda a dexsite.it
#   bash scripts/sito-online.sh off   -> dexsite.it e www rimandano a app.dexsite.it (com'e' prima del lancio)
# Serve il login della CLI di Vercel (npx vercel login). Va lanciato da apps/web.
# L'ordine conta: Vercel non lascia rimandare un dominio verso cui ne rimanda gia' un altro.
set -euo pipefail

patch() { # dominio, corpo JSON
  # MSYS_NO_PATHCONV: Git Bash su Windows non deve trasformare /v9/... in un percorso di file.
  echo "$2" | MSYS_NO_PATHCONV=1 npx vercel api "/v9/projects/dexsite/domains/$1" -X PATCH --input - --raw >/dev/null 2>&1
  echo "  $1 aggiornato"
}

case "${1:-}" in
  on)
    patch dexsite.it '{"redirect":null}'
    patch www.dexsite.it '{"redirect":"dexsite.it","redirectStatusCode":308}'
    ;;
  off)
    patch www.dexsite.it '{"redirect":"app.dexsite.it","redirectStatusCode":308}'
    patch dexsite.it '{"redirect":"app.dexsite.it","redirectStatusCode":308}'
    ;;
  *)
    echo "uso: bash scripts/sito-online.sh on|off" >&2
    exit 1
    ;;
esac

sleep 5
for u in https://dexsite.it/ https://www.dexsite.it/ https://dexsite.it/login https://dexsite.it/sitemap.xml; do
  printf '  %s -> ' "$u"
  curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' "$u"
done
