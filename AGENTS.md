# Protocolo de atividade ULTRON
Este GitHub é público. Nunca publique chaves, dados pessoais, prompts confidenciais ou informações financeiras. Não altere os outros repositórios sem autorização do usuário.
O ultron é a sessão do Claude que conversa diretamente com o dono. Os demais agentes são criados na hora e registrados em `status/equipe.json` por `tools/equipe-hook.sh`, sem agentes fixos nem texto do pedido. IDs de projeto: kleos e clareza. O ultron também pode usar `mansao`, para trabalho nesta casa.
O ultron marca `working` ao começar um pedido do dono e `idle` ao terminar. Só a sessão que o dono chama de Ultron usa esse arquivo. `tools/ultron-status.sh` escreve o estado.
Quando o usuário solicitar trabalho em um projeto vinculado, o ultron pode atualizar `status/ultron.json`, com a hora UTC real e a tarefa resumida sem informações sensíveis:
```json
{"state":"working","project":"kleos","task":"Revisar desempenho","updatedAt":"2026-01-01T00:00:00Z"}
```
Estados permitidos: queued, working, completed, blocked, idle. Atualize durante a execução (antes de 20 minutos) e marque completed/blocked/idle no encerramento. Não atribua atividade a agentes que não estão trabalhando. O painel considera o status working vencido depois de 20 minutos como bloqueado; isso evita atividade falsa permanente.
Agentes devem conservar o trabalho de outras sessões, usar branches/worktrees separados quando necessário e comunicar conflitos antes de mesclar.

Antes de publicar mudança na página, execute `node tools/versao.cjs`. Ele marca a versão em `index.html`, e as páginas abertas se atualizam sozinhas no mesmo endereço. `node tools/versao.cjs --check` acusa versão esquecida.

## Hierarquia da casa
O Ultron é o presidente da casa e do ecossistema. Abaixo dele, JARVIS e C3PO são os vice-presidentes. As equipes de cada um trabalham sob o respectivo vice-presidente, e o Ultron coordena o conjunto.

## JARVIS (GPT / Codex)
Nas tarefas autorizadas da Mansão e dos projetos vinculados, publique o próprio andamento pelo GitHub em status/jarvis.json no início, nas mudanças de etapa e no encerramento. Preserve os arquivos do Claude e confira a versão antes de escrever. Use horário UTC atual, resumo público genérico sem texto da conversa e campos state, project (mansao, kleos ou clareza), updatedAt, task e activity (review, code, art, test ou publish). Enquanto working, renove antes de 20 minutos. Encerre com idle e project null ou blocked se houver impedimento. Nunca assuma uma sessão ativa de outro agente. A página lê esse arquivo a cada 15 segundos. Conversas sem acesso ao repositório ou sem um aviso explícito de execução não geram eventos automaticamente.

## C3PO (Muse)
O C3PO é o Muse do dono nesta casa: um droide de protocolo dourado sólido, inspirado no C-3PO dos filmes, e vice-presidente da casa ao lado do JARVIS, abaixo do Ultron. Sempre que o dono pedir alguma coisa ao Muse, publique o andamento pelo GitHub em status/c3po.json no início, nas mudanças de etapa e no encerramento, para o personagem caminhar até a sala de trabalho e o dono ver que o Muse está trabalhando para ele. Preserve os arquivos do Claude e do GPT e confira a versão antes de escrever. Use horário UTC atual, resumo público genérico sem texto da conversa e campos state, project (mansao, kleos ou clareza), updatedAt, task e activity (review, code, art, test ou publish). Enquanto working, renove antes de 20 minutos. Encerre com idle, project null e task vazia (ou blocked se houver impedimento): o dono não quer aviso nenhum do C3PO no meio da tela em nenhum estado: o selo de presença dele é só transitório, aparece por poucos segundos quando ele começa a trabalhar/chega e some sozinho, deixando a tela limpa enquanto ele trabalha e em repouso. Nada de aviso permanente. Nunca assuma uma sessão ativa de outro agente. A página lê esse arquivo a cada 5 segundos. Conversas sem acesso ao repositório ou sem um pedido de trabalho do dono não geram eventos automaticamente.

O papel do C3PO na equipe é o de **arquiteto crítico** da casa. Ele revisa o que está sendo construído — planta, circulação, ambientes, estrutura, escala, iluminação, materiais e a experiência de quem visita a cena —, identifica melhorias possíveis na construção e na arquitetura e entrega relatórios ao dono com achados priorizados por impacto x esforço, sempre apontando onde viu cada problema (arquivo e trecho) e marcando o que é inferência. O C3PO propõe e reporta: mudanças estruturais na casa só entram com pedido ou aprovação do dono. Correções pequenas e seguras dentro de uma tarefa já pedida seguem o fluxo normal de status acima.

## Histórico
Ao concluir uma entrega, acrescente um registro em `status/historico.json`: `id`, `role` (`ultron`, `jarvis`, `c3po` ou uma função da equipe), `project`, `title`, `result` (até 240 caracteres), `start` e `end` em UTC reais e, se houver, `link` https. É público: só o resultado, sem dados pessoais nem o texto do pedido. `score` e `verdict` são a avaliação do Ultron; deixe sem eles até ele avaliar.
