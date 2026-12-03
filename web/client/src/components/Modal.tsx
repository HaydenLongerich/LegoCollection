import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { Button } from './ui';

interface ModalProps {
  eyebrow: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
  headerAction?: ReactNode;
  wide?: boolean;
  /** When set, the body is a form and Enter submits it. */
  onSubmit?: () => void;
}

/** Native modal <dialog>: focus trap, Escape to close and inert background come for free. */
export function Modal({ eyebrow, title, onClose, children, footer, headerAction, wide = false, onSubmit }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', ''); // environments without <dialog> support
  }, []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit?.();
  };

  const content = (
    <>
      <div className="dialog__head">
        <div>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>
            {eyebrow}
          </div>
          <h2>{title}</h2>
        </div>
        {headerAction}
      </div>
      <div className="dialog__body">{children}</div>
      <div className="dialog__foot">{footer}</div>
    </>
  );

  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? ' dialog--wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {onSubmit ? (
        <form className="dialog__inner" onSubmit={handleSubmit} noValidate>
          {content}
        </form>
      ) : (
        <div className="dialog__inner">{content}</div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      eyebrow="Please confirm"
      title={title}
      onClose={onClose}
      onSubmit={onConfirm}
      footer={
        <>
          <Button variant={danger ? 'danger' : 'primary'} type="submit" disabled={busy}>
            {confirmLabel}
          </Button>
          <Button variant="soft" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div style={{ whiteSpace: 'pre-line' }}>{message}</div>
    </Modal>
  );
}
