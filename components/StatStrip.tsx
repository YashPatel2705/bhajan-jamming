import type { Stats } from '@/lib/types'

export default function StatStrip({ stats }: { stats: Stats }) {
  const { total, attendees, last24h, byDay } = stats
  const maxDay = Math.max(...byDay.map((d) => d.count), 1)

  return (
    <div className="ap-stats">
      <div className="ap-stat">
        <div className="ap-stat-k">Registrations</div>
        <div className="ap-stat-v">{total}</div>
      </div>

      <div className="ap-stat hero">
        <div className="ap-stat-k">People attending</div>
        <div className="ap-stat-v">
          {attendees}
          <span className="u">incl. families</span>
        </div>
      </div>

      <div className="ap-stat">
        <div className="ap-stat-k">Last 24 hours</div>
        <div className="ap-stat-v">
          {last24h}
          <span className="u">new</span>
        </div>
      </div>

      <div className="ap-stat">
        <div className="ap-stat-k">Registrations / day</div>
        <div className="ap-spark">
          {byDay.map((d, i) => (
            <div
              key={i}
              className="ap-spark-bar"
              style={{ height: `${(d.count / maxDay) * 100}%` }}
              title={`${d.count} on ${d.label}`}
            />
          ))}
        </div>
        <div className="ap-spark-lab">
          {byDay.map((d, i) => (
            <span key={i}>{d.label}</span>
          ))}
        </div>
      </div>
    </div>
  )
}
