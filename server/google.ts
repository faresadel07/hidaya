import type { Auth } from 'firebase-admin/auth'

export interface Google {
  /** Where the person is sent to choose their account. */
  page(ask: { state: string; challenge: string; back: string }): string
  /** Trades the code that Google sends back for the Firebase account it belongs to. */
  person(code: string, verifier: string, back: string): Promise<{ id: string; name: string }>
  forget(id: string): Promise<void>
}

export interface GoogleKeys {
  clientId: string
  clientSecret: string
  apiKey: string
}

async function post(url: string, body: URLSearchParams | string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': typeof body === 'string' ? 'application/json' : 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(8000),
  })
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (res.ok) return data
  // Google names the reason in `error`; nothing secret is in it.
  const why = typeof data.error === 'string' ? data.error : (data.error as { message?: string } | undefined)?.message
  throw new Error(`${new URL(url).host} said ${res.status} ${why ?? ''}`)
}
const text = (v: unknown) => (typeof v === 'string' ? v : '')

/** The standard code flow with PKCE. Firebase then checks Google's token itself and keeps the account. */
export function createGoogle(keys: GoogleKeys, auth: () => Promise<Auth>): Google {
  return {
    page: ({ state, challenge, back }) =>
      `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: keys.clientId,
        redirect_uri: back,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      })}`,
    async person(code, verifier, back) {
      const token = await post(
        'https://oauth2.googleapis.com/token',
        new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: back, client_id: keys.clientId, client_secret: keys.clientSecret }),
      )
      const account = await post(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${encodeURIComponent(keys.apiKey)}`,
        JSON.stringify({ postBody: new URLSearchParams({ id_token: text(token.id_token), providerId: 'google.com' }).toString(), requestUri: back, returnSecureToken: true }),
      )
      if (!text(account.localId)) throw new Error('Firebase returned no account')
      return { id: text(account.localId), name: text(account.displayName) || text(account.firstName) }
    },
    async forget(id) {
      try {
        await (await auth()).deleteUser(id)
      } catch (error) {
        if ((error as { code?: string }).code !== 'auth/user-not-found') throw error
      }
    },
  }
}
