import { Icon } from '@fluxuator/plugwright/ui'
import { useMemo, useState } from 'preact/hooks'

import { ClaimChange, diffClaims } from '../lib/claims-diff'
import { ParsedJwt, parseJwt } from '../lib/jwt'
import { TokenListItem } from '../lib/messages'
import { TokenPresentation } from '../lib/token-presentation'
import { sourceLabel } from '../lib/token-view'

import { InspectorSection } from './inspector-section'

import claimsTableStyles from './claims-table.module.scss'
import panelAppStyles from './panel-app.module.scss'
import styles from './token-comparison.module.scss'

interface TokenComparisonProps {
  parsed: ParsedJwt
  current: TokenListItem
  tokens: TokenListItem[]
  presentations?: Map<string, TokenPresentation>
}

/** Compares the inspected token with another token of the tab. The picker lists the candidates, the result shows the
 * claims that differ. The picker is a list on wide panels and a native select on narrow ones (see token-comparison.module.scss). */
export function TokenComparison({ parsed, current, tokens, presentations }: TokenComparisonProps) {
  const [compareWith, setCompareWith] = useState<string | null>(null)
  const candidates = tokens.filter((token) => token.token !== current.token)
  const other = compareWith ? parseJwt(compareWith) : null
  const changes = useMemo(() => (other ? diffClaims(parsed.payload, other.payload) : []), [other, parsed.payload])
  const label = (token: TokenListItem): string =>
    presentations?.get(token.token)?.title ?? `Token ${tokens.indexOf(token) + 1}`

  return (
    <InspectorSection
      title="Token comparison"
      meta={other ? <ChangeCounts changes={changes} /> : undefined}
      defaultOpen={false}
    >
      {candidates.length === 0 ? (
        <p className="muted">No other token to compare with.</p>
      ) : (
        <div className={styles['compare-layout']}>
          <div className={styles['compare-picker']}>
            <div className={styles['compare-list']} role="group" aria-label="Compare with token">
              {candidates.map((token) => (
                <div key={token.token}>
                  <button
                    type="button"
                    className={`${panelAppStyles['panel-token']} ${styles['compare-token']}`}
                    aria-current={token.token === compareWith ? 'true' : undefined}
                    onClick={() => setCompareWith(token.token)}
                  >
                    <span className={panelAppStyles['panel-token-name']}>{label(token)}</span>
                    <span className={panelAppStyles['panel-token-source']}>
                      {presentations?.get(token.token)?.secondary ?? token.sources.map(sourceLabel).join(', ')}
                    </span>
                  </button>
                </div>
              ))}
            </div>
            <div className={styles['compare-field']}>
              <select
                className={styles['compare-select']}
                aria-label="Compare with token"
                value={compareWith ?? ''}
                onChange={(event) => setCompareWith(event.currentTarget.value || null)}
              >
                <option value="">Compare with...</option>
                {candidates.map((token) => (
                  <option key={token.token} value={token.token}>
                    {label(token)}
                  </option>
                ))}
              </select>
              <Icon name="chevronDown" className={styles['compare-chevron']} />
            </div>
          </div>
          <div className={styles['compare-result']}>
            {!other && <p className="muted">Choose a token to see the claims that differ.</p>}
            {other &&
              (changes.length === 0 ? (
                <p className="muted">Same claims.</p>
              ) : (
                <table className={styles['compare-table']}>
                  <thead>
                    <tr>
                      <th scope="col">Claim</th>
                      <th scope="col">Compared token</th>
                      <th scope="col">Selected token</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((change) => (
                      <tr key={change.key}>
                        <th scope="row">
                          <span className={`${styles['diff-name']} ${styles[`diff-${change.kind}`]}`}>
                            {change.key}
                          </span>{' '}
                          <DiffMark kind={change.kind} />
                        </th>
                        <td className={claimsTableStyles['claim-value']}>
                          {change.kind === 'added' ? '' : JSON.stringify(change.before)}
                        </td>
                        <td className={claimsTableStyles['claim-value']}>
                          {change.kind === 'removed' ? '' : JSON.stringify(change.after)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
          </div>
        </div>
      )}
    </InspectorSection>
  )
}

const KIND_LABEL: Record<ClaimChange['kind'], string> = {
  changed: 'changed',
  added: 'added',
  removed: 'removed',
}

const KIND_MARK: Record<ClaimChange['kind'], string> = {
  changed: '~',
  added: '+',
  removed: '-',
}

interface DiffMarkProps {
  kind: ClaimChange['kind']
}

/** A symbol plus its accessible label, so the kind is not carried by colour alone. */
function DiffMark({ kind }: DiffMarkProps) {
  return (
    <span className={`${styles['diff-mark']} ${styles[`diff-${kind}`]}`} role="img" aria-label={KIND_LABEL[kind]}>
      {KIND_MARK[kind]}
    </span>
  )
}

interface ChangeCountsProps {
  changes: ClaimChange[]
}

function ChangeCounts({ changes }: ChangeCountsProps) {
  const count = (kind: ClaimChange['kind']): number => changes.filter((change) => change.kind === kind).length

  return (
    <span className={styles['compare-counts']}>
      <span className={styles['diff-changed']}>{`${count('changed')} changed`}</span>
      {' · '}
      <span className={styles['diff-added']}>{`${count('added')} added`}</span>
      {' · '}
      <span className={styles['diff-removed']}>{`${count('removed')} removed`}</span>
    </span>
  )
}
