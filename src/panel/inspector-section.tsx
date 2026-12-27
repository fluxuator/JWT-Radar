import { Icon } from '@fluxuator/plugwright/ui'
import { ComponentChildren } from 'preact'
import { PropsWithChildren } from 'preact/compat'
import { useId, useState } from 'preact/hooks'

import styles from './inspector-section.module.scss'

type InspectorSectionProps = PropsWithChildren<{
  title: string
  part?: string
  meta?: ComponentChildren
  copy?: ComponentChildren
  defaultOpen?: boolean
  /** Renders the body only while the section is open, so collapsed content is not in the DOM at all. */
  lazy?: boolean
}>

/** A collapsible section. The copy action sits beside the toggle, never inside it, so the two stay separate controls. */
export function InspectorSection({
  title,
  part,
  meta,
  copy,
  defaultOpen = true,
  lazy = false,
  children,
}: InspectorSectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()

  return (
    <section className={`${styles['inspector-section']}${part ? ` ${styles[part]}` : ''}`}>
      <div className={styles['section-head']}>
        <button
          type="button"
          className={styles['section-toggle']}
          aria-expanded={open}
          aria-controls={lazy && !open ? undefined : bodyId}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? 'chevronDown' : 'chevronRight'} className={styles['section-chevron']} />
          <span className={styles['section-title-text']}>{title}</span>
          {meta !== undefined && <span className={styles['section-meta']}>{meta}</span>}
        </button>
        {copy}
      </div>
      {(!lazy || open) && (
        <div id={bodyId} className={styles['section-body']} hidden={!open}>
          {children}
        </div>
      )}
    </section>
  )
}
