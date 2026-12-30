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

import { LocalAdapter, STORAGE_KEY, saveIfUnchanged, type StorageLike } from './store'

function fakeStorage(initial: Record<string, string> = {}, failKeys: string[] = []): StorageLike & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      if (failKeys.includes(k) || failKeys.includes('*backup*') && k.includes('corrupt-backup')) throw new Error('QuotaExceededError')
      data[k] = v
    },
  }
}

describe('Round2 深层 schema 校验', () => {
  it('非法结构禁止导入', () => {
    expect(() => parseBackup('{}')).toThrow(/不合法/)
    expect(() => parseBackup('{"version":2,"checkins":{"u1":null}}')).toThrow(/不合法/)
    const s = defaultState()
    expect(() => parseBackup(JSON.stringify({ app: 'other', state: s }))).toThrow(/app/)
    const badPoints = { ...s, points: [null] }
    expect(() => parseBackup(JSON.stringify(badPoints))).toThrow(/points/)
    const negReward = { ...s, rewards: [{ id: 'r1', name: 'x', cost: -5, note: '' }] }
    expect(() => parseBackup(JSON.stringify(negReward))).toThrow(/rewards/)
    const strAmount = { ...s, points: [{ id: 'p1', key: 'k', amount: '100', reason: 'r', date: '2026-12-30' }] }
    expect(() => parseBackup(JSON.stringify(strAmount))).toThrow(/points/)
    const dupIds = { ...s, points: [
      { id: 'p1', key: 'a', amount: 100, reason: 'r', date: '2026-12-30' },
      { id: 'p1', key: 'b', amount: 50, reason: 'r', date: '2026-12-30' },
    ] }
    expect(() => parseBackup(JSON.stringify(dupIds))).toThrow(/重复/)
    const badMap = { ...s, mindmaps: { u1: { nodeData: { topic: 123, children: 'x' } } } }
    expect(() => parseBackup(JSON.stringify(badMap))).toThrow(/mindmaps/)
    const badGap = { ...s, gapResolved: { 'u1:x': 'yes' } }
    expect(() => parseBackup(JSON.stringify(badGap))).toThrow(/gapResolved/)
    const missing = { ...s } as Record<string, unknown>
    delete missing.blockers
    expect(() => parseBackup(JSON.stringify(missing))).toThrow(/blockers/)
  })
  it('合法 v2 与真实 v1 fixture 可恢复', () => {
    const s = defaultState()
    s.checkins.u1 = { unitId: 'u1', date: '2026-12-30', durationMin: 60, status: 'done', summary: '学了', blocker: '', updatedAt: 'x' }
    s.mindmaps.u1 = { nodeData: { topic: '根', id: 'n1', expanded: false, children: [{ topic: '子', id: 'n2' }] } }
    expect(parseBackup(exportBackup(s)).checkins.u1.summary).toBe('学了')
    const v1 = {
      checkins: { u1: { unitId: 'u1', date: '2026-12-30', durationMin: 60, status: 'done', summary: 's', blocker: '甲', updatedAt: 'x' } },
      points: [{ id: 'p1', key: 'checkin:u1', amount: 100, reason: '完成打卡', date: '2026-12-30' }],
      rewards: [], redemptions: [], gapChecked: { 'u1:清单一': true }, mindmaps: {},
      githubUrl: 'https://github.com/a/b', codexNotes: '', theme: 'dark',
    }
    const restored = parseBackup(JSON.stringify(v1))
    expect(restored.version).toBe(2)
    expect(restored.points).toHaveLength(1)
    expect(restored.blockers.map((b) => b.text)).toEqual(['甲'])
  })
})

describe('Round2 多标签冲突与损坏恢复', () => {
  it('A/B 两标签：旧快照写入被阻止，A 的记录不被覆盖', () => {
    const storage = fakeStorage()
    const adapter = new LocalAdapter(storage)
    const tabA = adapter.load()
    const tabB = adapter.load()
    const stateA = defaultState()
    stateA.checkins.u1 = { unitId: 'u1', date: '2026-12-30', durationMin: 10, status: 'done', summary: 'TAB A', blocker: '', updatedAt: 'x' }
    const rA = saveIfUnchanged(adapter, tabA.rawText, { ...stateA, revision: 1 })
    expect(rA.ok).toBe(true)
    const stateB = defaultState()
    stateB.checkins.u2 = { unitId: 'u2', date: '2026-12-30', durationMin: 10, status: 'done', summary: 'TAB B', blocker: '', updatedAt: 'x' }
    const rB = saveIfUnchanged(adapter, tabB.rawText, { ...stateB, revision: 1 })
    expect(rB.ok).toBe(false)
    const persisted = JSON.parse(storage.data[STORAGE_KEY])
    expect(Object.keys(persisted.checkins)).toEqual(['u1'])
    // B 重新加载后基于最新快照保存，两条都在
    const reloaded = adapter.load()
    const merged = { ...reloaded.state, checkins: { ...reloaded.state.checkins, ...stateB.checkins }, revision: reloaded.state.revision + 1 }
    expect(saveIfUnchanged(adapter, reloaded.rawText, merged).ok).toBe(true)
    expect(Object.keys(JSON.parse(storage.data[STORAGE_KEY]).checkins).sort()).toEqual(['u1', 'u2'])
  })
  it('损坏数据 + 备份写入失败：不声称有备份，原 key 保持，进入恢复模式', () => {
    const raw = '{"version":2,"checkins":{"u1":null}}'
    const storage = fakeStorage({ [STORAGE_KEY]: raw }, ['*backup*'])
    const result = new LocalAdapter(storage).load()
    expect(result.recovery).toBe(true)
    expect(result.backupKey).toBeNull()
    expect(result.error).toMatch(/备份写入失败/)
    expect(result.rawText).toBe(raw)
    expect(storage.data[STORAGE_KEY]).toBe(raw)
  })
  it('损坏数据备份成功才报告位置；导入有效备份后可恢复', () => {
    const raw = 'not-json{{{'
    const storage = fakeStorage({ [STORAGE_KEY]: raw })
    const adapter = new LocalAdapter(storage)
    const result = adapter.load()
    expect(result.recovery).toBe(true)
    expect(result.backupKey).not.toBeNull()
    expect(storage.data[result.backupKey as string]).toBe(raw)
    const good = parseBackup(exportBackup(defaultState()))
    adapter.save({ ...good, revision: 1 })
    const after = adapter.load()
    expect(after.recovery).toBe(false)
    expect(after.error).toBeNull()
  })
})
