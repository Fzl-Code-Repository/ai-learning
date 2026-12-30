import type { AppState, BlockerItem } from './types'
import { EXAMPLE_REWARDS } from './data'
import { isRealDateStr, reconcileBlockers } from './lib/logic'

const KEY = 'ai-learning-web-v1'
const BACKUP_PREFIX = 'ai-learning-web-corrupt-backup-'
export const STORAGE_KEY = KEY

export function defaultState(): AppState {
  return {
    version: 2,
    revision: 0,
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
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNonEmptyStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

function checkUniqueIds(items: Record<string, unknown>[], field: string): string | null {
  const seen = new Set<string>()
  for (const it of items) {
    if (!isNonEmptyStr(it.id)) return `字段 ${field} 存在缺失/非法的 id`
    if (seen.has(it.id)) return `字段 ${field} 存在重复 id：${it.id}`
    seen.add(it.id)
  }
  return null
}

function validateCheckins(raw: unknown): string | null {
  if (!isRecord(raw)) return '字段 checkins 类型损坏'
  for (const [key, c] of Object.entries(raw)) {
    if (!isRecord(c)) return `checkins.${key} 不是对象`
    if (!isNonEmptyStr(c.unitId) || c.unitId !== key) return `checkins.${key}.unitId 不合法`
    if (!isStr(c.date) || !isRealDateStr(c.date)) return `checkins.${key}.date 不是真实日期`
    if (!isInt(c.durationMin) || c.durationMin < 0 || c.durationMin > 1440) return `checkins.${key}.durationMin 不合法`
    if (!['done', 'partial', 'todo'].includes(c.status as string)) return `checkins.${key}.status 不合法`
    if (!isStr(c.summary) || !isStr(c.blocker) || !isStr(c.updatedAt)) return `checkins.${key} 文本字段损坏`
  }
  return null
}

function validatePoints(raw: unknown): string | null {
  if (!Array.isArray(raw)) return '字段 points 类型损坏'
  for (const p of raw) {
    if (!isRecord(p)) return 'points 存在非对象条目'
    if (!isNonEmptyStr(p.key) || !isStr(p.reason)) return 'points 条目文本字段损坏'
    if (!isInt(p.amount) || p.amount === 0) return 'points 条目金额必须是 非零整数'
    if (!isStr(p.date) || !isRealDateStr(p.date)) return 'points 条目日期不合法'
  }
  return checkUniqueIds(raw as Record<string, unknown>[], 'points')
}

function validateRewards(raw: unknown): string | null {
  if (!Array.isArray(raw)) return '字段 rewards 类型损坏'
  for (const r of raw) {
    if (!isRecord(r)) return 'rewards 存在非对象条目'
    if (!isNonEmptyStr(r.name) || !isStr(r.note)) return 'rewards 条目文本字段损坏'
    if (!isInt(r.cost) || r.cost <= 0) return 'rewards 条目积分必须是正整数'
  }
  return checkUniqueIds(raw as Record<string, unknown>[], 'rewards')
}

function validateRedemptions(raw: unknown): string | null {
  if (!Array.isArray(raw)) return '字段 redemptions 类型损坏'
  for (const r of raw) {
    if (!isRecord(r)) return 'redemptions 存在非对象条目'
    if (!isNonEmptyStr(r.rewardId) || !isNonEmptyStr(r.name)) return 'redemptions 条目文本字段损坏'
    if (!isInt(r.cost) || r.cost <= 0) return 'redemptions 条目积分必须是正整数'
    if (!isStr(r.date) || !isRealDateStr(r.date)) return 'redemptions 条目日期不合法'
  }
  return checkUniqueIds(raw as Record<string, unknown>[], 'redemptions')
}

function validateBlockers(raw: unknown): string | null {
  if (!Array.isArray(raw)) return '字段 blockers 类型损坏'
  for (const b of raw) {
    if (!isRecord(b)) return 'blockers 存在非对象条目'
    if (!isNonEmptyStr(b.unitId) || !isNonEmptyStr(b.text) || !isStr(b.createdAt)) return 'blockers 条目文本字段损坏'
    if (typeof b.resolved !== 'boolean') return 'blockers 条目 resolved 必须是布尔值'
  }
  return checkUniqueIds(raw as Record<string, unknown>[], 'blockers')
}

function validateBoolRecord(raw: unknown, field: string): string | null {
  if (!isRecord(raw)) return `字段 ${field} 类型损坏`
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== 'boolean') return `字段 ${field}.${k} 必须是布尔值`
  }
  return null
}

/** mind-elixir 导图树：{ nodeData: { topic, id?, expanded?, children?: [...] } }，递归校验 */
function validateMindNode(node: unknown, depth: number): string | null {
  if (depth > 30) return '导图层级过深'
  if (!isRecord(node)) return '导图节点不是对象'
  if (!isStr(node.topic)) return '导图节点 topic 必须是文本'
  if (node.id !== undefined && !isStr(node.id) && typeof node.id !== 'number') return '导图节点 id 不合法'
  if (node.expanded !== undefined && typeof node.expanded !== 'boolean') return '导图节点 expanded 必须是布尔值'
  if (node.children !== undefined) {
    if (!Array.isArray(node.children)) return '导图节点 children 必须是数组'
    for (const child of node.children) {
      const err = validateMindNode(child, depth + 1)
      if (err) return err
    }
  }
  return null
}

function validateMindmaps(raw: unknown): string | null {
  if (!isRecord(raw)) return '字段 mindmaps 类型损坏'
  for (const [key, m] of Object.entries(raw)) {
    if (!isRecord(m) || !('nodeData' in m)) return `mindmaps.${key} 不是合法导图`
    const err = validateMindNode(m.nodeData, 0)
    if (err) return `mindmaps.${key}：${err}`
  }
  return null
}

const V2_REQUIRED = ['checkins', 'blockers', 'points', 'rewards', 'redemptions', 'gapResolved', 'mindmaps', 'githubUrl', 'codexNotes', 'theme'] as const
/** 旧版 v1 明确 schema：无 version，必须具备这些核心字段（gapChecked/gapResolved/blockers/theme 可选） */
const V1_REQUIRED = ['checkins', 'points', 'rewards', 'redemptions', 'mindmaps', 'githubUrl', 'codexNotes'] as const

function validateCommon(raw: Record<string, unknown>): string | null {
  return (
    validateCheckins(raw.checkins) ??
    validatePoints(raw.points) ??
    validateRewards(raw.rewards) ??
    validateRedemptions(raw.redemptions) ??
    validateMindmaps(raw.mindmaps) ??
    (isStr(raw.githubUrl) ? null : '字段 githubUrl 类型损坏') ??
    (isStr(raw.codexNotes) ? null : '字段 codexNotes 类型损坏')
  )
}

/** v2 深层校验：完整必要字段 + 逐项类型/枚举/金额/唯一 ID/导图树 */
export function validateV2(raw: unknown): string | null {
  if (!isRecord(raw)) return '数据不是对象'
  if (raw.version !== 2) return `不支持的数据版本：${String(raw.version)}`
  for (const f of V2_REQUIRED) if (!(f in raw)) return `缺少必要字段 ${f}`
  if (raw.revision !== undefined && (!isInt(raw.revision) || raw.revision < 0)) return '字段 revision 不合法'
  if (!['system', 'light', 'dark'].includes(raw.theme as string)) return '字段 theme 类型损坏'
  return validateCommon(raw) ?? validateBlockers(raw.blockers) ?? validateBoolRecord(raw.gapResolved, 'gapResolved')
}

/** 无版本旧 v1：仅按明确旧 schema 识别，任意对象不算旧版 */
export function validateV1(raw: unknown): string | null {
  if (!isRecord(raw)) return '数据不是对象'
  if (raw.version !== undefined) return `不支持的数据版本：${String(raw.version)}`
  for (const f of V1_REQUIRED) if (!(f in raw)) return `缺少必要字段 ${f}（不是可识别的旧版数据）`
  if (raw.theme !== undefined && !['system', 'light', 'dark', 'light', 'dark'].includes(raw.theme as string)) return '字段 theme 类型损坏'
  if (raw.blockers !== undefined) {
    const err = validateBlockers(raw.blockers)
    if (err) return err
  }
  for (const f of ['gapResolved', 'gapChecked'] as const) {
    if (raw[f] !== undefined) {
      const err = validateBoolRecord(raw[f], f)
      if (err) return err
    }
  }
  return validateCommon(raw)
}

/** 深层结构校验入口：version=2 走 v2，无 version 走明确 v1 schema，其余拒绝 */
export function validateStateShape(raw: unknown): string | null {
  if (!isRecord(raw)) return '数据不是对象'
  if (raw.theme !== undefined && !['system', 'light', 'dark'].includes(raw.theme as string)) return '字段 theme 类型损坏'
  if (raw.points !== undefined && !Array.isArray(raw.points)) return '字段 points 类型损坏'
  if (raw.version === 2) return validateV2(raw)
  if (raw.version === undefined) return validateV1(raw)
  return `不支持的数据版本：${String(raw.version)}`
}

/** v1 → v2 迁移（调用前必须已通过 validateV1/validateV2）；v2 做字段归一化 */
export function migrateState(raw: Record<string, unknown>): AppState {
  const base = defaultState()
  const gapResolved: Record<string, boolean> = { ...(isRecord(raw.gapResolved) ? (raw.gapResolved as Record<string, boolean>) : {}) }
  if (isRecord(raw.gapChecked)) {
    for (const [k, v] of Object.entries(raw.gapChecked)) if (v) gapResolved[k] = true
  }
  for (const k of Object.keys(gapResolved)) {
    if (k.startsWith('gap:')) {
      if (gapResolved[k]) gapResolved[k.slice(4)] = true
      delete gapResolved[k]
    }
  }
  const checkins = raw.checkins as AppState['checkins']
  let blockers: BlockerItem[] = Array.isArray(raw.blockers) ? (raw.blockers as BlockerItem[]) : []
  if (!Array.isArray(raw.blockers)) {
    const now = new Date().toISOString()
    for (const c of Object.values(checkins)) {
      if (c?.blocker) blockers = reconcileBlockers(blockers, c.unitId, c.blocker, now)
    }
  }
  return {
    version: 2,
    revision: isInt(raw.revision) && raw.revision >= 0 ? raw.revision : 0,
    checkins,
    blockers,
    points: raw.points as AppState['points'],
    rewards: raw.rewards as AppState['rewards'],
    redemptions: raw.redemptions as AppState['redemptions'],
    gapResolved,
    mindmaps: raw.mindmaps as AppState['mindmaps'],
    githubUrl: raw.githubUrl as string,
    codexNotes: raw.codexNotes as string,
    theme: raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system' ? raw.theme : base.theme,
  }
}

export interface LoadResult {
  state: AppState
  /** 读取异常说明；非空即进入恢复模式 */
  error: string | null
  /** 损坏原始数据备份 key；仅当备份实际写入成功时才有值 */
  backupKey: string | null
  /** 是否进入恢复模式：停止普通写入，直到导入有效备份或确认重置 */
  recovery: boolean
  /** 持久化层原始文本（有效数据为当前快照，损坏时为损坏原文，无数据为 null，读取失败为 null 且 rawKnown=false） */
  rawText: string | null
  /** 原始快照是否已知：读取失败时为 false，不能把 null 当已知空存储覆盖 */
  rawKnown: boolean
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

// 数据层适配接口：当前为 localStorage 实现。
// 以后接 FastAPI 后端时，实现同一接口的 HttpAdapter 并替换下面的导出即可，组件不用改。
// 注意：localStorage 按设备/浏览器/站点源隔离，不跨手机电脑同步；请用导出/导入 JSON 备份迁移。
export interface DataAdapter {
  load(): LoadResult
  readRaw(): string | null
  /** 保存失败抛错；返回实际写入的序列化文本（冲突检测快照） */
  save(state: AppState): string
}

export class LocalAdapter implements DataAdapter {
  constructor(private storage: StorageLike) {}

  load(): LoadResult {
    let raw: string | null
    try {
      raw = this.storage.getItem(KEY)
    } catch (e) {
      return {
        state: defaultState(),
        error: `无法读取本地数据：${e instanceof Error ? e.message : String(e)}。已进入恢复模式，普通写入已停止；可导入有效备份或确认重置。`,
        backupKey: null,
        recovery: true,
        rawText: null,
        rawKnown: false,
      }
    }
    if (!raw) return { state: defaultState(), error: null, backupKey: null, recovery: false, rawText: null, rawKnown: true }
    try {
      const parsed: unknown = JSON.parse(raw)
      const shapeError = validateStateShape(parsed)
      if (shapeError) throw new Error(shapeError)
      return { state: migrateState(parsed as Record<string, unknown>), error: null, backupKey: null, recovery: false, rawText: raw, rawKnown: true }
    } catch (e) {
      // 损坏数据：尝试保留原始备份；只有实际写入成功才报告备份位置。
      // 原 key 不覆盖，进入恢复模式停止普通写入。
      const candidateKey = `${BACKUP_PREFIX}${new Date().toISOString()}`
      let backupKey: string | null = null
      try {
        this.storage.setItem(candidateKey, raw)
        backupKey = candidateKey
      } catch {
        backupKey = null
      }
      const backupNote = backupKey
        ? `原始数据已备份到 localStorage「${backupKey}」，原数据未覆盖。`
        : '原始数据备份写入失败（存储空间可能不足），原文仍保留在原位置未覆盖，请先导出原始内容再处理。'
      return {
        state: defaultState(),
        error: `本地学习数据损坏（${e instanceof Error ? e.message : String(e)}）。${backupNote}已进入恢复模式，普通写入已停止；请导出原始内容、导入有效备份，或明确确认重置。`,
        backupKey,
        recovery: true,
        rawText: raw,
        rawKnown: true,
      }
    }
  }

  readRaw(): string | null {
    return this.storage.getItem(KEY)
  }

  save(state: AppState): string {
    const text = JSON.stringify(state)
    this.storage.setItem(KEY, text)
    return text
  }
}

export const dataAdapter: DataAdapter = new LocalAdapter({
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
})

/**
 * 多标签冲突检测：写入前比较持久化快照与本标签上次已知快照。
 * 不一致说明其他标签已更新，阻止写入（不静默覆盖），由调用方提示重新加载。
 */
export function saveIfUnchanged(
  adapter: DataAdapter,
  expectedRaw: string | null | undefined,
  state: AppState,
): { ok: true; raw: string } | { ok: false; conflict: true; reason: 'changed' | 'unknown-snapshot' } {
  // 初始读取失败导致快照未知（undefined）：重新读取也无法证明当前内容就是载入时所见，
  // 不能把 null 当已知空存储覆盖；阻止写入，要求重新加载刷新恢复状态后再操作。
  // readRaw 读取失败会抛错（与空数据 null 明确区分），由调用方显式报错。
  const currentRaw = adapter.readRaw()
  if (expectedRaw === undefined) return { ok: false, conflict: true, reason: 'unknown-snapshot' }
  if (currentRaw !== expectedRaw) return { ok: false, conflict: true, reason: 'changed' }
  return { ok: true, raw: adapter.save(state) }
}

/** 导出备份 JSON 文本 */
export function exportBackup(state: AppState): string {
  return JSON.stringify({ app: 'ai-learning-web', exportedAt: new Date().toISOString(), state }, null, 2)
}

/**
 * 解析导入的备份文本：严格识别 app/version 并深层校验；
 * 非法结构抛错，调用方不得覆盖现有数据。无版本旧 v1 仅按明确旧 schema 兼容。
 */
export function parseBackup(text: string): AppState {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('文件不是合法 JSON')
  }
  let inner: unknown = parsed
  if (isRecord(parsed) && 'state' in parsed) {
    if (parsed.app !== 'ai-learning-web') throw new Error('备份数据不合法：app 标识不匹配，不是本站备份')
    inner = parsed.state
  }
  const shapeError = validateStateShape(inner)
  if (shapeError) throw new Error(`备份数据不合法：${shapeError}`)
  return migrateState(inner as Record<string, unknown>)
}
