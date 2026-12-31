export const riderStates = ['MONITORING', 'ANOMALY_DETECTED', 'GPS_FIX_LOCKED', 'GSM_SMS_DISPATCHED'] as const
export type RiderState = (typeof riderStates)[number]

/** Time each state is held before the firmware moves on. The last state waits for a reset. */
export const holdMs: Record<RiderState, number | null> = {
  MONITORING: null,
  ANOMALY_DETECTED: 1300,
  GPS_FIX_LOCKED: 1500,
  GSM_SMS_DISPATCHED: null,
}

export const stateNotes: Record<RiderState, string> = {
  MONITORING: 'Sampling tilt and acceleration. No threshold crossed.',
  ANOMALY_DETECTED: 'Acceleration crossed the threshold and the bike is down.',
  GPS_FIX_LOCKED: 'Coordinates acquired and attached to the alert.',
  GSM_SMS_DISPATCHED: 'Emergency SMS sent with the crash location.',
}

export function nextState(state: RiderState): RiderState {
  const i = riderStates.indexOf(state)
  return riderStates[Math.min(i + 1, riderStates.length - 1)]
}
