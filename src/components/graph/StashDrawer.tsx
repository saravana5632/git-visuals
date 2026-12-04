import { useEffect, useState } from 'react';
import { Archive, ChevronDown, ChevronRight, Trash2, Upload } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';

export function StashDrawer() {
  const stashes = useGitLabStore((s) => s.repoState.stashes);
  const runCommand = useGitLabStore((s) => s.runCommand);
  const [expanded, setExpanded] = useState(stashes.length > 0);

  useEffect(() => {
    setExpanded(stashes.length > 0);
  }, [stashes.length]);

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="flex h-8 w-full items-center justify-between px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <span className="flex items-center gap-2">
          <Archive size={16} strokeWidth={1.5} className="text-[var(--text-muted)]" />
          <span>Stash</span>
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            ({stashes.length})
          </span>
        </span>
        {expanded ? (
          <ChevronDown size={16} strokeWidth={1.5} />
        ) : (
          <ChevronRight size={16} strokeWidth={1.5} />
        )}
      </button>

      {expanded && (
        <div className="border-t border-[var(--border-hairline)] p-2">
          {stashes.length === 0 ? (
            <p className="px-1 py-0.5 text-[11px] text-[var(--text-muted)]">
              No stashed changes
            </p>
          ) : (
            <ul className="space-y-1.5">
              {stashes.map((entry) => (
                <li
                  key={`${entry.index}-${entry.baseCommitId}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                      stash@{`{${entry.index}}`}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {entry.branchName}: {entry.message}
                    </p>
                  </div>
                  {entry.index === 0 && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => runCommand('git stash pop')}
                        title="Pop stash@{0}"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-[11px] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                      >
                        <Upload size={16} strokeWidth={1.5} />
                        <span>Pop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => runCommand('git stash drop')}
                        title="Drop stash@{0}"
                        aria-label="Drop stash entry"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 size={16} strokeWidth={1.5} />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
