import { cn } from '@/lib/utils'

interface ValidatedWordProps {
  validated: boolean
  /** In a muted row (a deleted account) "Não" loses the warning colour, like the rest. */
  muted?: boolean
}

// Whether the account was validated, said by the word: real text, no icon.
export function ValidatedWord({ validated, muted = false }: ValidatedWordProps) {
  if (validated) return <span className="text-sm font-normal">Sim</span>
  return <span className={cn('text-sm font-normal', !muted && 'text-warning')}>Não</span>
}
