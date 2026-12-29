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
# Monta o commit sobre a main remota sem tocar nos arquivos abertos nesta pasta.
cd "$(dirname "$0")/.."
export GIT_INDEX_FILE; GIT_INDEX_FILE=$(mktemp -u)
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
for _ in 1 2 3; do
  git fetch -q origin main
  base=$(git rev-parse FETCH_HEAD)
  git read-tree "$base"
  blob=$(printf '%s\n' "$json" | git hash-object -w --stdin)
  git update-index --add --cacheinfo "100644,$blob,status/ultron.json"
  commit=$(git commit-tree "$(git write-tree)" -p "$base" -m "Ultron: $state${project:+ · $project}${COMMIT_TRAILER:+

$COMMIT_TRAILER}")
  if git push -q origin "$commit:refs/heads/main"; then
    mkdir -p "$HOME/.cache" && printf '%s\n' "$json" > "$HOME/.cache/ultron-status.json"
    echo "$commit"
    exit
  fi
done
exit 1
