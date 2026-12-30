export interface VideoLink {
  label: string
  url: string
}

export interface Unit {
  id: string
  day: string
  title: string
  goal: string
  content: string[]
  tasks: string[]
  questions: string[]
  videos: VideoLink[]
  merlinSummary: string[]
  gapChecklist: string[]
  mindSeed: { topic: string; children: string[] }[]
}

export type CheckinStatus = 'done' | 'partial' | 'todo'

export interface Checkin {
  unitId: string
  date: string
  durationMin: number
  status: CheckinStatus
  summary: string
  /** 兼容旧版的卡点原文（一行一条）；权威状态在 AppState.blockers */
  blocker: string
  updatedAt: string
}

/** 单个卡点：独立 ID，一行一条；改写成新文本即新 ID，不继承旧 resolved */
export interface BlockerItem {
  id: string
  unitId: string
  text: string
  resolved: boolean
  createdAt: string
}

export interface PointsEntry {
  id: string
  key: string
  amount: number
  reason: string
  date: string
}

export interface Reward {
  id: string
  name: string
  cost: number
  note: string
}

export interface Redemption {
  id: string
  rewardId: string
  name: string
  cost: number
  date: string
}

export type ThemeMode = 'system' | 'light' | 'dark'

export interface AppState {
  version: 2
  /** 每次成功写入递增；多标签冲突检测用。旧版 v2 数据缺失时按 0 处理 */
  revision: number
  checkins: Record<string, Checkin>
  blockers: BlockerItem[]
  points: PointsEntry[]
  rewards: Reward[]
  redemptions: Redemption[]
  /** 查漏清单单一状态源：key = `${unitId}:${清单文本}`，true = 已掌握/已解决。单元视图与卡点视图共用 */
  gapResolved: Record<string, boolean>
  mindmaps: Record<string, unknown>
  githubUrl: string
  codexNotes: string
  theme: ThemeMode
}
