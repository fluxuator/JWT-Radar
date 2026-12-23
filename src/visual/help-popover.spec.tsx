/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the checks read the boxes the browser
   drew, which no Testing Library query exposes. Behaviour is still checked through roles and clicks where possible. */
import { fireEvent, render } from '@testing-library/preact'

import { HelpPopover } from '../ui/help-popover'
import { Icon } from '../ui/icon'

import { focusOutlinesWithin, fullyVisible, Problem } from './rules'

import '../ui/theme.css'
import '../ui/settings.css'

/** The Settings card at a narrow width, with a website's Related hosts heading inside its scrolling list. */
function RelatedHeadingSample() {
  return (
    <div className="card" style={{ width: '280px', padding: '16px' }}>
      <div className="scroll-list">
        <div className="site-entry">
          <div className="site-info">
            <div className="related-heading">
              <button type="button" className="disclosure" aria-expanded={false}>
                <span>Related hosts (0)</span>
              </button>
              <HelpPopover
                id="sample-help"
                dialogLabel="Related hosts"
                triggerClassName="help-trigger"
                triggerLabel="About related hosts"
                triggerContent={<Icon name="help" className="help-icon" />}
              >
                <p>Related hosts are other servers this website sends requests to.</p>
              </HelpPopover>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const messages = (problems: Problem[]): string[] =>
  problems.map((problem) => `${problem.element}: ${problem.rule} (${problem.detail})`)

// Browser mode renders into the real page. Testing Library cleans up after each test (globals are on).
describe('Related hosts heading', () => {
  it('keeps every focus outline inside the scrolling list', () => {
    const { container } = render(<RelatedHeadingSample />)

    expect(messages(focusOutlinesWithin(container))).toEqual([])
  })

  it('shows the help popover whole, inside the viewport and every clipping box', () => {
    const { container } = render(<RelatedHeadingSample />)
    const trigger = container.querySelector<HTMLButtonElement>('.help-trigger')

    expect(trigger).not.toBeNull()
    fireEvent.click(trigger as HTMLButtonElement)

    const dialog = document.querySelector('[role="dialog"]')

    expect(dialog).not.toBeNull()
    expect(messages(fullyVisible(dialog as Element))).toEqual([])
  })
})
