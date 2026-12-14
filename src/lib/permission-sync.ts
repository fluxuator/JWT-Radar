const SCRIPT_ID_PREFIX = 'jwt-radar:'

export function scriptIdFor(origin: string): string {
  return `${SCRIPT_ID_PREFIX}${origin}`
}

/** Which origins need a content script registered, given what Chrome reports as registered now. */
export function diffContentScripts(
  registeredIds: string[],
  allowedOrigins: string[]
): { register: string[]; unregister: string[] } {
  const wanted = new Set(allowedOrigins)
  const have = new Set(
    registeredIds.filter((id) => id.startsWith(SCRIPT_ID_PREFIX)).map((id) => id.slice(SCRIPT_ID_PREFIX.length))
  )

  return {
    register: [...wanted].filter((origin) => !have.has(origin)),
    unregister: [...have].filter((origin) => !wanted.has(origin)),
  }
}
