/** localStorage 키. 저장 형식이 바뀌면 뒤의 버전을 올린다. */
export const STORAGE_KEY = 'korean-quiz:history:v1'

/** 최근 기록으로 남겨 두는 최대 개수 */
export const MAX_RECORDS = 5

/** 한 판의 결과 기록 */
export interface GameRecord {
  /** 게임이 끝난 시각 (epoch milliseconds) */
  playedAt: number
  score: number
  maxScore: number
  correctCount: number
  totalCount: number
  durationMs: number
}

export interface ScoreHistory {
  /** 역대 최고 점수. 최근 기록에서 밀려나도 계속 남는다 */
  bestScore: number
  /** 최신순으로 최대 MAX_RECORDS 개 */
  records: GameRecord[]
}

export function createEmptyHistory(): ScoreHistory {
  return { bestScore: 0, records: [] }
}

/** 새 기록을 맨 앞에 넣고 최근 MAX_RECORDS 개만 남긴다. */
export function addRecord(history: ScoreHistory, record: GameRecord): ScoreHistory {
  return {
    bestScore: Math.max(history.bestScore, record.score),
    records: [record, ...history.records].slice(0, MAX_RECORDS),
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isGameRecord(value: unknown): value is GameRecord {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    isFiniteNumber(record.playedAt) &&
    isFiniteNumber(record.score) &&
    isFiniteNumber(record.maxScore) &&
    isFiniteNumber(record.correctCount) &&
    isFiniteNumber(record.totalCount) &&
    isFiniteNumber(record.durationMs)
  )
}

/**
 * 저장된 문자열을 ScoreHistory 로 되돌린다.
 * 다른 버전이나 손상된 값이 들어 있어도 앱이 죽지 않도록 빈 기록으로 떨어진다.
 */
export function parseHistory(raw: string | null): ScoreHistory {
  if (!raw) return createEmptyHistory()

  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return createEmptyHistory()

    const candidate = parsed as Record<string, unknown>
    const records = Array.isArray(candidate.records)
      ? candidate.records.filter(isGameRecord).slice(0, MAX_RECORDS)
      : []
    const storedBest = isFiniteNumber(candidate.bestScore) ? candidate.bestScore : 0

    return {
      bestScore: Math.max(storedBest, 0, ...records.map((record) => record.score)),
      records,
    }
  } catch {
    return createEmptyHistory()
  }
}

/**
 * localStorage 는 시크릿 모드나 저장 차단 설정에서 접근 자체가 예외를 던진다.
 * 기록은 부가 기능이므로 실패해도 조용히 넘어간다.
 */
function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function loadHistory(): ScoreHistory {
  const storage = safeStorage()
  if (!storage) return createEmptyHistory()

  try {
    return parseHistory(storage.getItem(STORAGE_KEY))
  } catch {
    return createEmptyHistory()
  }
}

export function saveHistory(history: ScoreHistory): void {
  const storage = safeStorage()
  if (!storage) return

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(history))
  } catch {
    // 용량 초과 등으로 저장하지 못해도 게임 진행에는 영향이 없다.
  }
}

export function clearHistory(): void {
  const storage = safeStorage()
  if (!storage) return

  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    // 무시
  }
}
