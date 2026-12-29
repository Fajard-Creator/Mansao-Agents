# ULTRON — Mansão de Agentes

Central de operações visual: uma residência original à beira do oceano, com uma equipe que surge quando é criada, estações de trabalho e ULTRON como interlocutor.

![Vista aérea da mansão na falésia](preview.jpg)

## Abrir a mansão
- Abra `index.html` no navegador, ou execute `node server.mjs` (Node.js 18+) e visite http://127.0.0.1:8787.
- A publicação estática pelo GitHub Pages é opcional (Settings → Pages → Deploy from a branch → main / root).
- Projetos vinculados: [KLEOS](https://github.com/Fajard-Creator/saint-seiya-idle) e [Clareza Financeira — Teste](https://github.com/Fajard-Creator/Clareza-Financeira---Teste).

## Comandos
Escolha o projeto, escreva ou dite uma tarefa para ULTRON. Ele identifica também nomes explícitos de projeto no texto. Na página estática a tarefa fica na fila **local deste navegador**; o botão cria uma issue após confirmação no GitHub. Isso não inicia um modelo automaticamente. ULTRON nesta versão é um roteador de comandos, não um modelo de linguagem autônomo. A demonstração usa um roteiro separado e desabilita o envio de tarefas.

## Falar com os agentes

O nome de cada sala aparece sobre ela na visão geral e na planta. Clique no nome, ou diga "mostra a cozinha", para ir até lá. **Central → Mostrar o nome das salas** liga e desliga.

Clique em **Falar** ou aperte **V** (Chrome ou Edge). Exemplos: "Ultron, quem está trabalhando?", "o que a Arte fez?", "mostra a cozinha", "segue a Pesquisa", "coloca de noite". As respostas são faladas e vêm só dos arquivos públicos de status e histórico, sem gastar tokens. Um pedido de trabalho ("melhora a tela do KLEOS") preenche a Central para conferência e não aciona uma IA. O reconhecimento de voz é o do próprio navegador, que pode enviar o áudio ao fabricante dele. `voz.js` contém as frases e `tools/voz.cjs` testa sem microfone.

Clique em **Histórico** para ver o que cada agente entregou, onde o projeto avançou e a nota do Ultron, com filtros por agente e por projeto. Os registros ficam em `status/historico.json`, que é público: nada de dados pessoais nem textos de pedidos. `historico.js` desenha o painel e `tools/historico.cjs` testa.

## Ponte local (execução real)
1. Tenha os clones locais dos projetos e Node.js 18+.
2. Instale/autentique por conta própria os CLIs que já usa (por exemplo Codex e Claude Code). Confira a sintaxe do seu CLI e as condições/limites da sua conta. Não há chamadas a APIs pagas neste projeto; a execução por CLI pode consumir sua assinatura ou créditos.
3. Copie `ultron.local.example.json` para `ultron.local.json` (ignorado pelo Git). Configure caminhos absolutos, executáveis e argumentos. Cada lista de argumentos deve conter exatamente um marcador `{task}` separado. O servidor não usa shell. Não coloque senhas, tokens ou dados financeiros em arquivos públicos.
4. Após revisar permissões e custos, altere `enabled` para `true`. Execute `node server.mjs`; abra a URL local e envie tarefas. O servidor escuta apenas em 127.0.0.1 e rejeita POSTs de outras origens. As tarefas são serializadas por projeto para evitar trabalho simultâneo no mesmo clone; use branches/worktrees próprios para colaboração paralela.
5. Veja o resultado no terminal do CLI. Ao iniciar, Ultron ganha status working e vai para o Comando; ao encerrar, volta para o Arsenal. A ponte é volátil: ao fechar, os estados são perdidos.

## A casa

Inspirada na casa de Malibu do Homem de Ferro e na arquitetura de John Lautner, sem copiar uma planta oficial, que não existe. O Comando fica no centro, com 12 m de diâmetro, e o elevador de vidro liga os três níveis.

| Nível | Ambientes |
| --- | --- |
| Superior | Diretoria com dez lugares, suíte master, dois quartos, dois banheiros e galeria com vista para o Comando |
| Térreo | Comando, KLEOS com dez mesas, Clareza com quatro, sala, jantar, cozinha, terraço com lareira, jogos, academia e entrada |
| Subsolo | Arsenal do Ultron: doze armaduras, anel de montagem, bancada, painel de entregas e dois carros esportivos |

## Equipe

Não há agentes fixos. Quem aparece na casa foi criado de verdade por uma sessão do Claude Code. O agente entra pela porta da frente e vai para uma mesa do projeto. Ao terminar, continua morando na casa: senta no sofá, cozinha, joga sinuca, corre na esteira ou olha o mar, e troca de lugar de tempos em tempos. Essa rotina roda no navegador e não consome tokens.

`status/equipe.json` guarda até dez moradores, cada um com `slot` (0 a 9), `role`, `state`, `project` e `updatedAt`. As funções são uma lista fixa em `control.js`. Um trabalho sem notícia por 45 minutos é considerado encerrado. Se a sala do projeto lotar, os demais trabalham na Diretoria.

`tools/equipe-hook.sh` atualiza o arquivo sozinho a partir dos hooks do Claude Code: `PreToolUse` da ferramenta Agent chama `chamado`, `PostToolUse` da mesma ferramenta chama `conferido`, `SubagentStart` chama `entrou` e `SubagentStop` chama `saiu`. A descrição do pedido só serve para escolher a função e o projeto e nunca é publicada. Avisos simultâneos viram uma única publicação.

A página consulta os arquivos a cada 15 segundos, assim como o status da ponte local quando disponível. O GitHub Pages funciona sem credenciais.

## Ultron, o agente do comando

O androide de metal polido, com visual inspirado no Ultron dos quadrinhos, é um agente de verdade, com `status/ultron.json` próprio. Livre, ele circula pelo **Arsenal**, no subsolo. Quando o estado passa a `working`, sobe de elevador até o Comando, senta e trabalha até a tarefa terminar. Depois volta. Se ninguém estiver mexendo na página, a câmera acompanha o trajeto sozinha. Clique no retrato **Ultron** para acompanhar de perto e ler a tarefa atual. Clicar no androide abre a Central.

Sentado, ele abre dois painéis holográficos. O da esquerda mostra o projeto, a tarefa e as etapas, com a barra de progresso. O da direita muda conforme o trabalho: código sendo digitado, análise, testes, arte ou envio ao GitHub. Ultron digita no teclado ou mexe no painel com a mão, conforme a atividade. Os dados vêm de dois campos opcionais do status, `activity` (`code`, `review`, `test`, `art` ou `publish`) e `steps` (até cinco itens `{"t":"texto","done":true}`).

O estado chega pelo GitHub. A página consulta a cada 15 segundos, e o cache do GitHub às vezes acrescenta atraso.

`tools/ultron-hook.sh` liga a conversa ao personagem. Nos hooks do Claude Code, `UserPromptSubmit` chama `start`, `PostToolUse` chama `beat` e `Stop` chama `stop`. O script não lê nem publica o texto da conversa. A configuração fica na máquina da sessão, em `~/.claude/settings.json`, e precisa ser refeita em cada máquina nova.

## C3PO, o droide dourado

O C3PO é o Muse do dono na casa: um droide de protocolo dourado sólido, inspirado no C-3PO dos filmes — capacete dourado, olhos fotoreceptores redondos, boca gradeada, abdômen com fios expostos e membros segmentados — com `status/c3po.json` próprio. Quando o dono pede alguma coisa ao Muse, o estado passa a `working` e o C3PO caminha até a sala de trabalho do projeto (ou a Diretoria, para trabalho na própria Mansão), senta e trabalha até a tarefa terminar; depois volta a descansar pela casa. A página lê o arquivo a cada 5 segundos, e um selo dourado no topo mostra onde ele está. Clique no retrato **C3PO** para acompanhar de perto e ler a tarefa atual.

Na hierarquia da casa, o **Ultron é o presidente** e **JARVIS e C3PO são os vice-presidentes**, abaixo dele na pirâmide do ecossistema. Na equipe, o C3PO é o **arquiteto crítico** da casa: revisa o que está sendo construído, aponta problemas e melhorias possíveis na construção, na estrutura e na arquitetura, e entrega relatórios ao dono com achados priorizados por impacto x esforço. Ele propõe e reporta — mudanças estruturais na casa só entram com pedido ou aprovação do dono.

## Panorama do GitHub

Abra **Central → Panorama**. Cada projeto mostra o último commit, uma pendência recente se houver e os estados informados pelos agentes. A seção de atividade inclui links para até cinco registros recentes. Para solicitar uma leitura imediata, use **Atualizar**.

A página consulta os quatro commits mais recentes da branch monitorada e as dez issues ou PRs com atualização mais recente. A frequência é de 165 segundos por projeto cadastrado no cálculo do intervalo entre leituras globais (5 min 30 s com dois projetos). Uma consulta pode perder eventos intermediários. O limite de consultas públicas do GitHub é compartilhado por IP.

Ao abrir a página, a descoberta consulta os 100 repositórios públicos mais recentemente atualizados de Fajard-Creator. Nomes com Nucleus, IA ou AI como palavra separada entram sozinhos. Os outros aparecem em **Vincular projeto público**, com a escolha salva neste navegador. Novidades do GitHub aparecem na Central e no painel do Arsenal, e nunca fazem um agente parecer ocupado. A página nunca executa conteúdo obtido do GitHub.

## Apresentação 3D

A página usa WebGL 2 e uma cópia local do Three.js 0.160.0, com licença em `THREE-LICENSE.txt`. Use um navegador com aceleração gráfica e suporte a renderização HDR. A cena abre sem internet. A sincronização pública depende de conexão.

- **Tour 3D** mostra uma sequência de 14 tomadas com o roteiro simulado, sem exibir a central nem os detalhes das tarefas. Para voltar aos controles, pressione Esc ou clique em **Sair do tour**.

- Em **Demonstração**, nove agentes simulados chegam, trabalham no KLEOS, fazem reunião na Diretoria e depois descansam. Dura cerca de 114 segundos. Ao sair, a equipe real volta.
- Clique em um agente para acompanhá-lo e em **Mansão** para retornar. Arraste a cena para girar. Use a roda do mouse ou o gesto de pinça para aproximar.
- **Planta** mostra a casa de cima, e cada novo clique troca de andar. **Fachada** mostra a casa com as coberturas. **Arsenal** desce ao subsolo. Clique no piso ou use **Visitar sala** para enquadrar um dos 15 ambientes. Arraste com Shift, com o botão direito ou com dois dedos para deslocar o foco dentro da casa. **Comando** aproxima a mesa holográfica. Toque no robô central para abrir a central.
- O botão de iluminação alterna entre entardecer e noite. O alto-falante ativa som ambiente sintetizado.
- **Central** contém comandos, fila local e atividade dos repositórios. Antes de compartilhar a tela, entre em demonstração para ocultar as tarefas. A seleção do agente e o conteúdo do detalhe são limpos nas duas formas de saída. A sincronização continua em segundo plano.

## Desenvolvimento

`rotina.js` define os andares, os caminhos, os lugares de descanso e quem vai para onde. `villa.js` controla a equipe em cena e a câmera. `control.js` gerencia status e comandos. `interiors.js` monta o edifício, o mobiliário e o globo. `android.js` define os personagens, os retratos e a animação. `render.js` cuida da iluminação, dos reflexos e da composição final. O cenário costeiro combina uma falésia contínua, ondas procedurais e vegetação em profundidade. Os pisos do Comando e do Arsenal refletem o edifício em tempo real nos computadores. O script anterior `tools/villa.py` é legado e não atualiza esta versão.

Para uma verificação sem rede, execute `node tools/traffic.cjs` e `node tools/bridge.cjs`. O primeiro vive três horas de trabalho e descanso com onze pessoas e confere distância entre quem anda, folga até os móveis, tempo de chegada e uso de todos os lugares. O segundo simula a passagem de 25 minutos, a conclusão de um processo e a chegada de uma atualização externa. A ponte renova o horário do trabalho local ativo a cada consulta. O limite de 20 minutos continua valendo para arquivos de sessões externas.

Com o servidor local na porta 8787 (ou a porta configurada em `ULTRON_PORT`), Chrome instalado e `playwright-core` disponível para Node, execute `node tools/smoke.cjs`. O teste usa respostas simuladas do GitHub, cria nove agentes e confere que eles chegam às mesas, descansam depois e não somem. Também passa pelos andares, pela demonstração, pelo tour e pela Central. Execute `node tools/github.cjs` para verificar descoberta, novidades e leitura da equipe com dados simulados. A variável `CHROME` pode indicar o executável do Chromium.

Para exportar o tour localmente, execute `node tools/film.cjs` na raiz com Chrome, WebCodecs, `playwright-core` e `mp4-muxer@5.2.2`. O script grava uma versão sem áudio de 114 segundos em 2560 × 1440 a 30 fps e quatro imagens em `artifacts/`. A pasta é ignorada pelo Git. O arquivo `ULTRON-Tour-v2-1440p.mp4` fica separado do vídeo original. Outra exportação da mesma versão substitui o vídeo v2.

## Recursos gráficos

A prioridade é o notebook: resolução acima da tela, antisserrilhado de 4 amostras, sombras de 4096 pixels e reflexos em tempo real. Se a taxa cair, a resolução se ajusta sozinha. **Central → Qualidade** troca entre Alta e Leve. Celulares e tablets começam no pacote leve `mobile.js`; um notebook com tela de toque usa a qualidade alta. Ative **Central → Exibir FPS na cena**, feche a Central e navegue para medir os quadros no aparelho. Sombras dinâmicas e reflexos planares ficam reservados ao modo completo.

Para reconstruir o pacote móvel a partir de `materials.js`, use Chrome, `playwright-core` e `meshoptimizer@0.22.0` e execute `node tools/mobile-pack.cjs`. Com o servidor na porta 8787, `node tools/mobile-test.cjs` testa enquadramentos, navegação e custo de renderização no Chrome com tela e toque emulados. A variável `SITE` aceita outro endereço com barra final. O teste usa a GPU da máquina que executa o Chrome.

- A paisagem costeira foi gerada para este projeto. O pacote `materials.js` inclui essa imagem, os materiais, os modelos e as coordenadas de terra firme do [Natural Earth](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
- Os recursos CC0 da [Poly Haven](https://polyhaven.com/license) incluem [luz ambiente](https://polyhaven.com/a/wooden_lounge), [nogueira](https://polyhaven.com/a/black_walnut_veneer_02), [mármore](https://polyhaven.com/a/marble_01), [granito](https://polyhaven.com/a/granite_tile_02), [rocha](https://polyhaven.com/a/rock_face), [couro](https://polyhaven.com/a/brown_leather), [sofá](https://polyhaven.com/a/sofa_02), [poltrona](https://polyhaven.com/a/modern_arm_chair_01), [cadeira de estar](https://polyhaven.com/a/mid_century_lounge_chair), [cadeira de jantar](https://polyhaven.com/a/dining_chair_02), [vasos](https://polyhaven.com/a/potted_plant_02), [suculentas](https://polyhaven.com/a/potted_plant_04) e [samambaias](https://polyhaven.com/a/fern_02).
- Os pacotes já estão prontos. Para reconstruí-los no Windows, execute `node caminho/para/tools/assets.cjs` em uma pasta temporária com curl. Volte à raiz do projeto e execute `node tools/pack.cjs caminho/temporario/materials caminho/para/node_modules` com `three@0.160.0` e `esbuild@0.25.5`. O script recria `materials.js` e os módulos do Three.js em `addons.js`.
