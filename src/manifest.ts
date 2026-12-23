import { UserManifest } from 'wxt'

/** Product fields of the manifest. The version comes from package.json, the pages and the worker from src/entrypoints. */
export const manifest: UserManifest = {
  name: 'JWT Radar',
  description:
    'Detect, copy and inspect JWT tokens on websites you allow. Local processing, no tracking, no telemetry.',
  permissions: ['storage', 'webRequest', 'scripting', 'alarms', 'offscreen', 'activeTab'],
  optional_host_permissions: ['http://*/*', 'https://*/*'],
  optional_permissions: ['clipboardRead', 'clipboardWrite'],
  action: {
    default_title: 'JWT Radar',
    default_icon: {
      16: 'icons/light/inactive-16.png',
      24: 'icons/light/inactive-24.png',
      32: 'icons/light/inactive-32.png',
    },
  },
  icons: {
    16: 'icons/light/logo-16.png',
    48: 'icons/light/logo-48.png',
    128: 'icons/light/logo-128.png',
  },
  content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'" },
  commands: {
    _execute_action: {
      description: 'Open the JWT Radar popup',
    },
    'quick-copy': {
      suggested_key: {
        default: 'Alt+Shift+J',
        mac: 'Alt+Shift+J',
      },
      description: 'Copy the detected token or open the popup',
    },
    'clear-detected-tokens': {
      description: 'Remove detected tokens from memory',
    },
    'clear-copied-token': {
      description: 'Clear the clipboard if the copied token is still present',
    },
  },
}
