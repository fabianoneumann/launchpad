// The sentences of a submission of the entry screens that failed for a reason no field
// answers for. They are written here and nowhere else. In the 403 of the login the
// sentence is the one the API sends, and the 401 stays in the toast ("Credenciais inválidas").
export const ENTRY_SUBMIT_ERRORS = {
  loginRateLimit: 'Muitas tentativas. Aguarde antes de entrar novamente.',
  login: 'Não foi possível entrar.',
  forgot: 'Não foi possível enviar as instruções.',
  reset: 'Não foi possível redefinir a senha.',
} as const
