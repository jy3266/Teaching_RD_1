import { useCallback, useMemo, useState } from 'react'

import type { StartOptions } from '../hooks/useQuiz'
import { useWindowKeydown } from '../hooks/useWindowKeydown'
import {
  CATEGORIES,
  DIFFICULTIES,
  type Category,
  type Difficulty,
  type Question,
} from '../types/quiz'
import { DIFFICULTY_LABEL } from '../utils/labels'
import { filterQuestions } from '../utils/questions'

const COUNT_OPTIONS = [5, 10, 15, 20]

interface StartScreenProps {
  pool: readonly Question[]
  onStart: (options: StartOptions) => void
}

/** 선택돼 있으면 빼고, 아니면 더한다. */
function toggle<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value]
}

function chipClass(selected: boolean): string {
  return [
    'rounded-full border px-4 py-2 text-sm font-medium transition',
    'focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none',
    selected
      ? 'border-indigo-400 bg-indigo-500/20 text-indigo-100'
      : 'border-slate-700 bg-slate-800/60 text-slate-200 hover:border-slate-500 hover:text-slate-50',
  ].join(' ')
}

export function StartScreen({ pool, onStart }: StartScreenProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [difficulties, setDifficulties] = useState<Difficulty[]>([])
  const [count, setCount] = useState(10)

  const available = useMemo(
    () => filterQuestions(pool, { categories, difficulties }).length,
    [pool, categories, difficulties],
  )

  // 조건에 맞는 문제가 부족하면 있는 만큼만 출제한다.
  const effectiveCount = Math.min(count, available)
  const canStart = available > 0

  const handleStart = useCallback(() => {
    if (!canStart) return
    onStart({ count: effectiveCount, categories, difficulties })
  }, [canStart, onStart, effectiveCount, categories, difficulties])

  useWindowKeydown(
    useCallback(
      (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          handleStart()
        }
      },
      [handleStart],
    ),
  )

  return (
    <main className="animate-screen-in mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center gap-8 px-5 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">상식 퀴즈</h1>
        <p className="mt-2 text-sm text-slate-300">
          역사 · 과학 · 지리 · 문화 4지선다 퀴즈. 빨리 맞힐수록 점수가 높습니다.
        </p>
      </header>

      <section className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-slate-200">카테고리</legend>
          <p className="text-xs text-slate-400">선택하지 않으면 전체에서 출제됩니다.</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={categories.includes(category)}
                className={chipClass(categories.includes(category))}
                onClick={() => setCategories((prev) => toggle(prev, category))}
              >
                {category}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-slate-200">난이도</legend>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                aria-pressed={difficulties.includes(difficulty)}
                className={chipClass(difficulties.includes(difficulty))}
                onClick={() => setDifficulties((prev) => toggle(prev, difficulty))}
              >
                {DIFFICULTY_LABEL[difficulty]}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-slate-200">문제 수</legend>
          <div className="flex flex-wrap gap-2">
            {COUNT_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={count === option}
                disabled={option > available}
                className={`${chipClass(count === option)} disabled:cursor-not-allowed disabled:opacity-35`}
                onClick={() => setCount(option)}
              >
                {option}문제
              </button>
            ))}
          </div>
        </fieldset>

        <p className="text-sm text-slate-300" role="status">
          {canStart ? (
            <>
              조건에 맞는 문제 <strong className="text-slate-100">{available}개</strong> 중{' '}
              <strong className="text-slate-100">{effectiveCount}문제</strong>를 출제합니다.
            </>
          ) : (
            <span className="text-amber-200">조건에 맞는 문제가 없습니다. 필터를 바꿔 보세요.</span>
          )}
        </p>
      </section>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={!canStart}
          onClick={handleStart}
          className="w-full rounded-xl bg-indigo-500 px-6 py-4 text-base font-semibold text-white transition hover:bg-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
        >
          시작하기
        </button>
        <p className="text-center text-xs text-slate-400">
          키보드: <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Enter</kbd>{' '}
          시작 · <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">1</kbd>~
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">4</kbd> 보기 선택
        </p>
      </div>
    </main>
  )
}
