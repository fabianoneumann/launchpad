# Plano

O Launchpad é a base: login, painel admin e o processo para construir com agentes. Ele não cresce em produto próprio.

## Os arcos

1. **A base de pé numa máquina limpa:** lint, tipos, testes, build e formato sem `.env` (feito em 2026-12-16).
2. **O processo:** CI, Dependabot de segurança, modelos de issue e de PR, travas e onboarding (feito em 2026-12-16; falta a parte do GitHub: os rótulos, a regra da tag e o check obrigatório).
3. **As dependências em dia:** as atualizações de segurança e as versões maiores, uma por vez (as de segurança, feitas em 2026-12-16; as versões maiores sem aviso, a fazer).
4. **Docker dos apps:** a imagem da `api` e do `admin` e o `compose.yaml` da raiz, com a stack inteira (feito em 2026-12-16).
5. **As plantas:** `blueprints/`, uma pasta por solução que se constrói em cima da base, com a arquitetura, as decisões em aberto e as specs em ordem (a do CRM, em rascunho).
6. **A cara do admin:** o redesenho visual do painel (a fazer).

Última revisão da ordem: 2026-12-16.
