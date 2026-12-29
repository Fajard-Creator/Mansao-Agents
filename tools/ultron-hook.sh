#!/usr/bin/env bash
# Liga a conversa ao personagem. O Claude Code chama este script sozinho:
#   start  quando o dono manda mensagem  -> Ultron caminha até a mesa
#   beat   depois de cada ferramenta     -> mantém o status vivo (expira em 20 min)
#   stop   quando a resposta termina     -> Ultron volta para a oficina
# Nunca lê nem publica o texto da conversa.
set -u
here=$(cd "$(dirname "$0")" && pwd)
cat >/dev/null 2>&1 || true
mkdir -p "$HOME/.cache"
exec 9>"$HOME/.cache/ultron-hook.lock"
flock -w 60 9 || exit 0
last="$HOME/.cache/ultron-status.json"
[ -s "$last" ] || echo '{"state":"idle","updatedAt":"1970-01-01T00:00:00Z"}' > "$last"
state=$(jq -r .state "$last")
age=$(( $(date +%s) - $(date -d "$(jq -r .updatedAt "$last")" +%s) ))
send() { "$here/ultron-status.sh" "$@" >/dev/null 2>&1; }
case ${1:-} in
  start|beat)
    if [ "$state" != working ] || [ "$age" -gt 1200 ]; then
      send working mansao "Atendendo um pedido do dono" review
    elif [ "$age" -gt 480 ]; then
      # Mesma tarefa, horário novo.
      mapfile -t steps < <(jq -r '.steps[]? | (if .done then "+" else "" end) + .t' "$last")
      send working "$(jq -r '.project // "mansao"' "$last")" "$(jq -r .task "$last")" \
        "$(jq -r '.activity // "code"' "$last")" ${steps[@]+"${steps[@]}"}
    fi ;;
  stop) [ "$state" = working ] && send idle ;;
esac
exit 0
