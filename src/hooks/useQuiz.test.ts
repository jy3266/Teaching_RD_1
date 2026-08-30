import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AnswerIndex, GameState, Question } from '../types/quiz'
import { maxPointsFor } from '../utils/scoring'
import {
  createInitialState,
  getCurrentQuestion,
  getRemainingMs,
  isRevealed,
  quizReducer,
  useQuiz,
  type QuizAction,
} from './useQuiz'

const TIME_LIMIT_MS = 10_000

function makeQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: 'q-1',
    category: '과학',
    difficulty: 'easy',
    question: '샘플 문제',
    choices: ['0번', '1번', '2번', '3번'],
    answerIndex: 0,
    explanation: '설명',
    ...overrides,
  }
}

const pool: Question[] = [
  makeQuestion({ id: 'h-1', category: '역사', difficulty: 'easy', answerIndex: 0 }),
  makeQuestion({ id: 'h-2', category: '역사', difficulty: 'hard', answerIndex: 1 }),
  makeQuestion({ id: 's-1', category: '과학', difficulty: 'easy', answerIndex: 2 }),
  makeQuestion({ id: 's-2', category: '과학', difficulty: 'medium', answerIndex: 3 }),
  makeQuestion({ id: 'g-1', category: '지리', difficulty: 'medium', answerIndex: 0 }),
]

/** 시작 직후의 playing 상태를 만든다. */
function startedState(questions: Question[], timeLimitMs = TIME_LIMIT_MS): GameState {
  return quizReducer(createInitialState(), {
    type: 'START',
    questions,
    timeLimitMs,
    startedAt: 1_000,
  })
}

function run(state: GameState, actions: QuizAction[]): GameState {
  return actions.reduce(quizReducer, state)
}

describe('quizReducer', () => {
  it('초기 상태는 idle이고 비어 있다', () => {
    const state = createInitialState()
    expect(state.status).toBe('idle')
    expect(state.questions).toEqual([])
    expect(state.answers).toEqual([])
    expect(state.score).toBe(0)
    expect(state.startedAt).toBeNull()
    expect(state.finishedAt).toBeNull()
    expect(isRevealed(state)).toBe(false)
  })

  describe('START', () => {
    it('idle에서 playing으로 넘어간다', () => {
      const state = startedState(pool.slice(0, 2))
      expect(state.status).toBe('playing')
      expect(state.questions).toHaveLength(2)
      expect(state.currentIndex).toBe(0)
      expect(state.timeLimitMs).toBe(TIME_LIMIT_MS)
      expect(state.startedAt).toBe(1_000)
      expect(isRevealed(state)).toBe(false)
    })

    it('문제가 없으면 시작하지 않는다', () => {
      const initial = createInitialState()
      const state = quizReducer(initial, {
        type: 'START',
        questions: [],
        timeLimitMs: TIME_LIMIT_MS,
        startedAt: 1_000,
      })
      expect(state).toBe(initial)
    })

    it('이전 판의 점수와 기록을 남기지 않는다', () => {
      const finished = run(startedState([pool[0]]), [
        { type: 'SUBMIT', selectedIndex: 0 },
        { type: 'NEXT', at: 2_000 },
      ])
      expect(finished.status).toBe('finished')
      expect(finished.score).toBeGreaterThan(0)

      const restarted = quizReducer(finished, {
        type: 'START',
        questions: pool.slice(0, 2),
        timeLimitMs: TIME_LIMIT_MS,
        startedAt: 5_000,
      })
      expect(restarted.score).toBe(0)
      expect(restarted.answers).toEqual([])
      expect(restarted.finishedAt).toBeNull()
      expect(restarted.lastAnswer).toBeNull()
    })

    it('음수 제한 시간은 0으로 보정한다', () => {
      expect(startedState([pool[0]], -5_000).timeLimitMs).toBe(0)
    })
  })

  describe('SUBMIT', () => {
    it('정답을 채점하고 점수를 더하지만 문제는 넘기지 않는다', () => {
      const state = run(startedState(pool.slice(0, 2)), [
        { type: 'TICK', deltaMs: 5_000 },
        { type: 'SUBMIT', selectedIndex: 0 },
      ])

      expect(state.status).toBe('playing')
      expect(isRevealed(state)).toBe(true)
      expect(state.currentIndex).toBe(0)
      expect(state.answers).toHaveLength(1)
      expect(state.answers[0].isCorrect).toBe(true)
      expect(state.answers[0].timeSpentMs).toBe(5_000)
      expect(state.score).toBe(state.answers[0].points)
      expect(state.score).toBeGreaterThan(0)
      expect(state.lastAnswer).toEqual(state.answers[0])
    })

    it('오답이면 0점이지만 기록은 남는다', () => {
      const state = quizReducer(startedState(pool.slice(0, 2)), {
        type: 'SUBMIT',
        selectedIndex: 3,
      })

      expect(state.answers[0]).toMatchObject({
        questionId: 'h-1',
        selectedIndex: 3,
        isCorrect: false,
        points: 0,
      })
      expect(state.score).toBe(0)
      expect(isRevealed(state)).toBe(true)
    })

    it('이미 채점된 문제를 다시 제출해도 무시한다', () => {
      const revealed = quizReducer(startedState(pool.slice(0, 2)), {
        type: 'SUBMIT',
        selectedIndex: 3,
      })
      expect(quizReducer(revealed, { type: 'SUBMIT', selectedIndex: 0 })).toBe(revealed)
      expect(revealed.answers).toHaveLength(1)
    })

    it('빠르게 답할수록 점수가 높다', () => {
      const fast = run(startedState([pool[0]]), [
        { type: 'TICK', deltaMs: 1_000 },
        { type: 'SUBMIT', selectedIndex: 0 },
      ])
      const slow = run(startedState([pool[0]]), [
        { type: 'TICK', deltaMs: 9_000 },
        { type: 'SUBMIT', selectedIndex: 0 },
      ])
      expect(fast.score).toBeGreaterThan(slow.score)
    })

    it('난이도 가중치가 점수에 반영된다', () => {
      const easy = quizReducer(startedState([pool[0]]), { type: 'SUBMIT', selectedIndex: 0 })
      const hard = quizReducer(startedState([pool[1]]), { type: 'SUBMIT', selectedIndex: 1 })
      expect(hard.score).toBeGreaterThan(easy.score)
      expect(hard.score).toBe(maxPointsFor('hard', TIME_LIMIT_MS))
    })

    it('idle이나 finished 상태에서는 무시한다', () => {
      const idle = createInitialState()
      expect(quizReducer(idle, { type: 'SUBMIT', selectedIndex: 0 })).toBe(idle)

      const finished = run(startedState([pool[0]]), [
        { type: 'SUBMIT', selectedIndex: 0 },
        { type: 'NEXT', at: 2_000 },
      ])
      expect(quizReducer(finished, { type: 'SUBMIT', selectedIndex: 1 })).toBe(finished)
      expect(finished.answers).toHaveLength(1)
    })
  })

  describe('NEXT', () => {
    it('채점 후에 다음 문제로 넘어가고 경과 시간이 초기화된다', () => {
      const state = run(startedState(pool.slice(0, 2)), [
        { type: 'TICK', deltaMs: 4_000 },
        { type: 'SUBMIT', selectedIndex: 0 },
        { type: 'NEXT', at: 5_000 },
      ])

      expect(state.status).toBe('playing')
      expect(state.currentIndex).toBe(1)
      expect(state.elapsedMs).toBe(0)
      expect(isRevealed(state)).toBe(false)
      expect(getRemainingMs(state)).toBe(TIME_LIMIT_MS)
      expect(getCurrentQuestion(state)?.id).toBe('h-2')
    })

    it('채점 전에는 무시한다', () => {
      const playing = startedState(pool.slice(0, 2))
      expect(quizReducer(playing, { type: 'NEXT', at: 2_000 })).toBe(playing)
    })

    it('마지막 문제 다음에는 finished가 된다', () => {
      const state = run(startedState(pool.slice(0, 2)), [
        { type: 'SUBMIT', selectedIndex: 0 },
        { type: 'NEXT', at: 2_000 },
        { type: 'SUBMIT', selectedIndex: 1 },
        { type: 'NEXT', at: 3_000 },
      ])

      expect(state.status).toBe('finished')
      expect(state.finishedAt).toBe(3_000)
      expect(state.answers).toHaveLength(2)
      expect(getCurrentQuestion(state)).toBeNull()
    })

    it('finished 상태에서는 무시한다', () => {
      const finished = run(startedState([pool[0]]), [
        { type: 'SUBMIT', selectedIndex: 0 },
        { type: 'NEXT', at: 2_000 },
      ])
      expect(quizReducer(finished, { type: 'NEXT', at: 3_000 })).toBe(finished)
    })
  })

  describe('TICK', () => {
    it('경과 시간을 누적하고 남은 시간을 줄인다', () => {
      const state = run(startedState([pool[0]]), [
        { type: 'TICK', deltaMs: 1_000 },
        { type: 'TICK', deltaMs: 2_500 },
      ])
      expect(state.elapsedMs).toBe(3_500)
      expect(getRemainingMs(state)).toBe(6_500)
      expect(state.status).toBe('playing')
    })

    it('제한 시간을 넘기면 무응답 오답으로 채점한다', () => {
      const state = run(startedState(pool.slice(0, 2)), [{ type: 'TICK', deltaMs: TIME_LIMIT_MS }])

      expect(state.answers).toHaveLength(1)
      expect(state.answers[0]).toMatchObject({
        questionId: 'h-1',
        selectedIndex: null,
        isCorrect: false,
        points: 0,
        timeSpentMs: TIME_LIMIT_MS,
      })
      expect(state.score).toBe(0)
      // 해설을 보여 줘야 하므로 자동으로 넘어가지는 않는다.
      expect(state.currentIndex).toBe(0)
      expect(isRevealed(state)).toBe(true)
      expect(state.status).toBe('playing')
    })

    it('시간 초과 후 NEXT를 누르면 다음 문제로 간다', () => {
      const state = run(startedState(pool.slice(0, 2)), [
        { type: 'TICK', deltaMs: TIME_LIMIT_MS + 500 },
        { type: 'NEXT', at: 12_000 },
      ])
      expect(state.currentIndex).toBe(1)
      expect(getRemainingMs(state)).toBe(TIME_LIMIT_MS)
    })

    it('마지막 문제에서 시간 초과 후 NEXT를 누르면 finished가 된다', () => {
      const state = run(startedState([pool[0]]), [
        { type: 'TICK', deltaMs: TIME_LIMIT_MS + 500 },
        { type: 'NEXT', at: 12_000 },
      ])
      expect(state.status).toBe('finished')
      expect(state.finishedAt).toBe(12_000)
      expect(state.answers[0].timeSpentMs).toBe(TIME_LIMIT_MS)
    })

    it('채점이 끝난 뒤에는 시간이 흐르지 않는다', () => {
      const revealed = run(startedState(pool.slice(0, 2)), [
        { type: 'TICK', deltaMs: 2_000 },
        { type: 'SUBMIT', selectedIndex: 0 },
      ])
      const after = quizReducer(revealed, { type: 'TICK', deltaMs: 30_000 })
      expect(after).toBe(revealed)
      expect(after.elapsedMs).toBe(2_000)
    })

    it('제한 시간이 0이면 시간 초과가 일어나지 않는다', () => {
      const state = run(startedState([pool[0]], 0), [{ type: 'TICK', deltaMs: 60_000 }])
      expect(state.status).toBe('playing')
      expect(state.answers).toEqual([])
      expect(getRemainingMs(state)).toBe(Number.POSITIVE_INFINITY)
    })

    it('음수 delta는 경과 시간을 되돌리지 않는다', () => {
      const state = run(startedState([pool[0]]), [
        { type: 'TICK', deltaMs: 3_000 },
        { type: 'TICK', deltaMs: -2_000 },
      ])
      expect(state.elapsedMs).toBe(3_000)
    })

    it('playing이 아니면 무시한다', () => {
      const idle = createInitialState()
      expect(quizReducer(idle, { type: 'TICK', deltaMs: 1_000 })).toBe(idle)
    })
  })

  describe('PAUSE / RESUME', () => {
    it('일시정지 중에는 시간이 흐르지 않는다', () => {
      const paused = run(startedState([pool[0]]), [
        { type: 'TICK', deltaMs: 2_000 },
        { type: 'PAUSE' },
        { type: 'TICK', deltaMs: 30_000 },
      ])

      expect(paused.status).toBe('paused')
      expect(paused.elapsedMs).toBe(2_000)
      expect(paused.answers).toEqual([])

      const resumed = run(paused, [{ type: 'RESUME' }, { type: 'TICK', deltaMs: 1_000 }])
      expect(resumed.status).toBe('playing')
      expect(resumed.elapsedMs).toBe(3_000)
    })

    it('playing이 아니면 PAUSE를 무시한다', () => {
      const idle = createInitialState()
      expect(quizReducer(idle, { type: 'PAUSE' })).toBe(idle)
    })

    it('paused가 아니면 RESUME을 무시한다', () => {
      const playing = startedState([pool[0]])
      expect(quizReducer(playing, { type: 'RESUME' })).toBe(playing)
    })
  })

  it('RESET은 초기 상태로 되돌린다', () => {
    const played = run(startedState(pool.slice(0, 2)), [{ type: 'SUBMIT', selectedIndex: 0 }])
    expect(quizReducer(played, { type: 'RESET' })).toEqual(createInitialState())
  })

  it('상태를 제자리에서 변경하지 않는다', () => {
    const before = startedState(pool.slice(0, 2))
    const snapshot = JSON.stringify(before)
    quizReducer(before, { type: 'SUBMIT', selectedIndex: 0 })
    expect(JSON.stringify(before)).toBe(snapshot)
  })
})

describe('useQuiz', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const options = {
    pool,
    rng: () => 0.5,
    timeLimitSeconds: 10,
    tickIntervalMs: 100,
  }

  it('처음에는 idle이고 현재 문제가 없다', () => {
    const { result } = renderHook(() => useQuiz(options))
    expect(result.current.isIdle).toBe(true)
    expect(result.current.currentQuestion).toBeNull()
    expect(result.current.progress).toEqual({ answered: 0, total: 0 })
    expect(result.current.questionNumber).toBe(0)
  })

  it('start()로 요청한 개수만큼 중복 없이 출제한다', () => {
    const { result } = renderHook(() => useQuiz(options))

    act(() => {
      expect(result.current.start({ count: 3 })).toBe(true)
    })

    expect(result.current.isPlaying).toBe(true)
    expect(result.current.state.questions).toHaveLength(3)
    expect(new Set(result.current.state.questions.map((q) => q.id)).size).toBe(3)
    expect(result.current.currentQuestion).not.toBeNull()
    expect(result.current.questionNumber).toBe(1)
    expect(result.current.progress).toEqual({ answered: 0, total: 3 })
  })

  it('카테고리와 난이도 필터를 적용한다', () => {
    const { result } = renderHook(() => useQuiz(options))

    act(() => {
      result.current.start({ count: 5, categories: ['역사'], difficulties: ['easy'] })
    })

    const started = result.current.state.questions
    expect(started).toHaveLength(1)
    expect(started[0].id).toBe('h-1')
  })

  it('조건에 맞는 문제가 없으면 시작하지 않고 false를 돌려준다', () => {
    const { result } = renderHook(() => useQuiz(options))

    act(() => {
      expect(result.current.start({ count: 3, categories: ['문화'] })).toBe(false)
    })

    expect(result.current.isIdle).toBe(true)
    expect(result.current.state.questions).toEqual([])
  })

  it('보기를 섞어도 정답 위치가 유지된다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: true }))

    act(() => {
      result.current.start({ count: 5 })
    })

    for (const question of result.current.state.questions) {
      const source = pool.find((q) => q.id === question.id)!
      expect([...question.choices].sort()).toEqual([...source.choices].sort())
      expect(question.choices[question.answerIndex]).toBe(source.choices[source.answerIndex])
    }
  })

  it('시간이 흐르면 남은 시간이 줄어든다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 2 })
    })
    expect(result.current.remainingSeconds).toBe(10)

    act(() => {
      vi.advanceTimersByTime(3_000)
    })
    expect(result.current.remainingSeconds).toBe(7)
    expect(result.current.remainingMs).toBe(7_000)
  })

  it('시간이 초과되면 무응답 오답으로 채점하고 해설 단계에서 멈춘다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 2 })
    })
    const firstId = result.current.currentQuestion!.id

    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(result.current.isRevealed).toBe(true)
    expect(result.current.state.answers).toHaveLength(1)
    expect(result.current.state.answers[0]).toMatchObject({
      questionId: firstId,
      selectedIndex: null,
      isCorrect: false,
      points: 0,
    })
    expect(result.current.state.score).toBe(0)
    expect(result.current.currentQuestion!.id).toBe(firstId)

    act(() => {
      result.current.next()
    })
    expect(result.current.currentQuestion!.id).not.toBe(firstId)
    expect(result.current.remainingSeconds).toBe(10)
  })

  it('정답 제출 후 다음 문제로 넘기면 타이머가 다시 돈다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 2 })
    })
    act(() => {
      vi.advanceTimersByTime(2_000)
    })
    act(() => {
      result.current.submit(result.current.currentQuestion!.answerIndex)
    })

    // 채점 후에는 카운트다운이 멈춘다.
    const frozen = result.current.remainingSeconds
    act(() => {
      vi.advanceTimersByTime(5_000)
    })
    expect(result.current.remainingSeconds).toBe(frozen)

    act(() => {
      result.current.next()
    })
    expect(result.current.remainingSeconds).toBe(10)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(result.current.remainingSeconds).toBe(9)
  })

  it('끝까지 풀면 finished가 되고 점수가 쌓인다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 3 })
    })

    while (result.current.currentQuestion) {
      const answerIndex = result.current.currentQuestion.answerIndex as AnswerIndex
      act(() => {
        result.current.submit(answerIndex)
      })
      act(() => {
        result.current.next()
      })
    }

    expect(result.current.isFinished).toBe(true)
    expect(result.current.state.answers).toHaveLength(3)
    expect(result.current.state.answers.every((a) => a.isCorrect)).toBe(true)
    expect(result.current.state.score).toBeGreaterThan(0)
    expect(result.current.progress).toEqual({ answered: 3, total: 3 })
    expect(result.current.state.finishedAt).not.toBeNull()
  })

  it('마지막 문제에서 isLastQuestion이 true다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 2 })
    })
    expect(result.current.isLastQuestion).toBe(false)

    act(() => {
      result.current.submit(0)
    })
    act(() => {
      result.current.next()
    })
    expect(result.current.isLastQuestion).toBe(true)
    expect(result.current.questionNumber).toBe(2)
  })

  it('종료된 뒤에는 타이머가 더 이상 돌지 않는다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 1 })
    })
    act(() => {
      result.current.submit(result.current.currentQuestion!.answerIndex)
    })
    act(() => {
      result.current.next()
    })
    expect(result.current.isFinished).toBe(true)

    const scoreAfterFinish = result.current.state.score
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(result.current.state.answers).toHaveLength(1)
    expect(result.current.state.score).toBe(scoreAfterFinish)
  })

  it('pause()로 카운트다운을 멈추고 resume()으로 이어 간다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 2 })
    })
    act(() => {
      vi.advanceTimersByTime(2_000)
    })
    expect(result.current.remainingSeconds).toBe(8)

    act(() => {
      result.current.pause()
    })
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    expect(result.current.isPaused).toBe(true)
    expect(result.current.remainingSeconds).toBe(8)
    expect(result.current.state.answers).toEqual([])

    act(() => {
      result.current.resume()
    })
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(result.current.isPlaying).toBe(true)
    expect(result.current.remainingSeconds).toBe(7)
  })

  it('reset()으로 idle로 되돌린다', () => {
    const { result } = renderHook(() => useQuiz({ ...options, shuffleChoices: false }))

    act(() => {
      result.current.start({ count: 2 })
    })
    act(() => {
      result.current.submit(0)
    })
    act(() => {
      result.current.reset()
    })

    expect(result.current.isIdle).toBe(true)
    expect(result.current.state).toEqual(createInitialState())
  })

  it('제한 시간이 0이면 카운트다운 없이 계속 진행한다', () => {
    const { result } = renderHook(() =>
      useQuiz({ ...options, shuffleChoices: false, timeLimitSeconds: 0 }),
    )

    act(() => {
      result.current.start({ count: 2 })
    })
    act(() => {
      vi.advanceTimersByTime(120_000)
    })

    expect(result.current.isPlaying).toBe(true)
    expect(result.current.state.answers).toEqual([])
    expect(result.current.remainingSeconds).toBe(Number.POSITIVE_INFINITY)
  })
})
