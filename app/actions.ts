'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { ResponseMeta } from '@/lib/types'

export async function login(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '').trim()

  if (!email || !password) {
    redirect('/login?error=missing_fields')
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    redirect('/login?error=invalid_credentials')
  }

  redirect('/dashboard')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function upsertMeta(
  responseId: string,
  status: 'new' | 'contacted' | 'confirmed' | 'declined',
  notes: string,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: upserted, error } = await supabase
    .from('response_meta')
    .upsert(
      {
        response_id: responseId,
        status,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'response_id' },
    )
    .select()
    .single()

  if (error) throw new Error(error.message)
  if (!upserted) throw new Error('Save blocked — check Supabase RLS policies for response_meta')
  revalidatePath('/dashboard')
  return upserted as ResponseMeta
}
