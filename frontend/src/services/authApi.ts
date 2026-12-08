const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

export interface LoginResult {
  id: number
  token: string
  email: string
  username: string
  role: string
  accountType?: number
  status?: number
}

export interface RegisterResult {
  id: number
  username: string
  email: string
  role: string
}

async function postJson<T>(path: string, body: unknown): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  let data: ApiResponse<T>
  try {
    data = await response.json() as ApiResponse<T>
  } catch {
    if (!response.ok) {
      throw new Error(
        `Authentication service returned HTTP ${response.status}. Check the backend configuration and database migrations.`
      )
    }
    throw new Error('The authentication service returned an invalid response.')
  }

  if (!response.ok) {
    throw new Error(data.message || `Authentication failed (${response.status}).`)
  }
  return data
}

export function loginUser(usernameOrEmail: string, password: string): Promise<ApiResponse<LoginResult>> {
  return postJson('/api/authentication/login', { email: usernameOrEmail, password })
}

export function registerUser(
  username: string,
  email: string,
  password: string,
  role: string,
): Promise<ApiResponse<RegisterResult>> {
  return postJson('/api/authentication/register', { username, email, password, role })
}

export function googleLogin(credential: string): Promise<ApiResponse<LoginResult>> {
  return postJson('/api/authentication/google', { credential })
}

export function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const base64Url = token.split('.')[1]
    if (!base64Url) return null
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch {
    return null
  }
}
