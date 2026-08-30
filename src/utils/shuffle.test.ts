import { describe, expect, it } from 'vitest'

import type { Question } from '../types/quiz'
import { sample, shuffle, shuffleChoices, shuffleQuestions, type Rng } from './shuffle'

/** 정해진 값을 순서대로 돌려주는 rng. 값이 떨어지면 처음으로 되돌아간다. */
function seededRng(values: readonly number[]): Rng {
  let i = 0
  return () => {
    const value = values[i % values.length]
    i += 1
    return value
  }
}

const baseQuestion: Question = {
  id: 'q-1',
  category: '과학',
  difficulty: 'easy',
  question: '물의 화학식은?',
  choices: ['H2O', 'CO2', 'O2', 'NaCl'],
  answerIndex: 0,
  explanation: '수소 2개와 산소 1개',
}

describe('shuffle', () => {
  it('원본 배열을 변경하지 않는다', () => {
    const original = [1, 2, 3, 4, 5]
    const copy = [...original]
    shuffle(original, seededRng([0.9, 0.1, 0.5, 0.3]))
    expect(original).toEqual(copy)
  })

  it('같은 원소를 개수 그대로 유지한다', () => {
    const original = ['a', 'b', 'c', 'd', 'e']
    const result = shuffle(original, seededRng([0.42, 0.13, 0.77, 0.05]))
    expect(result).toHaveLength(original.length)
    expect([...result].sort()).toEqual([...original].sort())
  })

  it('같은 rng를 주면 항상 같은 결과가 나온다', () => {
    const values = [0.7, 0.2, 0.9, 0.4, 0.1]
    const first = shuffle([1, 2, 3, 4, 5], seededRng(values))
    const second = shuffle([1, 2, 3, 4, 5], seededRng(values))
    expect(first).toEqual(second)
  })

  it('rng가 1을 돌려줘도 인덱스가 범위를 벗어나지 않는다', () => {
    const result = shuffle([1, 2, 3], () => 1)
    expect([...result].sort()).toEqual([1, 2, 3])
    expect(result).not.toContain(undefined)
  })

  it('빈 배열과 원소 하나짜리 배열을 그대로 돌려준다', () => {
    expect(shuffle([])).toEqual([])
    expect(shuffle(['only'])).toEqual(['only'])
  })
})

describe('sample', () => {
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

  it('요청한 개수만큼 중복 없이 뽑는다', () => {
    const result = sample(pool, 4, seededRng([0.3, 0.8, 0.1, 0.6, 0.45]))
    expect(result).toHaveLength(4)
    expect(new Set(result).size).toBe(4)
    for (const value of result) {
      expect(pool).toContain(value)
    }
  })

  it('풀보다 많이 요청하면 있는 만큼만 돌려준다', () => {
    const result = sample(pool, 100, seededRng([0.2, 0.7]))
    expect(result).toHaveLength(pool.length)
    expect([...result].sort((a, b) => a - b)).toEqual(pool)
  })

  it('count가 0 이하면 빈 배열을 돌려준다', () => {
    expect(sample(pool, 0)).toEqual([])
    expect(sample(pool, -3)).toEqual([])
  })

  it('원본 배열을 변경하지 않는다', () => {
    const copy = [...pool]
    sample(pool, 3, seededRng([0.5, 0.25]))
    expect(pool).toEqual(copy)
  })
})

describe('shuffleChoices', () => {
  it('보기 구성은 그대로 두고 순서만 바꾼다', () => {
    const result = shuffleChoices(baseQuestion, seededRng([0.9, 0.1, 0.6]))
    expect([...result.choices].sort()).toEqual([...baseQuestion.choices].sort())
    expect(result.id).toBe(baseQuestion.id)
    expect(result.question).toBe(baseQuestion.question)
  })

  it('answerIndex가 뒤바뀐 정답의 새 위치를 가리킨다', () => {
    const answerText = baseQuestion.choices[baseQuestion.answerIndex]
    for (const values of [[0.9, 0.1, 0.6], [0.0, 0.0, 0.0], [0.99, 0.99, 0.99], [0.5]]) {
      const result = shuffleChoices(baseQuestion, seededRng(values))
      expect(result.choices[result.answerIndex]).toBe(answerText)
    }
  })

  it('보기에 같은 문자열이 있어도 원래 정답 위치를 따라간다', () => {
    // 인덱스 1이 정답이고, 인덱스 3에 같은 문자열이 중복으로 들어 있다.
    const duplicated: Question = {
      ...baseQuestion,
      choices: ['A', '정답', 'B', '정답'],
      answerIndex: 1,
    }
    const result = shuffleChoices(duplicated, seededRng([0.9, 0.1, 0.6]))
    const order = [0, 1, 2, 3].filter((i) => result.choices[i] === '정답')
    expect(order).toHaveLength(2)
    expect(result.choices[result.answerIndex]).toBe('정답')
  })

  it('원본 문제 객체를 변경하지 않는다', () => {
    const snapshot = JSON.stringify(baseQuestion)
    shuffleChoices(baseQuestion, seededRng([0.3, 0.7, 0.2]))
    expect(JSON.stringify(baseQuestion)).toBe(snapshot)
  })
})

describe('shuffleQuestions', () => {
  const pool: Question[] = [
    baseQuestion,
    { ...baseQuestion, id: 'q-2', answerIndex: 1 },
    { ...baseQuestion, id: 'q-3', answerIndex: 2 },
  ]

  it('문제 순서와 보기 순서를 함께 섞으면서 정답을 유지한다', () => {
    const result = shuffleQuestions(pool, seededRng([0.8, 0.15, 0.55, 0.35, 0.95]))
    expect(result).toHaveLength(pool.length)
    expect([...result.map((q) => q.id)].sort()).toEqual(['q-1', 'q-2', 'q-3'])

    for (const question of result) {
      const source = pool.find((q) => q.id === question.id)!
      expect(question.choices[question.answerIndex]).toBe(source.choices[source.answerIndex])
    }
  })
})
