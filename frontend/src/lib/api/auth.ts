import { apiClient, setCsrfToken } from './client'

export interface AuthUser {
  id: string
  email: string
}

export interface AuthSession {
  user: AuthUser
  csrf_token: string
}

interface ApiResponse<T> {
  data: T
}

export async function fetchCurrentSession(
  signal?: AbortSignal,
): Promise<AuthSession> {
  const response = await apiClient.get<ApiResponse<AuthSession>>(
    '/api/auth/me',
    { signal },
  )
  setCsrfToken(response.data.csrf_token)
  return response.data
}

export async function login(
  email: string,
  password: string,
): Promise<AuthSession> {
  const response = await apiClient.post<ApiResponse<AuthSession>>(
    '/api/auth/login',
    { email, password },
  )
  setCsrfToken(response.data.csrf_token)
  return response.data
}

export async function register(
  email: string,
  password: string,
): Promise<AuthSession> {
  const response = await apiClient.post<ApiResponse<AuthSession>>(
    '/api/auth/register',
    { email, password },
  )
  setCsrfToken(response.data.csrf_token)
  return response.data
}

export async function logout(): Promise<void> {
  await apiClient.post('/api/auth/logout')
  setCsrfToken(null)
}
