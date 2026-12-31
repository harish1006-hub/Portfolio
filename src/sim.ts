import { canNodes, type NodeKey, type Readings } from './lib/can'
import type { RiderState } from './lib/rider'

const initial = Object.fromEntries(canNodes.map((n) => [n.key, n.initial])) as Readings

/**
 * Live state shared between the interface and the 3D world.
 * The interface writes it and the world reads it every frame, so neither has to know about the other.
 */
export const sim = {
  /** Values on the sensors right now, and the last values the LCD node received. */
  readings: { ...initial },
  received: { ...initial },
  /** CAN frame currently on the bus. Times are performance.now() milliseconds. */
  packet: null as { key: NodeKey; start: number; duration: number } | null,
  rider: { state: 'MONITORING' as RiderState, since: 0 },
  magnitude: 2.6,
  /** Chip layer in focus. */
  layer: 0,
  /** Last byte sent on the serial line, for the TX lamp. */
  tx: -1e9,
}
