import { TargetedKeyboardEvent } from 'preact'
import { useRef } from 'preact/hooks'

import styles from './inspector-tabs.module.scss'

export type Tab = 'decoded' | 'claims'

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'decoded', label: 'Decoded' },
  { id: 'claims', label: 'Claims' },
]

interface TabStripProps {
  activeTab: Tab
  claimsEnabled: boolean
  onSelect: (tab: Tab) => void
}

export function TabStrip({ activeTab, claimsEnabled, onSelect }: TabStripProps) {
  const tabRef = useRef<Record<Tab, HTMLButtonElement | null>>({ decoded: null, claims: null })

  // Arrow keys move between tabs and select them (WAI-ARIA tabs pattern). Tab leaves the tablist as usual.
  const onTabKeyDown = (event: TargetedKeyboardEvent<HTMLButtonElement>): void => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0

    if (step === 0) {
      return
    }
    event.preventDefault()

    const at = TABS.findIndex((candidate) => candidate.id === activeTab)
    const next = TABS[(at + step + TABS.length) % TABS.length].id

    if (next === 'claims' && !claimsEnabled) {
      return
    }
    onSelect(next)
    tabRef.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label="Token views" className={styles['inspector-tabs']}>
      {TABS.map((candidate) => {
        const disabled = candidate.id === 'claims' && !claimsEnabled

        return (
          <button
            key={candidate.id}
            ref={(element) => {
              tabRef.current[candidate.id] = element
            }}
            type="button"
            role="tab"
            id={`tab-${candidate.id}`}
            aria-selected={activeTab === candidate.id}
            aria-controls={`panel-${candidate.id}`}
            aria-disabled={disabled || undefined}
            disabled={disabled}
            tabIndex={activeTab === candidate.id ? 0 : -1}
            className={styles['inspector-tab']}
            onClick={() => onSelect(candidate.id)}
            onKeyDown={onTabKeyDown}
          >
            {candidate.label}
          </button>
        )
      })}
    </div>
  )
}
