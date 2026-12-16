# Decisão: como o WhatsApp entra

## As alternativas

| Alternativa | Como é | Custo | Risco |
|---|---|---|---|
| **API oficial da Meta** (Cloud API) | a empresa verificada na Meta, mensagens por modelo fora da janela de 24 h | cobrado pela Meta, conforme a tabela de preços dela para o seu país (confira no dia: o modelo de cobrança já mudou) | o menor; pede um aplicativo na Meta e a configuração da conta, e a verificação da empresa amplia os limites |
| **Provedor de espelhamento** | um serviço pago conecta o seu número como um WhatsApp Web | mensalidade do provedor | não é oficial: os termos do WhatsApp proíbem acesso automatizado não autorizado, e o bloqueio do número é discricionário e sem aviso |
| **Biblioteca não oficial, no seu servidor** (Baileys) | o seu serviço de canais fala o protocolo do WhatsApp Web | nenhum, além do servidor | o mesmo do espelhamento, e a manutenção é sua; pede um processo sempre ligado |

## O que pesa

- **O número.** Nas duas não oficiais, use um número só de atendimento, nunca o pessoal: se for bloqueado, você troca.
- **O uso.** Responder quem chamou é o uso de menor risco. Disparo em massa e mensagem a quem não chamou são o caminho mais curto para o bloqueio, em qualquer alternativa.
- **O prazo.** As não oficiais funcionam no mesmo dia. A oficial pede a configuração na Meta; o que ela exige de quem só responde, e o que só libera com a empresa verificada, confira na documentação dela no dia.

## O que o autor escolheu

A biblioteca não oficial, num número comercial só de atendimento, sem disparo, aceitando o risco de trocar de número. **Por quê:** começa no mesmo dia e sem custo por mensagem, num uso (responder quem chamou) em que o risco de bloqueio é o menor. A oficial fica para quando o volume ou o risco pedirem.

## Quando rever

Se o número for bloqueado; se você passar a atender por números de clientes (o risco deixa de ser seu); ou quando a empresa estiver verificada na Meta.
