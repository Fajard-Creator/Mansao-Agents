# Protocolo de atividade ULTRON
Este GitHub é público. Nunca publique chaves, dados pessoais, prompts confidenciais ou informações financeiras. Não altere os outros repositórios sem autorização do usuário.
Agentes: atlas e forge (GPT/Codex); nyx e iris (Claude). IDs de projeto: kleos e clareza.
Quando o usuário solicitar trabalho em um projeto vinculado, o agente que executar pode atualizar **somente seu próprio** arquivo `status/<id>.json`, com a hora UTC real e a tarefa resumida sem informações sensíveis:
```json
{"state":"working","project":"kleos","task":"Revisar desempenho","updatedAt":"2026-01-01T00:00:00Z"}
```
Estados permitidos: queued, working, completed, blocked, idle. Atualize durante a execução (antes de 20 minutos) e marque completed/blocked/idle no encerramento. Não atribua atividade a agentes que não estão trabalhando. O painel considera o status working vencido depois de 20 minutos como bloqueado; isso evita atividade falsa permanente.
Agentes devem conservar o trabalho de outras sessões, usar branches/worktrees separados quando necessário e comunicar conflitos antes de mesclar.
