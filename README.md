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

## Ponte: mandar nas IAs por voz

O site é público e sozinho não aciona nenhuma IA. Quem faz isso é a ponte, um programa deste repositório que roda no computador do dono e chama os programas oficiais já instalados e com login feito:

| Na casa | Programa | Conta |
| --- | --- | --- |
| Ultron | Claude Code (`claude`) | Claude |
| JARVIS | Codex (`codex`) | ChatGPT |
| C3PO | Muse Code (`muse`) | Meta |

1. Tenha uma cópia desta pasta no computador e o Node.js 18 ou mais novo.
2. Abra `ligar-ponte.cmd` (Windows) ou execute `node server.mjs --ligar`. A janela diz quais IAs e projetos foram achados, e a mansão abre já ligada.
3. Na primeira vez o navegador pergunta se o site pode acessar este computador: permita.
4. Clique em **Falar** e diga, por exemplo, "JARVIS, revisa o código do KLEOS". A casa repete a ordem e só envia depois de "confirma". Também servem "todos, …", "cancela", "interrompe o JARVIS" e "repete". A resposta é lida em voz alta e fica inteira na Central, onde a ordem também pode ser escrita.

As cópias dos projetos são procuradas ao lado desta pasta. Se estiverem em outro lugar, copie `ultron.local.example.json` para `ultron.local.json` e escreva os caminhos.

Segurança: a ponte só escuta neste computador, só aceita ordens da mansão e exige uma chave guardada em `ponte.local.key`, fora do Git. O que foi falado nunca vira linha de comando. As IAs trabalham com as proteções dos próprios programas e recebem a regra de não publicar, instalar, gastar nem apagar sem autorização. Não há API paga, mas cada ordem consome o limite da assinatura daquela IA. Fechar a janela desliga tudo.

## A casa

Inspirada na casa de Malibu do Homem de Ferro e na arquitetura de John Lautner, sem copiar uma planta oficial, que não existe. O Comando fica no centro, com o planeta holográfico no vão que atravessa os andares. O elevador de vidro, as rampas e as escadas ligam os seis níveis, e a equipe entra pela porta da frente.

| Nível | Ambientes |
| --- | --- |
| Cobertura | Sala de Jogos, Bar do Poente, Observatório, Mirante e Horta, Spa, Base de Drones, Pórtico do Céu e dois quartos |
| 3º andar | Suíte Master, seis quartos (um deles do Doutor), Sala Íntima, Copa Íntima, Lavanderia e Rouparia |
| 2º andar | Sala de Estar, Cozinha, Sala de Jantar, Cinema, Academia, Jardim Interno, despensas e Terraço do Fogo |
| 1º andar | Diretoria, Escritório Executivo, Sala de Avaliação, Estúdio, Gravação, Laboratório do Doutor, Ateliê do C3PO e Quarto do JARVIS |
| Térreo | Comando, KLEOS, Clareza, Projetos Futuros, Núcleo de Servidores, Sala do Mar, Copa do Café, Entrada e Terraço do Mar |
| Subsolo | Arsenal com as armaduras, Câmara do Ultron, Oficina, Garagem, Núcleo de Energia, Câmara de Ensaios e Plataforma de Voo |

## Equipe

Não há agentes fixos. Quem aparece na casa foi criado de verdade por uma sessão do Claude Code. O agente entra pela porta da frente e vai para uma mesa do projeto. Ao terminar, continua morando na casa: senta no sofá, cozinha, joga sinuca, corre na esteira ou olha o mar, e troca de lugar de tempos em tempos. Essa rotina roda no navegador e não consome tokens.

`status/equipe.json` guarda até dez moradores, cada um com `slot` (0 a 9), `role`, `state`, `project` e `updatedAt`. As funções são uma lista fixa em `control.js`. Um trabalho sem notícia por 45 minutos é considerado encerrado. Se a sala do projeto lotar, os demais trabalham na Diretoria.

`tools/equipe-hook.sh` atualiza o arquivo sozinho a partir dos hooks do Claude Code: `PreToolUse` da ferramenta Agent chama `chamado`, `PostToolUse` da mesma ferramenta chama `conferido`, `SubagentStart` chama `entrou` e `SubagentStop` chama `saiu`. A descrição do pedido só serve para escolher a função e o projeto e nunca é publicada. Avisos simultâneos viram uma única publicação.

A página consulta os arquivos a cada 15 segundos, assim como o status da ponte local quando disponível. O GitHub Pages funciona sem credenciais.

## Ultron, o agente do comando

O corpo é uma escultura própria, no espírito do Ultron dos quadrinhos. Ele usa a **Forma final**; no detalhe do agente dá para vestir uma das armaduras do Arsenal e voltar. Ultron é um agente de verdade, com `status/ultron.json` próprio. Livre, ele circula pelo **Arsenal**, no subsolo. Quando o estado passa a `working`, sobe de elevador até o Comando, senta e trabalha até a tarefa terminar. Depois volta. Se ninguém estiver mexendo na página, a câmera acompanha o trajeto sozinha. Clique no retrato **Ultron** para acompanhar de perto e ler a tarefa atual. Clicar no androide abre a Central.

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
- **Planta** abre um andar visto de cima, e o seletor lateral troca de andar. **Fachada** mostra a casa por fora. **Arsenal** desce ao subsolo. Clique no piso ou use **Visitar sala** para enquadrar um ambiente. **Andar** (tecla C) percorre a casa em primeira pessoa, e **Ver pelos olhos**, no detalhe de um agente, mostra o que ele vê. Arraste com Shift, com o botão direito ou com dois dedos para deslocar o foco dentro da casa. **Comando** aproxima a mesa holográfica. Toque no robô central para abrir a central.
- O botão de iluminação alterna entre entardecer e noite. O alto-falante ativa som ambiente sintetizado.
- **Central** contém comandos, fila local e atividade dos repositórios. Antes de compartilhar a tela, entre em demonstração para ocultar as tarefas. A seleção do agente e o conteúdo do detalhe são limpos nas duas formas de saída. A sincronização continua em segundo plano.

## Desenvolvimento

A planta está em `casa/planta.json`; `casa/planta.js` a lê e `casa/casa.js` e `casa/exterior.js` constroem o edifício. `casa/mobilia.js`, `casa/tecnologia.js`, `casa/pessoas.js` e `casa/robos.js` colocam móveis, painéis, equipe e androides. `casa/vida.js` decide quem vai para onde, `casa/locomocao.js` anda sem atravessar ninguém e `casa/camera.js` cuida da câmera. `casa/render.js` faz luz, reflexos e composição final. `villa.js` junta tudo e `control.js` gerencia status e comandos. Modelos e texturas ficam em `recursos/`.

Depois de mudar `casa/planta.json`, gere os caminhos de novo com `node casa/planta.js casa/planta.json casa/navegacao.json`. Antes de publicar, execute `node tools/versao.cjs`.

Para uma verificação sem rede, execute `node tools/traffic.cjs` e `node tools/bridge.cjs`. O primeiro confere que todos os lugares têm caminho desde a porta da frente e faz dezesseis pessoas circularem por seis minutos sem ninguém ficar preso. O segundo abre a ponte de verdade com três programas de mentira e confere a chave, a fila, o cancelamento e o texto entregue. A ponte renova o horário do trabalho local ativo a cada consulta. O limite de 20 minutos continua valendo para arquivos de sessões externas.

Com o servidor local na porta 8787 (ou a porta configurada em `ULTRON_PORT`), Chrome instalado e `playwright-core` disponível para Node, execute `node tools/smoke.cjs` (ou só uma parte: `equipe`, `jarvis`, `andares` ou `demo`). O teste usa respostas simuladas do GitHub, cria nove agentes e confere que eles chegam às mesas, descansam depois e não somem. Também passa pelos andares, pela demonstração, pelo tour e pela Central. Execute `node tools/github.cjs` para verificar descoberta, novidades e leitura da equipe com dados simulados. A variável `CHROME` pode indicar o executável do Chromium.

## Recursos gráficos

A prioridade é o notebook: resolução acima da tela, antisserrilhado de 4 amostras, sombras de 4096 pixels e reflexos em tempo real. Se a taxa cair, a resolução se ajusta sozinha. **Central → Qualidade** troca entre Alta e Leve. Celulares e tablets começam na qualidade leve; um notebook com tela de toque usa a alta. Ative **Central → Exibir FPS na cena**, feche a Central e navegue para medir os quadros no aparelho. Sombras dinâmicas e reflexos planares ficam reservados ao modo completo.

Autores e licenças de todos os modelos e texturas estão em [recursos/CREDITOS.txt](recursos/CREDITOS.txt), [recursos/pessoas/LICENCAS.md](recursos/pessoas/LICENCAS.md) e [recursos/kit/KIT-LICENCAS.txt](recursos/kit/KIT-LICENCAS.txt).

## Música

O botão ♫ abre o player oficial do YouTube com Back In Black. Também aceita outro link do YouTube ou do Spotify, ou um arquivo do próprio computador, que fica só naquele navegador. Nenhum áudio é guardado neste repositório: não publique músicas aqui.
