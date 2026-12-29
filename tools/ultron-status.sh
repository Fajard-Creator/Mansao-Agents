#!/usr/bin/env bash
# Atualiza status/ultron.json na main com git push.
# Uso: tools/ultron-status.sh working kleos "Revisar desempenho" test "+Ler o código" "Medir" "Corrigir"
#      tools/ultron-status.sh idle
# Atividades: code, review, test, art, publish. Etapas com "+" na frente já estão prontas.
# O texto fica público: não inclua dados pessoais, segredos ou finanças.
set -euo pipefail
state=${1:?estado: working, completed, blocked, queued ou idle}
project=${2:-} task=${3:-} activity=${4:-}
shift $(($# < 4 ? $# : 4))
json=$(jq -nc --arg s "$state" --arg p "$project" --arg t "$task" --arg a "$activity" \
  --arg u "$(date -u +%FT%TZ)" '
  {state:$s,project:(if $p=="" then null else $p end),task:$t,updatedAt:$u}
  + (if $a=="" then {} else {activity:$a} end)
  + (if ($ARGS.positional|length)==0 then {} else
      {steps:[$ARGS.positional[]|{t:ltrimstr("+"),done:startswith("+")}]} end)' --args -- "$@")
if [ -n "${DRY_RUN:-}" ]; then printf '%s\n' "$json"; exit; fi
mkdir -p "$HOME/.cache"
file=$(mktemp); trap 'rm -f "$file"' EXIT
printf '%s\n' "$json" > "$file"
"$(dirname "$0")/publicar.sh" "Ultron: $state${project:+ · $project}" "status/ultron.json=$file"
cp "$file" "$HOME/.cache/ultron-status.json"
