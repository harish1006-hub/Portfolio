import { useEffect, useRef, useState } from 'react'
import { prefersReduced } from '../lib/hooks'
import type { World } from '../world/world'

const lines = ['INIT ARM7_LPC2129...', 'CAN_BUS READY...', 'SYSTEM ONLINE']

/**
 * Hosts the WebGL canvas. The boot screen clears after 0.8 s whatever happens, so the page is readable
 * at once; the board fades in behind it as soon as it has been built.
 */
export function Stage({ onReady, onFlat }: { onReady: () => void; onFlat: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(1)
  const [booting, setBooting] = useState(true)
  const [flat, setFlat] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let world: World | null = null
    let live = true
    const canvas = document.createElement('canvas')
    canvas.className = 'h-full w-full opacity-0 transition-opacity duration-700 motion-reduce:transition-none'
    host.current!.append(canvas)
    const steps = [260, 520].map((ms, i) => window.setTimeout(() => setCount(i + 2), ms))
    steps.push(
      window.setTimeout(() => {
        setBooting(false)
        onReady()
      }, 800),
    )
    // Canvas textures on the models use the webfonts, so load those before building anything.
    const fonts = Promise.all(['700 40px "Space Grotesk Variable"', '700 40px "JetBrains Mono Variable"', '500 40px "Inter Variable"'].map((f) => document.fonts.load(f))).catch(() => {})
    Promise.all([import('../world/world'), fonts])
      .then(([m]) => m.createWorld(canvas, { reduced: prefersReduced(), onProgress: (p) => live && setProgress(p) }))
      .then((w) => {
        if (!live) return w.dispose()
        world = w
        w.start()
        canvas.dataset.ready = 'true'
        canvas.classList.remove('opacity-0')
      })
      .catch((error) => {
        console.warn('3D view unavailable, showing the flat version.', error)
        if (!live) return
        setFlat(true)
        onFlat()
      })
    const shock = (e: PointerEvent) => {
      if (!(e.target as Element).closest('a, button, input, textarea, label, .panel, header')) world?.shock(e.clientX, e.clientY)
    }
    window.addEventListener('pointerdown', shock)
    return () => {
      live = false
      steps.forEach(clearTimeout)
      window.removeEventListener('pointerdown', shock)
      world?.dispose()
      canvas.remove()
    }
  }, [onReady, onFlat])

  return (
    <>
      <div ref={host} className={`fixed inset-0 -z-10 ${flat ? 'no-3d' : ''}`} aria-hidden="true" />
      {!flat && progress < 1 && (
        <p className="fixed inset-x-0 top-[30svh] -z-10 text-center font-mono text-sm text-soft tabular-nums" aria-hidden="true">
          Assembling board {Math.round(progress * 100)}%
          <span className="mx-auto mt-4 block h-0.5 w-48 bg-white/15"><span className="block h-full origin-left bg-phosphor transition-transform duration-300" style={{ transform: `scaleX(${progress})` }} /></span>
        </p>
      )}
      <div className={`pointer-events-none fixed inset-0 z-50 flex items-end bg-mask p-5 pb-10 transition-opacity duration-500 motion-reduce:transition-none lg:p-10 ${booting ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
        <div className="min-h-21 font-mono text-sm leading-7">
          {lines.slice(0, count).map((l) => (
            <p key={l}><span className="text-phosphor">[OK]</span> {l}</p>
          ))}
        </div>
      </div>
    </>
  )
}
