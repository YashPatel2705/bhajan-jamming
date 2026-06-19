import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Server-side Supabase client for Server Components and Server Actions.
// Uses the anon key + session cookie so RLS applies.
// SUPABASE_ANON_KEY has no NEXT_PUBLIC_ prefix — never bundled into the browser.
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: object }>) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options as any),
            )
          } catch {
            // setAll called from a Server Component; cookies are propagated by
            // the middleware response instead.
          }
        },
      },
    },
  )
}
