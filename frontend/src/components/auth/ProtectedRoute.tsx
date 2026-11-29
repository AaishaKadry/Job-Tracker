import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './authContext'
import { ErrorState, LoadingState } from '../feedback/StatePanel'
import { Card, CardContent } from '../ui/Card'
import { PageHeader } from '../layout/PageHeader'

export function ProtectedRoute() {
  const { status, bootstrapError, retryBootstrap } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <LoadingState label="Checking your session" />
  }
  if (status === 'error') {
    return (
      <>
        <PageHeader
          description="JobTrack could not verify your account session."
          title="Connection problem"
        />
        <Card>
          <CardContent className="pt-4">
            <ErrorState
              description={bootstrapError ?? 'Unable to verify your session.'}
              onRetry={retryBootstrap}
            />
          </CardContent>
        </Card>
      </>
    )
  }
  if (status !== 'authenticated') {
    return <Navigate replace state={{ from: location }} to="/login" />
  }
  return <Outlet />
}

export function GuestRoute() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <LoadingState label="Checking your session" />
  if (status === 'authenticated') {
    const state = location.state
    const destination =
      typeof state === 'object' &&
      state !== null &&
      'from' in state &&
      typeof state.from === 'object' &&
      state.from !== null &&
      'pathname' in state.from &&
      typeof state.from.pathname === 'string'
        ? state.from.pathname
        : '/'
    return <Navigate replace to={destination} />
  }
  return <Outlet />
}
