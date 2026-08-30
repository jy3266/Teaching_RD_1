import { describe, expect, it } from 'vitest'

import { CATEGORIES, DIFFICULTIES } from '../types/quiz'
import { questions } from '../utils/questions'

describe('questions.json', () => {
  it('20개의 문제를 담고 있다', () => {
    expect(questions).toHaveLength(20)
  })

  it('id가 모두 고유하다', () => {
    const ids = questions.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('카테고리별로 5문제씩 있다', () => {
    for (const category of CATEGORIES) {
      const count = questions.filter((q) => q.category === category).length
      expect(count, `${category} 문제 수`).toBe(5)
    }
  })

  it.each(questions.map((q) => [q.id, q] as const))('%s 문제가 스키마를 만족한다', (_id, q) => {
    expect(CATEGORIES).toContain(q.category)
    expect(DIFFICULTIES).toContain(q.difficulty)
    expect(q.question.trim()).not.toBe('')
    expect(q.explanation.trim()).not.toBe('')

    expect(q.choices).toHaveLength(4)
    for (const choice of q.choices) {
      expect(choice.trim()).not.toBe('')
    }
    expect(new Set(q.choices).size, '중복된 보기가 없다').toBe(4)

    expect(Number.isInteger(q.answerIndex)).toBe(true)
    expect(q.answerIndex).toBeGreaterThanOrEqual(0)
    expect(q.answerIndex).toBeLessThanOrEqual(3)
  })
})
