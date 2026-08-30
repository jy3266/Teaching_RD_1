interface TimerBarProps {
  remainingMs: number
  timeLimitMs: number
  /** 채점이 끝나 카운트다운이 멈춘 상태 */
  frozen: boolean
}

export function TimerBar({ remainingMs, timeLimitMs, frozen }: TimerBarProps) {
  if (timeLimitMs <= 0) return null

  const ratio = Math.min(1, Math.max(0, remainingMs / timeLimitMs))
  const seconds = Math.ceil(remainingMs / 1000)

  const barColor = frozen
    ? 'bg-slate-500'
    : ratio > 0.5
      ? 'bg-emerald-400'
      : ratio > 0.25
        ? 'bg-amber-400'
        : 'bg-rose-500'

  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800"
        role="progressbar"
        aria-label="남은 시간"
        aria-valuemin={0}
        aria-valuemax={Math.ceil(timeLimitMs / 1000)}
        aria-valuenow={seconds}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${barColor}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <span
        className={`w-10 shrink-0 text-right font-mono text-sm tabular-nums ${
          !frozen && ratio <= 0.25 ? 'text-rose-400' : 'text-slate-400'
        }`}
      >
        {seconds}초
      </span>
    </div>
  )
}
