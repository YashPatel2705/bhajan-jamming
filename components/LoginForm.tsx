'use client'

import { use } from 'react'
import { login } from '@/app/actions'

const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.',
  missing_fields: 'Enter both your email and password to sign in.',
}

export default function LoginForm({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = use(searchParams)
  const errMsg = error ? (ERROR_MESSAGES[error] ?? 'Something went wrong. Try again.') : null

  return (
    <div className="ap-login">
      <div className="ap-login-card">
        <div className="ap-mark">
          <div className="ap-mark-badge">BJ</div>
          <div>
            <div className="ap-mark-name">Bhajan Jamming</div>
            <div className="ap-mark-sub">Registrations</div>
          </div>
        </div>

        <form action={login}>
          <div className="ap-field">
            <label className="ap-label" htmlFor="ap-email">
              Email
            </label>
            <input
              id="ap-email"
              name="email"
              className="ap-input"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="ap-field">
            <label className="ap-label" htmlFor="ap-pw">
              Password
            </label>
            <input
              id="ap-pw"
              name="password"
              className="ap-input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </div>
          {errMsg && <div className="ap-err">{errMsg}</div>}
          <button className="ap-btn-primary" type="submit">
            Sign in
          </button>
        </form>

        <div className="ap-hint">
          <b>Admin access only.</b> Sign-ups are disabled — accounts are created by
          hand in Supabase Dashboard. Contact the organiser if you need access.
        </div>
      </div>
    </div>
  )
}
