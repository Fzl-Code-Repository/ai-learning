import { describe, expect, it } from 'vitest'
import { defaultState, exportBackup, migrateState, parseBackup, validateStateShape } from './store'

describe('数据校验与迁移', () => {
  it('损坏结构被识别', () => {
    expect(validateStateShape(null)).not.toBeNull()
    expect(validateStateShape({ version: 99 })).toMatch(/版本/)
    expect(validateStateShape({ points: 'oops' })).toMatch(/points/)
    expect(validateStateShape({ theme: 'blue' })).toMatch(/theme/)
    expect(validateStateShape(defaultState())).toBeNull()
  })
  it('v1 迁移：gapChecked 并入单一状态源，卡点文本拆条目', () => {
    const v1 = {
      checkins: {
        u1: { unitId: 'u1', date: '2026-12-30', durationMin: 60, status: 'done', summary: 's', blocker: '甲\n乙', updatedAt: 'x' },
      },
      points: [],
      rewards: [],
      redemptions: [],
      gapChecked: { 'u1:清单一': true },
      gapResolved: { 'gap:u1:清单二': true },
      mindmaps: {},
      githubUrl: 'https://github.com/a/b',
      codexNotes: '',
      theme: 'dark',
    }
    const s = migrateState(v1)
    expect(s.version).toBe(2)
    expect(s.gapResolved['u1:清单一']).toBe(true)
    expect(s.gapResolved['u1:清单二']).toBe(true)
    expect(s.blockers.map((b) => b.text)).toEqual(['甲', '乙'])
    expect(s.blockers.every((b) => b.id && !b.resolved)).toBe(true)
    expect(s.theme).toBe('dark')
  })
  it('导出/导入备份可往返恢复', () => {
    const s = defaultState()
    s.points.push({ id: 'p1', key: 'checkin:u1', amount: 100, reason: '完成打卡', date: '2026-12-30' })
    const restored = parseBackup(exportBackup(s))
    expect(restored.points).toHaveLength(1)
    expect(restored.version).toBe(2)
    expect(() => parseBackup('not json')).toThrow(/JSON/)
    expect(() => parseBackup('{"state":{"version":99}}')).toThrow(/不合法/)
  })
})
