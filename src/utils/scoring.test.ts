import { describe, expect, it } from 'vitest'

import type { AnswerRecord, Difficulty } from '../types/quiz'
import {
  accuracy,
  basePointsFor,
  BASE_POINTS,
  DIFFICULTY_WEIGHT,
  maxPointsFor,
  MAX_TIME_BONUS_RATIO,
  remainingRatio,
  scoreAnswer,
  totalScore,
} from './scoring'

const TIME_LIMIT_MS = 20_000

function record(overrides: Partial<AnswerRecord> = {}): AnswerRecord {
  return {
    questionId: 'q-1',
    selectedIndex: 0,
    isCorrect: true,
    timeSpentMs: 0,
    points: 100,
    ...overrides,
  }
}

describe('remainingRatio', () => {
  it('시간을 전혀 쓰지 않으면 1이다', () => {
    expect(remainingRatio(0, TIME_LIMIT_MS)).toBe(1)
  })

  it('절반을 쓰면 0.5다', () => {
    expect(remainingRatio(TIME_LIMIT_MS / 2, TIME_LIMIT_MS)).toBe(0.5)
  })

  it('제한 시간을 다 쓰면 0이다', () => {
    expect(remainingRatio(TIME_LIMIT_MS, TIME_LIMIT_MS)).toBe(0)
  })

  it('제한 시간을 넘겨도 음수가 되지 않는다', () => {
    expect(remainingRatio(TIME_LIMIT_MS * 3, TIME_LIMIT_MS)).toBe(0)
  })

  it('음수 시간이 들어와도 1을 넘지 않는다', () => {
    expect(remainingRatio(-5_000, TIME_LIMIT_MS)).toBe(1)
  })

  it('제한 시간이 0 이하면 0이다', () => {
    expect(remainingRatio(0, 0)).toBe(0)
    expect(remainingRatio(0, -1)).toBe(0)
  })
})

describe('basePointsFor', () => {
  it.each([
    ['easy', 100],
    ['medium', 150],
    ['hard', 200],
  ] as const)('%s 난이도의 기본 점수는 %d점', (difficulty, expected) => {
    expect(basePointsFor(difficulty)).toBe(expected)
  })

  it('BASE_POINTS와 난이도 가중치의 곱이다', () => {
    for (const difficulty of Object.keys(DIFFICULTY_WEIGHT) as Difficulty[]) {
      expect(basePointsFor(difficulty)).toBe(BASE_POINTS * DIFFICULTY_WEIGHT[difficulty])
    }
  })
})

describe('scoreAnswer', () => {
  it('오답이면 시간이 남아 있어도 0점이다', () => {
    expect(
      scoreAnswer({
        difficulty: 'hard',
        isCorrect: false,
        timeSpentMs: 0,
        timeLimitMs: TIME_LIMIT_MS,
      }),
    ).toBe(0)
  })

  it('제한 시간을 다 쓴 정답은 보너스 없이 기본 점수만 받는다', () => {
    expect(
      scoreAnswer({
        difficulty: 'medium',
        isCorrect: true,
        timeSpentMs: TIME_LIMIT_MS,
        timeLimitMs: TIME_LIMIT_MS,
      }),
    ).toBe(150)
  })

  it('즉답한 정답은 최대 시간 보너스를 받는다', () => {
    expect(
      scoreAnswer({
        difficulty: 'medium',
        isCorrect: true,
        timeSpentMs: 0,
        timeLimitMs: TIME_LIMIT_MS,
      }),
    ).toBe(Math.round(150 * (1 + MAX_TIME_BONUS_RATIO)))
  })

  it('절반의 시간을 쓰면 보너스도 절반이다', () => {
    // easy 기본 100점 + 최대 보너스 50점의 절반 = 125점
    expect(
      scoreAnswer({
        difficulty: 'easy',
        isCorrect: true,
        timeSpentMs: TIME_LIMIT_MS / 2,
        timeLimitMs: TIME_LIMIT_MS,
      }),
    ).toBe(125)
  })

  it('빨리 답할수록 점수가 높아진다', () => {
    const scores = [0, 5_000, 10_000, 15_000, 20_000].map((timeSpentMs) =>
      scoreAnswer({ difficulty: 'hard', isCorrect: true, timeSpentMs, timeLimitMs: TIME_LIMIT_MS }),
    )
    for (let i = 1; i < scores.length; i += 1) {
      expect(scores[i]).toBeLessThan(scores[i - 1])
    }
  })

  it('난이도가 높을수록 점수가 높다', () => {
    const scoreOf = (difficulty: Difficulty) =>
      scoreAnswer({ difficulty, isCorrect: true, timeSpentMs: 0, timeLimitMs: TIME_LIMIT_MS })
    expect(scoreOf('easy')).toBeLessThan(scoreOf('medium'))
    expect(scoreOf('medium')).toBeLessThan(scoreOf('hard'))
  })

  it('제한 시간이 없으면 시간 보너스가 붙지 않는다', () => {
    expect(
      scoreAnswer({ difficulty: 'hard', isCorrect: true, timeSpentMs: 99_999, timeLimitMs: 0 }),
    ).toBe(200)
  })

  it('항상 정수를 돌려준다', () => {
    const score = scoreAnswer({
      difficulty: 'medium',
      isCorrect: true,
      timeSpentMs: 7_333,
      timeLimitMs: TIME_LIMIT_MS,
    })
    expect(Number.isInteger(score)).toBe(true)
  })

  it('maxPointsFor가 실제로 받을 수 있는 상한이다', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const best = maxPointsFor(difficulty, TIME_LIMIT_MS)
      for (const timeSpentMs of [0, 1, 5_000, 20_000]) {
        expect(
          scoreAnswer({ difficulty, isCorrect: true, timeSpentMs, timeLimitMs: TIME_LIMIT_MS }),
        ).toBeLessThanOrEqual(best)
      }
    }
  })
})

describe('totalScore', () => {
  it('응답이 없으면 0이다', () => {
    expect(totalScore([])).toBe(0)
  })

  it('각 응답의 점수를 모두 더한다', () => {
    expect(
      totalScore([record({ points: 100 }), record({ points: 225 }), record({ points: 0 })]),
    ).toBe(325)
  })
})

describe('accuracy', () => {
  it('응답이 없으면 0이다', () => {
    expect(accuracy([])).toBe(0)
  })

  it('맞힌 비율을 돌려준다', () => {
    const records = [
      record({ isCorrect: true }),
      record({ isCorrect: true }),
      record({ isCorrect: false }),
      record({ isCorrect: false }),
    ]
    expect(accuracy(records)).toBe(0.5)
  })

  it('전부 맞히면 1이다', () => {
    expect(accuracy([record({ isCorrect: true }), record({ isCorrect: true })])).toBe(1)
  })
})
