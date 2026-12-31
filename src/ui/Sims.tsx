import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { bom, bomTotal } from '../data/profile'
import { arbitrate, canNodes, diagnose, encodeFrame, formatData, formatId, lcdLines, type Frame, type NodeKey } from '../lib/can'
import { useInView, useReducedMotion } from '../lib/hooks'
import { holdMs, nextState, riderStates, stateNotes, type RiderState } from '../lib/rider'
import { ALERT_THRESHOLD, classify } from '../lib/seismic'
import { sim } from '../sim'

/** Tells the 3D world something changed. Only the reduced-motion still renderer needs it. */
const notify = () => window.dispatchEvent(new Event('sim'))
const fill = (v: number, min: number, max: number) => ({ '--fill': `${((v - min) / (max - min)) * 100}%` }) as CSSProperties

const FLIGHT_MS = 620

export function CanPanel() {
  const root = useRef<HTMLDivElement>(null)
  const inView = useInView(root)
  const reduced = useReducedMotion()
  const [values, setValues] = useState(sim.readings)
  const [received, setReceived] = useState(sim.received)
  const [sending, setSending] = useState<number | null>(null)
  const [log, setLog] = useState<{ seq: number; at: string; frame: Frame }[]>([])
  const pending = useRef(new Set<NodeKey>())
  const timer = useRef(0)
  const seq = useRef(0)

  /** Lowest pending ID wins the bus. The LCD only changes once its frame has crossed. */
  const pump = useCallback(() => {
    if (sim.packet) return
    const key = arbitrate(pending.current)
    if (!key) return
    pending.current.delete(key)
    const value = sim.readings[key]
    const frame = encodeFrame(key, value)
    const start = performance.now()
    sim.packet = { key, start, duration: FLIGHT_MS }
    setSending(frame.id)
    timer.current = window.setTimeout(
      () => {
        sim.packet = null
        sim.received = { ...sim.received, [key]: value }
        setReceived(sim.received)
        setSending(null)
        setLog((l) => [{ seq: seq.current++, at: (performance.now() / 1000).toFixed(2), frame }, ...l].slice(0, 4))
        notify()
        pump()
      },
      reduced ? 0 : FLIGHT_MS,
    )
  }, [reduced])

  useEffect(() => {
    if (!inView || reduced) return
    const report = () => {
      canNodes.forEach((n) => pending.current.add(n.key))
      pump()
    }
    report()
    const id = window.setInterval(report, 4200)
    return () => window.clearInterval(id)
  }, [inView, reduced, pump])
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      sim.packet = null
    },
    [],
  )

  const change = (key: NodeKey, value: number) => {
    sim.readings = { ...sim.readings, [key]: value }
    setValues(sim.readings)
    pending.current.add(key)
    pump()
    notify()
  }
  const faults = diagnose(received)

  return (
    <div ref={root} className="panel p-5 sm:p-6">
      <div className="grid gap-x-6 gap-y-2 min-[360px]:grid-cols-2">
        {canNodes.map((n) => (
          <div key={n.key}>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={`can-${n.key}`} className="text-sm text-soft">{n.label}</label>
              <span className="font-mono text-sm font-semibold whitespace-nowrap tabular-nums">{values[n.key]} {n.unit}</span>
            </div>
            <input id={`can-${n.key}`} type="range" className="pot" min={n.min} max={n.max} value={values[n.key]} aria-valuetext={`${values[n.key]} ${n.unit}`} onChange={(e) => change(n.key, Number(e.target.value))} style={fill(values[n.key], n.min, n.max)} />
            <p className={`-mt-1.5 font-mono text-xs ${sending === n.id ? 'text-phosphor' : 'text-copper'}`}>ID: {formatId(n.id)}</p>
          </div>
        ))}
      </div>
      <table className="mt-4 w-full border-t border-line font-mono text-xs tabular-nums">
        <caption className="sr-only">Most recent CAN frames</caption>
        <thead>
          <tr className="text-left text-muted">{['Time (s)', 'ID', 'DLC', 'Data'].map((c) => <th key={c} scope="col" className="pt-3 pb-1 font-normal">{c}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: 4 }, (_, i) => log[i]).map((e, i) => (
            <tr key={e?.seq ?? `empty-${i}`} className={i ? 'text-soft' : 'text-phosphor'}>
              <td className="h-5">{e?.at}</td>
              <td>{e && formatId(e.frame.id)}</td>
              <td>{e?.frame.data.length}</td>
              <td>{e && formatData(e.frame.data)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sr-only">LCD: {lcdLines(received).join(', ')}</p>
      <p role="status" className={`mt-3 text-sm ${faults.length ? 'text-trip' : 'text-soft'}`}>{faults.length ? `Check: ${faults.join(', ').toLowerCase()}.` : 'All parameters in range.'}</p>
    </div>
  )
}

export function RiderPanel() {
  const [state, setState] = useState<RiderState>('MONITORING')
  const step = riderStates.indexOf(state)
  const enter = useCallback((next: RiderState) => {
    sim.rider = { state: next, since: performance.now() }
    setState(next)
    notify()
  }, [])
  useEffect(() => {
    const hold = holdMs[state]
    if (hold === null) return
    const id = window.setTimeout(() => enter(nextState(state)), hold)
    return () => window.clearTimeout(id)
  }, [state, enter])

  return (
    <div className="panel p-5 sm:p-6">
      <div className="flex flex-col gap-3" role="group" aria-label="Ride simulation">
        <button type="button" aria-pressed={!step} onClick={() => enter('MONITORING')} className={`btn ${step ? '' : 'border-phosphor text-phosphor'}`}>[ SIMULATE NORMAL RIDE ]</button>
        <button type="button" aria-pressed={step > 0} onClick={() => enter('ANOMALY_DETECTED')} className="btn border-trip bg-trip/20 hover:border-trip hover:bg-trip/35 hover:text-ink">[ TRIGGER ACCIDENT THRESHOLD ]</button>
      </div>
      <ol className="mt-6" aria-label="Firmware state">
        {riderStates.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className="relative flex h-10 gap-3.5 last:h-5">
            {i < 3 && (
              <span className="absolute top-3.5 bottom-[-0.375rem] left-[6px] w-0.5 overflow-hidden bg-white/15" aria-hidden="true">
                <span className={`absolute inset-0 origin-top bg-copper transition-transform ease-linear motion-reduce:transition-none ${i < step ? 'duration-500' : 'scale-y-0 duration-0'}`} />
              </span>
            )}
            <span className={`relative mt-[3px] size-3.5 shrink-0 rounded-full border-2 ${i > step ? 'border-white/30 bg-mask' : i === 1 ? 'border-trip bg-trip' : i === step ? 'border-phosphor bg-phosphor' : 'border-copper bg-copper'}`} aria-hidden="true" />
            <span className={`font-mono text-[13px] leading-5 font-semibold ${i === step ? 'text-ink' : 'text-muted'}`}>{s}</span>
          </li>
        ))}
      </ol>
      <p role="status" className="mt-5 min-h-12 border-t border-line pt-4 text-[15px] text-soft">{stateNotes[state]}</p>
      <p className="mt-2 text-sm text-muted">Simulated values. The coordinates are central Chennai.</p>
    </div>
  )
}

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

export function QuakePanel() {
  const [level, setLevel] = useState(sim.magnitude)
  const [open, setOpen] = useState(false)
  const { alarm, label } = classify(level)
  return (
    <div className="panel">
      <div className="p-5 sm:p-6">
        <div className="flex items-end justify-between gap-4">
          <label htmlFor="seismic" className="text-sm text-soft">Vibration intensity<br />(Richter scale)</label>
          <span className={`font-mono text-5xl leading-none font-bold tabular-nums ${alarm ? 'text-trip' : 'text-phosphor'}`}>{level.toFixed(1)}</span>
        </div>
        <input
          id="seismic" type="range" className="pot mt-2" min={0} max={9} step={0.1} value={level} aria-valuetext={`${level.toFixed(1)}, ${label}`}
          onChange={(e) => {
            sim.magnitude = Number(e.target.value)
            setLevel(sim.magnitude)
            notify()
          }}
          style={{ ...fill(level, 0, 9), '--track': alarm ? 'var(--color-trip)' : 'var(--color-phosphor)' } as CSSProperties}
        />
        <div className="relative -mt-2 h-5 text-sm text-muted" aria-hidden="true">
          <span className="absolute left-0">0</span>
          <span className="absolute -translate-x-1/2 text-trip" style={{ left: `${(ALERT_THRESHOLD / 9) * 100}%` }}>Alert at {ALERT_THRESHOLD}</span>
          <span className="absolute right-0">9</span>
        </div>
        <div role="status" className="mt-5 min-h-[5.25rem] text-[15px] leading-relaxed">
          <p className={`font-semibold ${alarm ? 'text-trip' : ''}`}>{label}.{alarm && ' Alarm on.'}</p>
          <p className="text-soft">{alarm ? 'Buzzer and LED active. The SIM800C is sending the SMS alert and placing the phone call.' : 'The system keeps sampling. No alert is sent.'}</p>
        </div>
      </div>
      <div className="border-t border-line">
        <button type="button" aria-expanded={open} aria-controls="bom" onClick={() => setOpen((o) => !o)} className="flex min-h-14 w-full items-center justify-between gap-4 px-5 text-left transition-colors hover:bg-white/5 sm:px-6">
          <span className="text-[15px] font-semibold"><span className="mr-2.5 font-mono text-copper" aria-hidden="true">{open ? '−' : '+'}</span>Hardware BOM & cost</span>
          <span className="font-mono text-sm font-semibold text-copper">{rupees(bomTotal)}</span>
        </button>
        <div id="bom" inert={!open} className={`grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="min-h-0 overflow-hidden">
            <table className="mx-5 mb-5 w-[calc(100%-2.5rem)] text-sm sm:mx-6 sm:w-[calc(100%-3rem)]">
              <caption className="sr-only">Prototype components and approximate prices</caption>
              <tbody>
                {bom.map((r) => (
                  <tr key={r.part} className="border-t border-line">
                    <th scope="row" className="py-1.5 text-left font-normal">{r.part}</th>
                    <td className="py-1.5 text-right font-mono tabular-nums">{rupees(r.price)}</td>
                  </tr>
                ))}
                <tr className="border-t border-white/30 font-semibold">
                  <th scope="row" className="pt-2 text-left">Total prototype cost</th>
                  <td className="pt-2 text-right font-mono text-copper tabular-nums">{rupees(bomTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
