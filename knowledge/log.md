# Log da base

Registro com a entrada nova no fim. As últimas: `grep "^## \[" knowledge/log.md | tail -5`.

Formato: `## [AAAA-MM-DD] <tipo> | <assunto>`, conferido pelo hook do commit e pelo CI. Os tipos: **`setup`** (a estrutura da base), **`decisao`** (um ADR novo ou revisto), **`nota`** (o que se aprendeu numa entrega), **`analise`** (uma investigação em `analysis/`) e **`versao`** (uma versão cortada). Tipo novo entra aqui na mesma operação em que é usado pela primeira vez.

## [2026-12-16] setup | a base ganha o processo: o CI, as travas, os modelos e o onboarding

O Launchpad já tinha o código (a `api`, o `admin`) e a base em `knowledge/` (a arquitetura, os padrões, quatro ADRs). Entram o processo (`processo.md`, `metadados.md`, `travas.md`, `versao-e-dependencias.md`, `plano.md`), os modelos de issue e de PR, o CI, o Dependabot de segurança, os hooks do git e o do agente, e o onboarding em `onboarding/`. Antes, os testes unitários, o lint, os tipos, o build e o formato passaram a rodar numa máquina limpa, sem `.env`.

## [2026-12-16] setup | as plantas nascem: blueprints/, com a do CRM em rascunho

A pasta `blueprints/` traz as soluções que se constroem em cima da base, sem o código: a arquitetura, as decisões que ficam com quem implementa e as specs em ordem. A primeira é a do CRM de atendimento, com a arquitetura, três decisões e a spec 001 detalhada.

## [2026-12-16] setup | as dependências em dia: de 253 avisos de segurança (7 críticos) a zero

O `pnpm audit` saiu de 253 avisos para nenhum. Quase tudo se resolveu com a atualização dentro da faixa de cada pacote; dois pacotes subiram de versão maior por causa de aviso (`@fastify/jwt` 10 e `@fastify/swagger-ui` 6), e dois transitivos entraram em `pnpm.overrides` (`effect` e `esbuild`). O pnpm fixado passou de 9.0.0 para 9.15.9: o 9.0.0 não ligava o binário do esbuild na instalação. As versões maiores sem aviso de segurança (Vite, TypeScript, Vitest, `bcryptjs`, `@tanstack/react-table` e outras) ficaram para uma entrega própria.

## [2026-12-16] setup | a base em contêineres: Dockerfile da api e do admin e o compose da raiz

Cada app ganhou o seu `Dockerfile`, com a raiz do repositório como contexto, e a raiz ganhou o `compose.yaml` com o banco, a migração, a `api` e o `admin`. A migração é um alvo à parte da imagem da `api` (`migrate`), porque o Prisma CLI é dependência de desenvolvimento e não vai na imagem que serve. O `pnpm test:e2e` da raiz roda só a bateria da `api`; a do `admin` zera o banco e tem comando próprio (`pnpm test:e2e:admin`).

## [2026-12-16] lint | a revisão da reforma: 36 achados, nenhum crítico, aplicados num commit

Dois revisores que não fizeram o trabalho leram o branch, um o texto e outro o código. Do que mudou: os `.pyc` saíram do git; os hooks do git ganharam o bit de execução (sem ele, o Linux e o macOS os ignoram); a bateria do `admin` só zera banco desta máquina; o formato que o `pre-commit` confere passou a ser o mesmo do repositório inteiro; o `conferir_base.py` passou a conferir os comandos `pnpm`; o `README.md` ganhou o passo "Depois de criar o seu repositório" (rótulos, regra da tag, Dependabot); e a planta do CRM corrigiu a regra do nono dígito e deixou de prometer o Instagram sem decisão.

## [2026-12-16] setup | o primeiro CI no GitHub e as travas ao vivo

O primeiro run do CI passou em 54 segundos, e o teto desceu de 8 para 4 minutos. As travas foram provadas contra o repositório de verdade: o hook do agente recusou o PR com `--fill`, com o modelo vazio e encadeado ao push, deixou passar o PR com o modelo preenchido e recusou o merge com um check vermelho; o `pre-commit` recusou um arquivo fora do formato e uma entrada no meio do log. Doze caminhos que a base citava a partir da pasta de um app passaram a ser citados a partir da raiz; restam sete avisos, de exemplos e de arquivos que a base cita e não existem.

## [2026-12-16] decisao | sem rótulo novo: o defeito usa o `bug`, e a prioridade é a ordem na milestone

O processo deixou de pedir os rótulos `defeito` e `prioridade:*`. O defeito usa o `bug`, que todo repositório do GitHub já tem; a prioridade passa a ser a posição da issue dentro da milestone, pela mesma matriz de Eisenhower. Motivo: num projeto próprio, a lista de prioridades em rótulo custa mais do que entrega, e o aluno não precisa criar nada depois de copiar o modelo.

## [2026-12-16] decisao | as migrações do banco ganham regra, conferência no CI e trava

Medido com o Prisma 7.10.1: renomear um campo no schema gera `DROP COLUMN` mais `ADD COLUMN`, e com a tabela vazia o `migrate dev` aplica sem perguntar, também rodado por agente. Entram a página `migracoes.md` (a migração nasce sem aplicar e se lê antes; a que remove dado declara o que se perde e como se recupera; expandir e contrair onde há o que proteger), dois passos no CI (as migrações do zero num PostgreSQL descartável e o schema contra o banco migrado, com um controle que planta a deriva) e a trava `conferir_migracoes.py` (a migração publicada não muda; a remoção direta de dado pede a declaração). O teste de tela do admin deixou de carregar um consentimento fixo para o `migrate reset`: o consentimento que o Prisma pede ao agente é da pessoa, a cada execução. A proposta passou por uma segunda leitura, que tirou da trava a troca de tipo e o `NOT NULL` (davam declaração falsa) e trocou o banco-sombra por um banco só.

## [2026-12-16] decisao | a aparência do admin em três camadas, e a fundação do redesenho (issue 79)

A parte 1 do redesenho do admin levou os quinze tokens de cor (catorze nos dois temas e um só no escuro) e a Alegreya Sans ao painel inteiro, com uma definição só (`apps/admin/src/styles/tokens.css`), refez a moldura (menu de 200 px, topo de 48 px, três planos de tom) e trouxe a página do design system (`design/design-system/admin/index.html`), conferida contra o CSS por um teste. A regra "não editar `src/components/ui/`" caiu: o ADR 005 põe a aparência em três camadas (tokens e variáveis do tema; componentes do projeto; variante no próprio arquivo de `ui/`), com a lista `ALTERADOS.md` e a atualização por `add --diff`. O primeiro caminho, um CSS de fora preso ao `data-slot`, foi construído, medido e trocado: vencia o `className` das telas sem aviso. O texto da base desta entrega foi conferido contra o código por um agente que não o escreveu, e não pela leitura da pessoa.

## [2026-12-16] decisao | a ficha do usuário abre sobre a lista

A rota `/users/$id` passa a desenhar a ficha sobre a lista, em três formas por largura (página, coberta, ancorada), com a memória da lista, o foco, o Esc e a pergunta antes de descartar uma edição (PR 74). A base ganha a seção em `patterns/routing-admin.md`, e saem dela as rotas `tours` e `extras`, que não existem, e o comando de seed que não existia.

## [2026-12-17] decisao | a lista de usuários: tabela sem caixa, estados de região e reagrupamento (issue 83)

A parte 2 do redesenho do admin tirou a caixa da tabela (a pele passou a morar em `ui/table.tsx`, com os papéis escritos nos elementos), trocou os selos de perfil e de status e o ícone de validado por palavras e deu à região da tabela uma ordem de estados: espera, mensagem, vazio, conteúdo. Com isso saíram três defeitos da issue 69: a leitura que falha e o 403 deixaram de se mostrar como lista vazia, e criar usuário com 403 ou 500 passou a dizer a falha no diálogo; a página além da última ganhou frase própria. Abaixo de 1024 px cada registro se reagrupa dentro da própria linha, sem rolagem lateral e sem trocar a árvore. O texto novo está em `patterns/data-table-admin.md`, e foi conferido contra o código por um agente que não o escreveu.

## [2026-12-17] decisao | a ficha do usuário: estados, a frase de região e a linha aberta no componente (issue 91)

A parte 3 do redesenho do admin deu estados à ficha do usuário, que parava em "..." em toda falha de leitura: o registro na tela, a espera, sem permissão (403), não disponível (404 e 400) e erro de leitura, nesta ordem, com "Tentar de novo" só no último; o registro na tela vence a releitura que falha, e a leitura que falha com 400, 403 ou 404 não é tentada de novo em seguida. A frase de região virou componente (`RegionNotice`), usado também por dentro da linha de mensagem da tabela. A linha aberta saiu do CSS da tela para `ui/table.tsx`, e o tom das linhas e das mensagens sob a ficha coberta, para o `DataTable` (o título da lista em apagado ficou no CSS da tela); os botões da ficha passaram ao botão de base, com a variante `outline-danger`. Detalhe em `patterns/routing-admin.md` e `patterns/data-table-admin.md`.

## [2026-12-17] decisao | as telas de entrada numa ficha só, e o erro de envio dito acima do botão (issue 86)

A parte 5 do redesenho do admin pôs o login, o "esqueci a senha", o "redefinir senha", o 403 e o 404 numa ficha só (`EntrySheet`), no mesmo lugar nas cinco, e tirou a metade decorada do login. Três telas deixaram de engolir ou de dizer errado a falha de envio: o login só falava no 401, e passou a dizer o 403 (com a frase da API), o limite de tentativas, o 500 e a falha de rede; o "esqueci" não tratava a falha da chamada; o "redefinir" chamava toda falha de link inválido, e agora só o 400. A frase é a do diálogo de criar usuário (`SubmitError`), e o 401 do login segue no aviso flutuante. Os dois links de texto ganharam alvo de 24 px, as duas telas que não tinham `h1` ganharam, e o `/login` mostra a espera de abertura da sessão. O que a medida achou e a ordem não previa: o navegador tira o foco do botão desabilitado durante o envio, e `lib/submit-focus.ts` o devolve; e a rota do login, com a espera, deixa a janela vazia enquanto a renovação da sessão não responde. Detalhe em `architecture/admin.md` e `patterns/error-handling.md`.

## [2026-12-17] decisao | o dashboard e o perfil em ficha, com estados de leitura, e o gráfico só em contorno (issue 93)

A parte 4 do redesenho do admin tirou os cartões do dashboard e do perfil. O dashboard passou a ter uma ficha de resumo à direita (os quatro números em pares e o gráfico) e os usuários recentes sobre o plano da lista; o perfil, uma ficha em duas colunas. As três leituras ganharam estados: o resumo e os recentes mostravam "—" e tabela vazia em toda falha, e agora dizem a espera, o sem permissão e o erro de leitura, com "Tentar de novo", na ordem da lista; o perfil desenhava os formulários vazios antes de a leitura responder, e agora mostra a espera e o erro, com o dado na tela primeiro. A regra ficou escrita uma vez (`useReadRegion`). O gráfico virou componente do projeto (`OutlineBarChart`): só contorno, sem animação, fora do Tab e da árvore, com os dados numa lista para quem lê pela árvore, e a tela diz "Dados de exemplo". As variáveis `--chart-*` saíram do tema. A superfície da ficha (`SheetSurface`), os pares (`Pairs`) e o título de seção passaram a ser uma forma só, que a ficha do usuário adotou sem mudar um pixel. Nenhum arquivo de `ui/` mudou; `ui/card` ficou sem uso em tela. Páginas: `architecture/admin.md`, `patterns/data-table-admin.md`, `decisions/005-aparencia-em-tres-camadas.md`, `index.md`.
## [2026-12-17] nota | o link do e-mail de senha e o do convite passam a abrir a tela do painel (issue 84)

A API escrevia `/auth/reset-password` no e-mail de recuperação de senha e no de convite, e o painel serve `/reset-password`: quem clicava caía no 404. O caminho passou a um lugar só (`apps/api/src/lib/mail/reset-password-link.ts`), lido pelos dois serviços, e cada um ganhou um teste que lê o link no `html` do e-mail. Nenhum teste lia o link antes, só o destinatário e o assunto. O `apps/admin/README.md` dizia o caminho errado e foi corrigido; `patterns/routing-admin.md` ganhou a nota de que a rota é destino de e-mail. O link de e-mail já enviado com o caminho antigo continua no 404 até expirar (2 horas na recuperação, 72 no convite): pede-se outro. O texto da base desta entrega foi conferido contra o código por um agente que não o escreveu, e não pela leitura da pessoa.

## [2026-12-17] nota | a leitura da base pode ser delegada (issue 99)

A regra "a base validada antes do commit" passou a admitir a delegação: o padrão continua sendo a pessoa ler o texto de `knowledge/` e `onboarding/` e dizer ok; quando ela delega por escrito, na direção do projeto, o texto entra conferido por um agente que não o escreveu, e o PR diz que foi assim. Um projeto derivado deste modelo já tinha a delegação, e as linhas que descem daqui diziam o contrário. Páginas: `CLAUDE.md`, `knowledge/README.md`.

## [2026-12-17] decisao | o reset do banco local sem pedir e o merge pelo agente (issue 102)

Duas regras do fluxo mudam por autorização da pessoa. O reset do banco de desenvolvimento e de teste (a bateria do admin inclusive) roda pelo agente sem o pedido a cada vez, num banco sem dado de cliente: só contra o Postgres em Docker da própria máquina, nunca contra endereço remoto, e a autorização cai, banco por banco, quando o banco recebe dado real; no projeto que nasce do modelo, ela só vale depois que a pessoa dele a confirmar por escrito. O consentimento que o Prisma exige vai só no comando de cada execução, nunca em arquivo. E o merge passa a ser do agente, sem a pessoa autorizar cada um, com duas portas: a conferência independente, por um agente que não construiu, e o CI verde; foi a autorização dada às partes do redesenho do admin, e funcionou em todas. A trava do `apps/admin/tests/e2e/global-setup.ts` fica como está. Páginas: `CLAUDE.md`, `README.md`, `knowledge/migracoes.md`, `knowledge/versao-e-dependencias.md`, `knowledge/processo.md`, `knowledge/index.md`, `onboarding/index.html`, `.github/PULL_REQUEST_TEMPLATE.md`, a skill `qa-check`.

## [2026-12-17] decisao | as respostas da entrega do redesenho do admin entram no painel e no design system (issue 98)

Quem pediu a tela respondeu, na entrega das cinco partes, aos pontos que elas deixaram para ele. Viraram regra do painel: o erro de envio é sempre uma frase junto do botão, também dentro dos diálogos, e o aviso flutuante fica só para o que deu certo (um teste varre `src/` atrás de `toast.error`); a espera só aparece depois de 400 ms e fica no mínimo 500 ms; a releitura que falha com o dado na tela não o apaga, e uma linha avisa acima dele; uma frase por vez (com a ficha aberta, só a ficha fala; no dashboard, a mesma falha nas duas regiões é uma frase só); o rótulo do campo com erro fica na cor de sempre; a lixeira fica na cor do texto; os desligados guardam o contorno; o dashboard empilha abaixo de 1280 px, e a tabela dele nunca estreita quando a janela cresce; o foco do teclado não se perde depois de fechar "Alterar Perfil", de editar, de trocar de página e de excluir. Mudaram `architecture/admin.md`, o ADR 005 (o rótulo em perigo saiu das exceções; `form`, `button` e `skeleton` entraram nos alterados), `patterns/error-handling.md`, `patterns/data-table-admin.md`, `patterns/routing-admin.md`, `patterns/forms.md` e a página do design system, cujo teste passou a medir pelos tokens as regras novas de contraste.
