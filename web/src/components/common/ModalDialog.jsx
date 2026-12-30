import { useEffect, useRef } from 'react'

export function ModalDialog({
  open,
  id,
  className,
  ariaLabelledBy,
  ariaDescribedBy,
  preventCancel = false,
  onClose,
  children,
}) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  const handleCancel = (event) => {
    if (preventCancel) {
      event.preventDefault()
      return
    }
    onClose?.()
  }

  return (
    <dialog
      ref={dialogRef}
      id={id}
      className={className}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      onCancel={handleCancel}
    >
      {children}
    </dialog>
  )
}
