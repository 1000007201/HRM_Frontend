import { createAuthClient } from 'better-auth/react'
import { organizationClient } from 'better-auth/client/plugins'

// In production Caddy serves both the SPA and the API on the same origin,
// so "/api" (relative) works everywhere. Override for split-origin setups.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

// Better Auth needs a full origin, not a relative path. Its default
// basePath is "/api/auth", which matches the backend's auth routes.
const authBaseURL = API_BASE_URL.startsWith('http')
  ? new URL(API_BASE_URL).origin
  : window.location.origin

export const authClient = createAuthClient({
  baseURL: authBaseURL,
  plugins: [organizationClient()],
})
