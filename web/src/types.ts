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
  blocker: string
  updatedAt: string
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

export interface AppState {
  checkins: Record<string, Checkin>
  points: PointsEntry[]
  rewards: Reward[]
  redemptions: Redemption[]
  gapChecked: Record<string, boolean>
  gapResolved: Record<string, boolean>
  mindmaps: Record<string, unknown>
  githubUrl: string
  codexNotes: string
  theme: 'light' | 'dark'
}
