// The sentences of the states of a region (a table or a sheet that waits, fails or has
// nothing to show) and of a submission that fails. They are written here and nowhere else.
export const REGION_TEXTS = {
  readError: 'Não foi possível carregar os dados.',
  retry: 'Tentar de novo',
  forbidden: 'Você não tem permissão para acessar esta página',
  outOfRange: 'Esta página está fora do intervalo.',
  noUsers: 'Nenhum usuário encontrado',
  noUsersHint: 'Tente ajustar os filtros.',
  createForbidden: 'Você não tem permissão para criar usuários.',
  createError: 'Não foi possível criar o usuário.',
  userUnavailable: 'Este usuário não está disponível.',
  // The title of the user sheet and the last item of its trail with no name to show.
  userTitle: 'Usuário',
} as const
