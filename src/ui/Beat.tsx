import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '../lib/gsap'
import { prefersReduced } from '../lib/hooks'

/** A full-screen stop on the flight. `shot` names the camera position the world moves to. */
export function Beat({ shot, side = 'left', children, className = '' }: { shot: string; side?: 'left' | 'right'; children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      if (prefersReduced()) return
      gsap.from('[data-in]', {
        opacity: 0,
        x: side === 'left' ? -36 : 36,
        duration: 0.8,
        stagger: 0.06,
        scrollTrigger: { trigger: root.current, start: 'top 45%', toggleActions: 'play none none reverse' },
      })
    },
    { scope: root },
  )
  return (
    <div ref={root} data-shot={shot} className={`beat ${side === 'right' ? 'beat-r' : ''} ${className}`}>
      <div>{children}</div>
    </div>
  )
}
