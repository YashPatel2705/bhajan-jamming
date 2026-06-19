import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // SUPABASE_URL and SUPABASE_ANON_KEY intentionally have no NEXT_PUBLIC_ prefix.
  // They stay server-side only; the browser never receives them.
}

export default nextConfig
