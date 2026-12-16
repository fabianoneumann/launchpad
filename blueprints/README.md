# Plantas: o que dá para construir em cima da base

O Launchpad entrega a base pronta: login, painel admin e o processo. Uma **planta** descreve uma solução que se constrói em cima dela, sem trazer o código: a arquitetura, as decisões que ficam com você e as specs em ordem. Você entrega as specs ao seu agente, uma por vez, e ele implementa no seu repositório, pelo fluxo do `CLAUDE.md`.

## As plantas

| Planta | O que é | Estado |
|---|---|---|
| [`crm/`](./crm/README.md) | CRM de atendimento: recebe quem chega pelo WhatsApp e pelo site (o Instagram, depois), e responde com IA ou com você | rascunho |

## Como uma planta é feita

- `README.md`: para quem serve, o que entrega e a ordem das specs.
- `architecture.md`: as peças, o caminho do dado e o modelo de dados.
- `decisions/`: as escolhas que são suas. Cada arquivo traz as alternativas, os riscos de cada uma, o que o autor escolheu no projeto dele e por quê, e quando rever. Seguir a escolha do autor é o caminho mais curto; trocar é legítimo.
- `specs/`: uma spec por entrega, no modelo de `.github/ISSUE_TEMPLATE/spec.md`, numerada na ordem de construção.

## Como usar

1. Leia o `README.md` e o `architecture.md` da planta.
2. Responda às decisões de `decisions/` e registre as suas como ADR em `knowledge/decisions/`.
3. Abra uma issue por spec, na ordem, e trabalhe uma de cada vez.

Planta em **rascunho** só se constrói até a última spec detalhada: as que estão só em título ainda não dizem o "pronto quando".

## O que uma planta nunca traz

Chave, credencial, dado de pessoa real nem o texto de atendimento de um negócio específico. Quando uma planta trouxer prompt de exemplo, ele é genérico: o seu você escreve.
