import { memo, useMemo, useState } from 'react';
import { m } from 'framer-motion';
import { AlertTriangle, FileText, Plus, Trash2 } from 'lucide-react';
import { mapStatusBadge } from '../../engine/helpers';
import { useGitLabStore } from '../../store/useGitLabStore';

const CRAFT_EASE = [0.22, 1, 0.36, 1] as const;

function getStatusTitle(status: string): string {
  switch (status) {
    case 'untracked':
      return 'Untracked file';
    case 'modified':
      return 'Modified file';
    case 'deleted':
      return 'Deleted file';
    case 'renamed':
      return 'Renamed file';
    case 'conflicted':
      return 'Merge conflict';
    default:
      return 'Clean file';
  }
}

export const WorkingZone = memo(function WorkingZone() {
  const initialized = useGitLabStore((s) => s.repoState.initialized);
  const workingTree = useGitLabStore((s) => s.repoState.workingTree);
  const isActive = useGitLabStore((s) => s.activeAnimation?.activeZones.includes('working') ?? false);
  const animatingFiles = useGitLabStore((s) => s.activeAnimation?.files);
  const upsertWorkingFile = useGitLabStore((s) => s.upsertWorkingFile);
  const deleteWorkingFile = useGitLabStore((s) => s.deleteWorkingFile);
  const setInspectedFile = useGitLabStore((s) => s.setInspectedFile);
  const setConflictModalPath = useGitLabStore((s) => s.setConflictModalPath);
  const runCommand = useGitLabStore((s) => s.runCommand);

  const [isAdding, setIsAdding] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileContent, setNewFileContent] = useState('');

  const files = useMemo(
    () => Object.values(workingTree).sort((a, b) => a.path.localeCompare(b.path)),
    [workingTree],
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    upsertWorkingFile(newFileName.trim(), newFileContent || `// ${newFileName.trim()}\n`);
    setNewFileName('');
    setNewFileContent('');
    setIsAdding(false);
  };

  return (
    <section
      aria-label="Working directory"
      className={`flex min-w-0 flex-col rounded-2xl border bg-[var(--bg-card)] p-3 transition-[border-color] duration-200 ease-craft ${
        isActive ? 'border-[var(--zone-working)]' : 'border-[var(--border-hairline)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--zone-working-bg)] font-mono text-[11px] font-medium text-[var(--zone-working)] tabular-nums"
          >
            1
          </span>
          <h3 className="truncate text-sm font-medium text-[var(--text-primary)]">
            Working directory
          </h3>
        </div>
        <span className="shrink-0 font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {files.length}
        </span>
      </div>

      <div className="mt-2.5 flex-1 space-y-1.5 overflow-y-auto">
        {files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-hairline)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
            Empty
          </div>
        ) : (
          files.map((file) => {
            const isConflicted = file.status === 'conflicted';
            const isDirty = file.status !== 'clean';
            const isAnimatingFile = animatingFiles?.includes(file.path);

            return (
              <m.div
                key={file.path}
                initial={isAnimatingFile ? { opacity: 0.4, y: -4 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: CRAFT_EASE }}
                className={`group flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition-[border-color] duration-150 ${
                  isConflicted
                    ? 'border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)]'
                    : isDirty
                      ? 'border-[var(--zone-working-border)] bg-[var(--bg-page)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-page)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    isConflicted ? setConflictModalPath(file.path) : setInspectedFile(file.path)
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  {isConflicted ? (
                    <AlertTriangle
                      size={16}
                      strokeWidth={1.5}
                      className="shrink-0 text-[var(--semantic-danger)]"
                    />
                  ) : (
                    <FileText
                      size={16}
                      strokeWidth={1.5}
                      className="shrink-0 text-[var(--text-muted)]"
                    />
                  )}
                  <span
                    className={`truncate font-mono text-xs ${
                      file.status === 'deleted'
                        ? 'text-[var(--text-muted)] line-through'
                        : 'text-[var(--text-primary)]'
                    }`}
                    title={file.path}
                  >
                    {file.path}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {isDirty && (
                    <span
                      title={getStatusTitle(file.status)}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                        isConflicted
                          ? 'border border-[var(--semantic-danger-border)] bg-[var(--bg-card)] text-[var(--semantic-danger)]'
                          : 'bg-[var(--zone-working-bg)] text-[var(--zone-working)]'
                      }`}
                    >
                      {mapStatusBadge(file.status)}
                    </span>
                  )}

                  {isConflicted ? (
                    <button
                      type="button"
                      onClick={() => setConflictModalPath(file.path)}
                      className="h-6 rounded-md border border-[var(--semantic-danger-border)] bg-[var(--bg-card)] px-2 text-[11px] font-medium text-[var(--semantic-danger)] hover:bg-[var(--bg-raised)]"
                    >
                      Resolve
                    </button>
                  ) : (
                    <>
                      {initialized && isDirty && (
                        <button
                          type="button"
                          onClick={() => runCommand(`git add ${file.path}`)}
                          title={`Stage ${file.path}`}
                          className="h-6 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-1.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                        >
                          add
                        </button>
                      )}
                      {file.status !== 'deleted' && (
                        <button
                          type="button"
                          onClick={() => deleteWorkingFile(file.path)}
                          aria-label={`Delete ${file.path}`}
                          title={`Delete ${file.path}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] opacity-75 transition-opacity hover:bg-[var(--bg-card)] hover:text-[var(--semantic-danger)] hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </m.div>
            );
          })
        )}
      </div>

      {isAdding ? (
        <form onSubmit={handleCreate} className="mt-2.5 space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5">
          <input
            type="text"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            placeholder="notes.txt"
            aria-label="New filename"
            className="h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 font-mono text-xs text-[var(--text-primary)] focus:outline-none"
            autoFocus
          />
          <textarea
            value={newFileContent}
            onChange={(e) => setNewFileContent(e.target.value)}
            placeholder="File content"
            aria-label="New file content"
            rows={2}
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2 font-mono text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="h-7 rounded-md px-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-7 rounded-md bg-[var(--primary-btn-bg)] px-3 text-xs font-medium text-[var(--primary-btn-ink)]"
            >
              Create
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-transparent text-xs font-medium text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:border-[var(--text-muted)] hover:bg-[var(--bg-page)] hover:text-[var(--text-primary)]"
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>New file</span>
        </button>
      )}
    </section>
  );
});
