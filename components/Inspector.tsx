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
            <div className="ap-rec-v mono">
              {row.phone || '—'}
              {row.phone && (
                <a
                  className="ap-wa-btn"
                  href={(() => {
                    const digits = row.phone.replace(/\D/g, '')
                    const e164 = digits.startsWith('1') && digits.length === 11 ? digits : `1${digits}`
                    return `https://wa.me/${e164}`
                  })()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.124.555 4.118 1.529 5.845L.057 23.571a.5.5 0 0 0 .614.614l5.726-1.472A11.952 11.952 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.952 9.952 0 0 1-5.078-1.39l-.364-.214-3.774.97.999-3.68-.236-.376A9.952 9.952 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
                  WhatsApp
                </a>
              )}
            </div>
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
