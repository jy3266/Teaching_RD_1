import { describe, expect, it } from 'vitest'

import type { Question } from '../types/quiz'
import { filterQuestions, questions, selectQuestions } from './questions'

describe('filterQuestions', () => {
  it('필터가 없으면 전부 돌려준다', () => {
    expect(filterQuestions(questions)).toHaveLength(questions.length)
    expect(filterQuestions(questions, {})).toHaveLength(questions.length)
  })

  it('빈 배열은 "제한 없음"으로 취급한다', () => {
    expect(filterQuestions(questions, { categories: [], difficulties: [] })).toHaveLength(
      questions.length,
    )
  })

  it('카테고리로 거른다', () => {
    const result = filterQuestions(questions, { categories: ['역사'] })
    expect(result).toHaveLength(5)
    expect(result.every((q) => q.category === '역사')).toBe(true)
  })

  it('여러 카테고리를 함께 거른다', () => {
    const result = filterQuestions(questions, { categories: ['역사', '과학'] })
    expect(result).toHaveLength(10)
    expect(result.every((q) => q.category === '역사' || q.category === '과학')).toBe(true)
  })

  it('난이도로 거른다', () => {
    const result = filterQuestions(questions, { difficulties: ['hard'] })
    expect(result.length).toBeGreaterThan(0)
    expect(result.every((q) => q.difficulty === 'hard')).toBe(true)
  })

  it('카테고리와 난이도를 동시에 만족하는 문제만 남긴다', () => {
    const result = filterQuestions(questions, { categories: ['과학'], difficulties: ['easy'] })
    expect(result.every((q) => q.category === '과학' && q.difficulty === 'easy')).toBe(true)
  })

  it('조건에 맞는 문제가 없으면 빈 배열이다', () => {
    // 문화 카테고리에는 medium/easy/hard 가 섞여 있지만 아래 조합은 존재하지 않는다.
    const empty = filterQuestions(questions, { categories: ['지리'], difficulties: ['hard'] })
    expect(empty).toEqual([])
  })

  it('원본 순서를 유지하고 원본 배열을 변경하지 않는다', () => {
    const snapshot = questions.map((q) => q.id)
    const result = filterQuestions(questions, { categories: ['문화'] })
    const ids = result.map((q) => q.id)
    expect(ids).toEqual([...ids].sort((a, b) => snapshot.indexOf(a) - snapshot.indexOf(b)))
    expect(questions.map((q) => q.id)).toEqual(snapshot)
  })
})

describe('selectQuestions', () => {
  const rng = () => 0.5

  it('요청한 개수만큼 중복 없이 뽑는다', () => {
    const result = selectQuestions(questions, { count: 5 }, rng)
    expect(result).toHaveLength(5)
    expect(new Set(result.map((q) => q.id)).size).toBe(5)
  })

  it('필터를 먼저 적용한 뒤 뽑는다', () => {
    const result = selectQuestions(questions, { count: 3, categories: ['지리'] }, rng)
    expect(result).toHaveLength(3)
    expect(result.every((q) => q.category === '지리')).toBe(true)
  })

  it('조건에 맞는 문제가 부족하면 있는 만큼만 돌려준다', () => {
    const result = selectQuestions(questions, { count: 50, categories: ['과학'] }, rng)
    expect(result).toHaveLength(5)
  })

  it('조건에 맞는 문제가 없으면 빈 배열이다', () => {
    const result = selectQuestions(
      questions,
      { count: 5, categories: ['지리'], difficulties: ['hard'] },
      rng,
    )
    expect(result).toEqual([])
  })

  it('빈 풀에서는 빈 배열이다', () => {
    expect(selectQuestions([] as Question[], { count: 5 }, rng)).toEqual([])
  })
})
