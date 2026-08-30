# 상식 퀴즈 (Korean Trivia Quiz)

역사 · 과학 · 지리 · 문화 4개 분야의 4지선다 상식 퀴즈 게임입니다.
카테고리 · 난이도 · 문제 수를 고르고, 제한 시간 안에 빨리 맞힐수록 높은 점수를 받습니다.

**배포 URL** — https://jy3266.github.io/Teaching_RD_1/

React 19 · Vite 8 · TypeScript 6 · Tailwind CSS v4 · Vitest 4

---

## 실행 방법

Node.js 20 이상이 필요합니다 (개발·검증은 24.19.0 LTS에서 진행).

```bash
npm install     # 의존성 설치
npm run dev     # 개발 서버 (http://localhost:5173)
```

프로덕션 빌드를 로컬에서 확인하려면:

```bash
npm run build
npm run preview
```

> `npm run build`는 `vite build` 전에 문제 데이터 검증과 타입 체크를 먼저 돌립니다.
> 셋 중 하나라도 실패하면 빌드가 중단됩니다.

### 스크립트

| 명령어              | 설명                                        |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | 개발 서버 실행                              |
| `npm run build`     | 데이터 검증 → 타입 체크 → 프로덕션 빌드     |
| `npm run preview`   | 빌드 결과 미리보기                          |
| `npm run validate`  | `questions.json` 스키마 검증                |
| `npm run typecheck` | TypeScript 타입 검사                        |
| `npm run lint`      | ESLint 검사 (`lint:fix`로 자동 수정)        |
| `npm run format`    | Prettier 포매팅 (`format:check`로 검사만)   |
| `npm test`          | Vitest 1회 실행 (`test:watch`로 watch 모드) |
| `npm run deploy`    | 빌드 후 `gh-pages` 브랜치로 배포            |

---

## 문제 추가 방법

문제는 전부 `src/data/questions.json` 한 파일에 있습니다. 배열에 객체를 하나 더 넣으면 끝입니다.

```jsonc
{
  "id": "sci-06", // 전체에서 유일한 문자열. 관례상 <분야약어>-<번호>
  "category": "과학", // 역사 | 과학 | 지리 | 문화
  "difficulty": "medium", // easy | medium | hard
  "question": "지구에서 가장 깊은 바다는?",
  "choices": ["마리아나 해구", "푸에르토리코 해구", "자바 해구", "통가 해구"],
  "answerIndex": 0, // choices에서 정답의 위치 (0~3)
  "explanation": "마리아나 해구의 챌린저 해연은 수심 약 10,900m로 가장 깊습니다.",
}
```

지켜야 할 규칙:

- `id`는 전체에서 **중복되면 안 됩니다.**
- `choices`는 **정확히 4개**이고, 각 보기는 비어 있지 않으며 **서로 달라야** 합니다.
- `answerIndex`는 **0 이상 3 이하의 정수**입니다.
- `category` / `difficulty`는 `src/types/quiz.ts`의 `CATEGORIES` / `DIFFICULTIES`에 있는 값만 됩니다.
- `question`과 `explanation`은 비어 있으면 안 됩니다.

추가한 뒤 검증을 돌리세요.

```bash
npm run validate
```

```
✓ 문제 데이터 검증 통과 — 총 21문제 (역사 5, 과학 6, 지리 5, 문화 5)
```

문제가 있으면 어떤 항목이 왜 잘못됐는지 전부 출력하고 실패합니다.

```
✗ 문제 데이터 검증 실패 — 2건

  - [20] sci-06: choices 는 4개여야 합니다. (현재 3개)
  - [20] sci-06: answerIndex 는 0 이상 3 이하여야 합니다. (받은 값: 5)
```

### 카테고리를 새로 만들려면

`src/types/quiz.ts`의 `CATEGORIES` 배열에 값을 추가하면 됩니다.
타입(`Category`), 시작 화면의 필터 칩, 검증 스크립트가 모두 이 배열을 따라가므로 다른 곳은 손댈 필요가 없습니다.

---

## 폴더 구조

```
├── scripts/
│   └── validate-questions.mjs   # 문제 데이터 스키마 검증 (빌드 전에 실행)
├── public/
│   └── favicon.svg
└── src/
    ├── App.tsx                  # 게임 상태에 따라 세 화면을 전환
    ├── components/
    │   ├── StartScreen.tsx      # 카테고리·난이도·문제 수 선택
    │   ├── QuestionScreen.tsx   # 문제·타이머·보기·정답 피드백
    │   ├── ResultScreen.tsx     # 점수·정답률·기록·오답 복습
    │   ├── TimerBar.tsx         # 남은 시간 표시 바
    │   └── icons.tsx            # 정답/오답/시간초과/최고점수 아이콘
    ├── hooks/
    │   ├── useQuiz.ts           # 게임 상태 관리 + 순수 리듀서
    │   ├── useScoreHistory.ts   # localStorage 기록 읽기·쓰기
    │   └── useWindowKeydown.ts  # 화면 단위 키보드 단축키
    ├── data/
    │   └── questions.json       # 문제 데이터 (여기만 고치면 됩니다)
    ├── types/
    │   └── quiz.ts              # Question / Category / Difficulty / GameState
    ├── utils/
    │   ├── questions.ts         # 문제 로드·필터·무작위 추출
    │   ├── scoring.ts           # 점수 계산
    │   ├── shuffle.ts           # 문제·보기 셔플
    │   ├── storage.ts           # 최고 점수·최근 기록 저장
    │   └── labels.ts            # 난이도 한글 표기 등
    └── test/
        └── setup.ts             # Vitest 셋업
```

---

## 화면 흐름

| 화면             | 내용                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `StartScreen`    | 카테고리·난이도(다중 선택, 미선택 시 전체)·문제 수 선택, 조건별 출제 가능 수 표시        |
| `QuestionScreen` | 진행 표시(3/10), 타이머 바, 문제, 보기 4개, 선택 즉시 정답/오답 피드백과 해설, 다음 버튼 |
| `ResultScreen`   | 최종 점수·만점 대비, 정답률, 최고 점수·최근 기록, 틀린 문제 복습, 재시작                 |

- 답을 고르면 카운트다운이 멈추고 해설이 보이며, `다음 문제`를 눌러야 진행합니다.
- 시간이 다 되면 무응답 오답으로 채점하고 정답과 해설을 보여 줍니다.
- 게임이 끝나면 결과가 `localStorage`에 저장됩니다 (최고 점수 + 최근 5개 기록).

---

## 게임 로직

게임 로직은 UI와 분리돼 있어 컴포넌트 없이 그대로 테스트할 수 있습니다.

### `src/utils/shuffle.ts`

`shuffle` / `sample` / `shuffleChoices` / `shuffleQuestions`. 모두 원본을 변경하지 않으며,
난수 생성기(`Rng = () => number`)를 인자로 주입할 수 있어 테스트에서 결정론적으로 동작합니다.
`shuffleChoices`는 보기 값이 아니라 인덱스를 섞기 때문에 보기에 중복 문자열이 있어도 정답이 어긋나지 않습니다.

### `src/utils/scoring.ts`

`정답 점수 = 난이도 기본 점수 + 남은 시간 보너스`

- 기본 점수: `BASE_POINTS(100)` × 난이도 가중치 (`easy 1`, `medium 1.5`, `hard 2`)
- 시간 보너스: 남은 시간 비율에 비례하며 기본 점수의 최대 `MAX_TIME_BONUS_RATIO(0.5)`배
- 오답·시간 초과는 0점, 제한 시간이 0(무제한)이면 보너스 없음

### `src/hooks/useQuiz.ts`

상태 전이는 전부 순수 함수 `quizReducer`에 있고, 훅은 문제 선정과 타이머만 얹습니다.
따라서 `quizReducer` / `createInitialState` / `getRemainingMs` / `getCurrentQuestion` / `isRevealed`는
React 없이 그대로 테스트·재사용할 수 있습니다.

- `idle → playing → finished` (+ `pause()` / `resume()`로 `paused` 지원)
- `start({ count, categories, difficulties, timeLimitSeconds })` — 필터 후 중복 없이 N개 추출.
  조건에 맞는 문제가 없으면 시작하지 않고 `false`를 돌려줍니다.
- `submit(index)` — 채점하고 점수를 누적하되 문제는 넘기지 않습니다(해설 표시 단계).
- `next()` — 다음 문제로 이동. 마지막 문제였다면 `finished`
- 카운트다운은 `TICK` 액션으로 경과 시간을 누적하며, 초과 시 `selectedIndex: null`인 오답으로
  채점합니다. 채점이 끝나면 타이머는 멈춥니다.

### `src/utils/storage.ts`

`localStorage`에 최고 점수와 최근 5개 기록을 저장합니다.
시크릿 모드나 저장 차단 설정처럼 접근 자체가 실패하는 환경에서도 게임이 멈추지 않도록
모든 읽기·쓰기를 감싸고, 저장된 값이 깨져 있으면 빈 기록으로 되돌립니다.

---

## 접근성

- 모바일 우선 반응형 (360px 폭부터 가로 스크롤 없이 동작)
- 키보드만으로 전체 플레이 가능 — `1`~`4` 보기 선택, `Enter` 시작 / 다음 문제 / 다시 하기
- 새 문제로 넘어가면 문제 본문으로, 채점이 끝나면 `다음 문제` 버튼으로 포커스가 이동합니다
- 정답·오답을 **색상만이 아니라 아이콘(✓ / ✗ / 시계)과 글자 라벨**로 함께 표시합니다
- 진행 상황·점수·남은 시간에 `aria-label`, 채점 결과에 `role="status"` `aria-live="polite"`
- 모든 본문 텍스트가 WCAG AA 대비(4.5:1)를 만족합니다
- `prefers-reduced-motion: reduce` 설정 시 모든 애니메이션이 꺼집니다

---

## 배포

GitHub Pages(`gh-pages` 브랜치)로 배포합니다.

```bash
npm run deploy
```

`npm run build`로 `dist/`를 만든 뒤 `gh-pages` 브랜치에 푸시합니다.

`vite.config.ts`의 `base`는 프로덕션 빌드에서만 `/Teaching_RD_1/`(저장소 이름)로 설정됩니다.
Vercel·Netlify처럼 루트 도메인에 올릴 때는 환경 변수로 덮어쓰세요.

```bash
VITE_BASE=/ npm run build
```

> Git Bash(MSYS)에서는 `/` 가 Windows 경로로 바뀌므로 `MSYS_NO_PATHCONV=1` 을 앞에 붙이거나
> `VITE_BASE=./` (상대 경로)를 쓰세요.

### GitHub Actions로 자동 배포하려면

`main`에 푸시할 때마다 자동 배포하고 싶다면 아래 파일을 추가하고,
저장소 설정에서 **Settings → Pages → Source**를 `GitHub Actions`로 바꾸면 됩니다.
(워크플로 파일을 푸시하려면 토큰에 `workflow` 스코프가 필요합니다: `gh auth refresh -s workflow`)

<details>
<summary><code>.github/workflows/deploy.yml</code></summary>

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

</details>
