import { CountdownRing, FieldError, Icon } from '@fluxuator/plugwright/ui'
import { ComponentChildren, Fragment, RenderableProps } from 'preact'
import { useId, useRef } from 'preact/hooks'

import { hasJwtShape } from '../lib/jwt'

import { InspectorSection } from './inspector-section'
import { ManualDecoder } from './inspector-types'
import { ClipboardFeedback } from './use-clipboard-feedback'

const SEGMENT_CLASSES = ['raw-part-header', 'raw-part-payload', 'raw-part-signature'] as const

type ClipboardGroupProps = RenderableProps<{
  countdown: ClipboardFeedback['countdown']
  cleared: ClipboardFeedback['cleared']
}>

/** The countdown of this view's copy, or the cleared confirmation that replaces it, then the copy action. */
export function ClipboardGroup({ countdown, cleared, children }: ClipboardGroupProps) {
  return (
    <div className="raw-group raw-group-clipboard" role="group" aria-label="Clipboard actions">
      {countdown && (
        <>
          <span className="clipboard-caption">
            <Icon name="clipboard" className="clipboard-caption-icon" />
            Auto-clear
          </span>
          <CountdownRing
            remainingMs={countdown.remainingMs}
            totalMs={countdown.totalMs}
            size="compact"
            description="Time left before the copied token is cleared from the clipboard"
          />
        </>
      )}
      {cleared && (
        <span className="clipboard-cleared" role="status">
          <Icon name="circleCheck" className="clipboard-cleared-icon" />
          Clipboard cleared
        </span>
      )}
      {children}
    </div>
  )
}

interface DetectedRawJwtProps {
  token: string
  actions: ComponentChildren
}

/** A detected token's Raw JWT: a read-only field, collapsed by default and collapsed again for each token. */
export function DetectedRawJwt({ token, actions }: DetectedRawJwtProps) {
  return (
    <InspectorSection
      key={token}
      title="Raw JWT"
      defaultOpen={false}
      lazy
      copy={<div className="raw-actions">{actions}</div>}
    >
      <RawTokenField value={token} />
    </InspectorSection>
  )
}

interface ManualRawJwtProps {
  manual: ManualDecoder
  actions: ComponentChildren
}

/** The manual decoder's Raw JWT: an editable field, open, with Clear and Decode in the header. */
export function ManualRawJwt({ manual, actions }: ManualRawJwtProps) {
  const errorId = useId()

  return (
    <InspectorSection
      title="Raw JWT"
      lazy
      copy={
        <div className="raw-actions">
          <ManualActions manual={manual} />
          {actions}
        </div>
      }
    >
      <RawTokenField
        value={manual.input}
        onChange={manual.onInput}
        invalid={manual.failed}
        errorId={manual.failed ? errorId : undefined}
      />
      {manual.failed && <FieldError id={errorId}>Invalid JWT. Check the token format and try again.</FieldError>}
    </InspectorSection>
  )
}

interface ManualActionsProps {
  manual: ManualDecoder
}

/** Editing actions of the Manual decoder: Clear (ghost) and Decode (primary). Shared compact size. */
function ManualActions({ manual }: ManualActionsProps) {
  return (
    <div className="raw-group" role="group" aria-label="Editing actions">
      <button
        type="button"
        className="button compact ghost"
        onClick={manual.onClear}
        disabled={manual.input === '' && manual.decoded === null}
      >
        <Icon name="trash2" className="button-icon" />
        Clear
      </button>
      <button
        type="button"
        className="button compact primary"
        onClick={manual.onDecode}
        disabled={manual.input.trim() === ''}
      >
        Decode
      </button>
    </div>
  )
}

interface RawTokenFieldProps {
  value: string
  onChange?: (value: string) => void
  invalid?: boolean
  errorId?: string
}

/**
 * The token with its header, payload and signature colours, under a transparent textarea. The text the user edits,
 * the caret, the selection and copying all belong to the textarea, so the colours never change the text.
 */
function RawTokenField({ value, onChange, invalid = false, errorId }: RawTokenFieldProps) {
  const highlightRef = useRef<HTMLPreElement>(null)
  const colored = hasJwtShape(value)

  return (
    <div className={colored ? 'raw-field raw-field-colored' : 'raw-field'}>
      <pre ref={highlightRef} className="raw-field-highlight" aria-hidden="true">
        {colored &&
          value.split('.').map((segment, position) => (
            <Fragment key={segment}>
              {position > 0 && '.'}
              <span className={SEGMENT_CLASSES[position]}>{segment}</span>
            </Fragment>
          ))}
      </pre>
      <textarea
        className="raw-field-input"
        aria-label="Raw JWT"
        aria-invalid={invalid || undefined}
        aria-describedby={errorId}
        placeholder={onChange ? 'Paste a JWT' : undefined}
        spellcheck={false} // Lowercase on purpose: Preact ignores `spellCheck`, and the field would stay spellchecked.
        value={value}
        readOnly={onChange === undefined}
        onInput={(event) => onChange?.(event.currentTarget.value)}
        onScroll={(event) => {
          if (highlightRef.current) {
            highlightRef.current.scrollTop = event.currentTarget.scrollTop
            highlightRef.current.scrollLeft = event.currentTarget.scrollLeft
          }
        }}
      />
    </div>
  )
}
