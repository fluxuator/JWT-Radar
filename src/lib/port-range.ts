/**
 * JWT Radar's port range shortcut, such as "localhost:8000-8005" or "http://localhost:8000-8005". It is a convenience
 * of this extension, not a Chrome match pattern: Chrome has no port ranges, so each port becomes its own grant.
 * Both ends are inclusive. Input without a range is left to the normal match pattern and origin rules.
 */

/** Most ports one range may name. A bigger range is refused, so one entry never stands for a long list of ports. */
export const MAX_PORT_RANGE = 50

/** A port range split into its host (hostname, optionally with a scheme for the single-host rules) and inclusive ends. */
export interface PortRange {
  host: string
  start: number
  end: number
}

export type PortRangeParse =
  /** The input is not a port range. The caller parses it as an ordinary host or pattern. */
  { kind: 'none' } | { kind: 'range'; range: PortRange } | { kind: 'error'; message: string }

export const RANGE_SYNTAX_MESSAGE = 'Invalid port range. Use localhost:8000-8005.'

const START_AFTER_END_MESSAGE = 'The start port must not exceed the end port.'
const PORT_BOUNDS_MESSAGE = 'Ports must be between 1 and 65535.'
const RANGE_SIZE_MESSAGE = `A port range can have at most ${MAX_PORT_RANGE} ports.`

/** The part after the last colon of the authority must contain a dash: that is what makes it a range. */
const RANGE_SHAPE = /^((?:[a-z*][a-z0-9+.-]*:\/\/)?[^/?#]*?):([^/?#:]*-[^/?#:]*)(?:[/?#].*)?$/i
const PORT_PAIR = /^(\d+)-(\d+)$/

/** Splits and checks a port range. Never throws. Refuses anything malformed rather than correcting it. */
export function parsePortRange(input: string): PortRangeParse {
  const trimmed = input.trim()
  const shape = RANGE_SHAPE.exec(trimmed)

  if (!shape) {
    return { kind: 'none' }
  }

  const [, host, ports] = shape
  const pair = PORT_PAIR.exec(ports)

  // Only the host:start-end form. A scheme inside a range is refused, so the shortcut reads the same everywhere.
  if (!host || !pair || host.includes('://')) {
    return { kind: 'error', message: RANGE_SYNTAX_MESSAGE }
  }

  const start = Number(pair[1])
  const end = Number(pair[2])

  if (start < 1 || end < 1 || start > 65535 || end > 65535) {
    return { kind: 'error', message: PORT_BOUNDS_MESSAGE }
  }
  if (start > end) {
    return { kind: 'error', message: START_AFTER_END_MESSAGE }
  }
  if (end - start + 1 > MAX_PORT_RANGE) {
    return { kind: 'error', message: RANGE_SIZE_MESSAGE }
  }

  return {
    kind: 'range',
    range: {
      host,
      start,
      end,
    },
  }
}

/** Every port of a range, both ends included. */
export function rangePorts(range: Pick<PortRange, 'start' | 'end'>): number[] {
  return Array.from({ length: range.end - range.start + 1 }, (_, index) => range.start + index)
}
