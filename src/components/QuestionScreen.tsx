import { useCallback, useEffect, useRef } from 'react'

import { useWindowKeydown } from '../hooks/useWindowKeydown'
import type { AnswerIndex, AnswerRecord, Question } from '../types/quiz'
import { CHOICE_KEYS, DIFFICULTY_LABEL } from '../utils/labels'
import { CheckIcon, ClockIcon, CrossIcon } from './icons'
import { TimerBar } from './TimerBar'

interface QuestionScreenProps {
  question: Question
  questionNumber: number
  totalQuestions: number
  score: number
  remainingMs: number
  timeLimitMs: number
  /** 채점 결과. 아직 답하지 않았으면 null */
  lastAnswer: AnswerRecord | null
  isLastQuestion: boolean
  onSelect: (index: AnswerIndex) => void
  onNext: () => void
}

type ChoiceState = 'pending' | 'correct' | 'wrong' | 'muted'

function choiceStateOf(
  index: AnswerIndex,
  question: Question,
  lastAnswer: AnswerRecord | null,
): ChoiceState {
  if (!lastAnswer) return 'pending'
  if (index === question.answerIndex) return 'correct'
  if (index === lastAnswer.selectedIndex) return 'wrong'
  return 'muted'
}

const CHOICE_CLASS: Record<ChoiceState, string> = {
  pending:
    'border-slate-700 bg-slate-800/70 text-slate-100 hover:border-indigo-400 hover:bg-slate-800 active:scale-[0.99]',
  correct: 'border-emerald-400 bg-emerald-500/15 text-emerald-50 animate-pop',
  wrong: 'border-rose-400 bg-rose-500/15 text-rose-50 animate-shake',
  muted: 'border-slate-800 bg-slate-900/50 text-slate-400',
}

const BADGE_CLASS: Record<ChoiceState, string> = {
  pending: 'bg-slate-700 text-slate-100',
  correct: 'bg-emerald-400 text-emerald-950',
  wrong: 'bg-rose-400 text-rose-950',
  muted: 'bg-slate-800 text-slate-400',
}

export function QuestionScreen({
  question,
  questionNumber,
  totalQuestions,
  score,
  remainingMs,
  timeLimitMs,
  lastAnswer,
  isLastQuestion,
  onSelect,
  onNext,
}: QuestionScreenProps) {
  const revealed = lastAnswer !== null
  const timedOut = revealed && lastAnswer.selectedIndex === null
  const nextLabel = isLastQuestion ? '결과 보기' : '다음 문제'

  const headingRef = useRef<HTMLHeadingElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)

  // 새 문제로 넘어오면 문제 본문으로 포커스를 옮겨 스크린 리더가 읽게 한다.
  useEffect(() => {
    headingRef.current?.focus()
  }, [question.id])

  // 채점이 끝나면 바로 진행할 수 있도록 다음 버튼으로 포커스를 옮긴다.
  useEffect(() => {
    if (revealed) nextButtonRef.current?.focus()
  }, [revealed])

  useWindowKeydown(
    useCallback(
      (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
          if (revealed) {
            event.preventDefault()
            onNext()
          }
          return
        }

        const index = CHOICE_KEYS.indexOf(event.key as (typeof CHOICE_KEYS)[number])
        if (index >= 0 && !revealed) {
          event.preventDefault()
          onSelect(index as AnswerIndex)
        }
      },
      [revealed, onNext, onSelect],
    ),
  )

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-5 px-5 py-6 sm:py-10">
      <h1 className="sr-only">상식 퀴즈 진행 중</h1>

      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <span
            className="font-mono text-slate-300 tabular-nums"
            aria-label={`${totalQuestions}문제 중 ${questionNumber}번째`}
          >
            <strong className="text-slate-50">{questionNumber}</strong> / {totalQuestions}
          </span>
          <span
            className="font-mono text-indigo-300 tabular-nums"
            aria-label={`현재 점수 ${score}점`}
          >
            {score}점
          </span>
        </div>
        <TimerBar remainingMs={remainingMs} timeLimitMs={timeLimitMs} frozen={revealed} />
      </header>

      <section
        key={question.id}
        className="animate-screen-in rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200">
            {question.category}
          </span>
          <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
            {DIFFICULTY_LABEL[question.difficulty]}
          </span>
        </div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="rounded text-lg leading-snug font-semibold text-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none sm:text-xl"
        >
          {question.question}
        </h2>
      </section>

      <ul className="flex flex-col gap-2.5">
        {question.choices.map((choice, index) => {
          const state = choiceStateOf(index as AnswerIndex, question, lastAnswer)
          return (
            <li key={`${question.id}-${index}`}>
              <button
                type="button"
                disabled={revealed}
                onClick={() => onSelect(index as AnswerIndex)}
                aria-label={`${index + 1}번 보기, ${choice}`}
                className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] leading-relaxed transition focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none disabled:cursor-default ${CHOICE_CLASS[state]}`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${BADGE_CLASS[state]}`}
                  aria-hidden
                >
                  {CHOICE_KEYS[index]}
                </span>
                <span className="flex-1">{choice}</span>

                {state === 'correct' && (
                  <span className="mt-0.5 flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-200">
                    <CheckIcon />
                    정답
                  </span>
                )}
                {state === 'wrong' && (
                  <span className="mt-0.5 flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-200">
                    <CrossIcon />내 선택
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {revealed && (
        <section
          className="animate-reveal-in flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-3">
            <p
              className={`flex items-center gap-1.5 text-base font-bold ${
                lastAnswer.isCorrect ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {lastAnswer.isCorrect ? (
                <CheckIcon className="h-5 w-5" />
              ) : timedOut ? (
                <ClockIcon className="h-5 w-5" />
              ) : (
                <CrossIcon className="h-5 w-5" />
              )}
              {lastAnswer.isCorrect ? '정답입니다' : timedOut ? '시간 초과' : '오답입니다'}
            </p>
            {lastAnswer.points > 0 && (
              <p className="font-mono text-sm text-emerald-300 tabular-nums">
                +{lastAnswer.points}점
              </p>
            )}
          </div>
          <p className="text-sm leading-relaxed text-slate-300">{question.explanation}</p>
        </section>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-2">
        <button
          ref={nextButtonRef}
          type="button"
          disabled={!revealed}
          onClick={onNext}
          className="w-full rounded-xl bg-indigo-500 px-6 py-4 text-base font-semibold text-white transition hover:bg-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
        >
          {nextLabel}
        </button>
        <p className="text-center text-xs text-slate-400">
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">1</kbd>~
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">4</kbd> 보기 선택 ·{' '}
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Enter</kbd> {nextLabel}
        </p>
      </div>
    </main>
  )
}
