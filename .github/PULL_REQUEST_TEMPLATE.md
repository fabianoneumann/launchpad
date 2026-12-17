<!-- O fluxo por issue e o porquê de cada passo: knowledge/processo.md. Aqui fica o que se confere ao abrir.
     Os comentários são instrução: apagar todos antes de abrir; o hook do agente recusa o corpo que ainda os tem.
     Trocar "Closes" por "Refs" quando a entrega não encerra a issue (uma etapa, um follow-up de issue fechada), e dizer na linha seguinte o que ainda falta. PR sem issue própria (ferramental, documentação): apagar a linha. -->

Closes #

## O que muda

<!-- Uma frase. O detalhe está na issue. -->

## Antes de abrir este PR

- [ ] **Discussão inicial** feita, com as dúvidas fechadas antes do plano
- [ ] **Plano aceito** antes de implementar
- [ ] **`/code-review`** rodado sobre a branch, e os achados confirmados corrigidos (o que ficou sem corrigir, abaixo, com o que acontece se for ignorado)
- [ ] **Tela revista**, no projeto com interface: a interação acessível, o texto de interface e os tokens do design system (`knowledge/processo.md`, passo 5)
- [ ] **Validação da entrega** contra o "Pronto quando" da issue
- [ ] **Conferência independente:** quem conferiu e o que viu
- [ ] **Validação exploratória** feita, com o resultado abaixo
- [ ] **Branch sincronizada** com o `main` (`git merge origin/main`) depois do último commit
- [ ] **Base corrigida**, se a entrega contrariou o que ela afirma
- [ ] Linha no **`knowledge/log.md`**, se a entrega produziu conhecimento

> O item que não se aplica se marca com **N/A** (`- [x] N/A: ...`). A caixa em branco quer dizer "não feito", e não "não se aplicava".

## Validação exploratória

<!-- O "Pronto quando" como roteiro, contra o sistema rodando. Separar o achado de ambiente do defeito do sistema. -->

## Divergências

<!-- O que saiu diferente da spec, e por quê. Se a spec mudou, editar o corpo da issue. -->

## O que ficou de fora e o risco

<!-- O que se pulou (o teste que não rodou, o caso que não se validou, o achado da revisão que não se corrigiu, a parte deixada para outra issue) e o que pode dar errado por isso. Nada pulado: "nada". -->
