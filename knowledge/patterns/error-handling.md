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

O erro de API vai num aviso flutuante (Sonner), e o que um campo responde vai sob o campo. É assim nos formulários do perfil e da ficha do usuário (o `onError` do hook de mutação, `knowledge/patterns/forms.md`); as telas de entrada e o diálogo de criar usuário já dizem a falha de envio numa frase, pela regra da seção seguinte:

```ts
// genérico
toast.error('Erro ao salvar. Tente novamente.')

// específico (conflito de dados)
if (error.response?.status === 409) {
  form.setError('name', { message: 'Já existe um registro com este nome' })
}
```

### Erro de envio de formulário: uma frase acima do botão

Nas telas de entrada e no diálogo de criar usuário, a falha de envio que nenhum campo responde (sem permissão, o servidor, a rede, o limite de tentativas) se diz numa frase entre o último campo e o botão, e não num aviso flutuante. Os outros formulários do painel ainda usam o aviso:

- o componente é um só no painel, `apps/admin/src/components/shared/SubmitError.tsx`: um parágrafo com `role="alert"`, em 16/22, na cor de perigo, sem ícone e sem caixa. Os 16 px acima e abaixo são intervalo do formulário, e não margem dele;
- a frase some quando o formulário é enviado de novo, antes da resposta, mesmo quando a validação barra o reenvio; os campos ficam com o que foi digitado, e o foco não vai à frase;
- usam: o diálogo de criar usuário (as frases em `apps/admin/src/lib/region-texts.ts`) e as três telas de entrada (as frases em `apps/admin/src/features/auth/submit-error-texts.ts`).

| Tela | Resposta | O que aparece |
|---|---|---|
| Login | 401 | o aviso flutuante "Credenciais inválidas", o mesmo para e-mail que não existe e para senha errada; nenhuma frase na ficha. Nestas telas, é a única falha de envio que segue no aviso |
| Login | 403 | a frase que a API manda (`message`), escrita como texto; sem ela (corpo vazio, corpo que não é JSON, `message` vazia ou de outro tipo), "Não foi possível entrar." |
| Login | 429 | "Muitas tentativas. Aguarde antes de entrar novamente.", sem contagem e sem tempo |
| Login | qualquer outra falha (500, rede) | "Não foi possível entrar." |
| Esqueci a senha | 204 | o estado enviado, o mesmo para qualquer e-mail |
| Esqueci a senha | qualquer falha da chamada (500, 429, rede) | "Não foi possível enviar as instruções."; a frase não depende do e-mail nem do status. A falha do envio do e-mail em si não chega à tela: é assunto da API |
| Redefinir senha | 204 | o estado de sucesso |
| Redefinir senha | 400, ou a tela aberta sem `token` | o estado "Link inválido ou expirado" |
| Redefinir senha | qualquer outra falha (500, 429, rede) | "Não foi possível redefinir a senha."; o formulário fica |
