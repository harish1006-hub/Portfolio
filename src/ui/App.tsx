import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react'
import { buses, certifications, fieldLog, profile, projects, type Project } from '../data/profile'
import { ScrollTrigger } from '../lib/gsap'
import { scrollToId, useSmoothScroll } from '../lib/scroll'
import { Beat } from './Beat'
import { Console } from './Contact'
import { Nav } from './Nav'
import { CanPanel, QuakePanel, RiderPanel } from './Sims'
import { Stage } from './Stage'
import { ToastProvider, useCopy } from './Toast'

const [first, second] = profile.summary.split(/(?<=\.) /)

/** The board spells out the name in 3D. Without WebGL (`flat`) the heading has to show it instead. */
function Hero({ flat }: { flat: boolean }) {
  const copy = useCopy()
  return (
    <section id="top" data-shot="hero" className="relative flex min-h-[max(100svh,47rem)] flex-col justify-end px-5 pb-8 lg:min-h-svh lg:px-10 lg:pb-12">
      <div className="absolute inset-x-0 bottom-0 -z-10 h-[70%] bg-linear-to-t from-mask via-mask/75 to-transparent lg:h-[48%]" />
      <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <p className="inline-flex max-w-full gap-2.5 font-mono text-[11px] leading-normal font-medium text-soft sm:text-xs">
            <span className="text-phosphor" aria-hidden="true">●</span>{profile.status}
          </p>
          <h1 className="mt-3 font-display text-[clamp(2rem,4.4vw,4.25rem)] leading-[0.98] font-bold tracking-[-0.04em] text-balance">
            <span className={flat ? 'mb-4 block text-[clamp(3.5rem,9.5vw,9rem)] whitespace-nowrap leading-[0.82] text-copper' : 'sr-only'}>Harish M<span className="sr-only">, </span></span>Embedded Software & Firmware Engineer
          </h1>
        </div>
        <div>
          <p className="max-w-[34rem] text-base leading-relaxed text-pretty text-soft lg:text-[1.0625rem]">{profile.subheadline}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="#systems" onClick={(e) => { e.preventDefault(); scrollToId('systems') }} className="btn btn-primary">[ INSPECT SYSTEMS ↓ ]</a>
            <a href={profile.resume} download className="btn">[ DOWNLOAD RESUME ]</a>
            <button type="button" onClick={() => copy(profile.email)} className="btn">Copy email</button>
          </div>
        </div>
      </div>
    </section>
  )
}

function Story({ project, shot, side }: { project: Project; shot: string; side: 'left' | 'right' }) {
  return (
    <Beat shot={shot} side={side}>
      <h3 data-in className="title">{project.title.split(' ').map((w, i) => <Fragment key={i}><span className="whitespace-nowrap">{w}</span> </Fragment>)}</h3>
      <p data-in className="mt-4 font-display text-xl leading-snug text-copper">{project.subtitle}</p>
      <p data-in className="mt-5 leading-relaxed text-soft">{project.overview}</p>
      <ul className="mt-5 space-y-3">
        {project.highlights.map((h) => (
          <li key={h} data-in className="relative pl-6 text-[15px] leading-relaxed text-soft">
            <span className="absolute top-[0.55em] left-0 size-2 rounded-full border-2 border-copper" aria-hidden="true" />{h}
          </li>
        ))}
      </ul>
      <p data-in className="mt-5 font-mono text-[13px] leading-relaxed text-phosphor">{project.tags.join(', ')}</p>
      {project.credit && <p data-in className="mt-4 text-sm leading-relaxed text-muted">{project.credit}</p>}
    </Beat>
  )
}

function Operate({ shot, side, title, hint, children }: { shot: string; side: 'left' | 'right'; title: string; hint: string; children: ReactNode }) {
  return (
    <Beat shot={shot} side={side}>
      <h4 data-in className="font-display text-3xl font-bold tracking-[-0.03em]">{title}</h4>
      <p data-in className="mt-2 mb-5 text-soft">{hint}</p>
      <div data-in>{children}</div>
    </Beat>
  )
}

export function App() {
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const onFlat = useCallback(() => setFlat(true), [])
  useSmoothScroll(!ready)

  useEffect(() => {
    document.fonts.ready.then(() => ScrollTrigger.refresh())
  }, [])
  useEffect(() => {
    if (ready && location.hash.length > 1) scrollToId(location.hash.slice(1))
  }, [ready])

  const [internship, education] = fieldLog
  return (
    <ToastProvider>
      <Stage onReady={onReady} onFlat={onFlat} />
      <a href="#systems" onClick={(e) => { e.preventDefault(); scrollToId('systems') }} className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-5 focus:z-50">Skip to projects</a>
      <Nav />
      <main className="relative z-0 overflow-x-clip">
        <Hero flat={flat} />

        <section id="architecture" aria-label="Architecture" className="pt-[30svh]">
          <Beat shot="arch-1"><p data-in className="font-display text-[clamp(1.5rem,2.5vw,2.375rem)] leading-[1.22] font-medium tracking-[-0.025em] text-pretty">{first}</p></Beat>
          <Beat shot="arch-2"><p data-in className="font-display text-[clamp(1.5rem,2.5vw,2.375rem)] leading-[1.22] font-medium tracking-[-0.025em] text-pretty">{second}</p></Beat>
        </section>

        <section id="silicon" aria-labelledby="silicon-title">
          <Beat shot="chip" side="right">
            <h2 id="silicon-title" data-in className="title">Inside the MCU</h2>
            <p data-in className="mt-4 text-lg text-soft">Scroll to take the package apart. Each layer is one part of Harish's skill set.</p>
          </Beat>
          {buses.map((b, i) => (
            <Beat key={b.id} shot={`chip-${i}`} side="right">
              <h3 data-in className="font-display text-[clamp(2rem,3.6vw,3.25rem)] leading-none font-bold tracking-[-0.035em] text-balance">{b.title}</h3>
              <p data-in className="mt-3 text-lg text-soft">{b.lead}</p>
              <ul className="mt-6">
                {b.skills.map((s) => (
                  <li key={s.name} data-in className="border-t border-line py-3">
                    <p className="font-mono text-lg font-semibold text-phosphor">{s.name}</p>
                    <p className="text-[15px] leading-snug text-soft">
                      {s.note}
                      {s.usedIn && <>. Used in {s.usedIn.map((u, k) => <span key={u.href}>{k > 0 && ', '}<a href={`#${u.href}`} onClick={(e) => { e.preventDefault(); scrollToId(u.href) }} className="link text-ink">{u.label}</a></span>)}</>}
                    </p>
                  </li>
                ))}
              </ul>
              {b.tools && <p data-in className="border-t border-line pt-3 text-[15px] leading-relaxed text-soft">Tools: <span className="font-mono text-sm text-copper">{b.tools.map((t) => t.name).join(', ')}</span></p>}
            </Beat>
          ))}
        </section>

        <section id="systems" aria-labelledby="systems-title">
          <h2 id="systems-title" className="sr-only">Systems</h2>
          <div id="drivesense">
            <Story project={projects.drivesense} shot="car-1" side="left" />
            <Operate shot="car-2" side="left" title="CAN bus node simulator" hint="Move a sensor. Its frame crosses the bus, then the LCD updates."><CanPanel /></Operate>
          </div>
          <div id="rider-safety">
            <Story project={projects.rider} shot="bike-1" side="right" />
            <Operate shot="bike-2" side="right" title="Impact state machine" hint="Trigger an impact and follow the ESP32 from detection to dispatch."><RiderPanel /></Operate>
          </div>
          <div id="earthquake">
            <Story project={projects.quake} shot="quake-1" side="left" />
            <Operate shot="quake-2" side="left" title="Seismic alert simulator" hint="Raise the vibration until the alarm switches on."><QuakePanel /></Operate>
          </div>
        </section>

        <section id="field-log" aria-labelledby="log-title">
          <div data-shot="log-0" className="flex min-h-svh items-center justify-center px-5 text-center">
            <h2 id="log-title" className="title text-[clamp(3rem,9vw,8rem)]">Field log</h2>
          </div>
          <Beat shot="log-1">
            <p data-in className="font-display text-xl font-semibold text-copper">{internship.kind}</p>
            <h3 data-in className="title mt-2 text-[clamp(2rem,3.8vw,3.5rem)]">{internship.title}</h3>
            <p data-in className="mt-4 text-lg">{internship.place}</p>
            {internship.points.map((p) => <p key={p} data-in className="mt-4 leading-relaxed text-soft">{p}</p>)}
          </Beat>
          <Beat shot="log-2" side="right">
            <p data-in className="font-display text-xl font-semibold text-copper">{education.kind}</p>
            <h3 data-in className="title mt-2 text-[clamp(2rem,3.8vw,3.5rem)]">{education.title}</h3>
            <p data-in className="mt-4 text-lg">{education.place}</p>
            <p data-in className="mt-1 text-soft">{education.note}</p>
            <dl data-in className="mt-6 flex gap-12">
              {education.meta.map((m) => <div key={m.k}><dt className="text-sm text-muted">{m.k}</dt><dd className="font-mono text-2xl font-semibold tabular-nums">{m.v}</dd></div>)}
            </dl>
          </Beat>
          <Beat shot="log-3">
            <h3 data-in className="title text-[clamp(2rem,3.8vw,3.5rem)]">Certifications and training</h3>
            <ul className="mt-6">
              {certifications.map((c) => (
                <li key={c.title} data-in className="border-t border-line py-4">
                  <p className="font-display text-xl leading-snug font-semibold">{c.title}</p>
                  <p className="mt-1 text-[15px] text-soft">{c.detail}, {c.place}</p>
                </li>
              ))}
            </ul>
          </Beat>
        </section>

        <ContactSection />
      </main>
    </ToastProvider>
  )
}

function ContactSection() {
  const copy = useCopy()
  return (
    <section id="contact" aria-labelledby="contact-title">
      <Beat shot="port-1">
        <h2 id="contact-title" data-in className="title">Open a serial line</h2>
        <p data-in className="mt-4 text-lg text-soft">{profile.location}</p>
        <div data-in className="mt-7 flex flex-col items-start gap-3">
          {[profile.email, profile.phone].map((value) => (
            <button key={value} type="button" onClick={() => copy(value)} aria-label={`Copy ${value}`} className="btn max-w-full px-4 text-[13px] sm:text-sm">
              <span className="truncate">{value}</span><span className="text-muted">Copy</span>
            </button>
          ))}
          <div className="flex gap-3">
            <a href={profile.linkedin} target="_blank" rel="noreferrer" className="btn">LinkedIn</a>
            <a href={profile.github} target="_blank" rel="noreferrer" className="btn">GitHub</a>
          </div>
        </div>
      </Beat>
      <div data-shot="port-2" className="relative flex min-h-svh flex-col justify-end px-5 pt-[46svh] pb-6 lg:px-10">
        <div className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-mask via-mask/70 to-transparent" />
        <Console />
        <footer className="pt-6 font-mono text-xs leading-relaxed text-soft">© 2026 HARISH M — BUILT WITH PRECISION FIRMWARE AESTHETICS</footer>
      </div>
    </section>
  )
}
