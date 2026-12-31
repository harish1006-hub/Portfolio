export const hex = (value: number, width = 2) => value.toString(16).toUpperCase().padStart(width, '0')

export type NodeKey = 'temp' | 'fuel' | 'dist' | 'light'
export type Readings = Record<NodeKey, number>

export const canNodes: { key: NodeKey; id: number; label: string; unit: string; min: number; max: number; initial: number }[] = [
  { key: 'temp', id: 0x101, label: 'Temperature', unit: '°C', min: 0, max: 125, initial: 42 },
  { key: 'fuel', id: 0x102, label: 'Fuel level', unit: '%', min: 0, max: 100, initial: 75 },
  { key: 'dist', id: 0x103, label: 'Distance', unit: 'cm', min: 2, max: 400, initial: 120 },
  { key: 'light', id: 0x104, label: 'Light intensity', unit: '%', min: 0, max: 100, initial: 64 },
]

export type Frame = { id: number; data: [number, number] }

export function encodeFrame(key: NodeKey, value: number): Frame {
  const node = canNodes.find((n) => n.key === key)!
  return { id: node.id, data: [(value >> 8) & 0xff, value & 0xff] }
}

export function decodeFrame(frame: Frame): { key: NodeKey; value: number } {
  const node = canNodes.find((n) => n.id === frame.id)!
  return { key: node.key, value: (frame.data[0] << 8) | frame.data[1] }
}

export const formatId = (id: number) => `0x${hex(id, 3)}`
export const formatData = (data: number[]) => data.map((b) => hex(b)).join(' ')

/** The lowest pending ID wins, exactly as dominant bits do on the wire. */
export function arbitrate(pending: Iterable<NodeKey>): NodeKey | undefined {
  const waiting = new Set(pending)
  return canNodes.find((n) => waiting.has(n.key))?.key
}

/** Two 16-character rows, columns aligned at character 9. */
export function lcdLines(r: Readings): [string, string] {
  const n = (v: number) => String(v).padStart(3, ' ')
  return [`T:${n(r.temp)}°C  F:${n(r.fuel)}%`.padEnd(16), `D:${n(r.dist)}cm  L:${n(r.light)}%`.padEnd(16)]
}

export function diagnose(r: Readings): string[] {
  const out: string[] = []
  if (r.temp >= 100) out.push('Temperature high')
  if (r.fuel <= 15) out.push('Fuel low')
  if (r.dist <= 30) out.push('Obstacle close')
  if (r.light <= 15) out.push('Low light')
  return out
}
