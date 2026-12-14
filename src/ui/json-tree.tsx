import { Icon } from './icon'

const MAX_OPEN_DEPTH = 2

/**
 * Expandable, syntax-coloured JSON tree. Values render as text, so decoded claims are never parsed as markup. The
 * disclosure marker is the shared chevron, not the browser's native triangle.
 */
export function JsonTree({ value, label, depth = 0 }: { value: unknown; label?: string; depth?: number }) {
  if (value !== null && typeof value === 'object') {
    const entries: [string, unknown][] = Array.isArray(value)
      ? value.map((item, index): [string, unknown] => [String(index), item])
      : Object.entries(value)

    return (
      <details className="json-node" open={depth < MAX_OPEN_DEPTH}>
        <summary>
          <Icon name="chevronRight" className="json-chevron" />
          {label !== undefined && <span className="json-key">{`${label}: `}</span>}
          <span className="json-muted">{Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`}</span>
        </summary>
        {entries.map(([key, child]) => (
          <JsonTree key={key} value={child} label={key} depth={depth + 1} />
        ))}
      </details>
    )
  }

  return (
    <div className="json-leaf">
      {label !== undefined && <span className="json-key">{`${label}: `}</span>}
      <JsonLeafValue value={value} />
    </div>
  )
}

/** One primitive value with the same colours as the tree. Used by the claims table too. */
export function JsonLeafValue({ value }: { value: unknown }) {
  return <span className={`json-${valueKind(value)}`}>{formatLeaf(value)}</span>
}

function valueKind(value: unknown): string {
  if (value === null) {
    return 'null'
  }
  if (typeof value === 'string') {
    return 'string'
  }
  if (typeof value === 'number') {
    return 'number'
  }
  if (typeof value === 'boolean') {
    return 'boolean'
  }

  return 'other'
}

function formatLeaf(value: unknown): string {
  return typeof value === 'string' ? JSON.stringify(value) : String(value)
}
