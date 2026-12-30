import { ModalDialog } from '../common/ModalDialog.jsx'

export function GeneratingModal({ open, statusMessage }) {
  return (
    <ModalDialog
      open={open}
      className="generating"
      ariaLabelledBy="generation-title"
      preventCancel
    >
      <div className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <h2 id="generation-title" role="status">
        {statusMessage || 'Preparing speech…'}
      </h2>
      <p>Please wait while we create your audio.</p>
    </ModalDialog>
  )
}
