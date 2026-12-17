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
      {/* the actions stay on the line of the title, and go under it when they do not fit */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav className="page-crumbs mb-1 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-4" aria-hidden="true" />}
                  {crumb.href ? (
                    <Link to={crumb.href} className="hover:text-foreground">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-foreground">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          <Title {...titleProps} className={cn('page-title', titleProps?.className)}>
            {title}
          </Title>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
