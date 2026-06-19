import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Bhajan Jamming – Registrations',
  description: 'Admin portal for event registrations',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="ap-root">{children}</div>
      </body>
    </html>
  )
}
