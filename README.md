# ULTRON — Mansão de Agentes

Central de operações visual: uma residência original à beira do oceano, com agentes nomeados, estações de trabalho e ULTRON como interlocutor.

![Vista aérea da mansão na falésia](preview.jpg)

## Abrir a mansão
- Abra `index.html` no navegador, ou execute `node server.mjs` (Node.js 18+) e visite http://127.0.0.1:8787.
- A publicação estática pelo GitHub Pages é opcional (Settings → Pages → Deploy from a branch → main / root).
- Projetos vinculados: [KLEOS](https://github.com/Fajard-Creator/saint-seiya-idle) e [Clareza Financeira — Teste](https://github.com/Fajard-Creator/Clareza-Financeira---Teste).

## Comandos
Escolha projeto e agente, escreva ou dite uma tarefa para ULTRON. Ele identifica também nomes explícitos de projeto/agente no texto. Na página estática a tarefa fica na fila **local deste navegador**; o botão cria uma issue após confirmação no GitHub. Isso não inicia um modelo automaticamente. ULTRON nesta versão é um roteador de comandos, não um modelo de linguagem autônomo. A demonstração usa um roteiro separado e desabilita o envio de tarefas.

## Ponte local (execução real)
1. Tenha os clones locais dos projetos e Node.js 18+.
2. Instale/autentique por conta própria os CLIs que já usa (por exemplo Codex e Claude Code). Confira a sintaxe do seu CLI e as condições/limites da sua conta. Não há chamadas a APIs pagas neste projeto; a execução por CLI pode consumir sua assinatura ou créditos.
3. Copie `ultron.local.example.json` para `ultron.local.json` (ignorado pelo Git). Configure caminhos absolutos, executáveis e argumentos. Cada lista de argumentos deve conter exatamente um marcador `{task}` separado. O servidor não usa shell. Não coloque senhas, tokens ou dados financeiros em arquivos públicos.
4. Após revisar permissões e custos, altere `enabled` para `true`. Execute `node server.mjs`; abra a URL local e envie tarefas. O servidor escuta apenas em 127.0.0.1 e rejeita POSTs de outras origens. As tarefas são serializadas por projeto para evitar trabalho simultâneo no mesmo clone; use branches/worktrees próprios para colaboração paralela.
5. Veja o resultado no terminal do CLI. Ao iniciar, o agente ganha status working, anda até a sala; ao encerrar, retorna ao lounge. A ponte é volátil: ao fechar, os estados são perdidos.

## Sessões externas (ChatGPT/Codex/Claude)
GitHub não conhece o estado de pensamento de uma sessão externa. Para mostrar um agente em atividade, a própria sessão ou integração precisa escrever seu status no repositório da mansão seguindo AGENTS.md. A página consulta os arquivos a cada 15 segundos, assim como o status da ponte local quando disponível. O GitHub Pages funciona sem credenciais. A ponte de execução local aceita apenas Kleos e Clareza configurados pelo operador.

## Ultron, o agente do comando

O androide de metal polido, com visual inspirado no Ultron dos quadrinhos, é um agente de verdade, com `status/ultron.json` próprio. Livre, ele espera no anel de montagem da **Oficina**. Quando o estado passa a `working`, atravessa a casa a pé até o Comando, senta e trabalha até a tarefa terminar. Depois volta. Se ninguém estiver mexendo na página, a câmera acompanha o trajeto sozinha. Clique no retrato **Ultron** para acompanhar de perto e ler a tarefa atual. Clicar no androide abre a Central.

Sentado, ele abre dois painéis holográficos. O da esquerda mostra o projeto, a tarefa e as etapas, com a barra de progresso. O da direita muda conforme o trabalho: código sendo digitado, análise, testes, arte ou envio ao GitHub. Ultron digita no teclado ou mexe no painel com a mão, conforme a atividade. Os dados vêm de dois campos opcionais do status, `activity` (`code`, `review`, `test`, `art` ou `publish`) e `steps` (até cinco itens `{"t":"texto","done":true}`).

O estado chega pelo GitHub. A página consulta a cada 15 segundos, e o cache do GitHub às vezes acrescenta atraso.

`tools/ultron-hook.sh` liga a conversa ao personagem. Nos hooks do Claude Code, `UserPromptSubmit` chama `start`, `PostToolUse` chama `beat` e `Stop` chama `stop`. O script não lê nem publica o texto da conversa. A configuração fica na máquina da sessão, em `~/.claude/settings.json`, e precisa ser refeita em cada máquina nova.

## Oficina

Ocupa o lugar da antiga piscina. Tem o anel de montagem, dois braços robóticos, quatro armaduras em cápsulas, uma bancada e o painel **Entregas**, que lista os commits, issues e PRs públicos mais recentes dos projetos monitorados.

## Panorama do GitHub

Abra **Central → Panorama**. Cada projeto mostra o último commit, uma pendência recente se houver e os estados informados pelos agentes. A seção de atividade inclui links para até cinco registros recentes. Para solicitar uma leitura imediata, use **Atualizar**.

A página consulta os quatro commits mais recentes da branch monitorada e as dez issues ou PRs com atualização mais recente. A frequência é de 165 segundos por projeto cadastrado no cálculo do intervalo entre leituras globais (5 min 30 s com dois projetos). Uma consulta pode perder eventos intermediários. O limite de consultas públicas do GitHub é compartilhado por IP.

Forge acompanha KLEOS e Iris acompanha Clareza Teste. Ao abrir a página, a descoberta consulta os 100 repositórios públicos mais recentemente atualizados de Fajard-Creator. Nomes com Nucleus usam Atlas e nomes com IA ou AI como palavra separada usam Nyx. Outros repositórios públicos aparecem em **Vincular projeto público**, com escolha de monitor salva neste navegador. Projetos adicionais compartilham as estações do laboratório ou do estúdio.

Um evento novo leva o monitor à estação por 45 segundos. A carga inicial só dispara movimento para eventos dos últimos dois minutos. Para direcionar uma atualização, comece o título da issue ou do PR, ou a mensagem de commit, com `[ULTRON / Nyx]`, substituindo Nyx por Ultron, Atlas, Forge ou Iris conforme necessário. Clique no retrato para conferir a fonte. O monitor não recebe autoria pelo evento. Uma execução confirmada tem prioridade. A página nunca executa conteúdo obtido do GitHub.

## Apresentação 3D

A página usa WebGL 2 e uma cópia local do Three.js 0.160.0, com licença em `THREE-LICENSE.txt`. Use um navegador com aceleração gráfica e suporte a renderização HDR. A cena abre sem internet. A sincronização pública depende de conexão.

- **Tour 3D** mostra uma sequência de 12 tomadas com o roteiro simulado, sem exibir a central nem os detalhes das tarefas. Para voltar aos controles, pressione Esc ou clique em **Sair do tour**.

- Em **Demonstração**, as quatro pessoas saem do lounge, caminham até KLEOS e Clareza, visitam a sala executiva e retornam. A simulação leva cerca de 114 segundos em condições normais. Ao sair, as posições anteriores são restauradas e as rotas voltam a seguir os estados dos agentes.
- Clique em um agente para acompanhá-lo e em **Mansão** para retornar. Arraste a cena para girar. Use a roda do mouse ou o gesto de pinça para aproximar.
- Use **Planta** para olhar de cima e **Lateral** para ver as coberturas. Clique no piso ou use **Visitar sala** para enquadrar um dos nove ambientes. Arraste com Shift, com o botão direito ou com dois dedos para deslocar o foco dentro da casa. **Comando** aproxima a mesa holográfica. Toque no robô central para abrir a central.
- O botão de iluminação alterna entre entardecer e noite. O alto-falante ativa som ambiente sintetizado.
- **Central** contém comandos, fila local e atividade dos repositórios. Antes de compartilhar a tela, entre em demonstração para ocultar as tarefas. A seleção do agente e o conteúdo do detalhe são limpos nas duas formas de saída. A sincronização continua em segundo plano.

## Desenvolvimento

`villa.js` controla as rotas e a câmera. `control.js` gerencia status e comandos. `interiors.js` monta o edifício, o mobiliário e o globo. `android.js` define os personagens, os retratos e a animação. `render.js` cuida da iluminação, dos reflexos e da composição final. O cenário costeiro combina uma falésia contínua, ondas procedurais e vegetação em profundidade. O piso da Oficina reflete o edifício em tempo real nos computadores. O script anterior `tools/villa.py` é legado e não atualiza esta versão.

Para uma verificação sem rede, execute `node tools/traffic.cjs`, `node tools/walk.cjs` e `node tools/bridge.cjs`. O primeiro simula o trânsito com partidas desencontradas a 30, 60, 90 e 120 fps. O segundo confere a caminhada do Ultron, sozinho e com a equipe no salão. O terceiro simula a passagem de 25 minutos, a conclusão de um processo e a chegada de uma atualização externa. A ponte renova o horário do trabalho local ativo a cada consulta. O limite de 20 minutos continua valendo para arquivos de sessões externas.

Com o servidor local na porta 8787 (ou a porta configurada em `ULTRON_PORT`), Chrome instalado e `playwright-core` disponível para Node, execute `node tools/smoke.cjs`. O teste usa respostas simuladas do GitHub, percorre as alas e verifica a distância entre os personagens, os controles de apresentação, o áudio e a central. Não envia tarefas. Execute também `node tools/github.cjs` para verificar descoberta, prioridade, atribuição de issues e expiração com dados simulados. A variável `CHROME` pode indicar o executável do Chromium.

Para exportar o tour localmente, execute `node tools/film.cjs` na raiz com Chrome, WebCodecs, `playwright-core` e `mp4-muxer@5.2.2`. O script grava uma versão sem áudio de 114 segundos em 2560 × 1440 a 30 fps e quatro imagens em `artifacts/`. A pasta é ignorada pelo Git. O arquivo `ULTRON-Tour-v2-1440p.mp4` fica separado do vídeo original. Outra exportação da mesma versão substitui o vídeo v2.

## Recursos gráficos

Em telas de toque, a mansão carrega o pacote leve `mobile.js` e ajusta a resolução com base na taxa de quadros. Ative **Central → Exibir FPS na cena**, feche a Central e navegue para medir os quadros no aparelho. A piscina usa um reflexo animado da paisagem. Sombras dinâmicas e reflexos planares ficam reservados ao modo completo.

Para reconstruir o pacote móvel a partir de `materials.js`, use Chrome, `playwright-core` e `meshoptimizer@0.22.0` e execute `node tools/mobile-pack.cjs`. Com o servidor na porta 8787, `node tools/mobile-test.cjs` testa enquadramentos, navegação e custo de renderização no Chrome com tela e toque emulados. A variável `SITE` aceita outro endereço com barra final. O teste usa a GPU da máquina que executa o Chrome.

- A paisagem costeira foi gerada para este projeto. O pacote `materials.js` inclui essa imagem, os materiais, os modelos e as coordenadas de terra firme do [Natural Earth](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
- Os recursos CC0 da [Poly Haven](https://polyhaven.com/license) incluem [luz ambiente](https://polyhaven.com/a/wooden_lounge), [nogueira](https://polyhaven.com/a/black_walnut_veneer_02), [mármore](https://polyhaven.com/a/marble_01), [granito](https://polyhaven.com/a/granite_tile_02), [rocha](https://polyhaven.com/a/rock_face), [couro](https://polyhaven.com/a/brown_leather), [sofá](https://polyhaven.com/a/sofa_02), [poltrona](https://polyhaven.com/a/modern_arm_chair_01), [cadeira de estar](https://polyhaven.com/a/mid_century_lounge_chair), [cadeira de jantar](https://polyhaven.com/a/dining_chair_02), [vasos](https://polyhaven.com/a/potted_plant_02), [suculentas](https://polyhaven.com/a/potted_plant_04) e [samambaias](https://polyhaven.com/a/fern_02).
- Os pacotes já estão prontos. Para reconstruí-los no Windows, execute `node caminho/para/tools/assets.cjs` em uma pasta temporária com curl. Volte à raiz do projeto e execute `node tools/pack.cjs caminho/temporario/materials caminho/para/node_modules` com `three@0.160.0` e `esbuild@0.25.5`. O script recria `materials.js` e os módulos do Three.js em `addons.js`.
