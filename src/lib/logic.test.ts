import { describe, expect, it } from 'vitest'
import { bom, bomTotal, buses } from '../data/profile'
import { arbitrate, canNodes, decodeFrame, diagnose, encodeFrame, formatData, formatId, lcdLines } from './can'
import { mailto, runCommand, scrollHex, txBytes } from './console'
import { FONT } from './lcdFont'
import { holdMs, nextState, riderStates } from './rider'
import { ALERT_THRESHOLD, amplitude, classify, groundMotion } from './seismic'

describe('CAN bus simulator', () => {
  it('round-trips every node across its full range', () => {
    for (const n of canNodes) for (const v of [n.min, n.initial, n.max]) {
      expect(decodeFrame(encodeFrame(n.key, v))).toEqual({ key: n.key, value: v })
    }
  })
  it('formats frames as hex', () => {
    const f = encodeFrame('dist', 400)
    expect([formatId(f.id), formatData(f.data)]).toEqual(['0x103', '01 90'])
  })
  it('gives the bus to the lowest ID', () => {
    expect(arbitrate(['light', 'dist', 'fuel'])).toBe('fuel')
    expect(arbitrate([])).toBeUndefined()
  })
  it('always fills exactly 16 LCD columns with glyphs the font has', () => {
    for (const pick of ['min', 'max'] as const) {
      const r = Object.fromEntries(canNodes.map((n) => [n.key, n[pick]])) as never
      for (const line of lcdLines(r)) {
        expect(line).toHaveLength(16)
        for (const ch of line) expect(FONT[ch], `glyph "${ch}"`).toHaveLength(5)
      }
    }
  })
  it('raises diagnostics only outside the safe range', () => {
    expect(diagnose({ temp: 42, fuel: 75, dist: 120, light: 64 })).toEqual([])
    expect(diagnose({ temp: 110, fuel: 5, dist: 10, light: 3 })).toHaveLength(4)
  })
})

describe('rider state machine', () => {
  it('walks to dispatch and stays there', () => {
    expect(riderStates.map(nextState)).toEqual(['ANOMALY_DETECTED', 'GPS_FIX_LOCKED', 'GSM_SMS_DISPATCHED', 'GSM_SMS_DISPATCHED'])
    expect(holdMs.GSM_SMS_DISPATCHED).toBeNull()
  })
})

describe('seismic simulator', () => {
  it('alarms at the threshold, not below it', () => {
    expect(classify(ALERT_THRESHOLD - 0.1).alarm).toBe(false)
    expect(classify(ALERT_THRESHOLD).alarm).toBe(true)
  })
  it('grows with magnitude and never exceeds the plot', () => {
    expect(amplitude(3)).toBeLessThan(amplitude(6))
    expect(amplitude(9)).toBeLessThanOrEqual(1)
    for (let t = 0; t < 120; t += 0.013) expect(Math.abs(groundMotion(t))).toBeLessThanOrEqual(1)
  })
  it('matches the cost total in the project deck', () => {
    expect(bom).toHaveLength(9)
    expect(bomTotal).toBe(3460)
  })
})

describe('console and telemetry', () => {
  it('maps scroll progress to 0x00 through 0xFF and clamps overscroll', () => {
    expect([-0.1, 0, 0.5, 1, 1.2].map(scrollHex)).toEqual(['0x00', '0x00', '0x80', '0xFF', '0xFF'])
  })
  it('answers known commands and points unknown ones to help', () => {
    expect(runCommand(' EMAIL ')).toEqual(['harishmurugan1006@gmail.com'])
    expect(runCommand('reboot')[0]).toContain('help')
  })
  it('shows typed bytes as hex', () => expect(txBytes('Hi')).toBe('48 69'))
  it('escapes form text in the mail link', () => {
    const url = mailto('A & B', 'a@b.co', 'line 1\nline 2?')
    expect(url).toContain('A%20%26%20B')
    expect(url).toContain('line%201%0Aline%202%3F')
  })
})

describe('camera flight', () => {
  const world = Object.values(import.meta.glob('../world/world.ts', { query: '?raw', import: 'default', eager: true }))[0] as string
  const page = Object.values(import.meta.glob('../ui/App.tsx', { query: '?raw', import: 'default', eager: true }))[0] as string
  it('has a camera position for every stop on the page, and no orphans', () => {
    const shots = [...world.matchAll(/^ {2}'?([a-z0-9-]+)'?: \{ at: Z\./gm)].map((m) => m[1]).sort()
    const stops = [...page.matchAll(/shot="([^"]+)"/g)].map((m) => m[1])
    buses.forEach((_, i) => stops.push(`chip-${i}`))
    expect(stops.sort()).toEqual(shots)
  })
})
