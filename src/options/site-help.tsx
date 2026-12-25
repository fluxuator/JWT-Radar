import { MAX_PORT_RANGE } from '@fluxuator/plugwright/lib'
import { HelpIcon, HelpPopover } from '@fluxuator/plugwright/ui'

const DOCS_URL = 'https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns'

/** Question icon next to the Allowed websites heading. Section size. Explains the patterns the field accepts. */
export function AllowedWebsitesHelp() {
  return (
    <HelpPopover
      id="pattern-help"
      dialogLabel="Allowed websites"
      heading="Allowed websites"
      triggerClassName="help-trigger"
      triggerLabel="About allowed websites"
      triggerContent={<HelpIcon size="section" />}
    >
      <p>
        Add the websites where JWT Radar can detect tokens. You can use Chrome match patterns, including wildcard
        subdomains. JWT Radar scans only the websites you allow.
      </p>
      <ul className="help-examples">
        <Example pattern="https://example.com/*" meaning="HTTPS only" />
        <Example pattern="*://example.com/*" meaning="HTTP and HTTPS" />
        <Example pattern="https://*.example.com/*" meaning="The domain and its subdomains" />
        <Example pattern="http://localhost:3000/*" meaning="One local port, such as a dev server" />
      </ul>
      <p>
        Partial hostname wildcards such as *example.com and regular expressions are not supported. A wildcard must be
        the whole first label.
      </p>
      <p>
        Paths are not part of a permission: it covers every path of the host. Ports are: localhost:3000 and
        localhost:8080 need separate grants, and a port needs http:// or https://.
      </p>
      <p>Ordinary URLs are converted to a pattern, and the result is shown before access is requested.</p>
      <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">
        Chrome match pattern reference
      </a>
    </HelpPopover>
  )
}

/** Explains the port range shortcut in the Add field hint. Inline size, placed after the example. */
export function PortRangeHelp() {
  return (
    <HelpPopover
      id="port-range-help"
      dialogLabel="Port range shortcut"
      heading="Port range shortcut"
      triggerClassName="help-trigger"
      triggerLabel="About port range shortcut"
      triggerContent={<HelpIcon size="inline" />}
    >
      <p>
        Enter <code>localhost:8000-8005</code> to allow ports 8000 through 8005, inclusive. This is a JWT Radar
        shortcut, not a native Chrome match pattern.
      </p>
      <p>
        Chrome has no port ranges, so each port gets its own grant. A range can have up to {MAX_PORT_RANGE} ports.
        Without a scheme, localhost is HTTP and other hosts are HTTPS.
      </p>
    </HelpPopover>
  )
}

interface ExampleProps {
  pattern: string
  meaning: string
}

function Example({ pattern, meaning }: ExampleProps) {
  return (
    <li>
      <code>{pattern}</code>
      <span> - {meaning}</span>
    </li>
  )
}
