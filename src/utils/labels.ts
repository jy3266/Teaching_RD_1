import type { Difficulty } from '../types/quiz'

/** 난이도의 한글 표기 */
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: '쉬움',
  medium: '보통',
  hard: '어려움',
}

/** 보기 번호를 나타내는 키캡 문자 (키보드 1~4 와 대응) */
export const CHOICE_KEYS = ['1', '2', '3', '4'] as const
