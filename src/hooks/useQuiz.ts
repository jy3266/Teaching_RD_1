import { useCallback, useEffect, useReducer } from 'react'

import type {
  AnswerIndex,
  AnswerRecord,
  Category,
  Difficulty,
  GameState,
  Question,
} from '../types/quiz'
import { questions as defaultPool, selectQuestions } from '../utils/questions'
import { scoreAnswer } from '../utils/scoring'
import { shuffleChoices, type Rng } from '../utils/shuffle'

export const DEFAULT_QUESTION_COUNT = 10
export const DEFAULT_TIME_LIMIT_SECONDS = 20
export const DEFAULT_TICK_INTERVAL_MS = 100

export type QuizAction =
  | { type: 'START'; questions: Question[]; timeLimitMs: number; startedAt: number }
  | { type: 'SUBMIT'; selectedIndex: AnswerIndex }
  | { type: 'TICK'; deltaMs: number }
  | { type: 'NEXT'; at: number }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'RESET' }

export function createInitialState(): GameState {
  return {
    status: 'idle',
    questions: [],
    currentIndex: 0,
    answers: [],
    score: 0,
    timeLimitMs: 0,
    elapsedMs: 0,
    lastAnswer: null,
    startedAt: null,
    finishedAt: null,
  }
}

/**
 * 현재 문제의 정답이 공개된 상태인지 여부.
 * 채점(SUBMIT 또는 시간 초과)이 끝나고 NEXT 를 기다리는 동안 true 다.
 */
export function isRevealed(state: GameState): boolean {
  return state.lastAnswer !== null
}

/** 현재 문제에 남은 시간(ms). 제한 시간이 없으면 Infinity */
export function getRemainingMs(state: GameState): number {
  if (state.timeLimitMs <= 0) return Number.POSITIVE_INFINITY
  return Math.max(0, state.timeLimitMs - state.elapsedMs)
}

/** 현재 문제. 아직 시작 전이거나 모두 풀었으면 null */
export function getCurrentQuestion(state: GameState): Question | null {
  return state.questions[state.currentIndex] ?? null
}

/**
 * 현재 문제를 채점해 기록에 남긴다. 문제를 넘기지는 않으므로
 * 화면에서 정답/해설을 보여 준 뒤 NEXT 로 진행한다.
 * selectedIndex 가 null 이면 시간 초과로 보고 오답 처리한다.
 */
function applyAnswer(state: GameState, selectedIndex: AnswerIndex | null): GameState {
  const question = getCurrentQuestion(state)
  if (!question) return state

  const isCorrect = selectedIndex !== null && selectedIndex === question.answerIndex
  const timeSpentMs =
    state.timeLimitMs > 0 ? Math.min(state.elapsedMs, state.timeLimitMs) : state.elapsedMs
  const points = scoreAnswer({
    difficulty: question.difficulty,
    isCorrect,
    timeSpentMs,
    timeLimitMs: state.timeLimitMs,
  })

  const record: AnswerRecord = {
    questionId: question.id,
    selectedIndex,
    isCorrect,
    timeSpentMs,
    points,
  }

  return {
    ...state,
    answers: [...state.answers, record],
    score: state.score + points,
    lastAnswer: record,
  }
}

export function quizReducer(state: GameState, action: QuizAction): GameState {
  switch (action.type) {
    case 'START': {
      // 출제할 문제가 없으면 시작하지 않는다.
      if (action.questions.length === 0) return state
      return {
        ...createInitialState(),
        status: 'playing',
        questions: action.questions,
        timeLimitMs: Math.max(0, action.timeLimitMs),
        startedAt: action.startedAt,
      }
    }

    case 'SUBMIT': {
      // 이미 채점된 문제는 다시 채점하지 않는다.
      if (state.status !== 'playing' || isRevealed(state)) return state
      return applyAnswer(state, action.selectedIndex)
    }

    case 'TICK': {
      if (state.status !== 'playing' || isRevealed(state)) return state
      const elapsedMs = state.elapsedMs + Math.max(0, action.deltaMs)
      if (state.timeLimitMs > 0 && elapsedMs >= state.timeLimitMs) {
        return applyAnswer({ ...state, elapsedMs: state.timeLimitMs }, null)
      }
      return { ...state, elapsedMs }
    }

    case 'NEXT': {
      // 채점 전에는 넘어갈 수 없다.
      if (state.status !== 'playing' || !isRevealed(state)) return state
      const nextIndex = state.currentIndex + 1
      const isFinished = nextIndex >= state.questions.length
      return {
        ...state,
        status: isFinished ? 'finished' : 'playing',
        currentIndex: nextIndex,
        elapsedMs: 0,
        lastAnswer: null,
        finishedAt: isFinished ? action.at : null,
      }
    }

    case 'PAUSE':
      return state.status === 'playing' ? { ...state, status: 'paused' } : state

    case 'RESUME':
      return state.status === 'paused' ? { ...state, status: 'playing' } : state

    case 'RESET':
      return createInitialState()

    default:
      return state
  }
}

export interface UseQuizOptions {
  /** 출제 대상 문제 풀. 기본값은 questions.json 전체 */
  pool?: readonly Question[]
  count?: number
  timeLimitSeconds?: number
  categories?: readonly Category[]
  difficulties?: readonly Difficulty[]
  /** 보기 순서를 섞을지 여부. 기본값 true */
  shuffleChoices?: boolean
  rng?: Rng
  tickIntervalMs?: number
}

/** start() 호출 시 훅 옵션을 덮어쓸 값들 */
export interface StartOptions {
  count?: number
  timeLimitSeconds?: number
  categories?: readonly Category[]
  difficulties?: readonly Difficulty[]
}

export interface UseQuizResult {
  state: GameState
  currentQuestion: Question | null
  /** 채점이 끝나 정답과 해설을 보여 줄 차례인지 */
  isRevealed: boolean
  /** 남은 시간(초, 올림). 제한 시간이 없으면 Infinity */
  remainingSeconds: number
  remainingMs: number
  /** 화면에 표시할 문제 번호 (1부터) */
  questionNumber: number
  progress: { answered: number; total: number }
  isLastQuestion: boolean
  isIdle: boolean
  isPlaying: boolean
  isPaused: boolean
  isFinished: boolean
  /** 조건에 맞는 문제가 없으면 시작하지 않고 false 를 돌려준다 */
  start: (options?: StartOptions) => boolean
  submit: (selectedIndex: AnswerIndex) => void
  next: () => void
  pause: () => void
  resume: () => void
  reset: () => void
}

/**
 * 퀴즈 진행 상태를 관리한다. 상태 전이는 전부 순수 함수인 quizReducer 에 있고
 * 이 훅은 타이머와 문제 선정만 얹는다.
 */
export function useQuiz(options: UseQuizOptions = {}): UseQuizResult {
  const {
    pool = defaultPool,
    count = DEFAULT_QUESTION_COUNT,
    timeLimitSeconds = DEFAULT_TIME_LIMIT_SECONDS,
    categories,
    difficulties,
    shuffleChoices: shouldShuffleChoices = true,
    rng,
    tickIntervalMs = DEFAULT_TICK_INTERVAL_MS,
  } = options

  const [state, dispatch] = useReducer(quizReducer, undefined, createInitialState)

  const start = useCallback(
    (overrides: StartOptions = {}): boolean => {
      const selected = selectQuestions(
        pool,
        {
          count: overrides.count ?? count,
          categories: overrides.categories ?? categories,
          difficulties: overrides.difficulties ?? difficulties,
        },
        rng,
      )
      if (selected.length === 0) return false

      const prepared = shouldShuffleChoices
        ? selected.map((question) => shuffleChoices(question, rng))
        : selected
      const seconds = overrides.timeLimitSeconds ?? timeLimitSeconds

      dispatch({
        type: 'START',
        questions: prepared,
        timeLimitMs: Math.max(0, seconds) * 1000,
        startedAt: Date.now(),
      })
      return true
    },
    [pool, count, categories, difficulties, shouldShuffleChoices, rng, timeLimitSeconds],
  )

  const submit = useCallback((selectedIndex: AnswerIndex) => {
    dispatch({ type: 'SUBMIT', selectedIndex })
  }, [])

  const next = useCallback(() => dispatch({ type: 'NEXT', at: Date.now() }), [])
  const pause = useCallback(() => dispatch({ type: 'PAUSE' }), [])
  const resume = useCallback(() => dispatch({ type: 'RESUME' }), [])
  const reset = useCallback(() => dispatch({ type: 'RESET' }), [])

  const revealed = isRevealed(state)
  const hasTimeLimit = state.timeLimitMs > 0
  const isPlaying = state.status === 'playing'
  const shouldTick = isPlaying && hasTimeLimit && !revealed

  useEffect(() => {
    if (!shouldTick) return

    // setInterval 은 지연이 누적되므로 실제 경과 시간을 재서 넘긴다.
    let previous = Date.now()
    const id = setInterval(() => {
      const now = Date.now()
      const deltaMs = now - previous
      previous = now
      dispatch({ type: 'TICK', deltaMs })
    }, tickIntervalMs)

    return () => clearInterval(id)
  }, [shouldTick, tickIntervalMs])

  const remainingMs = getRemainingMs(state)
  const total = state.questions.length

  return {
    state,
    currentQuestion: getCurrentQuestion(state),
    isRevealed: revealed,
    remainingMs,
    remainingSeconds: Number.isFinite(remainingMs) ? Math.ceil(remainingMs / 1000) : remainingMs,
    questionNumber: total === 0 ? 0 : Math.min(state.currentIndex + 1, total),
    progress: { answered: state.answers.length, total },
    isLastQuestion: total > 0 && state.currentIndex === total - 1,
    isIdle: state.status === 'idle',
    isPlaying,
    isPaused: state.status === 'paused',
    isFinished: state.status === 'finished',
    start,
    submit,
    next,
    pause,
    resume,
    reset,
  }
}
