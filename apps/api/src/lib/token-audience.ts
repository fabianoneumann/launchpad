/**
 * What each login token is for, written in its `aud`. They carry the same claims and are signed with the same key: without
 * this, the access token, of 10 minutes, would renew the session in the place of the cookie, and the cookie would open a
 * route.
 */
export const ACCESS = 'access'
export const REFRESH = 'refresh'
