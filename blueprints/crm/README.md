# Planta: CRM de atendimento

> **Estado: rascunho.** A arquitetura e as decisões estão escritas; das specs, só a primeira está detalhada.

## Para quem

Quem vende um produto ou serviço e atende pelo WhatsApp (e, numa etapa posterior, pelo Direct do Instagram): quer não perder contato, saber quem é cada pessoa e responder rápido, com a IA respondendo sozinha quando você não pode e só sugerindo quando você assume.

## O que entrega

- **Contatos reconhecidos:** a mesma pessoa pelo telefone, pelo e-mail e pelo @, sem duplicar.
- **Conversas num lugar só,** de todos os canais.
- **Atendimento no ritmo de uma conversa:** espera a pessoa terminar de escrever, junta as mensagens e responde em partes.
- **Um interruptor:** a IA responde ou você assume, no geral, por tipo de contato e por conversa.
- **Preço que não se inventa:** a IA lê a oferta vigente do banco.

## As decisões que são suas

| Decisão | Arquivo |
|---|---|
| Como o WhatsApp entra | [`decisions/canal-do-whatsapp.md`](./decisions/canal-do-whatsapp.md) |
| Onde o sistema roda | [`decisions/hospedagem.md`](./decisions/hospedagem.md) |
| Quando a IA responde sozinha | [`decisions/resposta-automatica.md`](./decisions/resposta-automatica.md) |

## As specs, na ordem

| Nº | Spec | Entrega |
|---|---|---|
| 001 | [Contatos e identidades](./specs/001-contatos-e-identidades.md) | o cadastro que reconhece a mesma pessoa |
| 002 | Interações e conversas | a tabela única de mensagens e a caixa de entrada no admin |
| 003 | Serviço de canais | o app que mantém as conexões e fala com a `api` |
| 004 | WhatsApp: entra e sai | a primeira conexão, pela decisão do canal |
| 005 | Janela de espera | juntar as mensagens antes de responder |
| 006 | Agente de resposta | a resposta em partes, com memória curta e as regras do que não responder |
| 007 | Interruptor | os tipos de contato e os estágios, os três níveis e a passagem automática para você |
| 008 | Produtos e ofertas | o preço vigente lido do banco |
| 009 | Formulário do site | o lead como canal |
| 010 | Direct do Instagram | o segundo canal; depende de uma decisão ainda não escrita (o Instagram entra pela API da Meta, de outro jeito que o WhatsApp desta planta) |

Da 001 à 007, uma spec só começa quando a anterior fechou, porque cada uma usa o que a anterior criou. A 008 e a 009 dependem só da 001 e da 002.

O que a lista "O que entrega" promete só fica pronto com as specs 002 a 008, que ainda estão em título.
