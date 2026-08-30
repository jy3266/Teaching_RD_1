import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  addRecord,
  clearHistory,
  createEmptyHistory,
  loadHistory,
  MAX_RECORDS,
  parseHistory,
  saveHistory,
  STORAGE_KEY,
  type GameRecord,
} from './storage'

function makeRecord(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    playedAt: 1_700_000_000_000,
    score: 500,
    maxScore: 1_000,
    correctCount: 5,
    totalCount: 10,
    durationMs: 60_000,
    ...overrides,
  }
}

describe('addRecord', () => {
  it('새 기록을 맨 앞에 넣는다', () => {
    const history = addRecord(createEmptyHistory(), makeRecord({ playedAt: 1, score: 100 }))
    const next = addRecord(history, makeRecord({ playedAt: 2, score: 200 }))

    expect(next.records.map((r) => r.playedAt)).toEqual([2, 1])
  })

  it(`최근 ${MAX_RECORDS}개만 남긴다`, () => {
    let history = createEmptyHistory()
    for (let i = 1; i <= MAX_RECORDS + 3; i += 1) {
      history = addRecord(history, makeRecord({ playedAt: i, score: i * 10 }))
    }

    expect(history.records).toHaveLength(MAX_RECORDS)
    expect(history.records[0].playedAt).toBe(MAX_RECORDS + 3)
    expect(history.records.at(-1)?.playedAt).toBe(4)
  })

  it('최고 점수는 최근 기록에서 밀려나도 남는다', () => {
    let history = addRecord(createEmptyHistory(), makeRecord({ playedAt: 1, score: 9_999 }))
    for (let i = 2; i <= MAX_RECORDS + 2; i += 1) {
      history = addRecord(history, makeRecord({ playedAt: i, score: 10 }))
    }

    expect(history.records.some((r) => r.score === 9_999)).toBe(false)
    expect(history.bestScore).toBe(9_999)
  })

  it('원본 기록을 변경하지 않는다', () => {
    const history = addRecord(createEmptyHistory(), makeRecord({ playedAt: 1 }))
    const snapshot = JSON.stringify(history)
    addRecord(history, makeRecord({ playedAt: 2 }))
    expect(JSON.stringify(history)).toBe(snapshot)
  })
})

describe('parseHistory', () => {
  it('null 이나 빈 문자열이면 빈 기록이다', () => {
    expect(parseHistory(null)).toEqual(createEmptyHistory())
    expect(parseHistory('')).toEqual(createEmptyHistory())
  })

  it('JSON 이 깨져 있어도 빈 기록으로 떨어진다', () => {
    expect(parseHistory('{not json')).toEqual(createEmptyHistory())
    expect(parseHistory('"문자열"')).toEqual(createEmptyHistory())
    expect(parseHistory('null')).toEqual(createEmptyHistory())
  })

  it('정상 기록을 그대로 되살린다', () => {
    const history = addRecord(createEmptyHistory(), makeRecord())
    expect(parseHistory(JSON.stringify(history))).toEqual(history)
  })

  it('형식에 맞지 않는 기록은 걸러 낸다', () => {
    const raw = JSON.stringify({
      bestScore: 300,
      records: [makeRecord({ score: 300 }), { score: 'many' }, null, 42],
    })
    const parsed = parseHistory(raw)

    expect(parsed.records).toHaveLength(1)
    expect(parsed.records[0].score).toBe(300)
  })

  it('bestScore 가 없거나 낮으면 기록에서 다시 계산한다', () => {
    const raw = JSON.stringify({ records: [makeRecord({ score: 777 })] })
    expect(parseHistory(raw).bestScore).toBe(777)

    const stale = JSON.stringify({ bestScore: 10, records: [makeRecord({ score: 777 })] })
    expect(parseHistory(stale).bestScore).toBe(777)
  })

  it(`저장된 기록이 많아도 ${MAX_RECORDS}개까지만 읽는다`, () => {
    const records = Array.from({ length: 20 }, (_, i) => makeRecord({ playedAt: i, score: i }))
    const parsed = parseHistory(JSON.stringify({ bestScore: 19, records }))
    expect(parsed.records).toHaveLength(MAX_RECORDS)
  })
})

describe('localStorage 연동', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('저장한 기록을 다시 읽어 온다', () => {
    const history = addRecord(createEmptyHistory(), makeRecord({ score: 1_234 }))
    saveHistory(history)

    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
    expect(loadHistory()).toEqual(history)
  })

  it('저장된 값이 없으면 빈 기록이다', () => {
    expect(loadHistory()).toEqual(createEmptyHistory())
  })

  it('clearHistory 후에는 빈 기록이다', () => {
    saveHistory(addRecord(createEmptyHistory(), makeRecord()))
    clearHistory()

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(loadHistory()).toEqual(createEmptyHistory())
  })

  it('저장에 실패해도 예외를 던지지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    expect(() => saveHistory(createEmptyHistory())).not.toThrow()
  })

  it('읽기에 실패해도 빈 기록을 돌려준다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })

    expect(loadHistory()).toEqual(createEmptyHistory())
  })
})
