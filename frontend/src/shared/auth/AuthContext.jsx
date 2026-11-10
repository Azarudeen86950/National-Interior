import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { api, refreshAccessToken, setAccessToken, setSessionExpiredHandler } from '@/shared/api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const queryClient = useQueryClient()

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'admin' })
  }, [queryClient])

  // Restore the session from the refresh cookie on page load.
  useEffect(() => {
    setSessionExpiredHandler(clearSession)
    refreshAccessToken()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [clearSession])

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login/', { email, password })
    setAccessToken(res.data.access)
    setUser(res.data.user)
    return res.data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout/')
    } finally {
      clearSession()
    }
  }, [clearSession])

  const hasRole = useCallback((...roles) => !!user && roles.includes(user.role), [user])

  const value = useMemo(() => ({ user, setUser, loading, login, logout, hasRole }), [user, loading, login, logout, hasRole])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

export function RequireAuth({ children, roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="ad-boot"><span className="ad-spin" /></div>
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/admin" replace />
  return children
}
