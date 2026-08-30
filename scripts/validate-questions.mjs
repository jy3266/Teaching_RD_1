#!/usr/bin/env node
/**
 * src/data/questions.json 이 Question 스키마를 지키는지 검사한다.
 * 빌드 전에 돌려서 잘못된 문제가 배포되는 것을 막는다.
 *
 *   node scripts/validate-questions.mjs
 *
 * 문제가 있으면 전부 출력하고 종료 코드 1로 끝난다.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const QUESTIONS_PATH = resolve(HERE, '../src/data/questions.json')
const TYPES_PATH = resolve(HERE, '../src/types/quiz.ts')
const CHOICE_COUNT = 4

/** quiz.ts 의 `export const NAME = [...] as const` 에서 값 목록을 뽑아 온다. */
function readConstArray(source, name) {
  const match = source.match(new RegExp(`export const ${name} = \\[([^\\]]*)\\]`))
  if (!match) throw new Error(`${name} 을(를) src/types/quiz.ts 에서 찾지 못했습니다.`)
  return [...match[1].matchAll(/'([^']*)'/g)].map((m) => m[1])
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function main() {
  const typesSource = readFileSync(TYPES_PATH, 'utf8')
  const categories = readConstArray(typesSource, 'CATEGORIES')
  const difficulties = readConstArray(typesSource, 'DIFFICULTIES')

  let questions
  try {
    questions = JSON.parse(readFileSync(QUESTIONS_PATH, 'utf8'))
  } catch (error) {
    console.error(`✗ questions.json 을 읽지 못했습니다: ${error.message}`)
    process.exit(1)
  }

  const errors = []
  const fail = (where, message) => errors.push(`${where}: ${message}`)

  if (!Array.isArray(questions)) {
    console.error('✗ questions.json 의 최상위는 배열이어야 합니다.')
    process.exit(1)
  }
  if (questions.length === 0) {
    fail('questions.json', '문제가 하나도 없습니다.')
  }

  const seenIds = new Map()

  questions.forEach((question, index) => {
    const where = `[${index}] ${typeof question?.id === 'string' ? question.id : '(id 없음)'}`

    if (typeof question !== 'object' || question === null || Array.isArray(question)) {
      fail(where, '객체가 아닙니다.')
      return
    }

    // id: 비어 있지 않은 문자열이고 중복되지 않아야 한다.
    if (!isNonEmptyString(question.id)) {
      fail(where, 'id 는 비어 있지 않은 문자열이어야 합니다.')
    } else if (seenIds.has(question.id)) {
      fail(where, `id 가 중복됩니다. [${seenIds.get(question.id)}] 와 같습니다.`)
    } else {
      seenIds.set(question.id, index)
    }

    if (!categories.includes(question.category)) {
      fail(
        where,
        `category 는 ${categories.join(' | ')} 중 하나여야 합니다. (받은 값: ${JSON.stringify(question.category)})`,
      )
    }

    if (!difficulties.includes(question.difficulty)) {
      fail(
        where,
        `difficulty 는 ${difficulties.join(' | ')} 중 하나여야 합니다. (받은 값: ${JSON.stringify(question.difficulty)})`,
      )
    }

    if (!isNonEmptyString(question.question)) {
      fail(where, 'question 은 비어 있지 않은 문자열이어야 합니다.')
    }

    if (!isNonEmptyString(question.explanation)) {
      fail(where, 'explanation 은 비어 있지 않은 문자열이어야 합니다.')
    }

    // choices: 정확히 4개, 각각 비어 있지 않고 서로 달라야 한다.
    if (!Array.isArray(question.choices)) {
      fail(where, 'choices 는 배열이어야 합니다.')
    } else {
      if (question.choices.length !== CHOICE_COUNT) {
        fail(where, `choices 는 ${CHOICE_COUNT}개여야 합니다. (현재 ${question.choices.length}개)`)
      }
      question.choices.forEach((choice, choiceIndex) => {
        if (!isNonEmptyString(choice)) {
          fail(where, `choices[${choiceIndex}] 가 비어 있습니다.`)
        }
      })
      const unique = new Set(question.choices.filter(isNonEmptyString))
      if (unique.size !== question.choices.length) {
        fail(where, 'choices 에 중복된 보기가 있습니다.')
      }
    }

    // answerIndex: 0 이상 choices 길이 미만의 정수
    if (!Number.isInteger(question.answerIndex)) {
      fail(
        where,
        `answerIndex 는 정수여야 합니다. (받은 값: ${JSON.stringify(question.answerIndex)})`,
      )
    } else if (question.answerIndex < 0 || question.answerIndex >= CHOICE_COUNT) {
      fail(
        where,
        `answerIndex 는 0 이상 ${CHOICE_COUNT - 1} 이하여야 합니다. (받은 값: ${question.answerIndex})`,
      )
    }
  })

  if (errors.length > 0) {
    console.error(`✗ 문제 데이터 검증 실패 — ${errors.length}건\n`)
    for (const error of errors) console.error(`  - ${error}`)
    console.error('')
    process.exit(1)
  }

  const byCategory = categories
    .map((category) => `${category} ${questions.filter((q) => q.category === category).length}`)
    .join(', ')
  console.log(`✓ 문제 데이터 검증 통과 — 총 ${questions.length}문제 (${byCategory})`)
}

main()
