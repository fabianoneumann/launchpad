'use no memo'

import { useId, useRef } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { User } from '@/features/users/types'
import { PageLayout } from '@/components/layout/PageLayout'
import { SheetSurface } from '@/components/layout/SheetSurface'
import { DataTable, type DataTableRegionAttrs } from '@/components/shared/DataTable/DataTable'
import { OutlineBarChart } from '@/components/shared/OutlineBarChart'
import { Pair, Pairs } from '@/components/shared/Pairs'
import type { RegionMessage } from '@/components/shared/RegionMessageRow'
import { RegionNotice } from '@/components/shared/RegionNotice'
import { RegionRetry } from '@/components/shared/RegionRetry'
import { RoleBadge } from '@/components/shared/RoleBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { REGION_TEXTS } from '@/lib/region-texts'
import { useReadRegion } from '@/lib/use-read-region'
import { useDashboardStats } from '../hooks/useDashboardStats'
import { useRecentUsers } from '../hooks/useRecentUsers'
import { DASHBOARD_TEXTS } from '../texts'
import '../dashboard-stage.css'

const chartData = [
  { month: 'Nov', total: 12 },
  { month: 'Dez', total: 19 },
  { month: 'Jan', total: 8 },
  { month: 'Fev', total: 24 },
  { month: 'Mar', total: 17 },
  { month: 'Abr', total: 31 },
]

const recentColumns: ColumnDef<User>[] = [
  { accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'email', header: 'Email' },
  {
    accessorKey: 'role',
    header: 'Perfil',
    cell: ({ row }) => <RoleBadge role={row.original.role} />,
  },
  {
    accessorKey: 'created_at',
    header: 'Criado em',
    cell: ({ row }) => new Date(row.original.created_at).toLocaleDateString('pt-BR'),
  },
]

// The widths and the wrapping of the columns are layout of this screen
// (`dashboard-stage.css`). Under 1024 px the row regroups its cells, and the last two show
// as a pair: the name of the column, drawn by CSS from `data-label`, and the value.
const RECENT_COLUMN_ATTRS: Record<string, DataTableRegionAttrs> = {
  name: { className: 'dashboard-col-name' },
  email: { className: 'dashboard-col-email' },
  role: { className: 'dashboard-col-role', 'data-label': 'Perfil' },
  created_at: { className: 'dashboard-col-created tabular-nums', 'data-label': 'Criado em' },
}

const recentColumnAttrs = (columnId: string) => RECENT_COLUMN_ATTRS[columnId]

/** The bar that waits in the place of a number, in a box as high as the line it replaces. */
function NumberWait() {
  return (
    <span aria-hidden="true" className="flex h-[1lh] items-center">
      <Skeleton className="h-3 w-8" />
    </span>
  )
}

export function DashboardPage() {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const chartTitleId = useId()
  const recentTitleId = useId()

  const statsQuery = useDashboardStats()
  const recentQuery = useRecentUsers()
  // Each region shows one thing at a time, in the order of the users list: waiting; no
  // permission; reading error, even with older data kept; data.
  const summary = useReadRegion(statsQuery, titleRef)
  const recent = useReadRegion(recentQuery, titleRef)

  const stats = statsQuery.data
  const numbers = [
    { label: 'Total de Usuários', value: stats?.total },
    { label: 'Usuários Ativos', value: stats?.active },
    { label: 'Não Validados', value: stats?.unvalidated },
    { label: 'Administradores', value: stats?.byRole?.ADMIN },
  ]
  const summaryWaits = summary.state === 'waiting'

  let recentMessage: RegionMessage | undefined
  if (recent.state === 'forbidden') {
    recentMessage = { text: REGION_TEXTS.forbidden }
  } else if (recent.state === 'readError') {
    recentMessage = {
      text: REGION_TEXTS.readError,
      tone: 'danger',
      role: 'alert',
      action: <RegionRetry {...recent.retryProps} />,
    }
  }

  return (
    <div className="dashboard-stage">
      {/* one tree in every window: the title, the summary, the recent users. From 1024 px
          up the summary goes to the right by position. */}
      <PageLayout title="Dashboard" titleProps={{ ref: titleRef, tabIndex: -1 }}>
        <SheetSurface
          as="section"
          aria-label={DASHBOARD_TEXTS.summary}
          aria-busy={summaryWaits ? true : undefined}
          edge="block"
          edgeFrom1024="right"
          edgeFrom1920="docked"
          className="dashboard-summary"
        >
          {summary.state === 'forbidden' || summary.state === 'readError' ? (
            // in the place of the four pairs, with their height: what is under does not move
            <div className="dashboard-summary-pairs">
              {summary.state === 'forbidden' ? (
                <RegionNotice text={REGION_TEXTS.forbidden} />
              ) : (
                <RegionNotice
                  text={REGION_TEXTS.readError}
                  tone="danger"
                  action={<RegionRetry {...summary.retryProps} />}
                />
              )}
            </div>
          ) : (
            <Pairs className="dashboard-summary-pairs">
              {numbers.map(({ label, value }) => (
                <Pair key={label} label={label} num>
                  {/* "—" says only "this number did not come" */}
                  {summaryWaits ? <NumberWait /> : (value ?? '—')}
                </Pair>
              ))}
            </Pairs>
          )}

          <hr className="sheet-rule" />

          {/* the chart reads nothing: it stands in every state */}
          <section aria-labelledby={chartTitleId}>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 id={chartTitleId} className="section-title">
                Novos usuários por mês
              </h2>
              <span className="section-note">{DASHBOARD_TEXTS.sampleData}</span>
            </div>
            <div className="mt-3">
              <OutlineBarChart data={chartData} categoryKey="month" valueKey="total" />
            </div>
          </section>
        </SheetSurface>

        <section aria-labelledby={recentTitleId}>
          <h2 id={recentTitleId} className="section-title">
            Usuários Recentes
          </h2>
          <div className="dashboard-recent-table mt-3">
            <DataTable
              columns={recentColumns}
              data={recent.state === 'data' ? (recentQuery.data?.users ?? []) : []}
              isLoading={recent.state === 'waiting'}
              message={recentMessage}
              columnAttrs={recentColumnAttrs}
            />
          </div>
        </section>
      </PageLayout>
    </div>
  )
}
