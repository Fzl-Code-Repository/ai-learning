import type { AppState, BlockerItem, Checkin, CheckinStatus, PointsEntry, Reward, Unit } from '../types'

// 纯函数业务层：日期、校验、积分、卡点、兑换。无 DOM / localStorage 依赖，可单测。

export const MAX_DURATION_MIN = 1440
export const CHECKIN_POINTS = 100
export const SUMMARY_POINTS = 50
/** 连续打卡里程碑：每档只发一次。3 天 +60、5 天 +100、7 天 +140 */
export const STREAK_MILESTONES: { days: number; points: number }[] = [
  { days: 3, points: 60 },
  { days: 5, points: 100 },
  { days: 7, points: 140 },
]

let counter = 0
export function uid(): string {
  counter = (counter + 1) % 1_000_000
  return `${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** 本地日历日期 YYYY-MM-DD（不用 toISOString，避免 UTC 截取导致跨午夜差一天） */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** 是否为真实存在的日历日期（拒绝 2026-02-30 这类） */
export function isRealDateStr(s: string): boolean {
  if (!DATE_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

/** 纯日期加减天，返回 YYYY-MM-DD */
export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return localDateStr(new Date(y, m - 1, d + delta))
}

export interface CheckinForm {
  date: string
  durationMin: number
  status: CheckinStatus
  summary: string
  blocker: string
}

/** 保存层校验：返回错误信息，null 表示通过 */
export function validateCheckin(form: CheckinForm, todayStr: string): string | null {
  if (!isRealDateStr(form.date)) return '日期不合法，请选择真实存在的日期'
  if (form.date > todayStr) return '日期不能晚于今天'
  if (!Number.isFinite(form.durationMin) || !Number.isInteger(form.durationMin)) return '时长必须是整数分钟'
  if (form.durationMin < 0) return '时长不能为负数'
  if (form.durationMin > MAX_DURATION_MIN) return `时长不能超过 ${MAX_DURATION_MIN} 分钟（24 小时）`
  if (!['done', 'partial', 'todo'].includes(form.status)) return '完成情况不合法'
  return null
}

function doneDates(checkins: Record<string, Checkin>): Set<string> {
  return new Set(Object.values(checkins).filter((c) => c.status === 'done' && isRealDateStr(c.date)).map((c) => c.date))
}

/** 当前连续天数：从今天（或昨天，若今天还没打卡）往前数 */
export function currentStreak(checkins: Record<string, Checkin>, todayStr: string): number {
  const dates = doneDates(checkins)
  let cursor = dates.has(todayStr) ? todayStr : addDays(todayStr, -1)
  let streak = 0
  while (dates.has(cursor)) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

/** 历史上曾达到的最长连续天数（按所有完成日期计算，补签回填也算） */
export function maxStreak(checkins: Record<string, Checkin>): number {
  const dates = [...doneDates(checkins)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of dates) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

export function balanceOf(points: PointsEntry[]): number {
  return points.reduce((s, p) => s + p.amount, 0)
}

export interface SaveCheckinResult {
  state: AppState
  gained: number
  error: string | null
}

/**
 * 保存打卡（纯函数）：校验失败返回原 state + error，不写记录不发积分。
 * 发分规则：完成 +100、总结 +50（同单元各只发一次）；
 * 连续里程碑按历史最长连续计算，3/5/7 每档只发一次（+60/+100/+140）。
 * 卡点按行拆分对账：文本未变的保留 ID 与 resolved，新/改写行是新 ID 未解决，被删行移除。
 */
export function applyCheckin(
  prev: AppState,
  unit: Unit,
  form: CheckinForm,
  todayStr: string,
  nowIso: string,
  makeId: () => string = uid,
): SaveCheckinResult {
  const error = validateCheckin(form, todayStr)
  if (error) return { state: prev, gained: 0, error }

  const checkins = {
    ...prev.checkins,
    [unit.id]: { ...form, unitId: unit.id, updatedAt: nowIso },
  }
  const points = [...prev.points]
  const grant = (key: string, amount: number, reason: string) => {
    if (!points.some((p) => p.key === key)) points.push({ id: makeId(), key, amount, reason, date: form.date })
  }
  if (form.status === 'done') grant(`checkin:${unit.id}`, CHECKIN_POINTS, `完成打卡「${unit.title}」`)
  if (form.summary.trim()) grant(`summary:${unit.id}`, SUMMARY_POINTS, `学习总结「${unit.title}」`)
  const best = maxStreak(checkins)
  for (const m of STREAK_MILESTONES) {
    if (best >= m.days) grant(`streak:${m.days}`, m.points, `连续打卡 ${m.days} 天奖励`)
  }
  const gained = balanceOf(points) - balanceOf(prev.points)
  const blockers = reconcileBlockers(prev.blockers, unit.id, form.blocker, nowIso, makeId)
  return { state: { ...prev, checkins, points, blockers }, gained, error: null }
}

/** 卡点文本（一行一条）与已有条目对账 */
export function reconcileBlockers(
  existing: BlockerItem[],
  unitId: string,
  blockerText: string,
  nowIso: string,
  makeId: () => string = uid,
): BlockerItem[] {
  const lines = blockerText.split('\n').map((s) => s.trim()).filter(Boolean)
  const others = existing.filter((b) => b.unitId !== unitId)
  const pool = existing.filter((b) => b.unitId === unitId)
  const used = new Set<string>()
  const next: BlockerItem[] = []
  for (const line of lines) {
    const match = pool.find((b) => b.text === line && !used.has(b.id))
    if (match) {
      used.add(match.id)
      next.push(match)
    } else {
      next.push({ id: makeId(), unitId, text: line, resolved: false, createdAt: nowIso })
    }
  }
  return [...others, ...next]
}

export interface GapItem {
  id: string
  unitId: string
  unitTitle: string
  text: string
  kind: '卡点' | '查漏'
  resolved: boolean
}

export function gapKey(unitId: string, text: string): string {
  return `${unitId}:${text}`
}

/**
 * 卡点定位视图的全部条目：
 * - 卡点来自 blockers（独立 ID）
 * - 查漏仅来自已解锁单元（提交过总结），未学习不生成；resolved 读单一状态源 gapResolved
 */
export function collectGapItems(state: AppState, units: Unit[]): GapItem[] {
  const items: GapItem[] = []
  const titleOf = (id: string) => units.find((u) => u.id === id)?.title ?? id
  for (const b of state.blockers) {
    items.push({ id: `blocker:${b.id}`, unitId: b.unitId, unitTitle: titleOf(b.unitId), text: b.text, kind: '卡点', resolved: b.resolved })
  }
  for (const u of units) {
    const unlocked = Boolean(state.checkins[u.id]?.summary.trim())
    if (!unlocked) continue
    for (const g of u.gapChecklist) {
      items.push({
        id: `gap:${gapKey(u.id, g)}`,
        unitId: u.id,
        unitTitle: u.title,
        text: g,
        kind: '查漏',
        resolved: Boolean(state.gapResolved[gapKey(u.id, g)]),
      })
    }
  }
  return items
}

/** 切换一条卡点/查漏的解决状态（两视图共用同一状态源） */
export function toggleGapItem(prev: AppState, item: GapItem): AppState {
  if (item.kind === '卡点') {
    const blockerId = item.id.slice('blocker:'.length)
    return { ...prev, blockers: prev.blockers.map((b) => (b.id === blockerId ? { ...b, resolved: !b.resolved } : b)) }
  }
  const key = item.id.slice('gap:'.length)
  return { ...prev, gapResolved: { ...prev.gapResolved, [key]: !prev.gapResolved[key] } }
}

export function validateReward(name: string, cost: number): string | null {
  if (!name.trim()) return '请填写商品名'
  if (!Number.isFinite(cost) || !Number.isInteger(cost) || cost <= 0) return '积分必须是正整数'
  return null
}

export interface RedeemResult {
  state: AppState
  error: string | null
}

/**
 * 兑换（纯函数，基于传入的最新 state 原子校验）：
 * 商品不存在/积分非法/余额不足时返回原 state，不扣分、不生成记录。
 */
export function applyRedeem(
  prev: AppState,
  rewardId: string,
  todayStr: string,
  makeId: () => string = uid,
): RedeemResult {
  const reward: Reward | undefined = prev.rewards.find((r) => r.id === rewardId)
  if (!reward) return { state: prev, error: '商品不存在（可能已被删除）' }
  const invalid = validateReward(reward.name, reward.cost)
  if (invalid) return { state: prev, error: `商品数据不合法：${invalid}` }
  const balance = balanceOf(prev.points)
  if (balance < reward.cost) return { state: prev, error: `积分不足：还差 ${reward.cost - balance} 分` }
  const id = makeId()
  return {
    state: {
      ...prev,
      points: [...prev.points, { id, key: `redeem:${id}`, amount: -reward.cost, reason: `兑换「${reward.name}」`, date: todayStr }],
      redemptions: [{ id: makeId(), rewardId: reward.id, name: reward.name, cost: reward.cost, date: todayStr }, ...prev.redemptions],
    },
    error: null,
  }
}

/** 仅允许 https://github.com/owner/repo 形式 */
export function validateGithubUrl(url: string): string | null {
  const trimmed = url.trim()
  if (!trimmed) return '请填写 GitHub 仓库地址'
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return '地址格式不合法，应为 https://github.com/owner/repo'
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') {
    return '仅支持 https://github.com/owner/repo 形式的地址'
  }
  const parts = parsed.pathname.split('/').filter(Boolean)
  if (parts.length !== 2) return '地址应包含 owner 和 repo 两段，如 https://github.com/owner/repo'
  return null
}
