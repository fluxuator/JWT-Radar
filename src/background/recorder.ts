import { Temporal } from 'temporal-polyfill'

import { REDUCED_MOTION_KEY } from '../lib/appearance'
import { parseJwt } from '../lib/jwt'
import { isPausedFor } from '../lib/match-pattern'
import { Message, ReaderStatus } from '../lib/messages'
import { originOf } from '../lib/origin'
import { getPrefs } from '../lib/prefs'
import { withinRetention } from '../lib/retention'
import { addToken, isRecentDuplicate, TokenSource } from '../lib/token-store'

import { isAllowedOrigin, isAuthorized } from './access'
import { isCopyActive, renderTab, scanner } from './icon'
import { clearClearedMark, clearNeedsReload, getTab, serialize, setTab, TabState } from './session'

/** Token intake: from request headers (webRequest) and from page storage (the content script). */

const now = (): number => Temporal.Now.instant().epochMilliseconds

async function reducedMotion(): Promise<boolean> {
  return (await chrome.storage.local.get(REDUCED_MOTION_KEY))[REDUCED_MOTION_KEY] === true
}

/** One radar sweep for a tab's first token, when the user wants it and the system does not ask for reduced motion. */
async function maybeStartScan(tabId: number): Promise<void> {
  if ((await getPrefs()).animateOnDetection && !isCopyActive(tabId) && !(await reducedMotion())) {
    scanner.start(tabId)
  }
}

/** Adds a token to a tab's list. Paused sites are still allowed, but nothing is read from them until they resume. */
export async function recordToken(
  tabId: number,
  origin: string,
  token: string,
  source: TokenSource,
  name?: string
): Promise<void> {
  if (isPausedFor((await getPrefs()).pausedOrigins, origin)) {
    return
  }
  await serialize(async () => {
    const previous = await getTab(tabId)
    const base: TabState = previous?.origin === origin ? previous : { origin, tokens: [] }

    // A burst of requests with the same token changes nothing visible: skip the write and the toolbar update.
    if (isRecentDuplicate(base.tokens, token, source, now())) {
      return
    }

    const before = base.tokens.length
    const retention = (await getPrefs()).tokenRetentionMs
    const tokens = addToken(withinRetention(base.tokens, now(), retention), token, source, now(), name)

    await setTab(tabId, { origin, tokens })
    await clearClearedMark(tabId)
    if (before === 0) {
      // The page is being read, so it no longer needs a reload, also after its tokens are cleared or expire.
      await clearNeedsReload(tabId)
      await maybeStartScan(tabId)
    }
    await renderTab(tabId)
  })
}

/** The JWT in an `Authorization: Bearer` header, or null. Other schemes and non-JWT values are ignored. */
export function bearerJwt(headers: chrome.webRequest.HttpHeader[] | undefined): string | null {
  const header = headers?.find((item) => item.name.toLowerCase() === 'authorization')?.value
  const bearer = header ? /^Bearer\s+(\S+)$/i.exec(header.trim()) : null

  return bearer ? (parseJwt(bearer[1])?.raw ?? null) : null
}

/** Origin of the page the request belongs to. A main-frame request is the page itself, which may not be committed yet. */
async function tabOriginFor(details: chrome.webRequest.OnBeforeSendHeadersDetails): Promise<string | null> {
  if (details.type === 'main_frame') {
    return originOf(details.url)
  }
  try {
    return originOf((await chrome.tabs.get(details.tabId)).url)
  } catch {
    return null
  }
}

/**
 * Records the bearer JWT of a request. Chrome dispatches requests only for hosts the user granted; this is the
 * application-level filter on top: the request host, the tab's page and the frame that sent it must all be allowed.
 */
export async function handleRequest(details: chrome.webRequest.OnBeforeSendHeadersDetails): Promise<void> {
  const token = bearerJwt(details.requestHeaders)

  if (token === null) {
    return
  }

  const requestOrigin = originOf(details.url)
  const initiatorOrigin = originOf(details.initiator)

  if (!requestOrigin || !(await isAllowedOrigin(requestOrigin))) {
    return
  }
  if (initiatorOrigin !== null && !(await isAllowedOrigin(initiatorOrigin))) {
    return
  }

  if (details.tabId < 0) {
    // A service worker (a mock worker, for example) sends the request, so Chrome reports no tab for it. The request
    // still belongs to the page that started it: its open tabs on the initiator's origin get the token.
    await recordForOpenTabs(initiatorOrigin, token)

    return
  }

  const tabOrigin = await tabOriginFor(details)

  if (!tabOrigin || !(await isAllowedOrigin(tabOrigin))) {
    return
  }
  // Tokens belong to the tab's top-level page. Recording under an iframe's origin would replace the tab's list.
  await recordToken(details.tabId, tabOrigin, token, 'header')
}

/** Records a token under every open tab of an allowed origin. Nothing happens without an origin to match. */
async function recordForOpenTabs(origin: string | null, token: string): Promise<void> {
  if (origin === null) {
    return
  }

  await Promise.all(
    (await chrome.tabs.query({ url: `${origin}/*` })).map(async (tab) => {
      if (tab.id !== undefined) {
        await recordToken(tab.id, origin, token, 'header')
      }
    })
  )
}

/** Values the content script found in page storage. Each one is validated again here before it is kept. */
export async function handleCandidates(
  message: Extract<Message, { type: 'candidates' }>,
  sender: chrome.runtime.MessageSender
): Promise<void> {
  const tabId = sender.tab?.id
  const origin = originOf(sender.url)

  if (tabId === undefined || !origin || !(await isAllowedOrigin(origin))) {
    return
  }
  await Promise.all(
    message.values.map(async (value, index) => {
      const parsed = parseJwt(value)

      if (parsed) {
        await recordToken(tabId, origin, parsed.raw, message.source, message.names?.[index])
      }
    })
  )
}

/** The content script reads page storage only while this is true: allowed and not paused. */
export async function readerStatus(sender: chrome.runtime.MessageSender): Promise<ReaderStatus> {
  const origin = originOf(sender.tab?.url)

  if (origin === null || !(await isAuthorized(origin))) {
    return { reading: false }
  }

  return { reading: !isPausedFor((await getPrefs()).pausedOrigins, origin) }
}
