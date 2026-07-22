import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

export function Modal({ children, title, onClose }: { children: ReactNode; title: string; onClose: () => void }) {
  const modalRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    modalRef.current?.focus();
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape" || event.defaultPrevented) {
      return;
    }

    event.preventDefault();
    onClose();
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section aria-modal="true" className="modal" onKeyDown={handleKeyDown} ref={modalRef} role="dialog" tabIndex={-1}>
        <header className="modal-header">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={onClose} type="button">
            x
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function Toolbar<TMode extends string>({ mode, modes, onModeChange, onPrevious, onToday, onNext, afterDateActions }: ToolbarProps<TMode>) {
  return (
    <div className="toolbar">
      <div className="segmented-control">
        {modes.map((item) => (
          <button className={mode === item.value ? "active" : ""} key={item.value} onClick={() => onModeChange(item.value)} type="button">
            {item.label}
          </button>
        ))}
      </div>
      <div className="date-action-stack">
        <div className="date-actions">
          <button onClick={onPrevious} type="button" aria-label="Previous">
            ←
          </button>
          <button onClick={onToday} type="button">
            Today
          </button>
          <button onClick={onNext} type="button" aria-label="Next">
            →
          </button>
        </div>
        {afterDateActions}
      </div>
    </div>
  );
}

type ToolbarProps<TMode extends string> = {
  mode: TMode;
  modes: Array<{ value: TMode; label: string }>;
  onModeChange: (mode: TMode) => void;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  afterDateActions?: ReactNode;
};

export function DateInputRow({
  children,
  disabled = false,
  nextDisabled = false,
  previousDisabled = false,
  onNext,
  onPrevious
}: {
  children: ReactNode;
  disabled?: boolean;
  nextDisabled?: boolean;
  previousDisabled?: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) {
  return (
    <div className="date-input-row">
      {children}
      <button aria-label="Previous date" disabled={disabled || previousDisabled} onClick={onPrevious} type="button">
        ←
      </button>
      <button aria-label="Next date" disabled={disabled || nextDisabled} onClick={onNext} type="button">
        →
      </button>
    </div>
  );
}

export function StatusPanel({ error, loading, onRetry }: { error: string | null; loading: boolean; onRetry: () => void }) {
  if (loading) {
    return <div className="status-panel">Loading</div>;
  }

  if (error) {
    return (
      <div className="status-panel error">
        <span>Failed to load</span>
        <button onClick={onRetry} type="button">
          Retry
        </button>
      </div>
    );
  }

  return null;
}


export function submitFormOnCtrlEnter(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key !== "Enter" || !event.ctrlKey) {
    return;
  }

  event.preventDefault();
  event.currentTarget.requestSubmit();
}
