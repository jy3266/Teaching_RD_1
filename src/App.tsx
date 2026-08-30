import { useCallback, useEffect, useRef, useState } from 'react'

import { QuestionScreen } from './components/QuestionScreen'
import { ResultScreen } from './components/ResultScreen'
import { StartScreen } from './components/StartScreen'
import { useQuiz, type StartOptions } from './hooks/useQuiz'
import { useScoreHistory } from './hooks/useScoreHistory'
import { questions } from './utils/questions'
import { maxScoreFor } from './utils/scoring'

function App() {
  const quiz = useQuiz()
  const { start, reset } = quiz
  const { history, add: addGameRecord, clear: clearGameHistory } = useScoreHistory()

  // 결과 화면에서 "같은 설정으로 다시 하기"를 하려고 마지막 시작 조건을 기억해 둔다.
  const [lastOptions, setLastOptions] = useState<StartOptions>({})
  const [isNewBest, setIsNewBest] = useState(false)

  // 같은 판을 두 번 기록하지 않도록 이미 저장한 종료 시각을 들고 있는다.
  const recordedFinishRef = useRef<number | null>(null)

  const { status, finishedAt, startedAt, score, answers, timeLimitMs } = quiz.state
  const playedQuestions = quiz.state.questions

  useEffect(() => {
    if (status !== 'finished' || finishedAt === null) return
    if (recordedFinishRef.current === finishedAt) return
    recordedFinishRef.current = finishedAt

    setIsNewBest(score > history.bestScore)
    addGameRecord({
      playedAt: finishedAt,
      score,
      maxScore: maxScoreFor(playedQuestions, timeLimitMs),
      correctCount: answers.filter((answer) => answer.isCorrect).length,
      totalCount: answers.length,
      durationMs: startedAt === null ? 0 : Math.max(0, finishedAt - startedAt),
    })
  }, [
    status,
    finishedAt,
    startedAt,
    score,
    answers,
    timeLimitMs,
    playedQuestions,
    history.bestScore,
    addGameRecord,
  ])

  const handleStart = useCallback(
    (options: StartOptions) => {
      if (start(options)) setLastOptions(options)
    },
    [start],
  )

  const handleRetry = useCallback(() => {
    start(lastOptions)
  }, [start, lastOptions])

  if (quiz.isFinished) {
    return (
      <ResultScreen
        questions={playedQuestions}
        answers={answers}
        score={score}
        timeLimitMs={timeLimitMs}
        history={history}
        isNewBest={isNewBest}
        onRetry={handleRetry}
        onBackToStart={reset}
        onClearHistory={clearGameHistory}
      />
    )
  }

  if (quiz.currentQuestion) {
    return (
      <QuestionScreen
        question={quiz.currentQuestion}
        questionNumber={quiz.questionNumber}
        totalQuestions={quiz.progress.total}
        score={score}
        remainingMs={quiz.remainingMs}
        timeLimitMs={timeLimitMs}
        lastAnswer={quiz.state.lastAnswer}
        isLastQuestion={quiz.isLastQuestion}
        onSelect={quiz.submit}
        onNext={quiz.next}
      />
    )
  }

  return <StartScreen pool={questions} onStart={handleStart} />
}

export default App
