import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

const ToastContext = createContext<(message: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const [open, setOpen] = useState(false)
  const timer = useRef(0)
  const show = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setMessage(text)
    setOpen(true)
    timer.current = window.setTimeout(() => setOpen(false), 2400)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <p
          role="status"
          className={`rounded-[3px] border border-phosphor bg-mask px-4 py-3 font-mono text-[13px] font-semibold text-phosphor transition duration-200 motion-reduce:transition-none ${open ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}
        >
          {open ? message : ''}
        </p>
      </div>
    </ToastContext.Provider>
  )
}

export function useCopy() {
  const toast = useToast()
  return useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        toast('[COPIED TO CLIPBOARD]')
      } catch {
        // Clipboard API is blocked on insecure origins and in some embedded browsers.
        const area = document.createElement('textarea')
        area.value = text
        area.style.cssText = 'position:fixed;opacity:0'
        document.body.appendChild(area)
        const active = document.activeElement as HTMLElement | null
        area.select()
        const ok = document.execCommand('copy')
        area.remove()
        active?.focus({ preventScroll: true })
        toast(ok ? '[COPIED TO CLIPBOARD]' : `Copy is blocked here. Select it instead: ${text}`)
      }
    },
    [toast],
  )
}
