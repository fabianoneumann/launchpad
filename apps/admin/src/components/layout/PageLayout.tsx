import { ChevronRight } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import type { ComponentProps, ReactNode } from 'react'

interface Breadcrumb {
  label: string
  href?: string
}

interface PageLayoutProps {
  breadcrumbs?: Breadcrumb[]
  title: string
  actions?: ReactNode
  children: ReactNode
  /** The title is the page `h1` unless another surface on the page already holds it. */
  titleAs?: 'h1' | 'div'
  titleProps?: ComponentProps<'h1'>
}

export function PageLayout({
  breadcrumbs,
  title,
  actions,
  children,
  titleAs: Title = 'h1',
  titleProps,
}: PageLayoutProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-1">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-3 w-3" />}
                  {crumb.href ? (
                    <Link to={crumb.href} className="hover:text-foreground transition-colors">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-foreground">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          <Title
            {...titleProps}
            className={cn('text-2xl font-bold tracking-tight', titleProps?.className)}
          >
            {title}
          </Title>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
