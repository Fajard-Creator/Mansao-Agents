#!/usr/bin/env bash
# Atualiza status/ultron.json na main pelo GitHub CLI.
# Uso: tools/ultron-status.sh working kleos "Revisar desempenho" test "+Ler o código" "Medir" "Corrigir"
#      tools/ultron-status.sh idle
# Atividades: code, review, test, art, publish. Etapas com "+" na frente já estão prontas.
# O texto fica público: não inclua dados pessoais, segredos ou finanças.
set -euo pipefail
state=${1:?estado: working, completed, blocked, queued ou idle}
project=${2:-} task=${3:-} activity=${4:-}
shift $(($# < 4 ? $# : 4))
api=repos/Fajard-Creator/Mansao-Agents/contents/status/ultron.json
json=$(jq -nc --arg s "$state" --arg p "$project" --arg t "$task" --arg a "$activity" \
  --arg u "$(date -u +%FT%TZ)" '
  {state:$s,project:(if $p=="" then null else $p end),task:$t,updatedAt:$u}
  + (if $a=="" then {} else {activity:$a} end)
  + (if ($ARGS.positional|length)==0 then {} else
      {steps:[$ARGS.positional[]|{t:ltrimstr("+"),done:startswith("+")}]} end)' --args -- "$@")
if [ -n "${DRY_RUN:-}" ]; then printf '%s\n' "$json"; exit; fi
sha=$(gh api "$api?ref=main" --jq .sha)
gh api -X PUT "$api" -f message="Ultron: $state${project:+ · $project}" -f branch=main \
  -f sha="$sha" -f content="$(printf '%s\n' "$json" | base64 | tr -d '\n')" --jq .commit.sha
