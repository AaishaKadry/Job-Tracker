import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  fetchCurrentSession,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type AuthUser,
} from '../../lib/api/auth'
import { ApiError, setCsrfToken, setUnauthorizedHandler } from '../../lib/api/client'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const [bootstrapKey, setBootstrapKey] = useState(0)

  const expireSession = useCallback(() => {
    setCsrfToken(null)
    setUser(null)
    setStatus('unauthenticated')
    setBootstrapError(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(expireSession)
    return () => setUnauthorizedHandler(null)
  }, [expireSession])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    fetchCurrentSession(controller.signal)
      .then((session) => {
        if (!active) return
        setUser(session.user)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return
        setCsrfToken(null)
        setUser(null)
        if (isUnauthorized(error)) {
          setStatus('unauthenticated')
        } else {
          setBootstrapError(
            error instanceof Error ? error.message : 'Unable to verify your session.',
          )
          setStatus('error')
        }
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [bootstrapKey])

  const login = useCallback(async (email: string, password: string) => {
    const session = await loginRequest(email, password)
    setUser(session.user)
    setStatus('authenticated')
    setBootstrapError(null)
  }, [])

  const register = useCallback(async (email: string, password: string) => {
    const session = await registerRequest(email, password)
    setUser(session.user)
    setStatus('authenticated')
    setBootstrapError(null)
  }, [])

  const logout = useCallback(async () => {
    await logoutRequest()
    setUser(null)
    setStatus('unauthenticated')
    setBootstrapError(null)
  }, [])

  const retryBootstrap = useCallback(() => {
    setStatus('loading')
    setBootstrapError(null)
    setBootstrapKey((key) => key + 1)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      bootstrapError,
      retryBootstrap,
      login,
      register,
      logout,
    }),
    [bootstrapError, login, logout, register, retryBootstrap, status, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
