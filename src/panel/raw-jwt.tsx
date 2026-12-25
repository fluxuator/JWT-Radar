import { CountdownRing, FieldError, Icon } from '@fluxuator/plugwright/ui'
import { ComponentChildren, Fragment } from 'preact'
import { useId, useRef } from 'preact/hooks'

import { hasJwtShape, ParsedJwt } from '../lib/jwt'

import { CopyButton } from './copy-button'
import { InspectorSection } from './inspector-section'
import { InspectorProps, ManualDecoder } from './inspector-types'
import { ClipboardFeedback } from './use-clipboard-feedback'

const SEGMENT_CLASSES = ['raw-part-header', 'raw-part-payload', 'raw-part-signature'] as const

/** The Raw JWT section of either mode, with the clipboard group at its right end. */
export function RawSource({
  props,
  token,
  parsed,
  countdown,
  cleared,
}: {
  props: InspectorProps
  token: string
  parsed: ParsedJwt | null
  countdown: ClipboardFeedback['countdown']
  cleared: ClipboardFeedback['cleared']
}) {
  // The countdown of this view's copy, or the cleared confirmation that replaces it, then Copy token. Copy token is the
  // primary action only in detected mode, where Decode is absent.
  const clipboard =
    countdown || cleared || parsed ? (
      <ClipboardGroup props={props} token={token} parsed={parsed} countdown={countdown} cleared={cleared} />
    ) : null

  return props.mode === 'detected' ? (
    <RawJwtSection mode="detected" token={token} trailing={clipboard} />
  ) : (
    <RawJwtSection mode="manual" manual={props.manual} trailing={clipboard} />
  )
}

function ClipboardGroup({
  props,
  token,
  parsed,
  countdown,
  cleared,
}: {
  props: InspectorProps
  token: string
  parsed: ParsedJwt | null
  countdown: ClipboardFeedback['countdown']
  cleared: ClipboardFeedback['cleared']
}) {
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
      {parsed && (
        <CopyButton
          label="Copy token"
          text={token}
          tokenForCleanup={token}
          primary={props.mode === 'detected'}
          origin={props.mode === 'detected' ? 'detected' : 'manual'}
          onCopied={props.mode === 'manual' ? props.manual.onCopied : undefined}
        />
      )}
    </div>
  )
}

/**
 * The Raw JWT section, the same in both modes. A detected token shows a read-only field, collapsed by default and
 * collapsed again for each token. The manual decoder shows an editable field, open, with Clear and Decode in the header.
 */
type RawJwtProps = ({ mode: 'detected'; token: string } | { mode: 'manual'; manual: ManualDecoder }) & {
  trailing: ComponentChildren
}

function RawJwtSection(props: RawJwtProps) {
  const errorId = useId()

  if (props.mode === 'detected') {
    return (
      <InspectorSection
        key={props.token}
        title="Raw JWT"
        defaultOpen={false}
        lazy
        copy={<div className="raw-actions">{props.trailing}</div>}
      >
        <RawTokenField value={props.token} />
      </InspectorSection>
    )
  }

  const { manual } = props

  return (
    <InspectorSection
      title="Raw JWT"
      lazy
      copy={
        <div className="raw-actions">
          <ManualActions manual={manual} />
          {props.trailing}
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

/** Editing actions of the Manual decoder: Clear (ghost) and Decode (primary). Shared compact size. */
function ManualActions({ manual }: { manual: ManualDecoder }) {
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

/**
 * The token with its header, payload and signature colours, under a transparent textarea. The text the user edits,
 * the caret, the selection and copying all belong to the textarea, so the colours never change the text.
 */
function RawTokenField({
  value,
  onChange,
  invalid = false,
  errorId,
}: {
  value: string
  onChange?: (value: string) => void
  invalid?: boolean
  errorId?: string
}) {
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
