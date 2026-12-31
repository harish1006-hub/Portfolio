import { buses, profile, projects } from '../data/profile'

export const commands = ['help', 'whoami', 'skills', 'projects', 'email', 'phone', 'clear'] as const

/** Returns the lines the serial monitor prints for a command. */
export function runCommand(input: string): string[] {
  const cmd = input.trim().toLowerCase()
  switch (cmd) {
    case 'help':
      return [`Commands: ${commands.join(', ')}`]
    case 'whoami':
      return [`${profile.name}, ${profile.role}`, profile.location]
    case 'skills':
      return buses.map((b) => `${b.title}: ${b.skills.map((s) => s.name).join(', ')}`)
    case 'projects':
      return Object.values(projects).map((p) => `${p.title} (${p.tags[0]})`)
    case 'email':
      return [profile.email]
    case 'phone':
      return [profile.phone]
    default:
      return [`Unknown command "${input.trim()}". Type help to see the list.`]
  }
}

/** Last bytes typed into the form, as the wire would carry them. */
export const txBytes = (text: string, count = 8) =>
  Array.from(new TextEncoder().encode(text))
    .slice(-count)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ')

export function mailto(name: string, email: string, message: string): string {
  const subject = `Portfolio message from ${name}`
  const body = `${message}\n\n${name}\n${email}`
  return `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export const scrollHex = (progress: number) =>
  `0x${Math.round(Math.min(1, Math.max(0, progress)) * 255)
    .toString(16)
    .toUpperCase()
    .padStart(2, '0')}`
