import { RefObject } from 'preact'
import { PropsWithChildren } from 'preact/compat'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import styles from './token-radar.module.scss'

/**
 * The JWT Radar visual: a radar that shows one marker per detected token. It is presentation only. It reads the token
 * list it is given and never detects anything. Markers are placed from a hash of the token's stable id (the fingerprint),
 * never from the token itself, and only the sweep beam moves.
 */

/** Most markers drawn. With more tokens the last slot becomes a "+N" chip, so the radar never gets crowded. */
export const RADAR_MAX_MARKERS = 12

const RADAR_VISIBLE_WITH_OVERFLOW = RADAR_MAX_MARKERS - 1

/** Brand marker palette: cyan, pink, violet. The colour is a decorative identifier, not a validity signal. */
export const RADAR_COLORS = ['#22d3ee', '#f472b6', '#a78bfa'] as const

const CENTRE = 56
const MARKER_RADIUS = 6
/** Two markers never touch: centre to centre must be at least this far apart (marker diameter plus a 2 unit gap). */
const MIN_DISTANCE = 2 * MARKER_RADIUS + 2
/** Markers sit in this band. The inner edge keeps clear of the overflow chip at the centre; the outer edge plus the marker radius meets the 44 ring. */
const BAND_MIN = 17
const BAND_MAX = 38
const CHIP_RADIUS = 9
/** Golden angle in degrees: successive candidate angles spread out evenly. */
const GOLDEN_ANGLE = 137.508
const MAX_ATTEMPTS = 200

/** One turn of the sweep beam in milliseconds. The CSS animation has the same duration (`radar-sweep`). */
export const SWEEP_MS = 3000

/**
 * Where a point is around the centre, in degrees clockwise from the right. The beam starts pointing right and turns
 * clockwise, so this is the beam's own angle at the moment it crosses the point.
 */
export function angleAround(x: number, y: number): number {
  const degrees = (Math.atan2(y - CENTRE, x - CENTRE) * 180) / Math.PI

  return (degrees + 360) % 360
}

/**
 * How far into its cycle a marker's pulse is at `nowMs`, when the pulse must peak the moment the beam crosses
 * `angle`. Beam and pulses are all driven by the same clock, so a pulse can never drift away from the beam, whenever
 * the radar or the marker appeared. The result is the (negative) CSS animation delay's magnitude, in milliseconds.
 */
export function sweepPhaseMs(nowMs: number, angle: number): number {
  const crossing = (angle / 360) * SWEEP_MS

  return (((nowMs - crossing) % SWEEP_MS) + SWEEP_MS) % SWEEP_MS
}

/** Locks the element's animations to the shared sweep clock through the `--radar-sweep-delay` property. */
function useSweepClock(ref: RefObject<SVGGElement | null>, angle: number, active: boolean): void {
  useLayoutEffect(() => {
    const phase = sweepPhaseMs(Temporal.Now.instant().epochMilliseconds, angle)

    ref.current?.style.setProperty('--radar-sweep-delay', `${-phase}ms`)
  }, [ref, angle, active])
}

export interface RadarToken {
  /** Stable identity of the token. The fingerprint, never the token. */
  id: string
  /** Last detection time. A change flashes the marker, so a repeated detection is visible. */
  lastSeen: number
  /** The token has expired. The radar draws it as a grey marker with no pulse. */
  inactive?: boolean
}

export interface RadarMarker {
  id: string
  x: number
  y: number
  color: string
  /** Drawn grey and still. Set by the radar from the token, not by the layout. */
  inactive?: boolean
}

/** 32-bit FNV-1a over a salted string. Deterministic, so a token keeps its place across renders and popups. */
function hash32(id: string, salt: string): number {
  let hash = 0x811c9dc5

  for (const char of `${salt}:${id}`) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193)
  }

  return hash >>> 0
}

/**
 * Marker positions for the tokens in detection order. Each token starts at a hashed angle and radius. If that spot is
 * too close to a marker placed before it, the next candidate is tried. So a marker only moves when an earlier token
 * sits on its spot. Removing a token never moves the others unless they were pushed off their spot by it.
 */
export function radarLayout(ids: string[]): RadarMarker[] {
  const overflow = ids.length > RADAR_MAX_MARKERS
  const shown = overflow ? ids.slice(0, RADAR_VISIBLE_WITH_OVERFLOW) : ids
  const placed: { x: number; y: number }[] = overflow ? [{ x: CENTRE, y: CENTRE }] : []

  return shown.map((id) => {
    const angleSeed = hash32(id, 'angle') / 2 ** 32
    const bandSeed = hash32(id, 'band') / 2 ** 32
    const color = RADAR_COLORS[hash32(id, 'color') % RADAR_COLORS.length]
    const candidateAt = (attempt: number) => {
      const angle = ((angleSeed * 360 + attempt * GOLDEN_ANGLE) % 360) * (Math.PI / 180)
      const radius = BAND_MIN + ((bandSeed + attempt * 0.618034) % 1) * (BAND_MAX - BAND_MIN)

      return { x: round(CENTRE + radius * Math.cos(angle)), y: round(CENTRE + radius * Math.sin(angle)) }
    }
    const free = (spot: { x: number; y: number }) =>
      placed.every((other) => Math.hypot(other.x - spot.x, other.y - spot.y) >= MIN_DISTANCE)
    let chosen: { x: number; y: number } | undefined

    for (let attempt = 0; attempt < MAX_ATTEMPTS && chosen === undefined; attempt++) {
      const candidate = candidateAt(attempt)

      if (free(candidate)) {
        chosen = candidate
      }
    }

    // No free spot after all attempts (only possible on a crowded radar): keep the first candidate.
    const spot = chosen ?? candidateAt(0)

    placed.push(spot)

    return {
      id,
      x: spot.x,
      y: spot.y,
      color,
    }
  })
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** How many tokens the overflow chip stands for, or 0 when every token has its own marker. */
export function radarOverflowCount(total: number): number {
  return total > RADAR_MAX_MARKERS ? total - RADAR_VISIBLE_WITH_OVERFLOW : 0
}

/**
 * The radar. `animated` turns the sweep on; with reduced motion the CSS turns it off as well. Markers are not
 * animated except when a token appears (a short fade-in) or is detected again (a short ring).
 */
interface RadarChanges {
  /** The tokens seen at the last change, by id. */
  seen: Map<string, number>
  /** Ids that were not there before: they fade in. */
  entering: Set<string>
  /** Ids that were there and were detected again: they ring once. */
  refreshed: Map<string, number>
}

function sameSeen(left: Map<string, number>, right: Map<string, number>): boolean {
  return left.size === right.size && [...right].every(([id, seen]) => left.get(id) === seen)
}

interface TokenRadarProps {
  tokens: RadarToken[]
  animated: boolean
}

/**
 * The radar. `animated` turns the sweep on; with reduced motion the CSS turns it off as well. Markers are not
 * animated except when a token appears (a short fade-in) or is detected again (a short ring).
 */
export function TokenRadar({ tokens, animated }: TokenRadarProps) {
  const rawId = useId()
  const trailId = `radar-trail-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const current = new Map(tokens.map((token) => [token.id, token.lastSeen]))
  const [recorded, setRecorded] = useState<RadarChanges>(() => ({
    seen: new Map(),
    entering: new Set(),
    refreshed: new Map(),
  }))
  // Changes are recorded during render, as React suggests for state that depends on the previous props. A render
  // that adds or changes tokens replaces the record once; the next render sees no change and does nothing.
  let changes = recorded

  if (!sameSeen(recorded.seen, current)) {
    changes = {
      seen: current,
      entering: new Set([...current.keys()].filter((id) => !recorded.seen.has(id))),
      refreshed: new Map([...current].filter(([id, seen]) => recorded.seen.has(id) && recorded.seen.get(id) !== seen)),
    }
    setRecorded(changes)
  }

  const inactiveIds = new Set(tokens.filter((token) => token.inactive === true).map((token) => token.id))
  const markers = radarLayout(tokens.map((token) => token.id)).map((marker) => ({
    ...marker,
    inactive: inactiveIds.has(marker.id),
  }))
  const overflow = radarOverflowCount(tokens.length)

  return (
    <svg
      className={styles['token-radar']}
      viewBox="0 0 112 112"
      aria-hidden="true"
      focusable="false"
      data-animated={animated ? 'true' : 'false'}
    >
      <defs>
        <linearGradient id={trailId} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <circle className={styles['token-radar-bg']} cx={CENTRE} cy={CENTRE} r="56" />
      <g className="token-radar-grid" fill="none" stroke="#64748b" stroke-width=".8">
        <circle cx={CENTRE} cy={CENTRE} r="44" />
        <circle cx={CENTRE} cy={CENTRE} r="30" />
        <circle cx={CENTRE} cy={CENTRE} r="15" />
        <path d="M12 56H100M56 12V100" opacity=".3" />
      </g>
      <Beam active={animated}>
        <path d="M56 56L56 12A44 44 0 0 1 100 56Z" fill={`url(#${trailId})`} />
        <path d="M56 56H100" stroke="#22d3ee" stroke-width="2" stroke-linecap="round" />
      </Beam>
      <g className="token-radar-markers">
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            marker={marker}
            animated={animated}
            entering={changes.entering.has(marker.id)}
            refreshedAt={changes.refreshed.get(marker.id)}
          />
        ))}
      </g>
      {overflow > 0 && (
        <g className={styles['token-radar-overflow']}>
          <circle cx={CENTRE} cy={CENTRE} r={CHIP_RADIUS} />
          <text x={CENTRE} y={CENTRE} dominant-baseline="central" text-anchor="middle">
            {`+${overflow}`}
          </text>
        </g>
      )}
    </svg>
  )
}

type BeamProps = PropsWithChildren<{
  active: boolean
}>

/** The sweep beam, locked to the shared clock so the markers' pulses can follow it. */
function Beam({ active, children }: BeamProps) {
  const ref = useRef<SVGGElement>(null)

  useSweepClock(ref, 0, active)

  return (
    <g ref={ref} className={styles['token-radar-beam']}>
      {children}
    </g>
  )
}

interface MarkerProps {
  marker: RadarMarker
  animated: boolean
  entering: boolean
  refreshedAt: number | undefined
}

/**
 * One token marker. While the radar is animated, the marker brightens and swells for a moment and sends out one thin
 * ring as the beam crosses its angle. The timing comes from the marker's own angle, so it is the beam that sets the
 * rhythm and nothing pulses on its own. A paused or reduced-motion radar draws the plain marker.
 */
function Marker({ marker, animated, entering, refreshedAt }: MarkerProps) {
  const ref = useRef<SVGGElement>(null)

  useSweepClock(ref, angleAround(marker.x, marker.y), animated)

  return (
    <g
      ref={ref}
      className={`${styles['token-radar-marker']}${entering ? ` ${styles['token-radar-enter']}` : ''}${marker.inactive === true ? ` ${styles['is-inactive']}` : ''}`}
    >
      {animated && marker.inactive !== true && (
        <circle
          className={styles['token-radar-pulse']}
          cx={marker.x}
          cy={marker.y}
          r={MARKER_RADIUS}
          fill="none"
          stroke={marker.color}
        />
      )}
      {refreshedAt !== undefined && marker.inactive !== true && (
        <circle
          // The key changes with lastSeen, so every repeated detection replays the ring animation.
          key={refreshedAt}
          className={styles['token-radar-ring']}
          cx={marker.x}
          cy={marker.y}
          r={MARKER_RADIUS}
          stroke={marker.color}
        />
      )}
      <circle
        className={styles['token-radar-core']}
        cx={marker.x}
        cy={marker.y}
        r={MARKER_RADIUS}
        fill={marker.color}
      />
    </g>
  )
}
