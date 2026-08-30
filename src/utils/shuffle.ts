import type { AnswerIndex, Choices, Question } from '../types/quiz'

/** 0 이상 1 미만의 난수를 돌려주는 함수. 테스트에서 주입해 결정론적으로 만들 수 있다. */
export type Rng = () => number

const defaultRng: Rng = Math.random

/**
 * Fisher-Yates 셔플. 원본 배열은 변경하지 않고 새 배열을 돌려준다.
 * rng 가 1 이상을 돌려주더라도 인덱스가 범위를 벗어나지 않도록 잘라 낸다.
 */
export function shuffle<T>(items: readonly T[], rng: Rng = defaultRng): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    const swap = result[i]
    result[i] = result[j]
    result[j] = swap
  }
  return result
}

/**
 * 중복 없이 count 개를 무작위로 뽑는다.
 * count 가 원본 길이보다 크면 가능한 만큼만 돌려준다.
 */
export function sample<T>(items: readonly T[], count: number, rng: Rng = defaultRng): T[] {
  if (count <= 0) return []
  return shuffle(items, rng).slice(0, count)
}

/**
 * 보기 순서를 섞고 answerIndex 를 새 위치로 옮긴다.
 * 보기 값이 아니라 인덱스를 섞기 때문에 같은 문자열이 두 번 나와도 정답이 어긋나지 않는다.
 */
export function shuffleChoices(question: Question, rng: Rng = defaultRng): Question {
  const order = shuffle([0, 1, 2, 3], rng)
  const choices: Choices = [
    question.choices[order[0]],
    question.choices[order[1]],
    question.choices[order[2]],
    question.choices[order[3]],
  ]
  return {
    ...question,
    choices,
    answerIndex: order.indexOf(question.answerIndex) as AnswerIndex,
  }
}

/** 문제 순서와 각 문제의 보기 순서를 함께 섞는다. */
export function shuffleQuestions(
  questions: readonly Question[],
  rng: Rng = defaultRng,
): Question[] {
  return shuffle(questions, rng).map((question) => shuffleChoices(question, rng))
}
