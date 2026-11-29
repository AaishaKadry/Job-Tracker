import { useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from './Button'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  confirmDisabled?: boolean
  isWorking?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmDisabled = false,
  isWorking = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const onCancelRef = useRef(onCancel)
  const isWorkingRef = useRef(isWorking)

  useLayoutEffect(() => {
    onCancelRef.current = onCancel
    isWorkingRef.current = isWorking
  }, [isWorking, onCancel])

  useEffect(() => {
    if (!open) return

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current
      ?.querySelector<HTMLButtonElement>('button:not([disabled])')
      ?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isWorkingRef.current) {
        onCancelRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const dialog = dialogRef.current
      if (!dialog) return

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (!first || !last) {
        event.preventDefault()
        dialog.focus()
      } else if (
        event.shiftKey &&
        (document.activeElement === first || !dialog.contains(document.activeElement))
      ) {
        event.preventDefault()
        last.focus()
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !dialog.contains(document.activeElement))
      ) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/35 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isWorking) onCancel()
      }}
    >
      <section
        ref={dialogRef}
        aria-describedby="confirm-dialog-description"
        aria-labelledby="confirm-dialog-title"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
        role="alertdialog"
        tabIndex={-1}
      >
        <h2 className="text-lg font-semibold text-foreground" id="confirm-dialog-title">
          {title}
        </h2>
        <p
          className="mt-2 text-sm leading-6 text-muted-foreground"
          id="confirm-dialog-description"
        >
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button
            disabled={isWorking}
            onClick={onCancel}
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={isWorking || confirmDisabled}
            onClick={onConfirm}
            variant="primary"
          >
            {isWorking ? 'Deleting…' : confirmLabel}
          </Button>
        </div>
      </section>
    </div>
  )
}
