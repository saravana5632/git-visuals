import { memo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { CommitDagSvg } from '../graph/CommitDagSvg';
import { StashDrawer } from '../graph/StashDrawer';
import { useGitLabStore } from '../../store/useGitLabStore';

export const LocalRepoZone = memo(function LocalRepoZone() {
  const initialized = useGitLabStore((s) => s.repoState.initialized);
  const mergeState = useGitLabStore((s) => s.repoState.mergeState);
  const commits = useGitLabStore((s) => s.repoState.commits);
  const isActive = useGitLabStore((s) => s.activeAnimation?.activeZones.includes('local') ?? false);
  const runCommand = useGitLabStore((s) => s.runCommand);
  const setConflictModalPath = useGitLabStore((s) => s.setConflictModalPath);

  const commitCount = Object.keys(commits).length;

  return (
    <section
      aria-label="Local repository"
      className={`flex min-w-0 flex-col rounded-2xl border bg-[var(--bg-card)] p-3 transition-[border-color] duration-200 ease-craft ${
        isActive ? 'border-[var(--zone-local)]' : 'border-[var(--border-hairline)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--zone-local-bg)] font-mono text-[11px] font-medium text-[var(--zone-local)] tabular-nums"
          >
            3
          </span>
          <h3 className="truncate text-sm font-medium text-[var(--text-primary)]">
            Local repository
          </h3>
        </div>
        <span className="shrink-0 font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {commitCount}
        </span>
      </div>

      {mergeState?.inProgress && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--semantic-danger)]">
            <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0" />
            <span>
              {mergeState.mode === 'rebase' ? 'Rebase' : 'Merge'} paused (
              {mergeState.conflictedPaths.length} conflict)
            </span>
          </div>
          {mergeState.conflictedPaths[0] ? (
            <button
              type="button"
              onClick={() => setConflictModalPath(mergeState.conflictedPaths[0])}
              className="rounded-md border border-[var(--semantic-danger-border)] bg-[var(--bg-card)] px-2 py-0.5 font-medium text-[var(--semantic-danger)] hover:bg-[var(--bg-raised)]"
            >
              Resolve
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                runCommand(
                  mergeState.mode === 'rebase'
                    ? 'git rebase --continue'
                    : 'git commit -m "Complete merge"',
                )
              }
              className="rounded-md bg-[var(--primary-btn-bg)] px-2 py-0.5 font-medium text-[var(--primary-btn-ink)]"
            >
              Finish
            </button>
          )}
        </div>
      )}

      <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2.5">
        {!initialized ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] p-4 text-center">
            <p className="text-xs text-[var(--text-muted)]">
              Not initialized
            </p>
            <button
              type="button"
              onClick={() => runCommand('git init')}
              className="h-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 font-mono text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              git init
            </button>
          </div>
        ) : (
          <>
            <CommitDagSvg />
            <StashDrawer />
          </>
        )}
      </div>
    </section>
  );
});
