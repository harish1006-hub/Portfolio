import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { sections } from '../data/profile'
import { scrollHex } from '../lib/console'
import { ScrollTrigger, useGSAP } from '../lib/gsap'
import { scrollToId, scrollToY } from '../lib/scroll'

export function Nav() {
  const [active, setActive] = useState('')
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const counter = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLSpanElement>(null)

  useGSAP(() => {
    const update = (progress: number) => {
      if (counter.current) counter.current.textContent = scrollHex(progress)
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`
      const current = sections.filter((s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? 1e9) <= window.innerHeight * 0.4).at(-1)
      setActive(current?.id ?? '')
    }
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (st) => update(st.progress), onRefresh: (st) => update(st.progress) })
  })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      header.current?.querySelector<HTMLButtonElement>('[data-menu]')?.focus()
    }
    const onPointer = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const go = (id: string) => (e: MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    scrollToId(id)
  }
  const links = (className: string) =>
    sections.map((s) => (
      <a key={s.id} href={`#${s.id}`} onClick={go(s.id)} aria-current={active === s.id ? 'location' : undefined} className={`${className} flex items-center whitespace-nowrap transition-colors duration-150 ${active === s.id ? 'text-phosphor' : 'text-soft hover:text-ink'}`}>
        {s.no}. {s.label}
      </a>
    ))

  return (
    <header ref={header} className={`fixed inset-x-0 top-0 z-40 font-mono text-xs ${open ? 'bg-mask' : 'bg-linear-to-b from-mask via-mask/90 to-transparent xl:from-mask/90 xl:via-transparent'}`}>
      <span ref={bar} className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-phosphor" aria-hidden="true" />
      <div className="flex h-16 items-center gap-4 px-5 min-[375px]:gap-7 lg:px-10">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault()
            setOpen(false)
            history.replaceState(null, '', location.pathname + location.search)
            scrollToY(0)
          }}
          className="flex h-11 items-center font-semibold whitespace-nowrap"
        >
          HARISH.M&nbsp;<span className="font-normal text-muted max-[339px]:text-[10px]">// EMBEDDED_DEV</span>
        </a>
        <nav aria-label="Sections" className="ml-auto hidden gap-7 xl:flex">{links('h-11')}</nav>
        <p className="ml-auto tabular-nums xl:ml-0" aria-hidden="true"><span ref={counter} className="text-phosphor">0x00</span></p>
        <button type="button" data-menu aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)} className="-mr-3 flex h-11 items-center px-3 font-semibold xl:hidden">
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
      <nav id="menu" aria-label="Sections" hidden={!open} className="px-5 pb-6 text-base xl:hidden">{links('h-13')}</nav>
    </header>
  )
}
