import { redirect } from 'next/navigation'

// Middleware handles auth-aware redirects; this just pushes unauthenticated
// root visitors through the same pipeline.
export default function Home() {
  redirect('/dashboard')
}
