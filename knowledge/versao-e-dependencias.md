# A versão e as dependências

Como se corta uma versão e como se trata a atualização de dependência. **Ler quando:** for cortar ou instalar uma versão, ou quando chegar um PR do Dependabot.

## A versão é uma tag anotada no `main`

- **Instala-se a versão, nunca a branch.** A versão é a tag anotada `vX.Y.Z` num commit do `main`, cortada quando vai ser instalada. Não há branch de release: a correção vai na versão seguinte.
- **Quem corta é o agente, quando as portas passam:** o CI verde no commit, a bateria de ponta a ponta da `api` (`pnpm test:e2e`) rodada nele, e as notas conferidas na prévia. A pessoa não precisa liberar a tag; ela lê as notas.
- **Uma versão não se move.** A regra de tag do GitHub (ruleset `tags-imutaveis`, nas tags `v*`) recusa mover e apagar a tag. Criar segue livre. A regra não vem com o modelo: cria-se uma vez (o passo está no `README.md`, "Depois de criar o seu repositório"). Sem ela (o plano do GitHub não a oferece), vale esta linha: a tag publicada não se move nem se apaga; o erro se corrige com a versão seguinte.
- **O E2E:** o smoke roda em todo PR (`pnpm build`), e a bateria da `api` antes de cada versão. A do `admin` (`pnpm test:e2e:admin`) zera o banco e fica fora da porta da versão: roda à mão, com banco de desenvolvimento; rodada por agente, segue a autorização do reset e as condições dela (`migracoes.md`). Os tetos de partida são de 4 minutos para o CI do PR (o primeiro run levou 54 segundos) e de 10 para a bateria; o que passar disso se revê antes de subir o teto.
- **O teste de tela espera a resposta antes de ler o dado.** O teste que confere no banco (ou em outra fonte) o efeito de uma ação na tela espera primeiro um sinal que só a resposta produz (a mensagem de sucesso, o item novo na lista); sem sinal na tela, a leitura se repete até um prazo, em vez de ler uma vez logo depois do clique. Ler antes de a gravação terminar dá o teste que falha às vezes, até rodando sozinho.

**O passo a passo:**

1. `git fetch` e conferir que o `main` local é o remoto.
2. `pnpm test:e2e`, inteira, em código 0.
3. `gh api repos/{owner}/{repo}/releases/generate-notes -f tag_name=vX.Y.Z --jq .body` para a prévia das notas (o `.github/release.yml` separa as mudanças das dependências).
4. `git tag -a vX.Y.Z -m "vX.Y.Z"` e `git push origin vX.Y.Z`.
5. `gh release create vX.Y.Z --generate-notes --verify-tag`.
6. Uma entrada `versao` no `knowledge/log.md`.

Um passo precisa estar no roteiro que se executa: o passo que mora só na memória de alguém para de acontecer de uma versão à outra.

## A volta, escrita antes de instalar

Antes de instalar uma versão onde alguém usa, três coisas ficam escritas nas notas dela ou na issue da versão:

- **Os gatilhos da volta:** o que, visto depois da instalação, faz voltar à versão anterior (o `/health` fora, a taxa de erro acima de um número, a rotina que não rodou), decididos antes, e não no calor da hora.
- **A migração testada nos dois sentidos,** numa cópia do dado; a que não tem volta (apaga coluna, transforma dado) diz isso, e diz como se recupera (o backup de antes, conferido). O caminho da migração e o que fazer quando ela falha no meio estão em `migracoes.md`.
- **A observação depois:** quem olha, o quê e por quanto tempo (de partida, 15 minutos) antes de dar a versão por instalada.

## Os testes

- **Testar o modo de falha, e não a porcentagem.** A cobertura alta vai às superfícies de risco, com o teste negativo explícito (afirma o que não pode acontecer); o buraco clássico é o caminho feliz verde com a autorização quebrada.
- **A verificação de um artefato transformado roda antes da transformação.** Depois de empacotar, ofuscar ou compilar, a conferência pode dizer "limpo" sobre o que já não consegue ler.
- **O teste negativo entra pela mesma porta que o defeito real.** O teste que planta o problema direto no resultado prova uma trava que, pelo caminho de verdade, pode não funcionar; e confere-se que ele falha sem o conserto.
- **A verificação que mora no build precisa do build no CI,** senão é decoração.

## As dependências: o Dependabot só de segurança

- **Só as atualizações de segurança.** O `.github/dependabot.yml` tem `open-pull-requests-limit: 0`, que desliga as de versão; as de segurança não contam nesse limite. A opção "Dependabot security updates" do repositório precisa estar ligada, e o modelo do GitHub não a copia: quem cria o repositório a liga uma vez (o passo está no `README.md`, "Depois de criar o seu repositório").
- **Um PR por pacote,** sem `groups`: uma triagem, um commit de squash.
- **O PR do Dependabot é uma trilha à parte:** nasce de um alerta, sem issue e sem modelo, e passa pelo mesmo CI.
- **A dependência compilada se prova rodando.** Na dependência que vem pronta para executar (uma imagem de contêiner, um binário de terceiro), o alerta de segurança só fecha com a versão nova, e a troca se prova rodando o que ela faz (o serviço sobe e responde, a ferramenta executa a tarefa dela), e não só com o build verde.
- **A triagem é pelo alcance,** e não pelo `dev` ou `runtime` do arquivo de dependências. A pergunta é "isto chega a quem usa?": o pacote que só roda na máquina de quem desenvolve ou no CI não é a mesma urgência que o que vai no artefato instalado. O resultado da triagem vai no corpo do PR, numa frase.
- **As armadilhas do PR do Dependabot:** o PR pode corrigir só parte das cópias do pacote no arquivo travado (conferir todas antes do merge); o rebase dele regera o PR, e o commit à mão em cima se perde; o alerta dispensado não reabre sozinho e o motivo não se edita depois (a triagem seguinte começa pelos dispensados "sem correção ainda").
- **A imagem base, se o projeto publica imagem.** O Dependabot não a vigia: no contêiner, ele só propõe versão, sem alerta de segurança. O projeto que publica imagem ganha uma vigilância à parte, com o próprio workflow semanal.
- **As ações do CI** são só as oficiais (`actions/*`), fixadas pelo hash do commit, com a versão no comentário; o Dependabot de segurança avisa quando uma delas tem alerta. Ação de terceiros não entra: o passo que precisaria dela vai como comando, que se lê no próprio `ci.yml`.

## O que está fixado à mão

- **`pnpm.overrides` no `package.json` da raiz:** o `effect`, o `esbuild` e o `mysql2` estão forçados para a versão corrigida de um aviso de segurança. O do `esbuild` põe o `tsup` e o `tsx` numa versão menor acima da que eles declaram: sai quando os dois aceitarem a `0.28`. O do `mysql2` (GHSA-f763-mv98-7rv9, corrigido na 3.25.0) vence a versão exata 3.24.4 que o `prisma` 7.10.1, o último da linha 7, declara; o `mysql2` não roda no projeto (o banco é Postgres): o `prisma` só o chama no Studio de um banco MySQL, e o override sai na subida ao `prisma` 8, que já pede uma versão corrigida. A cada atualização, tentar tirar os três e rodar o `pnpm audit`.
- **As versões maiores sem aviso de segurança** (Vite da `api`, TypeScript, Vitest, `bcryptjs`, `@tanstack/react-table` e outras do `pnpm outdated`) entram uma por vez, cada uma na sua issue.
