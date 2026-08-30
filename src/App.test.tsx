import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { questions } from './utils/questions'
import {
  addRecord,
  createEmptyHistory,
  parseHistory,
  saveHistory,
  STORAGE_KEY,
} from './utils/storage'

/**
 * user-event 는 Vitest 의 가짜 타이머와 함께 쓰면 멈추므로 실제 타이머로 돌린다.
 * 대신 카운트다운 틱이 act() 바깥에서 일어나 React 가 경고를 남기는데,
 * 이건 테스트 환경 때문에 생기는 잡음이라 콘솔 검사에서 걸러 낸다.
 * 타이머 자체의 동작은 useQuiz.test.ts 에서 따로 검증한다.
 */
function setupUser() {
  return userEvent.setup()
}

/** 화면에 보이는 문제 텍스트로 원본 문제를 찾는다. */
function currentQuestion() {
  const text = screen.getByRole('heading', { level: 2 }).textContent ?? ''
  const found = questions.find((q) => q.question === text)
  if (!found) throw new Error(`문제를 찾을 수 없습니다: ${text}`)
  return found
}

/** 보기 텍스트로 버튼을 찾는다. 보기 순서는 섞이므로 텍스트로만 찾는다. */
function choiceButton(text: string): HTMLElement {
  const button = screen
    .getAllByRole('button')
    .find((el) => el.textContent?.includes(text) && el.getAttribute('type') === 'button')
  if (!button) throw new Error(`보기 버튼을 찾을 수 없습니다: ${text}`)
  return button
}

describe('App 전체 플레이 흐름', () => {
  let consoleError: ReturnType<typeof vi.spyOn>
  let consoleWarn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    localStorage.clear()
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  /** act() 경고를 뺀, 앱이 실제로 남긴 콘솔 메시지만 추린다. */
  function appConsoleCalls() {
    return [...consoleError.mock.calls, ...consoleWarn.mock.calls]
      .map((args) => String(args[0]))
      .filter((message) => !message.includes('not wrapped in act('))
  }

  function expectNoConsoleNoise() {
    expect(appConsoleCalls()).toEqual([])
  }

  it('시작 화면이 먼저 보인다', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: '상식 퀴즈' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '시작하기' })).toBeInTheDocument()
    expect(screen.getByText(/20개/)).toBeInTheDocument()
    expectNoConsoleNoise()
  })

  it('시작 → 10문제 → 결과까지 끊김 없이 진행된다', async () => {
    const user = setupUser()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '시작하기' }))

    for (let i = 1; i <= 10; i += 1) {
      expect(screen.getByLabelText(`10문제 중 ${i}번째`)).toBeInTheDocument()

      const question = currentQuestion()
      await user.click(choiceButton(question.choices[question.answerIndex]))

      expect(screen.getByText('정답입니다')).toBeInTheDocument()
      expect(screen.getByText(question.explanation)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: i === 10 ? '결과 보기' : '다음 문제' }))
    }

    expect(screen.getByText('최종 점수')).toBeInTheDocument()
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(screen.getByText('10 / 10')).toBeInTheDocument()
    expect(screen.getByText('틀린 문제가 없습니다. 전부 맞히셨어요!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '같은 설정으로 다시 하기' })).toBeInTheDocument()
    expectNoConsoleNoise()
  })

  it('오답을 고르면 정답과 해설을 보여 주고 결과의 오답 목록에 남는다', async () => {
    const user = setupUser()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '시작하기' }))

    const question = currentQuestion()
    const wrongText = question.choices.filter((_, index) => index !== question.answerIndex)[0]
    await user.click(choiceButton(wrongText))

    expect(screen.getByText('오답입니다')).toBeInTheDocument()
    expect(screen.getByText(question.explanation)).toBeInTheDocument()
    expect(screen.getByText('정답')).toBeInTheDocument()
    expect(screen.getByText('내 선택')).toBeInTheDocument()

    // 나머지는 정답으로 넘겨 결과 화면까지 간다.
    await user.click(screen.getByRole('button', { name: '다음 문제' }))
    for (let i = 2; i <= 10; i += 1) {
      const q = currentQuestion()
      await user.click(choiceButton(q.choices[q.answerIndex]))
      await user.click(screen.getByRole('button', { name: i === 10 ? '결과 보기' : '다음 문제' }))
    }

    expect(screen.getByText('90%')).toBeInTheDocument()
    expect(screen.getByText('9 / 10')).toBeInTheDocument()
    expect(screen.getByText('틀린 문제 다시 보기')).toBeInTheDocument()
    // 오답 목록에 방금 틀린 문제가 들어 있다.
    expect(screen.getByText(question.question)).toBeInTheDocument()
    expectNoConsoleNoise()
  })

  it('키보드 1~4로 답하고 Enter로 넘어갈 수 있다', async () => {
    const user = setupUser()
    render(<App />)

    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('10문제 중 1번째')).toBeInTheDocument()

    // 화면에 보이는 순서에서 정답이 몇 번째인지 찾는다.
    const question = currentQuestion()
    const correctText = question.choices[question.answerIndex]
    const shownChoices = screen
      .getAllByRole('listitem')
      .map((li) => li.textContent ?? '')
      .filter((text) => text.length > 0)
    const shownIndex = shownChoices.findIndex((text) => text.includes(correctText))
    expect(shownIndex).toBeGreaterThanOrEqual(0)

    await user.keyboard(String(shownIndex + 1))
    expect(screen.getByText('정답입니다')).toBeInTheDocument()

    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('10문제 중 2번째')).toBeInTheDocument()
    expect(screen.queryByText('정답입니다')).not.toBeInTheDocument()
    expectNoConsoleNoise()
  })

  it('시작 화면에서 카테고리와 문제 수를 고를 수 있다', async () => {
    const user = setupUser()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '역사' }))
    expect(screen.getByText(/5개/)).toBeInTheDocument()

    // 역사는 5문제뿐이라 10문제 이상 옵션은 비활성화된다.
    expect(screen.getByRole('button', { name: '10문제' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '5문제' }))
    await user.click(screen.getByRole('button', { name: '시작하기' }))

    expect(screen.getByLabelText('5문제 중 1번째')).toBeInTheDocument()
    expect(currentQuestion().category).toBe('역사')
    expectNoConsoleNoise()
  })

  it('결과가 localStorage에 최고 점수·최근 기록으로 저장된다', async () => {
    const user = setupUser()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '과학' }))
    await user.click(screen.getByRole('button', { name: '5문제' }))
    await user.click(screen.getByRole('button', { name: '시작하기' }))

    for (let i = 1; i <= 5; i += 1) {
      const q = currentQuestion()
      await user.click(choiceButton(q.choices[q.answerIndex]))
      await user.click(screen.getByRole('button', { name: i === 5 ? '결과 보기' : '다음 문제' }))
    }

    const stored = parseHistory(localStorage.getItem(STORAGE_KEY))
    expect(stored.records).toHaveLength(1)
    expect(stored.records[0]).toMatchObject({ correctCount: 5, totalCount: 5 })
    expect(stored.bestScore).toBe(stored.records[0].score)
    expect(stored.records[0].score).toBeGreaterThan(0)

    // 첫 판이므로 신기록이고, 화면에도 최고 점수가 보인다.
    expect(screen.getByText('신기록입니다')).toBeInTheDocument()
    expect(screen.getByText('최근 기록')).toBeInTheDocument()
    expect(screen.getByLabelText(`최고 점수 ${stored.bestScore}점`)).toBeInTheDocument()

    // 기록 지우기를 누르면 저장소가 비워진다.
    await user.click(screen.getByRole('button', { name: '기록 지우기' }))
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(screen.getByText('아직 저장된 기록이 없습니다.')).toBeInTheDocument()
    expectNoConsoleNoise()
  })

  it('이전 기록이 있으면 최고 점수를 이어서 보여 준다', async () => {
    saveHistory(
      addRecord(createEmptyHistory(), {
        playedAt: 1_700_000_000_000,
        score: 99_999,
        maxScore: 99_999,
        correctCount: 10,
        totalCount: 10,
        durationMs: 1_000,
      }),
    )

    const user = setupUser()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '문화' }))
    await user.click(screen.getByRole('button', { name: '5문제' }))
    await user.click(screen.getByRole('button', { name: '시작하기' }))

    for (let i = 1; i <= 5; i += 1) {
      const q = currentQuestion()
      await user.click(choiceButton(q.choices[q.answerIndex]))
      await user.click(screen.getByRole('button', { name: i === 5 ? '결과 보기' : '다음 문제' }))
    }

    expect(screen.getByLabelText('최고 점수 99999점')).toBeInTheDocument()
    expect(screen.queryByText('신기록입니다')).not.toBeInTheDocument()
    expect(parseHistory(localStorage.getItem(STORAGE_KEY)).records).toHaveLength(2)
    expectNoConsoleNoise()
  })

  it('결과 화면에서 설정을 바꾸러 돌아갈 수 있다', async () => {
    const user = setupUser()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '문화' }))
    await user.click(screen.getByRole('button', { name: '5문제' }))
    await user.click(screen.getByRole('button', { name: '시작하기' }))

    for (let i = 1; i <= 5; i += 1) {
      const q = currentQuestion()
      await user.click(choiceButton(q.choices[q.answerIndex]))
      await user.click(screen.getByRole('button', { name: i === 5 ? '결과 보기' : '다음 문제' }))
    }

    expect(screen.getByText('최종 점수')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '설정 바꾸기' }))
    expect(screen.getByRole('button', { name: '시작하기' })).toBeInTheDocument()
    expectNoConsoleNoise()
  })
})
