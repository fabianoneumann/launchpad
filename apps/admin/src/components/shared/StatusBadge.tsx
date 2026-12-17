// The status is said by the word: "Ativo" takes the colour of the row, "Deletado" is danger.
export function StatusBadge({ deletedAt }: { deletedAt: string | null }) {
  return deletedAt ? (
    <span className="text-sm font-normal text-destructive">Deletado</span>
  ) : (
    <span className="text-sm font-normal">Ativo</span>
  )
}
