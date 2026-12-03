import { useEffect, useState } from 'react';
import { FileCode2, GitCommit, X } from 'lucide-react';
import { computeLineDiff } from '../../engine/diff';
import { getEffectiveStagingTree, getHeadTree } from '../../engine/helpers';
import { useGitLabStore } from '../../store/useGitLabStore';

export function FileInspectorModal() {
  const repoState = useGitLabStore((s) => s.repoState);
  const inspectedFilePath = useGitLabStore((s) => s.inspectedFilePath);
  const setInspectedFile = useGitLabStore((s) => s.setInspectedFile);
  const inspectedCommitId = useGitLabStore((s) => s.inspectedCommitId);
  const setInspectedCommit = useGitLabStore((s) => s.setInspectedCommit);
  const upsertWorkingFile = useGitLabStore((s) => s.upsertWorkingFile);

  const wf = inspectedFilePath ? repoState.workingTree[inspectedFilePath] : undefined;
  const stagedEntry = inspectedFilePath ? getEffectiveStagingTree(repoState)[inspectedFilePath] : undefined;
  const headEntry = inspectedFilePath ? getHeadTree(repoState)[inspectedFilePath] : undefined;
  const commitNode = inspectedCommitId ? repoState.commits[inspectedCommitId] : undefined;

  const [draftContent, setDraftContent] = useState('');

  useEffect(() => {
    if (wf) {
      setDraftContent(wf.content);
    } else if (stagedEntry) {
      setDraftContent(stagedEntry.content);
    }
  }, [inspectedFilePath, wf, stagedEntry]);

  useEffect(() => {
    if (!inspectedFilePath && !inspectedCommitId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedFile(null);
        setInspectedCommit(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedFilePath, inspectedCommitId, setInspectedFile, setInspectedCommit]);

  if (commitNode) {
    const parentTree = commitNode.parentIds[0]
      ? repoState.commits[commitNode.parentIds[0]]?.tree ?? {}
      : {};
    const paths = Array.from(
      new Set([...Object.keys(parentTree), ...Object.keys(commitNode.tree)]),
    ).sort();

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="commit-inspector-title"
      >
        <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-floating)]">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
            <div className="flex items-center gap-2">
              <GitCommit size={16} strokeWidth={1.5} className="text-[var(--zone-local)]" />
              <h2 id="commit-inspector-title" className="font-mono text-sm font-medium text-[var(--text-primary)]">
                Commit {commitNode.id}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setInspectedCommit(null)}
              aria-label="Close commit inspector"
              className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5 text-xs">
              <p className="font-medium text-[var(--text-primary)]">{commitNode.message}</p>
              <p className="mt-1 text-[var(--text-secondary)]">Author: {commitNode.author}</p>
              <p className="mt-0.5 font-mono text-[var(--text-muted)]">
                Parents: {commitNode.parentIds.length ? commitNode.parentIds.join(', ') : '(root commit)'}
              </p>
            </div>

            <div className="space-y-3">
              {paths.map((path) => {
                const oldText = parentTree[path]?.content ?? '';
                const newText = commitNode.tree[path]?.content ?? '';
                const lines = computeLineDiff(oldText, newText);
                const changed = oldText !== newText;
                return (
                  <div key={path} className="overflow-hidden rounded-xl border border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 font-mono text-xs">
                      <span className="text-[var(--text-primary)]">{path}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {!parentTree[path]
                          ? 'added'
                          : !commitNode.tree[path]
                            ? 'deleted'
                            : changed
                              ? 'modified'
                              : 'unchanged'}
                      </span>
                    </div>
                    <pre className="overflow-x-auto bg-[var(--bg-page)] p-3 font-mono text-xs leading-relaxed">
                      {lines.map((line, i) => (
                        <div
                          key={i}
                          className={
                            line.type === 'added'
                              ? 'bg-[var(--zone-staging-bg)] text-[var(--zone-staging)]'
                              : line.type === 'removed'
                                ? 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]'
                                : 'text-[var(--text-secondary)]'
                          }
                        >
                          {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                          {line.text}
                        </div>
                      ))}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!inspectedFilePath) return null;

  const baseText = headEntry?.content ?? '';
  const diffLines = computeLineDiff(baseText, draftContent);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-inspector-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-floating)]">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
          <div className="flex items-center gap-2">
            <FileCode2 size={16} strokeWidth={1.5} className="text-[var(--zone-working)]" />
            <h2 id="file-inspector-title" className="font-mono text-sm font-medium text-[var(--text-primary)]">
              {inspectedFilePath}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setInspectedFile(null)}
            aria-label="Close file editor"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div>
            <label htmlFor="working-file-editor" className="block text-xs font-medium text-[var(--text-secondary)]">
              Edit Working directory contents
            </label>
            <textarea
              id="working-file-editor"
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              rows={7}
              className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--border-strong)] focus:outline-none"
            />
          </div>

          {headEntry && (
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)]">Diff against HEAD</p>
              <pre className="mt-2 max-h-40 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 font-mono text-xs">
                {diffLines.map((l, idx) => (
                  <div
                    key={idx}
                    className={
                      l.type === 'added'
                        ? 'bg-[var(--zone-staging-bg)] text-[var(--zone-staging)]'
                        : l.type === 'removed'
                          ? 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]'
                          : 'text-[var(--text-muted)]'
                    }
                  >
                    {l.type === 'added' ? '+' : l.type === 'removed' ? '-' : ' '}
                    {l.text}
                  </div>
                ))}
              </pre>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] px-6 py-4">
          <button
            type="button"
            onClick={() => setInspectedFile(null)}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              upsertWorkingFile(inspectedFilePath, draftContent);
              setInspectedFile(null);
            }}
            className="h-8 rounded-lg bg-[var(--primary-btn-bg)] px-4 text-xs font-medium text-[var(--primary-btn-ink)]"
          >
            Save file edits
          </button>
        </div>
      </div>
    </div>
  );
}
