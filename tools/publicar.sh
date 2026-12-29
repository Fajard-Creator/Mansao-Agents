#!/usr/bin/env bash
# Publica arquivos de status na main sem tocar nos arquivos abertos nesta pasta.
# Uso: tools/publicar.sh "mensagem" status/ultron.json=/caminho/local.json ...
set -euo pipefail
message=${1:?mensagem}; shift
cd "$(dirname "$0")/.."
export GIT_INDEX_FILE; GIT_INDEX_FILE=$(mktemp -u)
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
for try in 1 2 3 4 5; do
  git fetch -q origin main
  base=$(git rev-parse FETCH_HEAD)
  git read-tree "$base"
  for pair in "$@"; do
    blob=$(git hash-object -w "${pair#*=}")
    git update-index --add --cacheinfo "100644,$blob,${pair%%=*}"
  done
  tree=$(git write-tree)
  # Nada novo para publicar.
  [ "$tree" = "$(git rev-parse "$base^{tree}")" ] && exit 0
  commit=$(git commit-tree "$tree" -p "$base" -m "$message${COMMIT_TRAILER:+

$COMMIT_TRAILER}")
  if git push -q origin "$commit:refs/heads/main"; then
    echo "$commit"
    exit 0
  fi
  sleep "$try"
done
exit 1
