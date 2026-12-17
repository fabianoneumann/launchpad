import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { deleteUser } from '../api/users.api'
import { markDeletion } from '../lib/list-memory'

export function useDeleteUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteUser,
    onSuccess: (_data, id) => {
      // The mark comes before the invalidation: the reading it starts is the one that
      // answers for the page shown (issue #76).
      markDeletion(id)
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Usuário excluído com sucesso')
    },
    onError: () => {
      toast.error('Erro ao excluir usuário')
    },
  })
}
