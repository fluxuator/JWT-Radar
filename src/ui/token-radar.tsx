import { useId, useState } from 'react'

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

export interface RadarToken {
  /** Stable identity of the token. The fingerprint, never the token. */
  id: string
  /** Last detection time. A change flashes the marker, so a repeated detection is visible. */
  lastSeen: number
}

export interface RadarMarker {
  id: string
  x: number
  y: number
  color: string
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

    return { id, x: spot.x, y: spot.y, color }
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

/**
 * The radar. `animated` turns the sweep on; with reduced motion the CSS turns it off as well. Markers are not
 * animated except when a token appears (a short fade-in) or is detected again (a short ring).
 */
export function TokenRadar({ tokens, animated }: { tokens: RadarToken[]; animated: boolean }) {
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

  const markers = radarLayout(tokens.map((token) => token.id))
  const overflow = radarOverflowCount(tokens.length)

  return (
    <svg
      className="token-radar"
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
      <circle className="token-radar-bg" cx={CENTRE} cy={CENTRE} r="56" />
      <g className="token-radar-grid" fill="none" stroke="#64748b" strokeWidth=".8">
        <circle cx={CENTRE} cy={CENTRE} r="44" />
        <circle cx={CENTRE} cy={CENTRE} r="30" />
        <circle cx={CENTRE} cy={CENTRE} r="15" />
        <path d="M12 56H100M56 12V100" opacity=".3" />
      </g>
      <g className="token-radar-beam">
        <path d="M56 56L56 12A44 44 0 0 1 100 56Z" fill={`url(#${trailId})`} />
        <path d="M56 56H100" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g className="token-radar-markers">
        {markers.map((marker) => {
          const refreshedAt = changes.refreshed.get(marker.id)
          const entering = changes.entering.has(marker.id)

          return (
            <g key={marker.id} className={entering ? 'token-radar-marker token-radar-enter' : 'token-radar-marker'}>
              {refreshedAt !== undefined && (
                <circle
                  // The key changes with lastSeen, so every repeated detection replays the ring animation.
                  key={refreshedAt}
                  className="token-radar-ring"
                  cx={marker.x}
                  cy={marker.y}
                  r={MARKER_RADIUS}
                  stroke={marker.color}
                />
              )}
              <circle cx={marker.x} cy={marker.y} r={MARKER_RADIUS} fill={marker.color} />
            </g>
          )
        })}
      </g>
      {overflow > 0 && (
        <g className="token-radar-overflow">
          <circle cx={CENTRE} cy={CENTRE} r={CHIP_RADIUS} />
          <text x={CENTRE} y={CENTRE} dominantBaseline="central" textAnchor="middle">
            {`+${overflow}`}
          </text>
        </g>
      )}
    </svg>
  )
}
