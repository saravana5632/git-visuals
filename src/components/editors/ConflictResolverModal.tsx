import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';

export function ConflictResolverModal() {
  const conflictPath = useGitLabStore((s) => s.conflictModalPath);
  const setConflictModalPath = useGitLabStore((s) => s.setConflictModalPath);
  const repoState = useGitLabStore((s) => s.repoState);
  const saveConflictResolution = useGitLabStore((s) => s.saveConflictResolution);

  const file = conflictPath ? repoState.workingTree[conflictPath] : undefined;
  const conflict = file?.conflict;
  const [resolvedText, setResolvedText] = useState('');

  useEffect(() => {
    if (file) {
      setResolvedText(file.content);
    }
  }, [file]);

  useEffect(() => {
    if (!conflictPath) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConflictModalPath(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [conflictPath, setConflictModalPath]);

  if (!conflictPath || !file || !conflict) return null;

  const oursLines = conflict.oursContent.split('\n');
  const theirsLines = conflict.theirsContent.split('\n');
  const hasMarkers =
    resolvedText.includes('<<<<<<<') ||
    resolvedText.includes('=======') ||
    resolvedText.includes('>>>>>>>');

  const acceptBoth = () => {
    const merged = [
      ...new Set([...oursLines, ...theirsLines]),
    ].join('\n');
    setResolvedText(merged);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-floating)]">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} strokeWidth={1.5} className="text-[var(--semantic-danger)]" />
              <h2 id="conflict-modal-title" className="text-base font-medium text-[var(--text-primary)]">
                Resolve merge conflict: <code className="font-mono">{conflictPath}</code>
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Conflicting edits between {conflict.oursLabel} and {conflict.theirsLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConflictModalPath(null)}
            aria-label="Close conflict resolver"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
              <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]">
                Current ({conflict.oursLabel})
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
                {oursLines.map((line, i) => {
                  const differs = theirsLines[i] !== line;
                  return (
                    <div
                      key={i}
                      className={
                        differs
                          ? 'bg-[var(--semantic-danger-bg)] px-1 text-[var(--text-primary)]'
                          : 'px-1 text-[var(--text-secondary)]'
                      }
                    >
                      <span className="mr-3 select-none text-[var(--text-muted)] tabular-nums">
                        {i + 1}
                      </span>
                      {line}
                    </div>
                  );
                })}
              </pre>
            </div>

            <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
              <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]">
                Incoming ({conflict.theirsLabel})
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
                {theirsLines.map((line, i) => {
                  const differs = oursLines[i] !== line;
                  return (
                    <div
                      key={i}
                      className={
                        differs
                          ? 'bg-[var(--zone-staging-bg)] px-1 text-[var(--text-primary)]'
                          : 'px-1 text-[var(--text-secondary)]'
                      }
                    >
                      <span className="mr-3 select-none text-[var(--text-muted)] tabular-nums">
                        {i + 1}
                      </span>
                      {line}
                    </div>
                  );
                })}
              </pre>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="conflict-result-editor" className="text-xs font-medium text-[var(--text-secondary)]">
                Result preview (remove &lt;&lt;&lt;&lt;&lt;&lt;&lt; / ======= / &gt;&gt;&gt;&gt;&gt;&gt;&gt; markers)
              </label>
              {hasMarkers && (
                <span className="font-mono text-[11px] text-[var(--semantic-danger)]">
                  Markers still present
                </span>
              )}
            </div>
            <textarea
              id="conflict-result-editor"
              value={resolvedText}
              onChange={(e) => setResolvedText(e.target.value)}
              rows={6}
              className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--border-strong)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-6 py-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setResolvedText(conflict.oursContent)}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              Accept current
            </button>
            <button
              type="button"
              onClick={() => setResolvedText(conflict.theirsContent)}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              Accept incoming
            </button>
            <button
              type="button"
              onClick={acceptBoth}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              Accept both
            </button>
          </div>

          <button
            type="button"
            disabled={hasMarkers}
            onClick={() => saveConflictResolution(conflictPath, resolvedText)}
            className="h-8 rounded-lg bg-[var(--primary-btn-bg)] px-4 text-xs font-medium text-[var(--primary-btn-ink)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Save resolution
          </button>
        </div>
      </div>
    </div>
  );
}
