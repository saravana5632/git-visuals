import { AlertTriangle } from 'lucide-react';
import { CommitDagSvg } from '../graph/CommitDagSvg';
import { StashDrawer } from '../graph/StashDrawer';
import { useGitLabStore } from '../../store/useGitLabStore';

export function LocalRepoZone() {
  const repoState = useGitLabStore((s) => s.repoState);
  const activeAnimation = useGitLabStore((s) => s.activeAnimation);
  const runCommand = useGitLabStore((s) => s.runCommand);
  const setConflictModalPath = useGitLabStore((s) => s.setConflictModalPath);

  const isActive = activeAnimation?.activeZones.includes('local');
  const commitCount = Object.keys(repoState.commits).length;

  return (
    <section
      aria-label="Local repository"
      className={`flex min-w-0 flex-col rounded-2xl border bg-[var(--bg-card)] p-4 transition-colors duration-200 ease-craft ${
        isActive ? 'border-[var(--zone-local)]' : 'border-[var(--border-hairline)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--zone-local)]" />
          <h3 className="text-sm font-medium text-[var(--text-primary)]">Local repository</h3>
        </div>
        <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {commitCount}
        </span>
      </div>

      {repoState.mergeState?.inProgress && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--semantic-danger)]">
            <AlertTriangle size={14} strokeWidth={1.5} />
            <span>
              {repoState.mergeState.mode === 'rebase' ? 'Rebase' : 'Merge'} paused (
              {repoState.mergeState.conflictedPaths.length} conflict)
            </span>
          </div>
          {repoState.mergeState.conflictedPaths[0] ? (
            <button
              type="button"
              onClick={() => setConflictModalPath(repoState.mergeState!.conflictedPaths[0])}
              className="rounded border border-[var(--semantic-danger-border)] bg-[var(--bg-card)] px-2 py-0.5 font-medium text-[var(--semantic-danger)]"
            >
              Resolve
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                runCommand(
                  repoState.mergeState?.mode === 'rebase'
                    ? 'git rebase --continue'
                    : 'git commit -m "Complete merge"',
                )
              }
              className="rounded bg-[var(--primary-btn-bg)] px-2 py-0.5 font-medium text-[var(--primary-btn-ink)]"
            >
              Finish
            </button>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
        {!repoState.initialized ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] p-4 text-center">
            <p className="text-xs text-[var(--text-muted)]">
              Not initialized
            </p>
            <button
              type="button"
              onClick={() => runCommand('git init')}
              className="h-7 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 font-mono text-xs text-[var(--text-primary)] hover:border-[var(--border-strong)]"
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
}
