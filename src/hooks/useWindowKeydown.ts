import { useEffect, useRef } from 'react'

const INTERACTIVE_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])

/** 브라우저가 포커스된 컨트롤을 직접 활성화하는 키 */
const ACTIVATION_KEYS = new Set(['Enter', ' ', 'Spacebar'])

/**
 * 화면 전체에 적용되는 키보드 단축키를 등록한다.
 *
 * 버튼이나 입력에 포커스가 있는 상태에서 Enter/Space 를 누르면 브라우저가
 * 이미 그 컨트롤을 눌러 주므로, 같은 동작이 두 번 실행되지 않도록 건너뛴다.
 * 숫자 키처럼 기본 동작이 없는 키는 포커스 위치와 상관없이 그대로 전달한다.
 */
export function useWindowKeydown(handler: (event: KeyboardEvent) => void): void {
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && INTERACTIVE_TAGS.has(target.tagName) && ACTIVATION_KEYS.has(event.key)) {
        return
      }
      handlerRef.current(event)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
