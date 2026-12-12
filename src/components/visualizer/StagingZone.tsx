import { memo, useMemo } from 'react';
import { m } from 'framer-motion';
import { FileCheck2, Undo2 } from 'lucide-react';
import { getStagedChanges } from '../../engine/helpers';
import { useGitLabStore } from '../../store/useGitLabStore';

const CRAFT_EASE = [0.22, 1, 0.36, 1] as const;

export const StagingZone = memo(function StagingZone() {
  const repoState = useGitLabStore((s) => s.repoState);
  const isActive = useGitLabStore((s) => s.activeAnimation?.activeZones.includes('staging') ?? false);
  const animatingFiles = useGitLabStore((s) => s.activeAnimation?.files);
  const runCommand = useGitLabStore((s) => s.runCommand);
  const setInspectedFile = useGitLabStore((s) => s.setInspectedFile);

  const staged = useMemo(() => getStagedChanges(repoState), [repoState]);

  return (
    <section
      aria-label="Staging area"
      className={`flex min-w-0 flex-col rounded-2xl border bg-[var(--bg-card)] p-3 transition-[border-color] duration-200 ease-craft ${
        isActive ? 'border-[var(--zone-staging)]' : 'border-[var(--border-hairline)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--zone-staging-bg)] font-mono text-[11px] font-medium text-[var(--zone-staging)] tabular-nums"
          >
            2
          </span>
          <h3 className="truncate text-sm font-medium text-[var(--text-primary)]">
            Staging area
          </h3>
        </div>
        <span className="shrink-0 font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {staged.length}
        </span>
      </div>

      <div className="mt-2.5 flex-1 space-y-1.5 overflow-y-auto">
        {!repoState.initialized ? (
          <div className="rounded-xl border border-dashed border-[var(--border-hairline)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
            Uninitialized
          </div>
        ) : staged.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-hairline)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
            Nothing staged
          </div>
        ) : (
          staged.map((item) => {
            const isHighlighted = animatingFiles?.includes(item.path);
            const tag = item.change === 'deleted' ? '[D]' : '[S]';
            const tagTitle = item.change === 'deleted' ? 'Staged deletion' : 'Staged change';

            return (
              <m.div
                key={item.path}
                initial={isHighlighted ? { opacity: 0, x: -12 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.28, ease: CRAFT_EASE }}
                className="flex items-center justify-between gap-1.5 rounded-lg border border-[var(--zone-staging-border)] bg-[var(--bg-page)] px-2 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => setInspectedFile(item.path)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <FileCheck2
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 text-[var(--zone-staging)]"
                  />
                  <span
                    className={`truncate font-mono text-xs ${
                      item.change === 'deleted'
                        ? 'text-[var(--text-muted)] line-through'
                        : 'text-[var(--text-primary)]'
                    }`}
                    title={item.path}
                  >
                    {item.path}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <span
                    title={tagTitle}
                    className="rounded bg-[var(--zone-staging-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--zone-staging)]"
                  >
                    {tag}
                  </span>
                  <button
                    type="button"
                    onClick={() => runCommand(`git restore --staged ${item.path}`)}
                    title={`Unstage ${item.path}`}
                    aria-label={`Unstage ${item.path}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  >
                    <Undo2 size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </m.div>
            );
          })
        )}
      </div>

      {repoState.initialized && staged.length > 0 && (
        <button
          type="button"
          onClick={() => runCommand('git commit -m "Save staged updates"')}
          className="mt-2.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 ease-craft hover:border-[var(--zone-staging)] hover:bg-[var(--zone-staging-bg)]"
        >
          Commit staged
        </button>
      )}
    </section>
  );
});
