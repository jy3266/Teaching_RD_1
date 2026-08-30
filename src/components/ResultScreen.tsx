import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useWindowKeydown } from '../hooks/useWindowKeydown'
import type { AnswerRecord, Question } from '../types/quiz'
import { CHOICE_KEYS, DIFFICULTY_LABEL } from '../utils/labels'
import { accuracy, maxScoreFor } from '../utils/scoring'
import type { ScoreHistory } from '../utils/storage'
import { CheckIcon, ClockIcon, CrossIcon, TrophyIcon } from './icons'

interface ResultScreenProps {
  questions: readonly Question[]
  answers: readonly AnswerRecord[]
  score: number
  timeLimitMs: number
  history: ScoreHistory
  /** 이번 판이 역대 최고 점수를 새로 세웠는지 */
  isNewBest: boolean
  /** 같은 조건으로 새 문제를 받아 다시 시작 */
  onRetry: () => void
  /** 시작 화면으로 돌아가 조건을 다시 고름 */
  onBackToStart: () => void
  onClearHistory: () => void
}

function gradeMessage(ratio: number): string {
  if (ratio === 1) return '만점입니다. 완벽해요!'
  if (ratio >= 0.8) return '훌륭합니다!'
  if (ratio >= 0.6) return '잘하셨어요.'
  if (ratio >= 0.4) return '조금만 더 힘내세요.'
  return '다시 도전해 보세요.'
}

function formatPlayedAt(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function ResultScreen({
  questions,
  answers,
  score,
  timeLimitMs,
  history,
  isNewBest,
  onRetry,
  onBackToStart,
  onClearHistory,
}: ResultScreenProps) {
  const correctCount = answers.filter((answer) => answer.isCorrect).length
  const accuracyRatio = accuracy(answers)

  const headingRef = useRef<HTMLHeadingElement>(null)

  // 결과 화면에 들어오면 제목으로 포커스를 옮겨 스크린 리더가 결과부터 읽게 한다.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const maxScore = useMemo(() => maxScoreFor(questions, timeLimitMs), [questions, timeLimitMs])

  // 문제와 응답을 짝지어 틀린 것만 추린다.
  const wrongItems = useMemo(
    () =>
      answers
        .map((answer, index) => ({ answer, question: questions[index] }))
        .filter((item) => item.question && !item.answer.isCorrect),
    [answers, questions],
  )

  useWindowKeydown(
    useCallback(
      (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onRetry()
        }
      },
      [onRetry],
    ),
  )

  return (
    <main className="animate-screen-in mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-5 px-5 py-8 sm:py-12">
      <header className="text-center">
        <p className="text-sm font-medium text-indigo-300">결과</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-1 rounded text-3xl font-bold text-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none sm:text-4xl"
        >
          {gradeMessage(accuracyRatio)}
        </h1>
      </header>

      <section
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center"
        aria-label="이번 판 성적"
      >
        <p className="text-sm text-slate-300">최종 점수</p>
        <p className="mt-1 font-mono text-5xl font-bold text-slate-50 tabular-nums">{score}</p>
        <p className="mt-1 text-sm text-slate-400">/ {maxScore}점 만점</p>

        {isNewBest && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-sm font-semibold text-amber-200">
            <TrophyIcon />
            신기록입니다
          </p>
        )}

        <dl className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-800/60 p-4">
            <dt className="text-xs text-slate-300">정답률</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-emerald-300 tabular-nums">
              {Math.round(accuracyRatio * 100)}%
            </dd>
          </div>
          <div className="rounded-xl bg-slate-800/60 p-4">
            <dt className="text-xs text-slate-300">맞힌 문제</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {correctCount} / {answers.length}
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
        aria-label="기록"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
            <TrophyIcon className="h-4 w-4 text-amber-300" />
            최고 점수
          </h2>
          <p
            className="font-mono text-xl font-bold text-amber-200 tabular-nums"
            aria-label={`최고 점수 ${history.bestScore}점`}
          >
            {history.bestScore}점
          </p>
        </div>

        <h3 className="mt-1 text-xs font-semibold text-slate-300">최근 기록</h3>
        {history.records.length === 0 ? (
          <p className="text-sm text-slate-400">아직 저장된 기록이 없습니다.</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {history.records.map((record) => (
              <li
                key={record.playedAt}
                className="flex items-baseline justify-between gap-3 border-b border-slate-800 pb-1.5 text-sm last:border-0 last:pb-0"
              >
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {formatPlayedAt(record.playedAt)}
                </span>
                <span className="text-slate-300">
                  <span className="font-mono font-semibold text-slate-100 tabular-nums">
                    {record.score}점
                  </span>{' '}
                  <span className="text-xs text-slate-400">
                    ({record.correctCount}/{record.totalCount})
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}

        {history.records.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="self-start rounded-lg px-2 py-1 text-xs text-slate-400 underline underline-offset-2 transition hover:text-slate-200 focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none"
          >
            기록 지우기
          </button>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-100">
          틀린 문제 다시 보기
          <span className="ml-2 font-normal text-slate-400">{wrongItems.length}개</span>
        </h2>

        {wrongItems.length === 0 ? (
          <p className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm text-emerald-200">
            <CheckIcon className="h-5 w-5 shrink-0" />
            틀린 문제가 없습니다. 전부 맞히셨어요!
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {wrongItems.map(({ answer, question }) => (
              <li
                key={question.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200">
                    {question.category}
                  </span>
                  <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                    {DIFFICULTY_LABEL[question.difficulty]}
                  </span>
                </div>

                <p className="text-[15px] leading-snug font-semibold text-slate-100">
                  {question.question}
                </p>

                <dl className="mt-3 flex flex-col gap-1.5 text-sm">
                  <div className="flex gap-2">
                    <dt className="w-16 shrink-0 text-slate-400">내 답</dt>
                    <dd className="flex items-center gap-1.5 text-rose-200">
                      {answer.selectedIndex === null ? (
                        <span className="flex items-center gap-1.5 text-amber-200">
                          <ClockIcon />
                          시간 초과 (무응답)
                        </span>
                      ) : (
                        <>
                          <CrossIcon className="h-4 w-4 shrink-0" />
                          <span className="font-mono text-xs text-slate-400">
                            {CHOICE_KEYS[answer.selectedIndex]}.
                          </span>
                          {question.choices[answer.selectedIndex]}
                        </>
                      )}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-16 shrink-0 text-slate-400">정답</dt>
                    <dd className="flex items-center gap-1.5 text-emerald-200">
                      <CheckIcon className="h-4 w-4 shrink-0" />
                      <span className="font-mono text-xs text-slate-400">
                        {CHOICE_KEYS[question.answerIndex]}.
                      </span>
                      {question.choices[question.answerIndex]}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 border-t border-slate-800 pt-3 text-sm leading-relaxed text-slate-300">
                  {question.explanation}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-auto flex flex-col gap-3 pt-2">
        <button
          type="button"
          onClick={onRetry}
          className="w-full rounded-xl bg-indigo-500 px-6 py-4 text-base font-semibold text-white transition hover:bg-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
        >
          같은 설정으로 다시 하기
        </button>
        <button
          type="button"
          onClick={onBackToStart}
          className="w-full rounded-xl border border-slate-700 px-6 py-3.5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:text-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none"
        >
          설정 바꾸기
        </button>
        <p className="text-center text-xs text-slate-400">
          키보드: <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Enter</kbd>{' '}
          다시 하기
        </p>
      </div>
    </main>
  )
}
