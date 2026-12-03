import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';

export function DangerConfirmModal() {
  const pending = useGitLabStore((s) => s.pendingConfirmation);
  const confirm = useGitLabStore((s) => s.confirmPendingDangerCommand);
  const cancel = useGitLabStore((s) => s.cancelPendingDangerCommand);

  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending, cancel]);

  if (!pending) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="danger-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--semantic-danger-border)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-floating)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[var(--semantic-danger)]">
            <AlertTriangle size={18} strokeWidth={1.5} aria-hidden="true" />
            <h2 id="danger-modal-title" className="text-base font-medium text-[var(--text-primary)]">
              {pending.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={cancel}
            aria-label="Cancel destructive command"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <p className="mt-3 text-sm text-[var(--text-secondary)]">{pending.message}</p>

        <div className="mt-4 rounded-xl border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] p-3">
          <p className="font-mono text-xs text-[var(--text-primary)]">{pending.command}</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
            {pending.consequences.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        <p className="mt-3 text-xs text-[var(--text-muted)]">
          Inside this lab you can always press Undo afterward, though real Git cannot recover discarded uncommitted edits.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={cancel}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 ease-craft hover:border-[var(--border-strong)]"
          >
            Cancel safely
          </button>
          <button
            type="button"
            onClick={confirm}
            className="h-9 rounded-lg bg-[var(--semantic-danger)] px-4 text-xs font-medium text-white transition-opacity duration-150 ease-craft hover:opacity-90"
          >
            Run command anyway
          </button>
        </div>
      </div>
    </div>
  );
}
