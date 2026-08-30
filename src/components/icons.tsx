interface IconProps {
  className?: string
}

/**
 * 정답 표시. 색상만으로 구분하지 않도록 보기 옆에 함께 놓는다.
 * 옆에 글자 라벨이 붙으므로 아이콘 자체는 스크린 리더에서 숨긴다.
 */
export function CheckIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden focusable="false">
      <path
        d="m4.5 10.5 3.5 3.5 7.5-8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 오답 표시 */
export function CrossIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden focusable="false">
      <path
        d="M5.5 5.5l9 9m0-9-9 9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** 시간 초과 표시 */
export function ClockIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden focusable="false">
      <circle cx="10" cy="10" r="7.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M10 5.8V10l2.8 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

/** 최고 점수 표시 */
export function TrophyIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden focusable="false">
      <path
        d="M6 3h8v4a4 4 0 0 1-8 0V3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M6 4H4v1.5A2.5 2.5 0 0 0 6.5 8M14 4h2v1.5A2.5 2.5 0 0 1 13.5 8M10 11v3m-2.5 3h5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
