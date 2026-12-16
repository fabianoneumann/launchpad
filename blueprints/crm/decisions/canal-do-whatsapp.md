# Decisão: como o WhatsApp entra

## As alternativas

| Alternativa | Como é | Custo | Risco |
|---|---|---|---|
| **API oficial da Meta** (Cloud API) | a empresa verificada na Meta, mensagens por modelo fora da janela de 24 h | por conversa, conforme a tabela da Meta do seu país | o menor; o trabalho é a verificação da empresa, que leva semanas |
| **Provedor de espelhamento** | um serviço pago conecta o seu número como um WhatsApp Web | mensalidade do provedor | não é oficial: os termos do WhatsApp proíbem acesso automatizado não autorizado, e o bloqueio do número é discricionário e sem aviso |
| **Biblioteca não oficial, no seu servidor** (Baileys) | o seu serviço de canais fala o protocolo do WhatsApp Web | nenhum, além do servidor | o mesmo do espelhamento, e a manutenção é sua; pede um processo sempre ligado |

## O que pesa

- **O número.** Nas duas não oficiais, use um número só de atendimento, nunca o pessoal: se for bloqueado, você troca.
- **O uso.** Responder quem chamou é o uso de menor risco. Disparo em massa e mensagem a quem não chamou são o caminho mais curto para o bloqueio, em qualquer alternativa.
- **O prazo.** A oficial depende da verificação; as outras funcionam no mesmo dia.

## O que o autor escolheu

A biblioteca não oficial, num número comercial só de atendimento, sem disparo, aceitando o risco de trocar de número. A oficial fica para quando a empresa estiver verificada.

## Quando rever

Se o número for bloqueado; se você passar a atender por números de clientes (o risco deixa de ser seu); ou quando a empresa estiver verificada na Meta.
