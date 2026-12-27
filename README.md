# ULTRON — Mansão de Agentes

Central de operações visual de Alessandro Fajard: uma residência original à beira do oceano, com agentes nomeados, estações de trabalho e ULTRON como interlocutor.

## Abrir a mansão
- Abra `index.html` no navegador, ou execute `node server.mjs` (Node.js 18+) e visite http://127.0.0.1:8787.
- A publicação estática pelo GitHub Pages é opcional (Settings → Pages → Deploy from a branch → main / root).
- Projetos vinculados: [KLEOS](https://github.com/Fajard-Creator/saint-seiya-idle) e [Clareza Financeira — Teste](https://github.com/Fajard-Creator/Clareza-Financeira---Teste).

## Comandos
Escolha projeto e agente, escreva ou dite uma tarefa para ULTRON. Ele identifica também nomes explícitos de projeto/agente no texto. Na página estática a tarefa fica na fila **local deste navegador**; o botão cria uma issue após confirmação no GitHub. Isso não inicia um modelo automaticamente. ULTRON nesta versão é um roteador de comandos, não um modelo de linguagem autônomo. O botão Testar movimento é uma simulação declarada.

## Ponte local (execução real)
1. Tenha os clones locais dos projetos e Node.js 18+.
2. Instale/autentique por conta própria os CLIs que já usa (por exemplo Codex e Claude Code). Confira a sintaxe do seu CLI e as condições/limites da sua conta. Não há chamadas a APIs pagas neste projeto; a execução por CLI pode consumir sua assinatura ou créditos.
3. Copie `ultron.local.example.json` para `ultron.local.json` (ignorado pelo Git). Configure caminhos absolutos, executáveis e argumentos. Cada lista de argumentos deve conter exatamente um marcador `{task}` separado. O servidor não usa shell. Não coloque senhas, tokens ou dados financeiros em arquivos públicos.
4. Após revisar permissões e custos, altere `enabled` para `true`. Execute `node server.mjs`; abra a URL local e envie tarefas. O servidor escuta apenas em 127.0.0.1 e rejeita POSTs de outras origens. As tarefas são serializadas por projeto para evitar trabalho simultâneo no mesmo clone; use branches/worktrees próprios para colaboração paralela.
5. Veja o resultado no terminal do CLI. Ao iniciar, o agente ganha status working, anda até a sala; ao encerrar, retorna ao lounge. A ponte é volátil: ao fechar, os estados são perdidos.

## Sessões externas (ChatGPT/Codex/Claude)
GitHub não conhece o estado de pensamento de uma sessão externa. Para mostrar um agente em atividade, a própria sessão ou integração precisa escrever seu status no repositório da mansão seguindo AGENTS.md. A página consulta os arquivos a cada 15 segundos, assim como o status da ponte local quando disponível. Commits dos projetos são consultados separadamente e não são atribuídos a agentes. Nenhuma alteração foi feita no código dos projetos vinculados.

## Limitações da v0.2
Cena 3D WebGL com Three.js 0.160.0 pelo jsDelivr. Arraste para girar, use pinça ou roda para aproximar e selecione uma sala para enquadrar. Agentes e nomes iniciais são editáveis no código. Dados não sincronizados entre navegadores sem os arquivos de status; GitHub Pages não executa processos Node. A ponte local depende de CLIs e autorizações já existentes.
