import { hashCommit } from '../hash';
import { cloneRepoState, createStarterPreset } from '../initialState';
import type {
  CommandExecutionResult,
  CommitNode,
  GitRepoState,
  PullRequest,
} from '../types';

function copyCommitSubgraph(
  source: Record<string, CommitNode>,
  target: Record<string, CommitNode>,
  tipId: string,
): void {
  const stack = [tipId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = source[id];
    if (!node) continue;
    if (!target[id]) {
      target[id] = structuredClone(node);
    }
    for (const p of node.parentIds) {
      if (!visited.has(p)) stack.push(p);
    }
  }
}

export function forkUpstreamRepository(
  state: GitRepoState,
  username = 'alex-learner',
): CommandExecutionResult {
  const next = cloneRepoState(state);
  let upstream = next.remotes.upstream ?? next.remotes.origin;
  if (!upstream) {
    const seeded = createStarterPreset('github-collab-ready');
    next.remotes.upstream = seeded.remotes.upstream;
    upstream = next.remotes.upstream;
  }

  const slug = next.repoName || 'docs-site';
  const forkUrl = `https://github.com/${username}/${slug}.git`;

  next.remotes.origin = {
    name: 'origin',
    url: forkUrl,
    owner: username,
    isFork: true,
    forkedFrom: upstream.url,
    commits: structuredClone(upstream.commits),
    branches: { ...upstream.branches },
    pullRequests: [],
  };

  return {
    ok: true,
    nextState: next,
    output: [
      { kind: 'info', text: `Forked ${upstream.url} -> ${forkUrl} on GitHub` },
      { kind: 'hint', text: `Next step: run "git clone ${forkUrl}" to download your fork locally.` },
    ],
    events: [{ type: 'REPO_FORKED', upstreamName: upstream.name, forkUrl }],
    recognizedCommandId: 'github-fork',
  };
}

export function createPullRequest(
  state: GitRepoState,
  input: {
    title: string;
    description?: string;
    sourceBranch: string;
    targetBranch?: string;
  },
): CommandExecutionResult {
  const origin = state.remotes.origin;
  if (!origin) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'Cannot create Pull Request: no origin remote exists yet.' }],
      events: [],
    };
  }

  const sourceTip = origin.branches[input.sourceBranch];
  if (!sourceTip) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: `Branch '${input.sourceBranch}' has not been pushed to origin yet.` },
        { kind: 'hint', text: `Run "git push -u origin ${input.sourceBranch}" first.` },
      ],
      events: [],
    };
  }

  const next = cloneRepoState(state);
  const targetRemote = next.remotes.upstream ?? next.remotes.origin;
  const targetBranch = input.targetBranch ?? 'main';

  if (next.remotes.upstream && next.remotes.origin) {
    copyCommitSubgraph(next.remotes.origin.commits, targetRemote.commits, sourceTip);
  }

  const prId = targetRemote.pullRequests.length + 1;
  const newPr: PullRequest = {
    id: prId,
    title: input.title.trim() || `Merge ${input.sourceBranch} into ${targetBranch}`,
    description: input.description?.trim() || 'Proposed changes from feature branch.',
    sourceRepo: next.remotes.origin.owner,
    sourceBranch: input.sourceBranch,
    targetBranch,
    status: 'open',
    headCommitId: sourceTip,
    comments: [
      {
        id: `sys-${prId}-1`,
        author: 'GitHub Simulator',
        body: `Opened PR #${prId}: ${input.sourceBranch} -> ${targetBranch}`,
        kind: 'system',
        timestamp: Date.now(),
      },
    ],
  };

  targetRemote.pullRequests.unshift(newPr);

  return {
    ok: true,
    nextState: next,
    output: [
      { kind: 'info', text: `Opened Pull Request #${prId} on ${targetRemote.owner}: "${newPr.title}"` },
    ],
    events: [
      {
        type: 'PR_CREATED',
        prId,
        title: newPr.title,
        sourceBranch: input.sourceBranch,
        targetBranch,
      },
    ],
    recognizedCommandId: 'github-pr-create',
  };
}

export function reviewPullRequest(
  state: GitRepoState,
  prId: number,
  verdict: 'approved' | 'changes_requested',
  commentBody?: string,
): CommandExecutionResult {
  const next = cloneRepoState(state);
  const targetRemote = next.remotes.upstream ?? next.remotes.origin;
  const pr = targetRemote?.pullRequests.find((p) => p.id === prId);
  if (!pr) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `Pull Request #${prId} not found.` }],
      events: [],
    };
  }

  pr.status = verdict;
  pr.comments.push({
    id: `rev-${prId}-${pr.comments.length + 1}`,
    author: 'Maintainer Reviewer',
    body:
      commentBody?.trim() ||
      (verdict === 'approved'
        ? 'Changes look clean and well-scoped. Approved for merge.'
        : 'Please update the branch and push a follow-up commit.'),
    kind: 'review',
    timestamp: Date.now(),
  });

  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'info',
        text: `PR #${prId} review status updated: ${verdict === 'approved' ? 'Approved' : 'Changes requested'}`,
      },
    ],
    events: [{ type: 'PR_REVIEWED', prId, status: verdict }],
    recognizedCommandId: 'github-pr-review',
  };
}

export function mergePullRequest(
  state: GitRepoState,
  prId: number,
  strategy: 'merge' | 'squash' = 'merge',
): CommandExecutionResult {
  const next = cloneRepoState(state);
  const targetRemote = next.remotes.upstream ?? next.remotes.origin;
  const pr = targetRemote?.pullRequests.find((p) => p.id === prId);
  if (!targetRemote || !pr) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `Pull Request #${prId} not found.` }],
      events: [],
    };
  }

  if (pr.status === 'merged') {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'info', text: `PR #${prId} is already merged.` }],
      events: [],
    };
  }

  const baseTip = targetRemote.branches[pr.targetBranch];
  const headCommit = targetRemote.commits[pr.headCommitId] ?? next.remotes.origin?.commits[pr.headCommitId];
  if (!headCommit) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'Source commit for PR could not be found on remote.' }],
      events: [],
    };
  }

  next.commitCounter += 1;
  const baseTree = baseTip ? targetRemote.commits[baseTip]?.tree ?? {} : {};
  const mergedTree = { ...baseTree, ...headCommit.tree };
  const parentIds =
    strategy === 'merge' && baseTip ? [baseTip, headCommit.id] : baseTip ? [baseTip] : [];
  const message =
    strategy === 'squash'
      ? `${pr.title} (#${pr.id})`
      : `Merge pull request #${pr.id} from ${pr.sourceRepo}/${pr.sourceBranch}`;

  const mergeCommitId = hashCommit(
    message,
    parentIds,
    next.commitCounter,
    Object.keys(mergedTree).sort(),
  );

  targetRemote.commits[mergeCommitId] = {
    id: mergeCommitId,
    message,
    author: 'GitHub Merge <noreply@github.com>',
    timestamp: 1730000000000 + next.commitCounter * 3600000,
    parentIds,
    tree: mergedTree,
  };
  targetRemote.branches[pr.targetBranch] = mergeCommitId;
  pr.status = 'merged';
  pr.mergeCommitId = mergeCommitId;
  pr.comments.push({
    id: `merge-${prId}-${pr.comments.length + 1}`,
    author: 'GitHub Simulator',
    body: `Merged PR #${prId} into ${pr.targetBranch} (${mergeCommitId}).`,
    kind: 'system',
    timestamp: Date.now(),
  });

  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'info',
        text: `Merged Pull Request #${prId} into ${targetRemote.name}/${pr.targetBranch} (${mergeCommitId})`,
      },
      {
        kind: 'hint',
        text: `Run "git switch ${pr.targetBranch}" and "git pull ${targetRemote.name} ${pr.targetBranch}" to sync locally.`,
      },
    ],
    events: [{ type: 'PR_MERGED', prId, mergeCommitId, targetBranch: pr.targetBranch }],
    recognizedCommandId: 'github-pr-merge',
  };
}
