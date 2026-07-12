import { db } from '../db'
import type { UserProfile } from '../types'

/**
 * Google sign-in via Google Identity Services (GIS).
 *
 * Strictly additive to the offline-first core: the GIS script is loaded
 * lazily from the network only when the user asks to sign in, every failure
 * path resolves to a readable error instead of throwing uncaught, and the
 * signed-in profile is persisted in IndexedDB like all other app data — so
 * an already-signed-in user stays "signed in" fully offline.
 */

const GIS_SRC = 'https://accounts.google.com/gsi/client'
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

type GisIdApi = {
  initialize: (config: {
    client_id: string
    callback: (response: { credential: string }) => void
    cancel_on_tap_outside?: boolean
  }) => void
  prompt: (listener?: (notification: { isNotDisplayed?: () => boolean; isSkippedMoment?: () => boolean }) => void) => void
  disableAutoSelect: () => void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GisIdApi } }
  }
}

export function authConfigured(): boolean {
  return Boolean(CLIENT_ID)
}

let gisPromise: Promise<GisIdApi> | null = null

function loadGis(): Promise<GisIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  gisPromise ??= new Promise<GisIdApi>((resolve, reject) => {
    const fail = (msg: string) => {
      gisPromise = null // allow a retry once back online
      reject(new Error(msg))
    }
    if (!navigator.onLine) {
      fail('You appear to be offline — Google sign-in needs a connection (the rest of the app does not).')
      return
    }
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    const timeout = setTimeout(() => fail('Google sign-in script timed out.'), 10_000)
    script.onload = () => {
      clearTimeout(timeout)
      const api = window.google?.accounts?.id
      if (api) resolve(api)
      else fail('Google sign-in script loaded but the API is unavailable.')
    }
    script.onerror = () => {
      clearTimeout(timeout)
      fail('Could not load Google sign-in (network blocked or offline).')
    }
    document.head.appendChild(script)
  })
  return gisPromise
}

/** Decode the payload of a GIS credential JWT (no verification — display only). */
function decodeCredential(jwt: string): { sub: string; name?: string; email?: string; picture?: string } {
  const payload = jwt.split('.')[1]
  const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
  return JSON.parse(json)
}

/**
 * Trigger the Google One Tap / account chooser prompt and persist the chosen
 * profile. Resolves with the profile, or rejects with a readable Error.
 */
export async function signIn(): Promise<UserProfile> {
  if (!CLIENT_ID) {
    throw new Error('Google sign-in is not configured (set VITE_GOOGLE_CLIENT_ID).')
  }
  const gis = await loadGis()
  return new Promise<UserProfile>((resolve, reject) => {
    gis.initialize({
      client_id: CLIENT_ID,
      cancel_on_tap_outside: true,
      callback: (response) => {
        void (async () => {
          try {
            const claims = decodeCredential(response.credential)
            const profile: UserProfile = {
              id: 'me',
              sub: claims.sub,
              name: claims.name ?? claims.email ?? 'Google user',
              email: claims.email ?? '',
              ...(claims.picture ? { picture: claims.picture } : {}),
              signedInAt: Date.now(),
            }
            await db.profile.put(profile)
            resolve(profile)
          } catch (err) {
            reject(err instanceof Error ? err : new Error('Sign-in failed.'))
          }
        })()
      },
    })
    gis.prompt((notification) => {
      if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) {
        reject(new Error('Google sign-in prompt was dismissed or blocked.'))
      }
    })
  })
}

export async function signOut(): Promise<void> {
  await db.profile.delete('me')
  try {
    window.google?.accounts?.id?.disableAutoSelect()
  } catch {
    // GIS not loaded (e.g. offline) — local sign-out already done
  }
}
