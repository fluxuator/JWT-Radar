/** Plain-language meaning of common claims: registered JWT claims (RFC 7519), OpenID Connect and Microsoft Entra. */
const DESCRIPTIONS = new Map<string, string>([
  ['iss', 'Issuer: who created the token.'],
  ['sub', 'Subject: who or what the token is about.'],
  ['aud', 'Audience: who the token is intended for.'],
  ['exp', 'Expiration time: the token is not valid after this moment.'],
  ['iat', 'Issued at: when the token was created.'],
  ['nbf', 'Not before: the token is not valid before this moment.'],
  ['jti', 'JWT ID: a unique identifier for this token.'],
  // Common OpenID Connect and OAuth claims.
  ['name', 'Name: the display name of the user.'],
  ['given_name', 'Given name: the first name of the user.'],
  ['family_name', 'Family name: the last name of the user.'],
  ['email', 'Email: the email address of the user.'],
  ['nonce', 'Nonce: a value the client sent to tie the request to this token.'],
  ['auth_time', 'Authentication time: when the user signed in.'],
  ['amr', 'Authentication methods: how the user proved their identity, for example a password or MFA.'],
  ['scope', 'Scope: the permissions granted to the client, separated by spaces.'],
  ['client_id', 'Client ID: the application the token was issued to.'],
  // Microsoft Entra ID (formerly Azure AD) claims.
  ['aio', 'Opaque value: used internally by Microsoft Entra. It has no meaning for the client.'],
  ['azp', 'Authorized party: the client application the token was issued to.'],
  ['azpacr', 'Client authentication level: 0 for a public client, 1 for a secret, 2 for a certificate.'],
  ['oid', 'Object ID: the identifier of the user or service principal in the directory.'],
  ['preferred_username', 'Preferred username: the sign-in name the user prefers.'],
  ['roles', 'Roles: the app roles assigned to the user or the application.'],
  ['scp', 'Scopes: the permissions granted to the client on behalf of the user.'],
  ['sid', 'Session ID: identifies the sign-in session.'],
  ['tid', 'Tenant ID: the directory the token was issued from.'],
  ['upn', 'User principal name: the directory name of the user.'],
  ['uti', 'Opaque token ID: used internally by Microsoft Entra.'],
  ['ver', 'Token version: the version of the token format, for example 1.0 or 2.0.'],
  ['rh', 'Opaque value: used internally by Microsoft Entra.'],
])

/** Registered claims in their usual order. They appear in the table even when the token does not set them. */
export const STANDARD_CLAIMS: readonly string[] = ['iss', 'sub', 'aud', 'exp', 'iat', 'nbf', 'jti']

export function describeClaim(name: string): string | undefined {
  return DESCRIPTIONS.get(name)
}
