import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable } from './DataTable'
import type { ColumnDef } from '@tanstack/react-table'

type Row = { id: string; name: string }

const columns: ColumnDef<Row>[] = [
  { accessorKey: 'id', header: 'ID' },
  { accessorKey: 'name', header: 'Nome' },
]

const data: Row[] = [
  { id: '1', name: 'Alice' },
  { id: '2', name: 'Bob' },
]

describe('DataTable — renderização', () => {
  it('renderiza headers e linhas de dados', () => {
    render(<DataTable columns={columns} data={data} />)

    expect(screen.getByText('ID')).toBeInTheDocument()
    expect(screen.getByText('Nome')).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('Bob')).toBeInTheDocument()
  })

  it('exibe skeleton quando isLoading=true', () => {
    render(<DataTable columns={columns} data={[]} isLoading />)

    expect(screen.queryByText('Alice')).not.toBeInTheDocument()
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument()
  })

  it('exibe emptyState customizado quando data está vazia', () => {
    render(<DataTable columns={columns} data={[]} emptyState={<p>Lista vazia</p>} />)

    expect(screen.getByText('Lista vazia')).toBeInTheDocument()
  })
})

describe('DataTable — paginação', () => {
  it('exibe rodapé quando há dados e várias páginas', () => {
    const onPageChange = vi.fn()
    render(
      <DataTable
        columns={columns}
        data={data}
        rowCount={25}
        pagination={{ page: 1, pageSize: 10, onPageChange, onPageSizeChange: vi.fn() }}
      />,
    )

    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    expect(screen.getByText('25 resultados')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próxima página' })).not.toBeDisabled()
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
  })

  it('exibe rodapé quando há dados e uma única página (rowCount <= pageSize)', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        rowCount={5}
        pagination={{ page: 1, pageSize: 10, onPageChange: vi.fn(), onPageSizeChange: vi.fn() }}
      />,
    )

    expect(screen.getByText('1 / 1')).toBeInTheDocument()
    expect(screen.getByText('5 resultados')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Itens por página' })).toBeInTheDocument()
  })

  it('não exibe rodapé quando rowCount é 0', () => {
    render(
      <DataTable
        columns={columns}
        data={[]}
        rowCount={0}
        pagination={{ page: 1, pageSize: 10, onPageChange: vi.fn(), onPageSizeChange: vi.fn() }}
      />,
    )

    expect(screen.queryByRole('combobox', { name: 'Itens por página' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Próxima página' })).not.toBeInTheDocument()
  })

  it('exibe "1 resultado" no singular', () => {
    render(
      <DataTable
        columns={columns}
        data={[data[0]!]}
        rowCount={1}
        pagination={{ page: 1, pageSize: 10, onPageChange: vi.fn(), onPageSizeChange: vi.fn() }}
      />,
    )

    expect(screen.getByText('1 resultado')).toBeInTheDocument()
  })

  it('exibe "2 resultados" no plural', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        rowCount={2}
        pagination={{ page: 1, pageSize: 10, onPageChange: vi.fn(), onPageSizeChange: vi.fn() }}
      />,
    )

    expect(screen.getByText('2 resultados')).toBeInTheDocument()
  })

  it('chama onPageChange ao clicar em Próxima página', async () => {
    const onPageChange = vi.fn()
    render(
      <DataTable
        columns={columns}
        data={data}
        rowCount={25}
        pagination={{ page: 1, pageSize: 10, onPageChange, onPageSizeChange: vi.fn() }}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('chama onPageSizeChange ao alterar o seletor de itens por página', async () => {
    const onPageSizeChange = vi.fn()
    render(
      <DataTable
        columns={columns}
        data={data}
        rowCount={25}
        pagination={{ page: 1, pageSize: 10, onPageChange: vi.fn(), onPageSizeChange }}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'Itens por página' }))
    await waitFor(() => screen.getByRole('option', { name: '50 por página' }))
    fireEvent.click(screen.getByRole('option', { name: '50 por página' }))

    expect(onPageSizeChange).toHaveBeenCalledWith(50)
  })

  it('não renderiza seletor de itens por página sem onPageSizeChange', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        rowCount={5}
        pagination={{ page: 1, pageSize: 10, onPageChange: vi.fn() }}
      />,
    )

    expect(screen.queryByRole('combobox', { name: 'Itens por página' })).not.toBeInTheDocument()
    expect(screen.getByText('5 resultados')).toBeInTheDocument()
  })
})

describe('DataTable — os estados da região', () => {
  const pagination = (pageSize: number) => ({
    page: 1,
    pageSize,
    onPageChange: vi.fn(),
    onPageSizeChange: vi.fn(),
  })
  const bodyRows = () => document.querySelectorAll('tbody tr')
  const footer = () => screen.queryByRole('button', { name: 'Próxima página' })

  it.each([10, 20, 50])(
    'espera: %i linhas, as do pageSize recebido, fora da árvore, com aria-busy e o cabeçalho de pé',
    (pageSize) => {
      render(<DataTable columns={columns} data={[]} isLoading pagination={pagination(pageSize)} />)

      expect(bodyRows()).toHaveLength(pageSize)
      expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
      // only the header row is in the tree
      expect(screen.getAllByRole('row')).toHaveLength(1)
      expect(screen.getAllByRole('columnheader')).toHaveLength(2)
      for (const row of bodyRows()) expect(row).toHaveAttribute('aria-hidden', 'true')
    },
  )

  it('espera sem paginação: cinco linhas, com uma barra por coluna de texto', () => {
    const withIcon: ColumnDef<Row>[] = [{ id: 'view', header: '', cell: () => null }, ...columns]
    render(<DataTable columns={withIcon} data={[]} isLoading />)

    expect(bodyRows()).toHaveLength(5)
    const cells = bodyRows()[0]!.querySelectorAll('td')
    expect(cells).toHaveLength(3)
    // the column with no header (an icon) waits empty
    expect(cells[0]!.querySelector('.animate-pulse')).toBeNull()
    expect(cells[1]!.querySelector('.animate-pulse')).not.toBeNull()
    expect(cells[2]!.querySelector('.animate-pulse')).not.toBeNull()
  })

  it('fora da espera, a tabela não diz aria-busy', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy')
  })

  it('a espera vem antes da mensagem, do vazio e das linhas', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        isLoading
        message={{ text: 'Falhou.', role: 'alert' }}
        emptyState={{ text: 'Vazio.' }}
        pagination={pagination(10)}
      />,
    )

    expect(bodyRows()).toHaveLength(10)
    expect(screen.queryByText('Falhou.')).not.toBeInTheDocument()
    expect(screen.queryByText('Vazio.')).not.toBeInTheDocument()
    expect(screen.queryByText('Alice')).not.toBeInTheDocument()
  })

  it('a mensagem vem antes do vazio e das linhas, numa linha só, com a ação', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        message={{
          text: 'Falhou.',
          role: 'alert',
          tone: 'danger',
          action: <button type="button">Tentar de novo</button>,
        }}
        emptyState={{ text: 'Vazio.' }}
      />,
    )

    expect(bodyRows()).toHaveLength(1)
    const row = screen.getByRole('row', { name: /Falhou\./ })
    expect(row.querySelector('td')).toHaveAttribute('colspan', '2')
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou.')
    expect(screen.getByRole('alert')).toHaveClass('text-destructive')
    expect(row).toContainElement(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(screen.queryByText('Vazio.')).not.toBeInTheDocument()
    expect(screen.queryByText('Alice')).not.toBeInTheDocument()
  })

  it('sem linhas e sem mensagem: o vazio, como status, com a segunda frase em outro elemento', () => {
    render(
      <DataTable
        columns={columns}
        data={[]}
        emptyState={{ text: 'Nada aqui', secondary: 'Tente outra coisa.' }}
      />,
    )

    expect(bodyRows()).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent(/^Nada aqui$/)
    expect(screen.getByText('Tente outra coisa.')).toHaveClass('text-muted-foreground')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('sem emptyState: o vazio padrão, numa linha de mensagem', () => {
    render(<DataTable columns={columns} data={[]} />)

    expect(screen.getByRole('status')).toHaveTextContent('Nenhum resultado encontrado.')
    expect(screen.getByRole('status').closest('td')).toHaveAttribute('colspan', '2')
  })

  it('o rodapé segue o rowCount recebido: de pé sobre uma mensagem com total, fora sem total e na espera', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={[]}
        rowCount={25}
        message={{ text: 'Esta página está fora do intervalo.' }}
        pagination={{ ...pagination(10), page: 9 }}
      />,
    )
    expect(screen.getByText('9 / 3')).toBeInTheDocument()
    expect(footer()).toBeInTheDocument()

    rerender(
      <DataTable
        columns={columns}
        data={[]}
        message={{ text: 'Falhou.', role: 'alert' }}
        pagination={pagination(10)}
      />,
    )
    expect(footer()).not.toBeInTheDocument()

    rerender(<DataTable columns={columns} data={[]} isLoading pagination={pagination(10)} />)
    expect(footer()).not.toBeInTheDocument()
  })

  it('a linha que quem usa diz apagada leva o tom, e só ela', () => {
    render(<DataTable columns={columns} data={data} isRowMuted={(row) => row.id === '2'} />)

    expect(screen.getByText('Bob').closest('tr')).toHaveClass('text-muted-foreground')
    expect(screen.getByText('Alice').closest('tr')).not.toHaveClass('text-muted-foreground')
  })

  it('só as linhas de dado realçam sob o ponteiro', () => {
    const { rerender } = render(<DataTable columns={columns} data={data} />)
    expect(screen.getByText('Alice').closest('tr')).toHaveClass('hover:bg-accent')
    expect(screen.getByText('Nome').closest('tr')).not.toHaveClass('hover:bg-accent')

    rerender(<DataTable columns={columns} data={[]} message={{ text: 'Falhou.' }} />)
    expect(screen.getByText('Falhou.').closest('tr')).not.toHaveClass('hover:bg-accent')

    rerender(<DataTable columns={columns} data={[]} isLoading />)
    for (const row of bodyRows()) expect(row).not.toHaveClass('hover:bg-accent')
  })
})

// The open row and the list as context are asked of the table by the screen; the skin of
// both lives in `ui/table.tsx`.
describe('DataTable — a linha aberta e o tom de contexto', () => {
  it('a linha aberta leva o fundo e a barra, e a célula que a nomeia, o peso 500', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        isRowOpen={(row) => row.id === '2'}
        rowTitleColumn="name"
      />,
    )

    const open = screen.getByText('Bob').closest('tr')!
    expect(open).toHaveClass('bg-row-open', 'text-foreground')
    expect(open.className).not.toMatch(/hover:/)
    expect(screen.getByText('Bob')).toHaveClass('font-medium')
    expect(screen.getByText('2')).not.toHaveClass('font-medium')
    const other = screen.getByText('Alice').closest('tr')!
    expect(other).not.toHaveClass('bg-row-open')
    expect(other).toHaveClass('hover:bg-accent')
    expect(screen.getByText('Alice')).not.toHaveClass('font-medium')
  })

  it('a linha aberta de um registro apagado fica na cor do texto', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        isRowOpen={(row) => row.id === '2'}
        isRowMuted={(row) => row.id === '2'}
      />,
    )

    const open = screen.getByText('Bob').closest('tr')!
    expect(open).toHaveClass('text-foreground')
    expect(open).not.toHaveClass('text-muted-foreground')
  })

  it('como contexto: toda linha de dado apagada e sem realce, e a aberta com o fundo e o texto dela', () => {
    render(<DataTable columns={columns} data={data} context isRowOpen={(row) => row.id === '2'} />)

    const common = screen.getByText('Alice').closest('tr')!
    expect(common).toHaveClass('text-muted-foreground')
    expect(common.className).not.toMatch(/hover:/)
    const open = screen.getByText('Bob').closest('tr')!
    expect(open).toHaveClass('bg-row-open', 'text-foreground')
    expect(open).not.toHaveClass('text-muted-foreground')
    expect(open.className).not.toMatch(/hover:/)
  })

  it('como contexto: a mensagem e o vazio vão em texto apagado, qualquer que seja o tom pedido', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={[]}
        context
        message={{ text: 'Falhou.', tone: 'danger' }}
      />,
    )
    expect(screen.getByText('Falhou.')).toHaveClass('text-muted-foreground')
    expect(screen.getByText('Falhou.')).not.toHaveClass('text-destructive')

    rerender(<DataTable columns={columns} data={[]} context emptyState={{ text: 'Nada aqui.' }} />)
    expect(screen.getByText('Nada aqui.')).toHaveClass('text-muted-foreground')

    rerender(<DataTable columns={columns} data={[]} emptyState={{ text: 'Nada aqui.' }} />)
    expect(screen.getByText('Nada aqui.')).not.toHaveClass('text-muted-foreground')
  })
})

// The footer leaves the page while the region waits. Whoever used one of its controls is
// owed the focus when it comes back: it must not be left on the body.
describe('DataTable — o foco depois de usar o rodapé', () => {
  function Paged({ total }: { total: number }) {
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(10)
    const [waiting, setWaiting] = useState(false)
    const read = () => {
      setWaiting(true)
      setTimeout(() => setWaiting(false), 30)
    }
    return (
      <DataTable
        columns={columns}
        data={data}
        isLoading={waiting}
        rowCount={waiting ? undefined : total}
        pagination={{
          page,
          pageSize,
          onPageChange: (next) => {
            setPage(next)
            read()
          },
          onPageSizeChange: (size) => {
            setPageSize(size)
            read()
          },
        }}
      />
    )
  }

  it('"Próxima página" pelo teclado: o foco volta à seta quando o rodapé volta', async () => {
    render(<Paged total={25} />)
    screen.getByRole('button', { name: 'Próxima página' }).focus()
    await userEvent.keyboard('{Enter}')

    await waitFor(() => expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true'))
    await screen.findByText('2 / 3')
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Próxima página' })).toHaveFocus(),
    )
  })

  it('na última página a seta usada fica desabilitada: o foco vai à outra', async () => {
    render(<Paged total={15} />)
    screen.getByRole('button', { name: 'Próxima página' }).focus()
    await userEvent.keyboard('{Enter}')

    await screen.findByText('2 / 2')
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Página anterior' })).toHaveFocus(),
    )
  })

  it('"Itens por página": o foco volta ao seletor quando o rodapé volta', async () => {
    render(<Paged total={25} />)
    fireEvent.click(screen.getByRole('combobox', { name: 'Itens por página' }))
    await waitFor(() => screen.getByRole('option', { name: '50 por página' }))
    fireEvent.click(screen.getByRole('option', { name: '50 por página' }))

    await screen.findByText('1 / 1')
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Itens por página' })).toHaveFocus(),
    )
  })

  it('com o foco já em outro lugar, o rodapé não o toma', async () => {
    render(
      <>
        <input aria-label="outro" />
        <Paged total={25} />
      </>,
    )
    screen.getByRole('button', { name: 'Próxima página' }).focus()
    await userEvent.keyboard('{Enter}')
    screen.getByRole('textbox', { name: 'outro' }).focus()

    await screen.findByText('2 / 3')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.getByRole('textbox', { name: 'outro' })).toHaveFocus()
  })
})
