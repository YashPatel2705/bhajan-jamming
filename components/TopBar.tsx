import { logout } from '@/app/actions'

export default function TopBar({ email }: { email: string }) {
  return (
    <div className="ap-topbar">
      <div className="ap-mark">
        <div className="ap-mark-badge">BJ</div>
        <div>
          <div className="ap-mark-name">Bhajan Jamming</div>
          <div className="ap-mark-sub">Registrations</div>
        </div>
      </div>
      <div className="ap-who">
        <span className="ap-who-email">{email}</span>
        <form action={logout}>
          <button type="submit" className="ap-signout">
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}
