import { useEffect, useRef, useState, type FormEvent } from 'react'
import { profile } from '../data/profile'
import { commands, mailto, runCommand, txBytes } from '../lib/console'
import { sim } from '../sim'

type Line = { id: number; dir: 'rx' | 'tx' | 'sys'; text: string }
let nextId = 0
const line = (dir: Line['dir'], text: string): Line => ({ id: nextId++, dir, text })
const greeting = [line('sys', 'Port open at 115200 baud, 8N1'), line('rx', `${profile.name}, ${profile.role}`), line('rx', 'Type a command, or start writing in the form.')]

type Fields = { name: string; email: string; message: string }
const empty: Fields = { name: '', email: '', message: '' }
function validate(f: Fields): Partial<Fields> {
  const e: Partial<Fields> = {}
  if (!f.name.trim()) e.name = 'Add your name so Harish knows who is writing.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Add an email address Harish can reply to, like you@company.com.'
  if (!f.message.trim()) e.message = 'Add a short message.'
  return e
}
/** Blinks the TX lamp on the 3D serial port. */
const transmit = () => {
  sim.tx = performance.now()
  window.dispatchEvent(new Event('sim'))
}

export function Console() {
  const screen = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState<Line[]>(greeting)
  const [command, setCommand] = useState('')
  const [fields, setFields] = useState<Fields>(empty)
  const [errors, setErrors] = useState<Partial<Fields>>({})
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight
  }, [lines])

  const print = (...more: Line[]) => setLines((l) => [...l, ...more].slice(-60))
  const run = (input: string) => {
    if (!input.trim()) return
    transmit()
    if (input.trim().toLowerCase() === 'clear') setLines([])
    else print(line('tx', input.trim()), ...runCommand(input).map((t) => line('rx', t)))
    setCommand('')
  }
  const edit = (key: keyof Fields, value: string) => {
    transmit()
    const next = { ...fields, [key]: value }
    setFields(next)
    // Clear an error the moment it is fixed; never raise a new one mid-typing.
    if (errors[key] && !validate(next)[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const found = validate(fields)
    setErrors(found)
    const first = (Object.keys(empty) as (keyof Fields)[]).find((k) => found[k])
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`#contact-${first}`)?.focus()
      return
    }
    window.location.href = mailto(fields.name.trim(), fields.email.trim(), fields.message.trim())
    print(line('sys', 'Message handed to your email app. Press send there to deliver it.'))
  }
  const field = (key: keyof Fields, label: string, autoComplete: string) => {
    const shared = {
      id: `contact-${key}`,
      name: key,
      value: fields[key],
      autoComplete,
      className: 'field mt-1.5',
      'aria-invalid': Boolean(errors[key]),
      'aria-describedby': errors[key] ? `contact-${key}-error` : undefined,
      onBlur: () => fields[key] && setErrors((e) => ({ ...e, [key]: validate(fields)[key] })),
    }
    return (
      <div>
        <label htmlFor={shared.id} className="text-sm font-medium">{label}</label>
        {key === 'message' ? <textarea {...shared} rows={4} onChange={(e) => edit(key, e.target.value)} /> : <input {...shared} type={key === 'email' ? 'email' : 'text'} onChange={(e) => edit(key, e.target.value)} />}
        {errors[key] && <p id={`contact-${key}-error`} className="mt-1.5 text-sm text-trip">{errors[key]}</p>}
      </div>
    )
  }
  const typed = fields.message || fields.email || fields.name

  return (
    <div className="panel grid bg-[rgb(6_11_9/0.93)] lg:grid-cols-2">
      <div className="flex min-w-0 flex-col border-b border-line font-mono text-[13px] lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 text-xs">
          <h3 className="font-semibold">UART serial monitor</h3>
          <p className="text-muted">115200 baud, 8N1</p>
        </div>
        <div ref={screen} data-lenis-prevent tabIndex={0} role="log" aria-label="Serial monitor output" className="h-52 overflow-y-auto overscroll-contain px-5 py-3 leading-6 lg:h-auto lg:min-h-52 lg:flex-1 lg:basis-0">
          {lines.map((l) => (
            <p key={l.id} className={`break-words ${l.dir === 'tx' ? 'text-copper' : l.dir === 'sys' ? 'text-muted' : 'text-phosphor'}`}>
              <span className="text-muted" aria-hidden="true">{{ tx: '> ', rx: '< ', sys: '# ' }[l.dir]}</span>{l.text}
            </p>
          ))}
          {typed && <p className="text-copper" aria-hidden="true"><span className="text-muted">TX </span>{txBytes(typed)}<span className="caret">▮</span></p>}
        </div>
        <div className="border-t border-line px-5 py-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Commands">
            {commands.map((c) => <button key={c} type="button" onClick={() => run(c)} className="min-h-9 rounded-[3px] border border-white/20 px-2.5 text-xs text-soft transition-colors hover:border-phosphor hover:text-phosphor">{c}</button>)}
          </div>
          <form className="mt-2 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); run(command) }}>
            <label htmlFor="uart-input" className="text-copper"><span aria-hidden="true">&gt;</span><span className="sr-only">Serial command</span></label>
            <input id="uart-input" value={command} onChange={(e) => setCommand(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="help" className="h-11 min-w-0 flex-1 bg-transparent text-base caret-phosphor outline-none placeholder:text-muted focus-visible:shadow-[inset_0_-1px_0_var(--color-phosphor)] md:text-sm" />
            <button type="submit" className="min-h-11 px-2 text-xs font-semibold hover:text-phosphor">Run</button>
          </form>
        </div>
      </div>
      <form noValidate onSubmit={send} className="space-y-4 p-5 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">{field('name', 'Name', 'name')}{field('email', 'Email', 'email')}</div>
        {field('message', 'Message', 'off')}
        <button type="submit" className="btn btn-primary w-full sm:w-auto">Write email to Harish</button>
        <p className="text-sm text-muted">Opens your email app with this message filled in.</p>
      </form>
    </div>
  )
}
