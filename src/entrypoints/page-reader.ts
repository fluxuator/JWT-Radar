import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'

// The service worker registers this script for the sites the user allows, so it is not a manifest content script.
import '../content'

export default defineUnlistedScript(() => undefined)
