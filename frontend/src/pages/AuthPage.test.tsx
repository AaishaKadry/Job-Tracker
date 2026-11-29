import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api/client'
import { AuthPage } from './AuthPage'

const { login, register } = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
}))

vi.mock('../components/auth/authContext', () => ({
  useAuth: () => ({ login, register }),
}))

function renderAuthPage(mode: 'login' | 'register') {
  return render(
    <MemoryRouter>
      <AuthPage mode={mode} />
    </MemoryRouter>,
  )
}

describe('AuthPage request validation', () => {
  beforeEach(() => {
    login.mockReset()
    register.mockReset()
    register.mockRejectedValue(
      new ApiError(422, {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: [
          {
            location: ['body', 'email'],
            message: 'Enter a valid email address.',
          },
        ],
      }),
    )
  })

  it('shows an email validation error without sending an invalid login request', async () => {
    const user = userEvent.setup()
    renderAuthPage('login')

    await user.type(screen.getByLabelText('Email'), 'invalid-email')
    await user.type(screen.getByLabelText('Password'), 'password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
    expect(login).not.toHaveBeenCalled()
  })

  it('shows password mismatch next to confirmation without sending registration', async () => {
    const user = userEvent.setup()
    renderAuthPage('register')

    await user.type(screen.getByLabelText('Email'), 'learner@example.test')
    await user.type(screen.getByLabelText('Password'), 'a-valid-password-123')
    await user.type(screen.getByLabelText('Confirm password'), 'a-different-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('The passwords do not match.')).toBeTruthy()
    expect(register).not.toHaveBeenCalled()
  })

  it('maps backend request-validation details to the relevant field', async () => {
    const user = userEvent.setup()
    renderAuthPage('register')

    await user.type(screen.getByLabelText('Email'), 'learner@example.test')
    await user.type(screen.getByLabelText('Password'), 'a-valid-password-123')
    await user.type(screen.getByLabelText('Confirm password'), 'a-valid-password-123')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')
  })
})
