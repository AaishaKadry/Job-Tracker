import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

function ConfirmDialogHarness() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button onClick={() => setOpen(true)} type="button">
        Open confirmation
      </button>
      <ConfirmDialog
        confirmLabel="Delete"
        description="This action cannot be undone."
        onCancel={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
        open={open}
        title="Delete record?"
      />
    </>
  )
}

describe('ConfirmDialog keyboard accessibility', () => {
  it('moves focus into the dialog, traps it, and restores it when closed', async () => {
    const user = userEvent.setup()
    render(<ConfirmDialogHarness />)

    const trigger = screen.getByRole('button', { name: 'Open confirmation' })
    await user.click(trigger)

    const cancelButton = screen.getByRole('button', { name: 'Cancel' })
    const confirmButton = screen.getByRole('button', { name: 'Delete' })
    expect(cancelButton).toBe(document.activeElement)

    await user.tab({ shift: true })
    expect(confirmButton).toBe(document.activeElement)

    await user.tab()
    expect(cancelButton).toBe(document.activeElement)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(trigger).toBe(document.activeElement)
  })
})
