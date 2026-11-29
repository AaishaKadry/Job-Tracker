import { BriefcaseBusiness, LoaderCircle, LogIn, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../components/auth/authContext'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { FormField, Input } from '../components/ui/FormField'
import { ApiError } from '../lib/api/client'

type AuthMode = 'login' | 'register'
type AuthField = 'email' | 'password' | 'confirmPassword'

interface AuthFieldErrors {
  email?: string
  password?: string
  confirmPassword?: string
}

function validationFieldErrors(error: ApiError): AuthFieldErrors {
  if (!Array.isArray(error.details)) return {}

  return error.details.reduce<AuthFieldErrors>((fieldErrors, detail) => {
    if (typeof detail !== 'object' || detail === null || !('location' in detail)) {
      return fieldErrors
    }

    const location = detail.location
    if (
      !Array.isArray(location) ||
      typeof location[1] !== 'string' ||
      !('message' in detail) ||
      typeof detail.message !== 'string'
    ) {
      return fieldErrors
    }

    const field = location[1]
    if (field === 'email' || field === 'password') {
      fieldErrors[field] = detail.message
    }
    return fieldErrors
  }, {})
}

function redirectPath(locationState: unknown): string {
  if (
    typeof locationState === 'object' &&
    locationState !== null &&
    'from' in locationState &&
    typeof locationState.from === 'object' &&
    locationState.from !== null &&
    'pathname' in locationState.from &&
    typeof locationState.from.pathname === 'string'
  ) {
    return locationState.from.pathname
  }
  return '/'
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isRegistering = mode === 'register'
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const emailField = event.currentTarget.elements.namedItem('auth-email')
    const emailInput =
      emailField instanceof HTMLInputElement ? emailField : null
    const nextFieldErrors: AuthFieldErrors = {}
    if (!email.trim() || !emailInput?.checkValidity()) {
      nextFieldErrors.email = 'Enter a valid email address.'
    }
    if (isRegistering && password.length < 12) {
      nextFieldErrors.password = 'Use a password with at least 12 characters.'
    } else if (password.length > 128) {
      nextFieldErrors.password = 'Use a password with no more than 128 characters.'
    }
    if (isRegistering && password !== confirmPassword) {
      nextFieldErrors.confirmPassword = 'The passwords do not match.'
    }
    if (!isRegistering && !password) {
      nextFieldErrors.password = 'Enter your password.'
    }
    setFieldErrors(nextFieldErrors)
    if (Object.keys(nextFieldErrors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      if (isRegistering) await register(email, password)
      else await login(email, password)
      navigate(redirectPath(location.state), { replace: true })
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'VALIDATION_ERROR') {
        const serverFieldErrors = validationFieldErrors(cause)
        setFieldErrors(serverFieldErrors)
        setError(
          Object.keys(serverFieldErrors).length > 0
            ? null
            : 'Some account details are invalid. Please check your entries.',
        )
      } else {
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'Unable to connect to JobTrack. Please try again.',
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  function updateField(field: AuthField, value: string) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
    setError(null)
    if (field === 'email') setEmail(value)
    if (field === 'password') setPassword(value)
    if (field === 'confirmPassword') setConfirmPassword(value)
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          aria-label="JobTrack home"
          className="mb-7 flex items-center justify-center gap-3"
          to="/"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <BriefcaseBusiness aria-hidden="true" className="size-5" />
          </span>
          <span className="text-xl font-semibold tracking-tight text-foreground">
            JobTrack
          </span>
        </Link>
        <Card>
          <CardHeader className="pb-5">
            <div className="text-center">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                {isRegistering ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {isRegistering
                  ? 'Start organizing your job search in one place.'
                  : 'Sign in to continue to your job search workspace.'}
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <form className="grid gap-5" noValidate onSubmit={(event) => void submit(event)}>
              <FormField error={fieldErrors.email} htmlFor="auth-email" label="Email">
                <Input
                  aria-invalid={Boolean(fieldErrors.email)}
                  autoComplete="email"
                  autoFocus
                  id="auth-email"
                  maxLength={320}
                  onChange={(event) => updateField('email', event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </FormField>
              <FormField
                error={fieldErrors.password}
                htmlFor="auth-password"
                hint={isRegistering ? 'Use at least 12 characters.' : undefined}
                label="Password"
              >
                <Input
                  aria-invalid={Boolean(fieldErrors.password)}
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  id="auth-password"
                  maxLength={128}
                  minLength={isRegistering ? 12 : undefined}
                  onChange={(event) => updateField('password', event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </FormField>
              {isRegistering ? (
                <FormField
                  error={fieldErrors.confirmPassword}
                  htmlFor="auth-confirm-password"
                  label="Confirm password"
                >
                  <Input
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    autoComplete="new-password"
                    id="auth-confirm-password"
                    maxLength={128}
                    onChange={(event) =>
                      updateField('confirmPassword', event.target.value)
                    }
                    required
                    type="password"
                    value={confirmPassword}
                  />
                </FormField>
              ) : null}
              {error ? (
                <p className="rounded-lg border border-danger/20 bg-danger/5 px-3 py-2.5 text-sm text-danger" role="alert">
                  {error}
                </p>
              ) : null}
              <button
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSubmitting}
                type="submit"
              >
                {isSubmitting ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : isRegistering ? (
                  <UserPlus aria-hidden="true" className="size-4" />
                ) : (
                  <LogIn aria-hidden="true" className="size-4" />
                )}
                {isSubmitting
                  ? 'Please wait…'
                  : isRegistering
                    ? 'Create account'
                    : 'Sign in'}
              </button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {isRegistering ? 'Already have an account?' : 'New to JobTrack?'}{' '}
              <Link
                className="font-medium text-primary hover:underline"
                to={isRegistering ? '/login' : '/register'}
              >
                {isRegistering ? 'Sign in' : 'Create an account'}
              </Link>
            </p>
          </CardContent>
        </Card>
        <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">
          Your job search records are private to your account.
        </p>
      </div>
    </main>
  )
}
