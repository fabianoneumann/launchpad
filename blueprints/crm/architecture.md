# CRM de atendimento: arquitetura

## As peças

```mermaid
flowchart LR
  wa[WhatsApp] <--> canais
  ig[Direct do Instagram<br/>etapa posterior] <--> canais
  site[Formulário do site] --> api
  canais[apps/channels<br/>sempre ligado] <--> api
  api[apps/api<br/>módulos crm e attendance] <--> db[(Postgres)]
  admin[apps/admin<br/>telas do CRM] <--> api
```

| Peça | O que faz |
|---|---|
| `apps/channels` | mantém a conexão com cada canal, entrega à `api` o que chega e envia o que ela manda. A sessão do canal ele lê e grava pela `api`. Não decide nada. |
| módulo `crm` da `api` | contatos, identidades, interações, tipos de contato, estágios, produtos e ofertas |
| módulo `attendance` da `api` | a janela de espera, o agente, a resposta em partes e o interruptor |
| telas no `admin` | caixa de entrada, ficha do contato, o interruptor, as sugestões |

**Só a `api` fala com o banco.** O serviço de canais é cliente dela: se um canal cair ou um número for bloqueado, o login e o resto do sistema seguem de pé.

## O caminho de uma mensagem

```mermaid
sequenceDiagram
  participant P as Pessoa
  participant C as channels
  participant A as api
  participant V as Você (admin)
  P->>C: mensagem
  C->>A: interação de entrada, com o id da origem
  A->>A: reconhece o contato, grava, abre ou estende a janela de espera
  Note over A: fim da janela: junta as pendentes
  alt a IA responde
    A->>C: de 1 a 3 mensagens, com pausa entre elas
    C->>P: resposta
  else você assume
    A->>V: aviso e rascunho
    V->>A: envia
    A->>C: mensagem
    C->>P: resposta
  end
```

Os tempos (a janela de espera, a pausa entre mensagens, quantas falas o agente lê) são configuração. Um ponto de partida: 45 s de janela, 7 s de pausa e as últimas 30 falas da conversa. Quantas falas o agente lê é o número que mais se mexe: começa em 30 e tende a subir com o uso.

## O modelo de dados

| Tabela | O que guarda |
|---|---|
| `contacts` | nome, notas, tipo de contato, estágio; liga-se a um usuário quando a pessoa ganha conta |
| `contact_identities` | uma linha por identidade (e-mail, telefone, instagram), com o valor normalizado, única por tipo e valor, e o id que o canal entregou, usado no envio |
| `interactions` | uma linha por mensagem, de qualquer canal: direção, conteúdo, id da origem (único por canal), lido, resolvido, quem enviou |
| `conversations` | o estado do atendimento por contato e canal: o modo do interruptor e o fim da janela |
| `contact_types` | os tipos, com a marca "responde sozinho?" |
| `funnel_stages` | os estágios, em ordem, editáveis |
| `products`, `offers` | o que se vende e o preço, com a validade de cada oferta |
| `channel_connections` | cada conexão de canal, com a sessão cifrada |

**Reconhecer o contato:** busca por cada identidade recebida. Nenhuma achada, cria. Uma achada, completa com a que faltava. Dois contatos diferentes achados, ou valor que conflita: não funde; devolve o conflito, e nenhum dos dois contatos muda.

## Dado pessoal

Conteúdo de mensagem e identidade ficam só no banco: nunca em log, em issue nem em teste com dado real. A sessão de um canal é credencial e fica cifrada.

A base legal para guardar e usar esses dados (no Brasil, a LGPD) e o aviso de que quem responde pode ser uma IA são decisões suas, antes de atender o primeiro cliente.
