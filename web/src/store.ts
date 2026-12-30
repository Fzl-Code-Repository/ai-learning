import type { AppState, BlockerItem } from './types'
import { EXAMPLE_REWARDS } from './data'
import { reconcileBlockers } from './lib/logic'

const KEY = 'ai-learning-web-v1'
const BACKUP_PREFIX = 'ai-learning-web-corrupt-backup-'

export function defaultState(): AppState {
  return {
    version: 2,
    checkins: {},
    blockers: [],
    points: [],
    rewards: EXAMPLE_REWARDS,
    redemptions: [],
    gapResolved: {},
    mindmaps: {},
    githubUrl: 'https://github.com/Fzl-Code-Repository/ai-learning',
    codexNotes: 'Merlin 负责统领：拆任务、定验收标准、审查复盘；Codex 协助写代码。指标只写真实测得的数据，不编造。',
    theme: 'system',
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 结构校验：字段类型不对即视为损坏，不做静默合并 */
export function validateStateShape(raw: unknown): string | null {
  if (!isRecord(raw)) return '数据不是对象'
  if (raw.version !== undefined && raw.version !== 2) return `不支持的数据版本：${String(raw.version)}`
  for (const field of ['checkins', 'mindmaps', 'gapResolved'] as const) {
    if (raw[field] !== undefined && !isRecord(raw[field])) return `字段 ${field} 类型损坏`
  }
  for (const field of ['points', 'rewards', 'redemptions', 'blockers'] as const) {
    if (raw[field] !== undefined && !Array.isArray(raw[field])) return `字段 ${field} 类型损坏`
  }
  if (raw.githubUrl !== undefined && typeof raw.githubUrl !== 'string') return '字段 githubUrl 类型损坏'
  if (raw.codexNotes !== undefined && typeof raw.codexNotes !== 'string') return '字段 codexNotes 类型损坏'
  if (raw.theme !== undefined && !['system', 'light', 'dark'].includes(raw.theme as string)) return '字段 theme 类型损坏'
  return null
}

/** v1 → v2 迁移：gapChecked 并入 gapResolved；旧卡点文本拆成独立条目；主题补 system */
export function migrateState(raw: Record<string, unknown>): AppState {
  const base = defaultState()
  const gapResolved: Record<string, boolean> = { ...(isRecord(raw.gapResolved) ? (raw.gapResolved as Record<string, boolean>) : {}) }
  // 旧版 gapChecked（单元视图勾选）与 gapResolved（卡点视图）双源，合并为单一状态源；
  // 旧 gap 条目 id 形如 gap:u1:文本，归一为 u1:文本
  if (isRecord(raw.gapChecked)) {
    for (const [k, v] of Object.entries(raw.gapChecked)) if (v) gapResolved[k] = true
  }
  for (const k of Object.keys(gapResolved)) {
    if (k.startsWith('gap:')) {
      if (gapResolved[k]) gapResolved[k.slice(4)] = true
      delete gapResolved[k]
    }
  }
  const checkins = isRecord(raw.checkins) ? (raw.checkins as AppState['checkins']) : base.checkins
  let blockers: BlockerItem[] = Array.isArray(raw.blockers) ? (raw.blockers as BlockerItem[]) : []
  if (!Array.isArray(raw.blockers)) {
    const now = new Date().toISOString()
    for (const c of Object.values(checkins)) {
      if (c?.blocker) blockers = reconcileBlockers(blockers, c.unitId, c.blocker, now)
    }
  }
  return {
    version: 2,
    checkins,
    blockers,
    points: Array.isArray(raw.points) ? (raw.points as AppState['points']) : base.points,
    rewards: Array.isArray(raw.rewards) ? (raw.rewards as AppState['rewards']) : base.rewards,
    redemptions: Array.isArray(raw.redemptions) ? (raw.redemptions as AppState['redemptions']) : base.redemptions,
    gapResolved,
    mindmaps: isRecord(raw.mindmaps) ? (raw.mindmaps as AppState['mindmaps']) : base.mindmaps,
    githubUrl: typeof raw.githubUrl === 'string' ? raw.githubUrl : base.githubUrl,
    codexNotes: typeof raw.codexNotes === 'string' ? raw.codexNotes : base.codexNotes,
    theme: raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system' ? raw.theme : base.theme,
  }
}

export interface LoadResult {
  state: AppState
  /** 读取异常说明（损坏/版本不支持）；state 为默认状态，原始数据已备份未覆盖 */
  error: string | null
  /** 损坏原始数据备份所在的 localStorage key，可据此恢复 */
  backupKey: string | null
}

// 数据层适配接口：当前为 localStorage 实现。
// 以后接 FastAPI 后端时，实现同一接口的 HttpAdapter 并替换下面的导出即可，组件不用改。
// 注意：localStorage 按设备/浏览器/站点源隔离，不跨手机电脑同步；请用导出/导入 JSON 备份迁移。
export interface DataAdapter {
  load(): LoadResult
  /** 保存失败抛错，调用方必须显式提示，禁止静默 */
  save(state: AppState): void
}

class LocalAdapter implements DataAdapter {
  load(): LoadResult {
    let raw: string | null
    try {
      raw = localStorage.getItem(KEY)
    } catch (e) {
      return { state: defaultState(), error: `无法读取本地数据：${e instanceof Error ? e.message : String(e)}`, backupKey: null }
    }
    if (!raw) return { state: defaultState(), error: null, backupKey: null }
    try {
      const parsed: unknown = JSON.parse(raw)
      const shapeError = validateStateShape(parsed)
      if (shapeError) throw new Error(shapeError)
      return { state: migrateState(parsed as Record<string, unknown>), error: null, backupKey: null }
    } catch (e) {
      // 损坏数据：保留原始备份，不覆盖原 key，页面用默认状态并显式报错
      const backupKey = `${BACKUP_PREFIX}${new Date().toISOString()}`
      try {
        localStorage.setItem(backupKey, raw)
      } catch {
        /* 备份也写不进去时仍报错提示 */
      }
      return {
        state: defaultState(),
        error: `本地学习数据损坏（${e instanceof Error ? e.message : String(e)}），已保留原始备份，未覆盖。可用设置页「导入备份」恢复，或导出备份文件后联系 Merlin 处理。`,
        backupKey,
      }
    }
  }

  save(state: AppState): void {
    localStorage.setItem(KEY, JSON.stringify(state))
  }
}

export const dataAdapter: DataAdapter = new LocalAdapter()

/** 导出备份 JSON 文本 */
export function exportBackup(state: AppState): string {
  return JSON.stringify({ app: 'ai-learning-web', exportedAt: new Date().toISOString(), state }, null, 2)
}

/** 解析导入的备份文本；不合法抛错并说明原因 */
export function parseBackup(text: string): AppState {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('文件不是合法 JSON')
  }
  const inner = isRecord(parsed) && isRecord(parsed.state) ? parsed.state : parsed
  const shapeError = validateStateShape(inner)
  if (shapeError) throw new Error(`备份数据不合法：${shapeError}`)
  return migrateState(inner as Record<string, unknown>)
}
