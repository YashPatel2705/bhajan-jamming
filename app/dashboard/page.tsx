import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import RegistrationsTable from '@/components/RegistrationsTable'
import StatStrip from '@/components/StatStrip'
import TopBar from '@/components/TopBar'
import type { RegistrationRow, Stats } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data, error } = await supabase
    .from('responses')
    .select('*, response_meta(*)')
    .not('response_id', 'like', 'test_%')
    .order('submitted_at', { ascending: false })

  if (error) throw new Error(error.message)

  const rows = (data ?? []) as RegistrationRow[]

  // ── Compute stats server-side ─────────────────────────────────────────────
  const now = Date.now()
  const cutoff = now - 24 * 60 * 60 * 1000

  const total = rows.length
  const attendees = rows.reduce(
    (s, r) => s + (parseInt(String(r.raw.total_family_count ?? '1')) || 1),
    0,
  )
  const last24h = rows.filter(
    (r) => new Date(r.submitted_at).getTime() >= cutoff,
  ).length

  const dayMap = new Map<string, { label: string; count: number }>()
  for (const r of rows) {
    const d = new Date(r.submitted_at)
    const key = d.toLocaleDateString('en-CA')
    const existing = dayMap.get(key)
    if (existing) {
      existing.count++
    } else {
      dayMap.set(key, {
        label: d.toLocaleDateString('en-CA', { weekday: 'short' }),
        count: 1,
      })
    }
  }
  const byDay = [...dayMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, v]) => v)

  const stats: Stats = { total, attendees, last24h, byDay }

  return (
    <>
      <TopBar email={user.email!} />
      <div className="ap-page">
        <h1 className="ap-h1">Registrations</h1>
        <p className="ap-sub">
          Read-only mirror of form submissions for June 27. The source sheet is never modified.
        </p>
        <StatStrip stats={stats} />
        <RegistrationsTable data={rows} total={total} />
      </div>
    </>
  )
}
