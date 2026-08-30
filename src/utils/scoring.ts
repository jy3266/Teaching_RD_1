import type { AnswerRecord, Difficulty, Question } from '../types/quiz'

/** 정답 하나의 기본 점수 */
export const BASE_POINTS = 100

/** 난이도 가중치 */
export const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  easy: 1,
  medium: 1.5,
  hard: 2,
}

/** 시간을 하나도 쓰지 않았을 때 기본 점수에 더해지는 최대 비율 */
export const MAX_TIME_BONUS_RATIO = 0.5

export interface ScoreInput {
  difficulty: Difficulty
  isCorrect: boolean
  timeSpentMs: number
  /** 0이면 제한 시간이 없다는 뜻이라 시간 보너스도 붙지 않는다 */
  timeLimitMs: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** 제한 시간 대비 남은 시간의 비율 (0 ~ 1) */
export function remainingRatio(timeSpentMs: number, timeLimitMs: number): number {
  if (timeLimitMs <= 0) return 0
  return clamp((timeLimitMs - timeSpentMs) / timeLimitMs, 0, 1)
}

/** 난이도만 반영한 기본 점수 (시간 보너스 제외) */
export function basePointsFor(difficulty: Difficulty): number {
  return BASE_POINTS * DIFFICULTY_WEIGHT[difficulty]
}

/** 한 문제에서 받을 수 있는 최대 점수 (시간을 전혀 쓰지 않은 경우) */
export function maxPointsFor(difficulty: Difficulty, timeLimitMs: number): number {
  const base = basePointsFor(difficulty)
  return Math.round(base + (timeLimitMs > 0 ? base * MAX_TIME_BONUS_RATIO : 0))
}

/**
 * 한 문제의 점수를 계산한다.
 * 오답이거나 시간 초과면 0점, 정답이면 `난이도 기본 점수 + 남은 시간 보너스`.
 */
export function scoreAnswer({
  difficulty,
  isCorrect,
  timeSpentMs,
  timeLimitMs,
}: ScoreInput): number {
  if (!isCorrect) return 0
  const base = basePointsFor(difficulty)
  const bonus = base * MAX_TIME_BONUS_RATIO * remainingRatio(timeSpentMs, timeLimitMs)
  return Math.round(base + bonus)
}

/** 출제된 문제를 전부 즉답으로 맞혔을 때의 점수 (만점) */
export function maxScoreFor(
  questions: readonly Pick<Question, 'difficulty'>[],
  timeLimitMs: number,
): number {
  return questions.reduce(
    (sum, question) => sum + maxPointsFor(question.difficulty, timeLimitMs),
    0,
  )
}

/** 응답 기록의 점수 합계 */
export function totalScore(records: readonly AnswerRecord[]): number {
  return records.reduce((sum, record) => sum + record.points, 0)
}

/** 정답률 (0 ~ 1). 응답이 없으면 0 */
export function accuracy(records: readonly AnswerRecord[]): number {
  if (records.length === 0) return 0
  return records.filter((record) => record.isCorrect).length / records.length
}
