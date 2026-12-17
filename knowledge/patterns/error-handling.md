# Pattern: Error Handling

## API — AppError + error handler global

### AppError

```ts
// lançar erros de negócio com código HTTP explícito
throw new AppError('Recurso não encontrado', 404)
throw new AppError('Nome já existe', 409)
throw new AppError('Sem permissão', 403)
```

O error handler global em `apps/api/src/app.ts` captura `AppError` e retorna:
```json
{ "message": "Recurso não encontrado", "statusCode": 404 }
```

Erros não capturados retornam 500 com mensagem genérica.

### Logging de erros

```ts
// controller — logar antes de lançar ou após capturar
request.log.info({ resourceId }, 'resource created')
request.log.warn({ userId, resourceId }, 'resource not found for user')
request.log.error({ error, resourceId }, 'failed to process resource')
```

Logging sempre no controller, nunca no service.

## Padrões de envio de e-mail por criticidade

### Fire-and-forget (baixa criticidade)

Para e-mails de boas-vindas, confirmações, notificações secundárias.
Falha silenciosa — não bloqueia a operação principal.

```ts
// no controller, após operação bem-sucedida
sendWelcomeEmail(user.email, user.name).catch(error => {
  request.log.warn({ error, userId: user.id }, 'failed to send welcome email')
})
// não usa await — não bloqueia resposta
```

### Fail-fast (alta criticidade)

Para e-mails essenciais ao fluxo do usuário (ex: verificação de e-mail).
Falha propaga erro — a operação falha se o e-mail não puder ser enviado.

```ts
// lança se falhar — usuário recebe erro
await sendVerificationEmail(user.email, token)
```

### Absorver + log (criticidade média)

Para notificações importantes mas que não devem bloquear o fluxo.

```ts
try {
  await sendOrderConfirmationEmail(order)
} catch (error) {
  request.log.error({ error, orderId: order.id }, 'failed to send order confirmation')
  // operação continua — erro não propaga para o usuário
}
```

## Admin — Erros de API

O que um campo responde vai sob o campo, e só lá; a falha de envio que nenhum campo responde se diz numa frase junto do botão, pela regra da seção seguinte. O aviso flutuante (Sonner) fica só para o que deu certo: nenhum `toast.error` nem `toast.warning` no painel, e `apps/admin/src/lib/no-error-toast.test.ts` varre `src/` atrás deles (issue 98). A tela guarda a falha no seu estado, pelo `onError` da chamada (`mutate(dados, { onError })`), e não no hook de mutação:

```ts
// a falha de um campo: só sob o campo; qualquer outra: a frase junto do botão
if (isAxiosError(error) && error.response?.status === 409) {
  form.setError('email', { message: 'Este email já está em uso' })
} else {
  setEditError(REGION_TEXTS.updateUserError)
}
```

### Erro de envio de formulário: uma frase junto do botão

Em todo formulário do painel, a falha de envio que nenhum campo responde (sem permissão, o servidor, a rede, o limite de tentativas) se diz numa frase entre o último campo e o botão, e não num aviso flutuante (issue 98; antes, só as telas de entrada e o diálogo de criar usuário):

- o componente é um só no painel, `apps/admin/src/components/shared/SubmitError.tsx`: um parágrafo com `role="alert"`, em 16/22, na cor de perigo, sem ícone e sem caixa. Os 16 px acima e abaixo são intervalo do formulário, e não margem dele;
- a frase some quando o formulário é enviado de novo, antes da resposta, mesmo quando a validação barra o reenvio; os campos ficam com o que foi digitado, e o foco não vai à frase;
- usam: o diálogo de criar usuário, a edição da ficha do usuário, o diálogo "Alterar Perfil" (a frase dentro dele), a confirmação de exclusão, pela lixeira e pela ficha (a frase entre a descrição e os botões, pela propriedade `error` do `ConfirmDialog`), as duas colunas do perfil (as frases em `apps/admin/src/lib/region-texts.ts`, as mesmas que os avisos diziam) e as três telas de entrada (as frases em `apps/admin/src/features/auth/submit-error-texts.ts`);
- a confirmação de exclusão e o "Alterar Perfil" ficam abertos até a resposta: enquanto o pedido corre, o Esc, o "Cancelar" e o "X" (os dois desabilitados) não fecham, para a falha ser dita no diálogo que a pediu. Todo pedido termina em 30 s (o `timeout` do cliente, `apps/admin/src/lib/api/client.ts`), e o que o servidor não responde vira falha, dita no diálogo, que então se fecha. A frase sai só quando o diálogo abre, nunca ao fechar (assim ela não some durante a saída), e a falha de uma pessoa não aparece na confirmação de outra;
- nas telas de entrada, na edição da ficha e nas duas colunas do perfil, o botão de envio, desabilitado durante o envio, recebe o foco de volta quando a resposta é uma falha (`apps/admin/src/lib/submit-focus.ts`), só se o foco caiu na página; na confirmação de exclusão, o próprio `ConfirmDialog` devolve o foco ao botão que confirma.

| Tela | Resposta | O que aparece |
|---|---|---|
| Login | 401 | "Credenciais inválidas", na frase, a mesma para e-mail que não existe e para senha errada (até a issue 98, num aviso flutuante) |
| Login | 403 | a frase que a API manda (`message`), escrita como texto; sem ela (corpo vazio, corpo que não é JSON, `message` vazia ou de outro tipo), "Não foi possível entrar." |
| Login | 429 | "Muitas tentativas. Aguarde antes de entrar novamente.", sem contagem e sem tempo |
| Login | qualquer outra falha (500, rede) | "Não foi possível entrar." |
| Esqueci a senha | 204 | o estado enviado, o mesmo para qualquer e-mail |
| Esqueci a senha | qualquer falha da chamada (500, 429, rede) | "Não foi possível enviar as instruções."; a frase não depende do e-mail nem do status. A falha do envio do e-mail em si não chega à tela: é assunto da API |
| Redefinir senha | 204 | o estado de sucesso: "Você já pode entrar com a senha nova." e "Ir para o login" |
| Redefinir senha | 400, ou a tela aberta sem `token` | o estado "Link inválido ou expirado" |
| Redefinir senha | qualquer outra falha (500, 429, rede) | "Não foi possível redefinir a senha."; o formulário fica |
| Ficha do usuário, edição | 409 | "Este email já está em uso", só sob o campo |
| Ficha do usuário, edição | qualquer outra falha | "Erro ao atualizar usuário" |
| Alterar Perfil | qualquer falha | "Erro ao alterar perfil", dentro do diálogo |
| Excluir (lixeira ou ficha) | qualquer falha | "Erro ao excluir usuário", dentro da confirmação |
| Perfil, nome | qualquer falha | "Erro ao atualizar perfil" |
| Perfil, senha | 401 | "Senha atual incorreta", só sob o campo |
| Perfil, senha | qualquer outra falha | "Erro ao alterar senha" |
