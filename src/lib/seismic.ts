export const ALERT_THRESHOLD = 4.5

export type SeismicState = { alarm: boolean; label: string }

export function classify(m: number): SeismicState {
  const alarm = m >= ALERT_THRESHOLD
  if (m < 2) return { alarm, label: 'Background noise' }
  if (m < ALERT_THRESHOLD) return { alarm, label: 'Felt, below threshold' }
  if (m < 6) return { alarm, label: 'Moderate shaking' }
  if (m < 7) return { alarm, label: 'Strong shaking' }
  return { alarm, label: 'Severe shaking' }
}

/** Trace amplitude from 0 to 1. Compressed, because a true Richter step is a factor of ten. */
export const amplitude = (m: number) => 0.015 + 0.985 * Math.pow(Math.max(0, m) / 9, 2.4)

/** Bursty, non-repeating shaking between -1 and 1: fast tremor under two slow envelopes. */
export function groundMotion(t: number): number {
  const envelope = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.37 + 0.6) * Math.cos(t * 0.53 + 1.1))
  const tremor =
    0.34 * Math.sin(t * 19.7 + 2.1 * Math.sin(t * 3.1)) +
    0.28 * Math.sin(t * 33.1 + 1.7 * Math.sin(t * 5.3 + 1)) +
    0.22 * Math.sin(t * 58.9 + 1.3 * Math.sin(t * 7.9 + 2)) +
    0.16 * Math.sin(t * 91.3)
  return envelope * tremor
}
