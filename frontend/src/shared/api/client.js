import axios from 'axios'

/**
 * The access token lives only in memory. The refresh token is an httpOnly cookie
 * set by Django, so on a 401 we call /auth/refresh/ once and retry the request.
 */
let accessToken = null
let onSessionExpired = null

export const setAccessToken = (token) => {
  accessToken = token
}
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler
}

export const api = axios.create({ baseURL: '/api/v1', withCredentials: true })

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

// Several requests can 401 together; they all wait on the same refresh call.
let refreshing = null
export function refreshAccessToken() {
  refreshing ??= axios
    .post('/api/v1/auth/refresh/', null, { withCredentials: true })
    .then((res) => {
      setAccessToken(res.data.access)
      return res.data
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    const isAuthCall = original?.url?.startsWith('/auth/')
    if (error.response?.status !== 401 || !original || original._retried || isAuthCall) throw error
    original._retried = true
    try {
      await refreshAccessToken()
    } catch {
      setAccessToken(null)
      onSessionExpired?.()
      throw error
    }
    return api(original)
  },
)

/** Turns a DRF error response into one readable message. */
export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!axios.isAxiosError(error)) return fallback
  if (error.response?.status === 429) return 'Too many attempts. Please wait a little and try again.'
  const data = error.response?.data
  if (!data || typeof data !== 'object') return error.message || fallback
  if (Array.isArray(data)) return String(data[0])
  if (typeof data.detail === 'string') return data.detail
  const first = Object.entries(data)[0]
  if (!first) return fallback
  const [field, value] = first
  const msg = Array.isArray(value) ? value[0] : typeof value === 'object' ? JSON.stringify(value) : value
  return field === 'non_field_errors' ? String(msg) : `${field.replaceAll('_', ' ')}: ${msg}`
}

/** Builds a FormData body: files as-is, arrays/objects as JSON, null → '' (skipped for files). */
export function toFormData(values) {
  const fd = new FormData()
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined) return
    if (value instanceof File) fd.append(key, value)
    else if (Array.isArray(value) || (value && typeof value === 'object')) fd.append(key, JSON.stringify(value))
    else if (value === null) fd.append(key, '')
    else fd.append(key, String(value))
  })
  return fd
}
