/**
 * Shared API base URL resolution and validation.
 *
 * Ensures all frontend HTTP requests resolve against the configured backend
 * origin in production and never silently fall back to a relative frontend URL.
 */

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim()

export function normalizeApiBaseUrl(rawValue: string): string {
  const trimmed = rawValue.trim()
  if (!trimmed) {
    return ''
  }

  if (trimmed.startsWith('VITE_API_BASE_URL=')) {
    throw new Error(
      'Invalid VITE_API_BASE_URL configuration: remove the "VITE_API_BASE_URL=" prefix from the environment variable value.'
    )
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error(
      `Invalid VITE_API_BASE_URL configuration ("${trimmed}"). Expected a full http(s) backend URL.`
    )
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Invalid VITE_API_BASE_URL protocol ("${parsed.protocol}"). Expected http: or https:.`
    )
  }

  return trimmed.replace(/\/+$/, '')
}

export function getApiBaseUrl(): string {
  const baseUrl = normalizeApiBaseUrl(RAW_API_BASE_URL)

  if (import.meta.env.PROD && !baseUrl) {
    throw new Error(
      'Missing VITE_API_BASE_URL in production build. Configure VITE_API_BASE_URL for both Production and Preview deployments and redeploy.'
    )
  }

  return baseUrl
}

export function buildApiUrl(endpoint: string): string {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const baseUrl = getApiBaseUrl()
  const finalUrl = `${baseUrl}${normalizedEndpoint}`

  if (import.meta.env.PROD && !/^https?:\/\//i.test(finalUrl)) {
    throw new Error(
      `Refusing relative API request ("${finalUrl}") in production. VITE_API_BASE_URL must point to the backend origin.`
    )
  }

  return finalUrl
}
