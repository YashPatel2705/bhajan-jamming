'use client'

import { useState, useTransition } from 'react'
import type { RegistrationRow, ResponseMeta } from '@/lib/types'
import { upsertMeta } from '@/app/actions'

const STATUSES = ['new', 'contacted', 'confirmed', 'declined'] as const
type Status = (typeof STATUSES)[number]

function fmt(d: string) {
  const date = new Date(d)
  return (
    date.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) +
    ', ' +
    date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  )
}

export default function Inspector({
  row,
  onClose,
  onSave,
}: {
  row: RegistrationRow | null
  onClose: () => void
  onSave: (meta: ResponseMeta) => void
}) {
  if (!row) return null

  const meta = row.response_meta?.[0]
  const [status, setStatus] = useState<Status>(meta?.status ?? 'new')
  const [notes, setNotes] = useState(meta?.notes ?? '')
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    if (!row) return
    setSaveError(null)
    startTransition(async () => {
      try {
        const result = await upsertMeta(row.response_id, status, notes)
        onSave(result)
        setSaved(true)
        setTimeout(onClose, 900)
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : 'Save failed')
      }
    })
  }

  const raw = row.raw

  return (
    <>
      <div className="ap-overlay" onClick={onClose} />
      <aside className="ap-panel" role="dialog" aria-label="Registration detail">
        <div className="ap-panel-head">
          <div>
            <div className="ap-panel-name">{row.name}</div>
            <div className="ap-panel-id">{row.response_id}</div>
          </div>
          <button className="ap-x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="ap-panel-body">
          <p className="ap-sect-lab">Promoted fields</p>
          <div className="ap-rec">
            <div className="ap-rec-k">Submitted</div>
            <div className="ap-rec-v">{fmt(row.submitted_at)}</div>
            <div className="ap-rec-k">Full name</div>
            <div className="ap-rec-v">{row.name}</div>
            <div className="ap-rec-k">Email</div>
            <div className="ap-rec-v mono">{row.email}</div>
            <div className="ap-rec-k">Contact</div>
            <div className="ap-rec-v mono">{row.phone || '—'}</div>
          </div>

          <p className="ap-sect-lab">Raw response</p>
          <div className="ap-rec">
            <div className="ap-rec-k">Address</div>
            <div className="ap-rec-v">{raw.address || '—'}</div>
            <div className="ap-rec-k">Family count</div>
            <div className="ap-rec-v">{raw.total_family_count ?? 1}</div>
            <div className="ap-rec-k">Members</div>
            <div className="ap-rec-v" style={{ whiteSpace: 'pre-line' }}>
              {raw.family_member_names || '—'}
            </div>
            <div className="ap-rec-k">Heard via</div>
            <div className="ap-rec-v">{raw.heard_about || '—'}</div>
            <div className="ap-rec-k">Referred by</div>
            <div className="ap-rec-v">{raw.referred_by || '—'}</div>
          </div>

          <p className="ap-sect-lab">Admin</p>
          <div className="ap-status-pills">
            {STATUSES.map((s) => (
              <button
                key={s}
                className={`ap-status-pill s-${s}${status === s ? ' active' : ''}`}
                onClick={() => { setStatus(s); setSaved(false) }}
              >
                {s}
              </button>
            ))}
          </div>
          <textarea
            className="ap-notes"
            placeholder="Add an internal note…"
            value={notes}
            onChange={(e) => { setNotes(e.target.value); setSaved(false) }}
            rows={3}
          />
          <button
            className={`ap-btn-save${saved ? ' saved' : ''}`}
            onClick={handleSave}
            disabled={isPending}
          >
            {isPending ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
          </button>
          {saveError && <div className="ap-err" style={{ marginTop: 8 }}>{saveError}</div>}
        </div>
      </aside>
    </>
  )
}
