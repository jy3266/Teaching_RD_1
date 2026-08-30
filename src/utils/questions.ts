import rawQuestions from '../data/questions.json'
import type { Category, Difficulty, Question } from '../types/quiz'
import { sample, type Rng } from './shuffle'

/**
 * questions.json 을 Question 타입으로 노출한다.
 * JSON 은 choices 를 string[], answerIndex 를 number, category/difficulty 를
 * string 으로 추론하므로 여기서 한 번만 좁혀 주고,
 * 실제 데이터가 스키마를 지키는지는 questions.test.ts 에서 검증한다.
 */
export const questions = rawQuestions as unknown as Question[]

export interface QuestionFilter {
  /** 비었거나 생략하면 모든 카테고리를 포함한다 */
  categories?: readonly Category[]
  /** 비었거나 생략하면 모든 난이도를 포함한다 */
  difficulties?: readonly Difficulty[]
}

/** 카테고리/난이도로 문제를 걸러 낸다. 원본 순서는 유지한다. */
export function filterQuestions(
  pool: readonly Question[],
  { categories, difficulties }: QuestionFilter = {},
): Question[] {
  return pool.filter((question) => {
    if (categories && categories.length > 0 && !categories.includes(question.category)) {
      return false
    }
    if (difficulties && difficulties.length > 0 && !difficulties.includes(question.difficulty)) {
      return false
    }
    return true
  })
}

export interface SelectQuestionsOptions extends QuestionFilter {
  /** 뽑을 문제 수. 조건을 만족하는 문제가 부족하면 있는 만큼만 돌려준다 */
  count: number
}

/** 필터를 적용한 뒤 중복 없이 count 개를 무작위로 뽑는다. */
export function selectQuestions(
  pool: readonly Question[],
  { count, ...filter }: SelectQuestionsOptions,
  rng?: Rng,
): Question[] {
  return sample(filterQuestions(pool, filter), count, rng)
}
