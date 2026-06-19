// Supabase Edge Function — runs on Deno
// Receives a POST from Apps Script onFormSubmit, validates the shared secret,
// and upserts the response into Postgres using the service_role key.
// The service_role key is set as a Supabase secret (supabase secrets set ...) and
// is never exposed to the Next.js app or the browser.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const INGEST_SECRET = Deno.env.get('INGEST_SECRET')!
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

interface Payload {
  response_id: string
  submitted_at: string // ISO 8601
  name: string
  email: string
  phone?: string
  address?: string
  total_family_count?: string | number
  family_member_names?: string
  heard_about?: string
  referred_by?: string
  [key: string]: unknown
}

Deno.serve(async (req: Request) => {
  // ── Method guard ────────────────────────────────────────────────────────
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  // ── Shared-secret auth ───────────────────────────────────────────────────
  const secret = req.headers.get('x-ingest-secret')
  if (!secret || secret !== INGEST_SECRET) {
    return new Response('Unauthorized', { status: 401 })
  }

  // ── Parse body ───────────────────────────────────────────────────────────
  let payload: Payload
  try {
    payload = await req.json()
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const { response_id, submitted_at, name, email, phone, ...rest } = payload

  if (!response_id || !submitted_at || !name || !email) {
    return new Response(
      JSON.stringify({ error: 'Missing required fields: response_id, submitted_at, name, email' }),
      { status: 422, headers: { 'Content-Type': 'application/json' } },
    )
  }

  // ── Upsert ───────────────────────────────────────────────────────────────
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  })

  const { error } = await supabase.from('responses').upsert(
    {
      response_id,
      submitted_at,
      name,
      email,
      phone: phone ?? '',
      raw: rest, // address, total_family_count, family_member_names, heard_about, referred_by
    },
    { onConflict: 'response_id' },
  )

  if (error) {
    console.error('Upsert failed:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
