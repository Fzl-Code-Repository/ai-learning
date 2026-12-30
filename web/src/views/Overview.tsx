import { UNITS } from '../data'
import { STREAK_MILESTONES } from '../lib/logic'
import type { AppState, PointsEntry } from '../types'
import { card } from '../ui'

interface Props {
  state: AppState
  doneCount: number
  totalMin: number
  streak: number
  balance: number
  earned: number
  onJump: (id: string) => void
}

export default function Overview({ state, doneCount, totalMin, streak, balance, earned, onJump }: Props) {
  const pct = Math.round((doneCount / UNITS.length) * 100)
  const maxMin = Math.max(60, ...UNITS.map((u) => state.checkins[u.id]?.durationMin ?? 0))
  const milestoneText = STREAK_MILESTONES.map((m) => `${m.days} 天 +${m.points}`).join(' · ')
  const stats = [
    { label: '完成率', value: `${pct}%`, sub: `${doneCount}/${UNITS.length} 单元` },
    { label: '连续打卡', value: `${streak} 天`, sub: `里程碑奖励 ${milestoneText}（每档一次）` },
    { label: '总学习时长', value: `${Math.floor(totalMin / 60)}h ${totalMin % 60}m`, sub: '按录入累计' },
    { label: '积分', value: `${balance}`, sub: `累计获得 ${earned}` },
  ]
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div key={s.label} className={`${card} animate-[fadeUp_.5s_ease_both]`} style={{ animationDelay: `${i * 0.07}s` }}>
            <div className="text-sm text-slate-500 dark:text-slate-400">{s.label}</div>
            <div className="mt-1 text-3xl font-bold">{s.value}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400">{s.sub}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={`${card} animate-[fadeUp_.5s_ease_both]`}>
          <h2 className="mb-4 font-semibold">各单元学习时长（分钟）</h2>
          <div className="space-y-2.5">
            {UNITS.map((u) => {
              const min = state.checkins[u.id]?.durationMin ?? 0
              return (
                <button key={u.id} onClick={() => onJump(u.id)} className="flex w-full items-center gap-3 text-left text-sm">
                  <span className="w-28 shrink-0 truncate">{u.day} {u.title}</span>
                  <span className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <span className="block h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all duration-700" style={{ width: `${(min / maxMin) * 100}%` }} />
                  </span>
                  <span className="w-12 text-right text-slate-500">{min}m</span>
                </button>
              )
            })}
          </div>
          {totalMin === 0 && <p className="mt-3 text-sm text-slate-500">还没有学习记录，去「学习单元」完成第一个打卡吧。</p>}
          <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-500 dark:border-slate-800">
            积分规则：完成打卡 +100，写学习总结 +50（同单元各只发一次）；连续打卡里程碑 {milestoneText}，按历史最长连续计算，每档只发一次，补签回填也算。
          </p>
        </div>
        <div className={`${card} animate-[fadeUp_.5s_ease_both]`}>
          <h2 className="mb-4 font-semibold">积分流水</h2>
          {state.points.length === 0 ? (
            <p className="text-sm text-slate-500">暂无积分记录。完成打卡 +100，写总结 +50。</p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-auto text-sm">
              {[...state.points].reverse().map((p: PointsEntry) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="text-slate-500">{p.date}</span>
                  <span className="flex-1">{p.reason}</span>
                  <span className={p.amount >= 0 ? 'font-semibold text-teal-600' : 'font-semibold text-rose-500'}>
                    {p.amount >= 0 ? '+' : ''}{p.amount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
