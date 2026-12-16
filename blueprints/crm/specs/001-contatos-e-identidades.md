# 001: Contatos e identidades

## Objetivo

O sistema reconhece a mesma pessoa quando ela chega pelo telefone, pelo e-mail ou pelo @, e nunca cria dois cadastros para ela.

## Contexto

Sem isso, cada canal cria o seu cadastro, e a conversa do WhatsApp não encontra o lead do site. O modelo está em [`../architecture.md`](../architecture.md), "O modelo de dados" e "Reconhecer o contato".

## Requisitos

- As tabelas `contacts` e `contact_identities`, no módulo `crm` da `api`, pelo padrão de módulo da base (`knowledge/patterns/backend-module.md`).
- **Contato não é usuário:** a ligação com `users` é opcional.
- **Telefone normalizado:** só dígitos. Número de 10 ou 11 dígitos é tratado como brasileiro e ganha o 55 na frente. Número brasileiro de 12 dígitos (55, DDD e 8 dígitos) ganha o nono dígito **só quando o primeiro dos 8 é de 6 a 9** (celular; o WhatsApp omite o 9 em parte dos números). O que começa de 2 a 5 é fixo e fica como está. O resultado tem de 12 a 15 dígitos.
- **O id do canal fica guardado** ao lado do valor normalizado: é ele, e não o normalizado, que se usa no envio.
- **E-mail** em minúsculas e sem espaços nas pontas; **@** sem o arroba, em minúsculas.
- **O serviço "reconhecer ou criar"** recebe uma ou mais identidades e devolve o contato: nenhuma achada, cria; uma achada, completa com as que faltavam; contatos diferentes achados, ou valor que conflita com o que já existe, não funde e devolve o conflito para revisão.
- Rotas para listar, ver, criar e editar contato, só para quem tem o papel de admin.
- Tela de lista e de ficha do contato no `admin`.

## Pronto quando

- [ ] Um teste mostra: o telefone `+55 45 9000-0001` e o `5545990000001` chegam ao mesmo contato, e o `45 99000-0001` (sem o 55) também.
- [ ] Um teste mostra: o fixo `55 45 3000-0001` não ganha o nono dígito.
- [ ] Um teste mostra: contato criado só com telefone, depois reconhecido com telefone e e-mail, passa a ter os dois, e continua um contato só.
- [ ] Um teste mostra: telefone de um contato com e-mail de outro devolve conflito, e nenhum dos dois é alterado.
- [ ] Duas identidades iguais (mesmo tipo e valor) não entram no banco: a restrição é do banco, não só do código.
- [ ] Usuário sem o papel de admin recebe 403 em todas as rotas.
- [ ] Nenhum teste nem log traz dado de pessoa real.
- [ ] A lista e a ficha abrem no `admin`, com os estados vazio, carregando e erro.

## Fora de escopo

- Mensagens e conversas (spec 002).
- Fundir dois contatos à mão: entra quando o primeiro conflito real aparecer.

## Dependências

A base do Launchpad rodando (login e papéis). Nenhuma outra spec.
