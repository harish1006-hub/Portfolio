import Lenis from 'lenis'
import { useEffect } from 'react'
import { gsap, ScrollTrigger } from './gsap'
import { useReducedMotion } from './hooks'

let lenis: Lenis | null = null

/** Momentum scrolling driven by GSAP's ticker, so ScrollTrigger and Lenis never disagree. */
export function useSmoothScroll(locked: boolean) {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) return
    const instance = new Lenis({ lerp: 0.11 })
    lenis = instance
    instance.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => instance.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      instance.destroy()
      lenis = null
    }
  }, [reduced])

  useEffect(() => {
    if (locked) lenis?.stop()
    else lenis?.start()
  }, [locked, reduced])
}

export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 0.9 })
  else window.scrollTo({ top: y })
}

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const offset = -72
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.2 })
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset })
  history.replaceState(null, '', `#${id}`)
  // Move keyboard and screen reader focus along with the viewport.
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
}
