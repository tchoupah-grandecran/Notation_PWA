import { useEffect } from 'react';
import { UI_LAYERS } from '../uiLayers';

/** Shared responsive shell for app dialogs: bottom sheet on phones, centered panel on larger screens. */
export function ModalShell({
  children,
  onClose,
  labelledBy,
  label,
  panelRef,
  zIndex = UI_LAYERS.modal,
  panelClassName = '',
  overlayClassName = '',
  closeOnBackdrop = true,
  closeOnEscape = true,
  safeArea = true,
  scrollable = true,
}) {
  useEffect(() => {
    if (!closeOnEscape) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeOnEscape, onClose]);

  return (
    <div
      className={`fixed inset-0 flex items-end justify-center px-0 pt-3 sm:items-center sm:px-5 sm:py-6 ${overlayClassName}`}
      style={{ zIndex }}
    >
      <div
        className="app-modal-backdrop absolute inset-0"
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : label}
        className={`app-modal-panel relative max-h-[92dvh] w-full ${scrollable ? 'overflow-y-auto' : 'overflow-hidden'} rounded-t-[24px] border border-b-0 sm:rounded-[24px] sm:border-b ${panelClassName}`}
        style={safeArea ? { paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' } : undefined}
      >
        {children}
      </section>
    </div>
  );
}
