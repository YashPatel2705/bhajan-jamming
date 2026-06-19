'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
  type PaginationState,
} from '@tanstack/react-table'
import type { RegistrationRow, ResponseMeta } from '@/lib/types'
import Inspector from './Inspector'

const PAGE_SIZE = 16

const STATUSES = ['new', 'contacted', 'confirmed', 'declined'] as const
type Status = (typeof STATUSES)[number]

const HEAR_OPTIONS = [
  'Event Flyer',
  'Social Media',
  'Personal Referral / Word of Mouth',
]

function fmtDate(s: string) {
  const d = new Date(s)
  return (
    d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const col = createColumnHelper<RegistrationRow>()

const columns = [
  col.accessor('submitted_at', {
    header: 'Submitted',
    sortingFn: 'datetime',
    cell: (info) => <span className="mono">{fmtDate(info.getValue())}</span>,
  }),
  col.accessor('name', {
    header: 'Name',
    cell: (info) => {
      const row = info.row.original
      const count = Math.max(1, parseInt(String(row.raw.total_family_count ?? '1')) || 1)
      const members = row.raw.family_member_names ?? ''
      const memberList = members
        .split('\n')
        .filter(Boolean)
        .map((m) => m.replace(/^\d+\.\s*/, ''))
        .join(', ')
      const metaStatus = row.response_meta?.[0]?.status

      return (
        <div>
          <div className="ap-name">
            <span className={`ap-dot status-${metaStatus ?? 'new'}`} />
            {row.name}
          </div>
          {count > 1 && memberList && (
            <div className="ap-sub-names" title={memberList}>
              <span className="lead">+{count - 1}:</span> {memberList}
            </div>
          )}
        </div>
      )
    },
  }),
  col.accessor('email', {
    header: 'Email',
    cell: (info) => <span className="mono">{info.getValue()}</span>,
  }),
  col.accessor('phone', {
    header: 'Contact',
    enableSorting: false,
    cell: (info) => <span className="mono">{info.getValue() || '—'}</span>,
  }),
  col.accessor(
    (row) => Math.max(1, parseInt(String(row.raw.total_family_count ?? '1')) || 1),
    {
      id: 'family_count',
      header: 'Family',
      meta: { numeric: true },
      cell: (info) => <span className="ap-fam">{info.getValue()}</span>,
    },
  ),
]

export default function RegistrationsTable({
  data,
  total,
}: {
  data: RegistrationRow[]
  total: number
}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | Status>('')
  const [hearFilter, setHearFilter] = useState('')
  const [dayFilter, setDayFilter] = useState('')
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'submitted_at', desc: true },
  ])
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [metaMap, setMetaMap] = useState<Record<string, ResponseMeta>>({})

  const dataWithMeta = useMemo(
    () =>
      data.map((r) => {
        const override = metaMap[r.response_id]
        return override ? { ...r, response_meta: [override] } : r
      }),
    [data, metaMap],
  )

  const selected = useMemo(
    () => dataWithMeta.find((r) => r.id === selectedId) ?? null,
    [dataWithMeta, selectedId],
  )

  const router = useRouter()
  const refresh = useCallback(() => router.refresh(), [router])

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('dashboard-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'responses' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'response_meta' }, refresh)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [refresh])

  const statusCounts = useMemo(() => {
    const counts = { new: 0, contacted: 0, confirmed: 0, declined: 0 }
    for (const r of dataWithMeta) {
      const s = (r.response_meta?.[0]?.status ?? 'new') as Status
      counts[s]++
    }
    return counts
  }, [dataWithMeta])

  const dayOptions = useMemo(() => {
    const seen = new Map<string, string>()
    for (const r of data) {
      const d = new Date(r.submitted_at)
      const key = d.toLocaleDateString('en-CA')
      if (!seen.has(key)) {
        seen.set(key, d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }))
      }
    }
    return [...seen.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
  }, [data])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return dataWithMeta.filter((r) => {
      if (statusFilter) {
        const s = r.response_meta?.[0]?.status ?? 'new'
        if (s !== statusFilter) return false
      }
      if (hearFilter && (r.raw.heard_about ?? '') !== hearFilter) return false
      if (
        dayFilter &&
        new Date(r.submitted_at).toLocaleDateString('en-CA') !== dayFilter
      )
        return false
      if (
        term &&
        !r.name.toLowerCase().includes(term) &&
        !r.email.toLowerCase().includes(term) &&
        !(r.phone ?? '').includes(term)
      )
        return false
      return true
    })
  }, [dataWithMeta, search, statusFilter, hearFilter, dayFilter])

  const resetPage = () =>
    setPagination((p) => ({ ...p, pageIndex: 0 }))

  const table = useReactTable({
    data: filtered,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    state: { sorting, pagination },
    onSortingChange: (updater) => {
      setSorting(updater)
      resetPage()
    },
    onPaginationChange: setPagination,
  })

  const anyFilter = search || statusFilter || hearFilter || dayFilter
  const { pageIndex } = table.getState().pagination
  const pageCount = table.getPageCount()
  const pageRows = table.getRowModel().rows
  const start = filtered.length === 0 ? 0 : pageIndex * PAGE_SIZE + 1
  const end = Math.min((pageIndex + 1) * PAGE_SIZE, filtered.length)

  return (
    <>
      {/* ── Status tabs ─────────────────────────────────────────────────── */}
      <div className="ap-tabs">
        <button
          className={`ap-tab${statusFilter === '' ? ' active' : ''}`}
          onClick={() => { setStatusFilter(''); resetPage() }}
        >
          All <span className="ap-tab-count">{data.length}</span>
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            className={`ap-tab${statusFilter === s ? ' active' : ''}`}
            onClick={() => { setStatusFilter(s); resetPage() }}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
            <span className="ap-tab-count">{statusCounts[s]}</span>
          </button>
        ))}
      </div>

      {/* ── Toolbar ─────────────────────────────────────────────────────── */}
      <div className="ap-toolbar">
        <div className="ap-search">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              resetPage()
            }}
            placeholder="Search name, email, or contact…"
            aria-label="Search registrations"
          />
        </div>

        <select
          className="ap-select"
          value={hearFilter}
          onChange={(e) => {
            setHearFilter(e.target.value)
            resetPage()
          }}
          aria-label="Filter by source"
        >
          <option value="">All sources</option>
          {HEAR_OPTIONS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <select
          className="ap-select"
          value={dayFilter}
          onChange={(e) => {
            setDayFilter(e.target.value)
            resetPage()
          }}
          aria-label="Filter by day"
        >
          <option value="">All days</option>
          {dayOptions.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        {anyFilter && (
          <button
            className="ap-clear"
            onClick={() => {
              setSearch('')
              setStatusFilter('')
              setHearFilter('')
              setDayFilter('')
              resetPage()
            }}
          >
            Clear
          </button>
        )}

        <div className="ap-count">
          <b>{filtered.length}</b> of {total} shown
        </div>
      </div>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="ap-tablewrap">
        <div className="ap-scroll">
          <table className="ap-table">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => {
                    const canSort = header.column.getCanSort()
                    const sorted = header.column.getIsSorted()
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const isNumeric = (header.column.columnDef.meta as any)?.numeric
                    return (
                      <th
                        key={header.id}
                        className={[
                          canSort ? 'sortable' : '',
                          isNumeric ? 'num' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={
                          canSort
                            ? header.column.getToggleSortingHandler()
                            : undefined
                        }
                      >
                        <span className="ap-th-in">
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {canSort && (
                            <span className="ap-sort-caret">
                              {sorted === 'asc'
                                ? '▲'
                                : sorted === 'desc'
                                  ? '▼'
                                  : ''}
                            </span>
                          )}
                        </span>
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr
                  key={row.id}
                  className={`ap-row${selected?.id === row.original.id ? ' active' : ''}`}
                  onClick={() => setSelectedId(row.original.id)}
                >
                  {row.getVisibleCells().map((cell) => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const isNumeric = (cell.column.columnDef.meta as any)?.numeric
                    return (
                      <td key={cell.id} className={isNumeric ? 'num' : ''}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="ap-empty">
            <h3>No registrations match those filters</h3>
            <p>
              Try a different search term, or clear the filters to see all{' '}
              {total} registrations.
            </p>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="ap-pager">
            <div className="ap-pager-info">
              Showing {start}–{end} of {filtered.length}
            </div>
            <div className="ap-pager-btns">
              <button
                className="ap-pg"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.setPageIndex(0)}
              >
                «
              </button>
              <button
                className="ap-pg"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
              >
                Prev
              </button>
              <button className="ap-pg cur" disabled>
                {pageIndex + 1} / {pageCount}
              </button>
              <button
                className="ap-pg"
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
              >
                Next
              </button>
              <button
                className="ap-pg"
                disabled={!table.getCanNextPage()}
                onClick={() => table.setPageIndex(pageCount - 1)}
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>

      <Inspector
        key={selectedId ?? 'none'}
        row={selected}
        onClose={() => setSelectedId(null)}
        onSave={(meta) =>
          setMetaMap((prev) => ({ ...prev, [meta.response_id]: meta }))
        }
      />
    </>
  )
}
