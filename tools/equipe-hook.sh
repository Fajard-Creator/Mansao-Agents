#!/usr/bin/env bash
# Faz os agentes aparecerem na mansão. O Claude Code chama este script sozinho:
#   chamado  antes de criar um agente      -> guarda só a função (arte, testes...)
#   entrou   quando o agente começa        -> entra na casa e vai trabalhar
#   conferido depois de criado             -> confirma a função de cada um
#   saiu     quando o agente termina       -> continua na casa, descansando
# A descrição do pedido serve para escolher uma função desta lista e é descartada.
set -u
here=$(cd "$(dirname "$0")" && pwd)
input=$(cat 2>/dev/null || true)
cache="$HOME/.cache/ultron-equipe"
mkdir -p "$cache"
team="$cache/equipe.json"
field() { jq -r "$1 // empty" <<<"$input" 2>/dev/null; }
now() { date -u +%FT%TZ; }
# minúsculas e sem acento, em qualquer idioma do sistema
plain() { python3 -c 'import sys,unicodedata as u;print("".join(c for c in u.normalize("NFD",sys.stdin.buffer.read().decode("utf-8","ignore").lower()) if not u.combining(c)))'; }

exec 9>"$cache/lista.lock"
flock -w 60 9 || exit 0
if [ ! -s "$team" ]; then
  git -C "$here/.." fetch -q origin main 2>/dev/null
  git -C "$here/.." show FETCH_HEAD:status/equipe.json > "$team" 2>/dev/null || echo '{"agents":[]}' > "$team"
fi
# Escolhe a função e o projeto pelo título. O texto do pedido não é guardado.
classifica() {
  text=$(field '(.tool_input.description // "") + " " + (.tool_input.subagent_type // "") + " " + (.tool_input.prompt // "")[0:600]' |
    plain)
  head=$(field '.tool_input.description // ""' | plain)
  role=geral
  # A primeira função que combina com o título vence.
  while IFS='|' read -r id words; do
    if grep -qE "$words" <<<"$head"; then role=$id; break; fi
  done <<'R'
engenharia|engenh|tecnolog|automac|instalac
arte|\barte|grafic|visual|sprite|\banima|design|cenario|paisag
interface|interface|\btela|menu|progress|naveg|camera|\bhud\b|\bux\b|\bui\b
combate|combate|golpe|moveset|batalha|luta|habilidade
personagens|personage|elenco|heroi|cavaleiro|chefe
dados|balance|dados|econom|planilha|numero
testes|test|qa|valida
revisao|revis|critic|review|audit
arquitetura|arquitet|\bplant|\bplan\b|estrutura
pesquisa|pesquis|explor|busca|search|research|web|fetch|guide
codigo|codig|code|program|implement|corrig|bug|fix|refator
R
  # O título decide primeiro. Caminhos de pasta não contam como assunto.
  grep -qE 'kleos|cleus|clareza|mansao' <<<"$head" && text=$head
  text=$(sed -E 's#[^ ]*/[^ ]*##g' <<<"$text")
  case "$text" in
    *kleos*|*cleus*|*"saint-seiya"*|*"saint seiya"*) project=kleos ;;
    *clareza*) project=clareza ;;
    *mansao*) project=mansao ;;
    *) case "$(field .cwd)" in
         *saint-seiya*) project=kleos ;;
         *[Cc]lareza*) project=clareza ;;
         *) project=mansao ;;
       esac ;;
  esac
}

case ${1:-} in
  chamado)
    classifica
    printf '%s %s\n' "$role" "$project" >> "$cache/fila" ;;
  conferido)
    # Vários criados juntos podem entrar fora de ordem. Aqui o programa diz quem é quem.
    agent=$(field .tool_response.agentId); [ -n "$agent" ] || exit 0
    classifica
    jq -c --arg r "$role" --arg p "$project" --arg id "$agent" '
      ([.agents[] | select(.run == $id)][0]) as $me
      | if $me == null then . else
          ([.agents[] | select(.role == $r and .run != $id and .state == "working" and (.ok | not))][0]) as $other
          | .agents |= map(
              if $me.role == $r then (if .run == $id then .project = $p | .ok = true else . end)
              elif $other != null and .slot == $other.slot then .run = $id | .project = $p | .ok = true
              elif $other != null and .slot == $me.slot then .run = $other.run | .project = $other.project
              elif .run == $id then .role = $r | .project = $p | .ok = true
              else . end)
        end' "$team" > "$team.new" && mv "$team.new" "$team" ;;
  entrou)
    # Agentes internos do próprio programa não têm tipo.
    agent=$(field .agent_id); [ -n "$agent" ] && [ -n "$(field .agent_type)" ] || exit 0
    if ! grep -q "\"run\":\"$agent\"" "$team"; then
      read -r role project < <(head -n1 "$cache/fila" 2>/dev/null || true) || true
      sed -i 1d "$cache/fila" 2>/dev/null
    fi
    # Volta quem já tem a função. Depois vem gente nova e, com a casa cheia, quem descansa.
    jq -c --arg r "${role:-geral}" --arg p "${project:-kleos}" --arg id "$agent" --arg u "$(now)" '
      def idle: .state != "working";
      .agents as $a
      | ([$a[] | select(.run == $id) | .slot][0]
         // [$a[] | select(idle and .role == $r) | .slot][0]
         // ([range(0;10)] - [$a[].slot])[0]
         // [$a[] | select(idle) | .slot][0]) as $slot
      | if $slot == null then .
        elif any($a[]; .run == $id) then
          .agents |= map(if .run == $id then .state = "working" | .project = (.last // $p) | .updatedAt = $u else . end)
        else
          .agents = ([$a[] | select(.slot != $slot)]
            + [{slot:$slot,role:$r,state:"working",project:$p,updatedAt:$u,run:$id}] | sort_by(.slot))
        end' "$team" > "$team.new" && mv "$team.new" "$team" ;;
  saiu)
    agent=$(field .agent_id); [ -n "$agent" ] || exit 0
    grep -q "\"run\":\"$agent\"" "$team" || exit 0
    jq -c --arg id "$agent" --arg u "$(now)" '
      .agents |= map(if .run == $id then .state = "idle" | .last = .project | .project = null | .updatedAt = $u else . end)' \
      "$team" > "$team.new" && mv "$team.new" "$team" ;;
esac
[ "${1:-}" = chamado ] && exit 0
flock -u 9
[ -n "${DRY_RUN:-}" ] && exit 0
# Vários avisos juntos viram uma publicação só: quem espera acha a lista já enviada.
exec 8>"$cache/envio.lock"
flock -w 80 8 || exit 0
out=$(mktemp); trap 'rm -f "$out"' EXIT
flock 9; jq '.agents |= map({slot,role,state,project,updatedAt})' "$team" > "$out"; flock -u 9
cmp -s "$out" "$cache/enviado.json" && exit 0
busy=$(jq '[.agents[]|select(.state=="working")]|length' "$out")
"$here/publicar.sh" "Equipe: $busy trabalhando" "status/equipe.json=$out" >/dev/null 2>&1 && cp "$out" "$cache/enviado.json"
exit 0
