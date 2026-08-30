/** 문제 카테고리 */
export const CATEGORIES = ['역사', '과학', '지리', '문화'] as const

export type Category = (typeof CATEGORIES)[number]

/** 문제 난이도 */
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const

export type Difficulty = (typeof DIFFICULTIES)[number]

/** 4지선다 보기 */
export type Choices = readonly [string, string, string, string]

/** 정답으로 지정할 수 있는 보기 인덱스 */
export type AnswerIndex = 0 | 1 | 2 | 3

/** 퀴즈 한 문제 */
export interface Question {
  id: string
  category: Category
  difficulty: Difficulty
  question: string
  choices: Choices
  answerIndex: AnswerIndex
  explanation: string
}

/** 게임 진행 단계 */
export type GameStatus = 'idle' | 'playing' | 'paused' | 'finished'

/** 한 문제에 대한 응답 기록 */
export interface AnswerRecord {
  questionId: string
  /** 사용자가 고른 보기. 시간 초과 등으로 응답하지 않으면 null */
  selectedIndex: AnswerIndex | null
  isCorrect: boolean
  timeSpentMs: number
  /** 이 문제에서 획득한 점수 */
  points: number
}

/** 게임 전체 상태 */
export interface GameState {
  status: GameStatus
  /** 이번 판에 출제되는 문제 목록 */
  questions: Question[]
  /**
   * questions 배열에서 현재 문제의 위치.
   * 마지막 문제를 풀고 나면 questions.length 와 같아진다.
   */
  currentIndex: number
  answers: AnswerRecord[]
  score: number
  /** 문제당 제한 시간(ms). 0이면 제한 없음 */
  timeLimitMs: number
  /** 현재 문제에 소요된 시간(ms). 일시정지 중에는 증가하지 않는다 */
  elapsedMs: number
  /** 가장 최근에 채점된 응답. 정답/해설 피드백 표시에 쓴다 */
  lastAnswer: AnswerRecord | null
  /** epoch milliseconds. 시작 전에는 null */
  startedAt: number | null
  /** epoch milliseconds. 종료 전에는 null */
  finishedAt: number | null
}
