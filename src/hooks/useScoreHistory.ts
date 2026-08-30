import { useCallback, useState } from 'react'

import {
  addRecord,
  clearHistory,
  createEmptyHistory,
  loadHistory,
  saveHistory,
  type GameRecord,
  type ScoreHistory,
} from '../utils/storage'

export interface UseScoreHistoryResult {
  history: ScoreHistory
  add: (record: GameRecord) => void
  clear: () => void
}

/** localStorage 에 저장된 최고 점수와 최근 기록을 읽고 쓴다. */
export function useScoreHistory(): UseScoreHistoryResult {
  const [history, setHistory] = useState<ScoreHistory>(loadHistory)

  const add = useCallback((record: GameRecord) => {
    setHistory((previous) => {
      const next = addRecord(previous, record)
      saveHistory(next)
      return next
    })
  }, [])

  const clear = useCallback(() => {
    clearHistory()
    setHistory(createEmptyHistory())
  }, [])

  return { history, add, clear }
}
