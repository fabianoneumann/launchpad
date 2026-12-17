import { cn } from '@/lib/utils'

type Role = 'ADMIN' | 'MEMBER' | 'USER'

// The role is said by the word and its weight, never by a pill or a colour of its own:
// "Admin" and "Member" take the colour of the row they are in.
const roleConfig: Record<Role, { label: string; className: string }> = {
  ADMIN: { label: 'Admin', className: 'font-medium' },
  MEMBER: { label: 'Member', className: 'font-normal' },
  USER: { label: 'User', className: 'font-normal text-muted-foreground' },
}

export function RoleBadge({ role }: { role: Role }) {
  const { label, className } = roleConfig[role]
  return <span className={cn('text-sm', className)}>{label}</span>
}
