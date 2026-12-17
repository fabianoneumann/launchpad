# As migrações do banco

Como o schema do banco muda sem perder dado. **Ler quando:** for mudar o `apps/api/prisma/schema.prisma`, criar ou revisar uma migração, instalar uma versão que traz migração, zerar um banco, ou quando o CI recusar uma.

## Por que há regra

O Prisma Migrate gera a migração comparando o schema com o banco, e não sabe a intenção. Medido em 16/12/2026, com o Prisma 7.10.1:

- **Renomear um campo no schema gera `DROP COLUMN` mais `ADD COLUMN`.** O dado da coluna se perde.
- **Com a tabela vazia, o `prisma migrate dev` cria e aplica essa migração sem perguntar nada,** também rodado por agente. O banco de desenvolvimento costuma estar vazio ou só com o seed: a migração ruim passa ali, e só apaga dado onde há dado.
- **O `prisma migrate deploy` não desfaz.** Não há transação garantida por migração: a que falha no meio pode deixar parte aplicada, fica marcada como falha e trava as seguintes. Voltar a versão do app não volta o banco.
- **Editar uma migração já aplicada não é percebido** pelo `deploy` nem pelo `status`: o banco que já a aplicou não a roda de novo, e o banco criado do zero roda a versão editada. Os dois passam a ser diferentes, em silêncio.

## O caminho de toda mudança de schema

1. Mudar o `schema.prisma`. **Para trocar só o nome no código,** `@map("nome_antigo")` no campo (ou `@@map` no modelo) mantém a coluna e não pede migração.
2. `pnpm --filter api db:draft --name <nome>`: cria a migração **sem aplicar**. Ele aplica antes as migrações pendentes; por isso roda só no banco de desenvolvimento.
3. **Ler o SQL inteiro,** com as perguntas da seção seguinte. O `DROP` mais `ADD` de uma renomeação se troca à mão por `ALTER TABLE ... RENAME COLUMN ... TO ...` (e o índice, por `ALTER INDEX ... RENAME TO ...`).
4. `pnpm --filter api db:migrate`: aplica. Conferir que não nasceu outra pasta de migração, e rodar `pnpm --filter api db:generate`.
5. `pnpm --filter api db:check`: o banco migrado e o schema dizem a mesma coisa (código 0).
6. A mudança que transforma ou remove dado se prova **com dado:** aplicar as migrações anteriores, inserir linhas fictícias, aplicar a nova e conferir os valores. O banco vazio só prova a estrutura.

**Sem terminal (o agente):** o `db:draft` recusa quando o Prisma quer confirmar uma perda de dado ("non-interactive"). A recusa é o aviso: pare e leia o que se perderia. Para seguir, o SQL sai de `pnpm --filter api exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, vai para uma pasta nova `prisma/migrations/<AAAAMMDDHHMMSS>_<nome>/migration.sql`, corrigido à mão, e se aplica com `pnpm --filter api db:deploy`.

## O que perguntar ao SQL

| No SQL | O risco | O que fazer |
|---|---|---|
| `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE` sem `WHERE` | perda direta de dado | se era renomear, `RENAME`; se a remoção é a intenção, a declaração (abaixo) e os passos de "expandir e contrair" |
| `ALTER COLUMN ... TYPE`, enum que perde valor | a conversão pode falhar, arredondar ou reescrever a tabela | testar com dado; declarar a perda, se houver |
| `SET NOT NULL`, `ADD COLUMN ... NOT NULL` sem default | falha onde há linha sem o valor | criar anulável, preencher, e só então exigir |
| `RENAME` de coluna ou tabela | não apaga nada, mas quebra o app antigo que ainda usa o nome | conferir se alguma versão em uso ainda lê o nome antigo |
| `CREATE UNIQUE INDEX`, restrição nova | falha se o dado existente a fere | medir as duplicatas antes |
| `DROP INDEX`, `DROP CONSTRAINT`, troca de `ON DELETE` | sai uma garantia, ou a exclusão do pai passa a apagar os filhos | dizer no PR qual garantia sai e o que a substitui |

## A declaração da migração que remove dado

A migração que remove dado de propósito diz isso na **primeira linha** do arquivo: `-- destrutiva: <o que se perde> | <como se recupera>`. Uma por arquivo, acima do bloco `Warnings` que o Prisma escreve, com pelo menos oito letras em cada parte; se ela é verdadeira, quem confere é a revisão. O PR aponta o arquivo e mostra o teste com dado.

## Expandir e contrair, quando há o que proteger

Onde alguém usa o sistema e a volta de versão está prevista, a mudança que remove ou transforma dado vai em passos, cada um numa versão:

1. **Expandir:** criar o novo ao lado do antigo (a coluna nova, anulável). O app antigo segue funcionando.
2. **Migrar:** o app grava nos dois, o dado antigo se copia, e a leitura passa ao novo.
3. **Contrair:** remover o antigo só numa versão **posterior** à que deixou de usá-lo, quando nenhuma versão em uso ou elegível para a volta precisa dele.

Numa instalação pequena, uma janela de manutenção combinada, com o backup conferido antes, pode bastar no lugar dos três passos. No banco de desenvolvimento, nada disso é preciso.

## Antes de instalar uma versão que traz migração

- **O backup de antes, conferido** (restaurado numa cópia, e não só feito).
- **A versão anterior do app contra o banco novo,** se a volta está prevista: é o que diz se "voltar" é voltar o app, corrigir adiante ou restaurar o backup (`versao-e-dependencias.md`, "A volta").
- **Se a migração falhar no meio:** parar, ler o estado real do banco (`pnpm --filter api exec prisma migrate status` e a coluna `logs` da tabela `_prisma_migrations`) e escolher uma de duas rotas: desfazer o efeito parcial, corrigir a causa e marcar com `prisma migrate resolve --rolled-back <nome>`, para ela rodar de novo; ou completar o efeito à mão, conferir, e marcar com `prisma migrate resolve --applied <nome>`. O `resolve` só registra a decisão: o reparo é de quem a toma.

## O que o CI cobra, e o que nunca se faz

- **O CI** (`knowledge/travas.md`): a migração que já entrou no `main` não muda, não some e não troca de nome; a nova é uma pasta nova, que ordena depois das publicadas (no PR; se outra migração entrou no `main` depois do último push do PR, atualize a branch antes do merge, porque depois de entrar o CI só avisa); a que remove dado traz a declaração; as migrações sobem do zero num banco descartável; e o schema não muda sem migração. Na máquina, antes do PR: `python .github/scripts/conferir_migracoes.py --base origin/main`.
- **Nunca editar, apagar ou renomear** uma migração que já entrou no `main` ou foi aplicada num banco de outra pessoa. O erro se corrige numa migração nova.
- **O `db:push`** sincroniza o banco sem gerar migração. Serve a um protótipo, num banco separado e descartável; no banco de sempre, ele cria a divergência que depois pede um reset.
- **O `prisma migrate reset` apaga o banco inteiro.** Rodado por agente, o Prisma recusa e pede o consentimento da pessoa. Num banco sem dado de cliente, a pessoa autorizou (2026-12-17) o agente a zerar o banco de desenvolvimento e de teste sem pedir a cada vez, a bateria `pnpm test:e2e:admin` inclusive, com duas condições:
  - **Só o banco local:** um Postgres em Docker na própria máquina (`localhost`, `127.0.0.1`, `::1`), nunca um endereço remoto. Antes de rodar, o agente lê o host do `DATABASE_URL` (primeiro o ambiente, depois o `.env` de `apps/api`, a mesma busca do `global-setup.ts`) e só segue se for `localhost`, `127.0.0.1` ou `::1`. O agente não usa o `E2E_ALLOW_DB_RESET=1`, que libera a bateria para qualquer endereço, nem um túnel local para outro banco.
  - **A autorização cai, banco por banco,** no dia em que o banco receber dado real de cliente ou de comprador (uma cópia de produção conta). Nesse banco volta a regra de antes: o agente para, diz o que seria apagado e em qual banco, e espera o ok daquela execução.

  A autorização vale neste repositório. No projeto que nasce deste modelo, ela só vale depois que a pessoa daquele projeto a confirmar por escrito na base dele, nesta página; até lá, o agente pede a cada execução.

  O agente passa o `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` só no comando daquela execução, com o valor `reset autorizado pela pessoa em 2026-12-17 (issue 102): banco local de desenvolvimento, sem dado de cliente`, e nunca em arquivo: gravado no `.env` ou no `global-setup.ts`, ele desceria a todo projeto feito deste modelo, inclusive ao banco que já tem dado real.

**Revê se** o projeto ganhar tráfego contínuo, muitas migrações por semana ou mais de uma instalação: aí vale medir um analisador de SQL de terceiros, o tempo de bloqueio de cada migração (`lock_timeout`), o índice criado com `CONCURRENTLY` e o teste automático de atualização a partir de cada versão em uso.
