import { useState } from 'react';
import { Check, Cloud, GitFork, GitMerge, GitPullRequest, MessageSquarePlus } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';

export function GitHubSimulatorPanel() {
  const repoState = useGitLabStore((s) => s.repoState);
  const activeAnimation = useGitLabStore((s) => s.activeAnimation);
  const performGitHubFork = useGitLabStore((s) => s.performGitHubFork);
  const performCreatePullRequest = useGitLabStore((s) => s.performCreatePullRequest);
  const performReviewPullRequest = useGitLabStore((s) => s.performReviewPullRequest);
  const performMergePullRequest = useGitLabStore((s) => s.performMergePullRequest);
  const runCommand = useGitLabStore((s) => s.runCommand);

  const [tab, setTab] = useState<'branches' | 'prs'>('branches');
  const [prTitle, setPrTitle] = useState('');
  const [isCreatingPr, setIsCreatingPr] = useState(false);

  const isActive = activeAnimation?.activeZones.includes('remote');
  const remotes = Object.values(repoState.remotes);
  const primaryRemote = repoState.remotes.upstream ?? repoState.remotes.origin;
  const pullRequests = primaryRemote?.pullRequests ?? [];
  const originBranches = Object.entries(repoState.remotes.origin?.branches ?? {});
  const featureBranchCandidate =
    originBranches.find(([name]) => name !== 'main')?.[0] ?? originBranches[0]?.[0] ?? '';

  const handleOpenPr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!featureBranchCandidate) return;
    performCreatePullRequest(
      prTitle || `Merge ${featureBranchCandidate} into main`,
      featureBranchCandidate,
      'main',
    );
    setPrTitle('');
    setIsCreatingPr(false);
    setTab('prs');
  };

  return (
    <section
      aria-label="Remote repository"
      className={`flex min-w-0 flex-col rounded-2xl border bg-[var(--bg-card)] p-4 transition-colors duration-200 ease-craft ${
        isActive ? 'border-[var(--zone-remote)]' : 'border-[var(--border-hairline)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--zone-remote)]" />
          <h3 className="text-sm font-medium text-[var(--text-primary)]">Remote repository</h3>
        </div>
        <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {remotes.length}
        </span>
      </div>

      {remotes.length === 0 ? (
        <div className="mt-3 flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] p-4 text-center">
          <Cloud size={18} strokeWidth={1.5} className="text-[var(--text-muted)]" />
          <p className="text-xs text-[var(--text-muted)]">
            No remote connected
          </p>
          {repoState.initialized && (
            <button
              type="button"
              onClick={() =>
                runCommand('git remote add origin https://github.com/alex-learner/portfolio-site.git')
              }
              className="h-7 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 font-mono text-[11px] text-[var(--text-primary)]"
            >
              Connect origin
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col gap-3">
          {/* Fork Upstream Action when upstream exists without personal fork */}
          {repoState.remotes.upstream && !repoState.remotes.origin?.isFork && (
            <div className="rounded-xl border border-[var(--zone-remote-border)] bg-[var(--zone-remote-bg)] p-3">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                Upstream project: {repoState.remotes.upstream.owner}/{repoState.repoName}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Fork to your own GitHub account first before cloning and making changes.
              </p>
              <button
                type="button"
                onClick={performGitHubFork}
                className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--primary-btn-bg)] px-3 text-xs font-medium text-[var(--primary-btn-ink)]"
              >
                <GitFork size={13} strokeWidth={1.5} />
                <span>Fork repository</span>
              </button>
            </div>
          )}

          {/* Switcher between Remote Branches and Pull Requests */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
              <button
                type="button"
                onClick={() => setTab('branches')}
                className={`h-6 rounded px-2 text-xs ${
                  tab === 'branches'
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Remotes
              </button>
              <button
                type="button"
                onClick={() => setTab('prs')}
                className={`h-6 rounded px-2 text-xs ${
                  tab === 'prs'
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Pull requests ({pullRequests.length})
              </button>
            </div>

            {repoState.remotes.origin && featureBranchCandidate && (
              <button
                type="button"
                onClick={() => setIsCreatingPr((v) => !v)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                <GitPullRequest size={12} strokeWidth={1.5} />
                <span>Open PR</span>
              </button>
            )}
          </div>

          {isCreatingPr && (
            <form
              onSubmit={handleOpenPr}
              className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5"
            >
              <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                {featureBranchCandidate} -&gt; main
              </p>
              <input
                type="text"
                value={prTitle}
                onChange={(e) => setPrTitle(e.target.value)}
                placeholder="Pull request title"
                aria-label="Pull request title"
                className="h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsCreatingPr(false)}
                  className="h-7 rounded px-2 text-xs text-[var(--text-muted)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-7 rounded-md bg-[var(--primary-btn-bg)] px-2.5 text-xs font-medium text-[var(--primary-btn-ink)]"
                >
                  Create PR
                </button>
              </div>
            </form>
          )}

          {tab === 'branches' ? (
            <div className="space-y-2 overflow-y-auto">
              {remotes.map((r) => (
                <div
                  key={r.name}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[var(--zone-remote)]">
                      {r.name} {r.isFork ? '(Fork)' : ''}
                    </span>
                    <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                      {r.owner}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-muted)]">
                    {r.url}
                  </p>

                  <div className="mt-2 space-y-1">
                    {Object.entries(r.branches).length === 0 ? (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Empty remote — push a local branch to publish commits.
                      </p>
                    ) : (
                      Object.entries(r.branches).map(([bName, tipId]) => {
                        const commit = r.commits[tipId];
                        return (
                          <div
                            key={bName}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1"
                          >
                            <span className="font-mono text-[11px] text-[var(--text-primary)]">
                              {bName}
                            </span>
                            <span className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                              {tipId} · {commit?.message ?? ''}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto">
              {pullRequests.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border-hairline)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
                  No Pull Requests yet. Push a feature branch and click Open PR.
                </p>
              ) : (
                pullRequests.map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[var(--text-primary)]">
                          #{pr.id} {pr.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          {pr.sourceBranch} -&gt; {pr.targetBranch}
                        </p>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium capitalize ${
                          pr.status === 'merged'
                            ? 'bg-[var(--zone-local-bg)] text-[var(--zone-local)]'
                            : pr.status === 'approved'
                              ? 'bg-[var(--zone-staging-bg)] text-[var(--zone-staging)]'
                              : pr.status === 'changes_requested'
                                ? 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]'
                                : 'bg-[var(--zone-remote-bg)] text-[var(--zone-remote)]'
                        }`}
                      >
                        {pr.status.replace('_', ' ')}
                      </span>
                    </div>

                    {pr.comments.length > 0 && (
                      <p className="mt-2 border-l-2 border-[var(--border-hairline)] pl-2 text-[11px] text-[var(--text-secondary)]">
                        {pr.comments[pr.comments.length - 1].body}
                      </p>
                    )}

                    {pr.status !== 'merged' && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => performReviewPullRequest(pr.id, 'approved')}
                          className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[11px] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                        >
                          <Check size={12} strokeWidth={1.5} />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => performReviewPullRequest(pr.id, 'changes_requested')}
                          className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        >
                          <MessageSquarePlus size={12} strokeWidth={1.5} />
                          <span>Request changes</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => performMergePullRequest(pr.id, 'merge')}
                          className="inline-flex h-6 items-center gap-1 rounded bg-[var(--primary-btn-bg)] px-2 text-[11px] font-medium text-[var(--primary-btn-ink)]"
                        >
                          <GitMerge size={12} strokeWidth={1.5} />
                          <span>Merge PR</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
