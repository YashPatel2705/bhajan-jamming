/**
 * One-time backfill script for existing Google Form responses.
 *
 * Export the Google Sheet as CSV (File → Download → CSV), then run:
 *   SUPABASE_URL=https://xxx.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
 *   npx tsx scripts/backfill.ts path/to/export.csv
 *
 * The script uses the service_role key to bypass RLS. Run it locally only — never
 * deploy it or commit the key.
 *
 * ── Expected CSV column headers ──────────────────────────────────────────────
 * Adjust the FIELD_MAP below to match your actual Google Form question titles.
 */

import { createClient } from '@supabase/supabase-js'
import { createReadStream } from 'fs'
import { createInterface } from 'readline'
import { randomUUID } from 'crypto'

// ── Config ────────────────────────────────────────────────────────────────────
const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const BATCH_SIZE = 50

// Map CSV header → field name used in the upsert payload.
// Left side: exact column header from your Google Sheet export.
// Right side: the key sent to the Edge Function (or used directly here).
const FIELD_MAP: Record<string, string> = {
  'Timestamp':                               '__timestamp__',
  'Full Name':                               'name',
  'Email Address':                           'email',
  'Contact Number':                          'phone',
  'Address':                                 'address',
  'Total Family Count':                      'total_family_count',
  'Family Member Names':                     'family_member_names',
  'How did you hear about this event?':      'heard_about',
  'Referred by':                             'referred_by',
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars.')
    process.exit(1)
  }

  const csvPath = process.argv[2]
  if (!csvPath) {
    console.error('Usage: npx tsx scripts/backfill.ts path/to/export.csv')
    process.exit(1)
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })

  // ── Parse CSV ─────────────────────────────────────────────────────────────
  const rows: string[][] = []
  const rl = createInterface({ input: createReadStream(csvPath) })

  for await (const line of rl) {
    rows.push(parseCsvLine(line))
  }

  if (rows.length < 2) {
    console.log('CSV is empty or header-only. Nothing to do.')
    return
  }

  const headers = rows[0]
  const dataRows = rows.slice(1)

  console.log(`Found ${dataRows.length} rows to backfill.`)

  let inserted = 0
  let skipped = 0

  // ── Process in batches ────────────────────────────────────────────────────
  for (let i = 0; i < dataRows.length; i += BATCH_SIZE) {
    const batch = dataRows.slice(i, i + BATCH_SIZE)

    const records = batch
      .filter((r) => r.some((cell) => cell.trim()))
      .map((row) => {
        const raw: Record<string, unknown> = {}
        let name = ''
        let email = ''
        let phone = ''
        let submittedAt = new Date().toISOString()

        headers.forEach((header, idx) => {
          const mapped = FIELD_MAP[header.trim()]
          const value = (row[idx] ?? '').trim()

          if (mapped === '__timestamp__') {
            // Google Sheets exports timestamps as "M/D/YYYY HH:MM:SS"
            const parsed = new Date(value)
            if (!isNaN(parsed.getTime())) submittedAt = parsed.toISOString()
          } else if (mapped === 'name') {
            name = value
          } else if (mapped === 'email') {
            email = value
          } else if (mapped === 'phone') {
            phone = value
          } else if (mapped) {
            raw[mapped] = value
          }
        })

        if (!name || !email) return null

        return {
          // Derive a stable response_id from the email + timestamp to allow
          // idempotent re-runs. If your sheet has a real form response ID column,
          // use that instead.
          response_id: `backfill_${Buffer.from(`${email}|${submittedAt}`).toString('base64url').slice(0, 24)}`,
          submitted_at: submittedAt,
          name,
          email,
          phone,
          raw,
        }
      })
      .filter(Boolean)

    if (records.length === 0) continue

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error, data } = await supabase
      .from('responses')
      .upsert(records as any[], {
        onConflict: 'response_id',
        ignoreDuplicates: false,
      })
      .select('id')

    if (error) {
      console.error(`Batch ${i / BATCH_SIZE + 1} error:`, error.message)
      skipped += records.length
    } else {
      inserted += data?.length ?? records.length
      process.stdout.write(`\r${inserted} upserted, ${skipped} errors…`)
    }
  }

  console.log(`\nDone. ${inserted} rows upserted, ${skipped} errors.`)
}

// ── Minimal CSV parser (handles quoted fields with commas) ────────────────────
function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let cur = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  result.push(cur)
  return result
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
