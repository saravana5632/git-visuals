import { formatUnifiedDiff } from '../diff';
import { hashBlob, hashCommit } from '../hash';
import {
  getActiveBranchName,
  getEffectiveStagingTree,
  getHeadCommit,
  getHeadCommitId,
  getHeadTree,
  getStagedChanges,
  getUnstagedFiles,
  recomputeWorkingStatuses,
  resolveRef,
} from '../helpers';
import { cloneRepoState } from '../initialState';
import type { ParsedCommand } from '../../parser/parser';
import type { CommandExecutionResult, CommitNode, GitRepoState, OutputSegment } from '../types';

export function handleCommit(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'fatal: not a git repository (or any of the parent directories): .git' },
        { kind: 'hint', text: 'Run "git init" first.' },
      ],
      events: [],
      recognizedCommandId: 'git-commit',
    };
  }

  if (state.mergeState?.conflictedPaths.length) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'error: Committing is not possible because you have unmerged files.' },
        {
          kind: 'hint',
          text: `Resolve conflict(s) in ${state.mergeState.conflictedPaths.join(', ')}, run "git add", then commit.`,
        },
      ],
      events: [],
      recognizedCommandId: 'git-commit',
    };
  }

  const next = cloneRepoState(state);

  // Support `git commit -a -m "..."` or `git commit -am "..."`
  if (parsed.flags.a || parsed.flags.all) {
    const headTree = getHeadTree(next);
    for (const wf of Object.values(next.workingTree)) {
      if (wf.status === 'modified' && headTree[wf.path]) {
        next.staging[wf.path] = {
          path: wf.path,
          content: wf.content,
          hash: hashBlob(wf.path, wf.content),
        };
      } else if (wf.status === 'deleted' && headTree[wf.path]) {
        next.staging[wf.path] = null;
        delete next.workingTree[wf.path];
      }
    }
    recomputeWorkingStatuses(next);
  }

  const isAmend = Boolean(parsed.flags.amend);
  const stagedChanges = getStagedChanges(next);
  const mergingNow = Boolean(next.mergeState?.inProgress && next.mergeState.mode === 'merge');

  if (!isAmend && !mergingNow && stagedChanges.length === 0) {
    const unstaged = getUnstagedFiles(next);
    if (unstaged.length > 0) {
      return {
        ok: false,
        nextState: state,
        output: [
          { kind: 'stderr', text: 'Changes not staged for commit (or untracked files present).' },
          { kind: 'hint', text: 'Think of staging first: run "git add ." to stage files, then run "git commit -m \\"...\\"".' },
        ],
        events: [],
        recognizedCommandId: 'git-commit',
      };
    }
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stdout', text: 'nothing to commit, working tree clean' }],
      events: [],
      recognizedCommandId: 'git-commit',
    };
  }

  const rawMsg = parsed.flags.m ?? parsed.flags.message;
  if (rawMsg === '' || (rawMsg === undefined && !isAmend && !mergingNow)) {
    return {
      ok: false,
      nextState: state,
      output: [
        {
          kind: 'info',
          text: 'No -m message provided. Real Git opens a text editor; enter your commit message below.',
        },
      ],
      events: [],
      needsCommitMessage: true,
      recognizedCommandId: 'git-commit',
    };
  }

  const headCommit = getHeadCommit(next);
  if (isAmend && !headCommit) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: You have nothing to amend yet (no initial commit).' }],
      events: [],
      recognizedCommandId: 'git-commit',
    };
  }

  const message =
    typeof rawMsg === 'string' && rawMsg.trim().length > 0
      ? rawMsg.trim()
      : isAmend && headCommit
        ? headCommit.message
        : `Merge branch '${next.mergeState?.sourceBranch ?? 'feature'}'`;

  const effectiveTree = getEffectiveStagingTree(next);
  const parentIds: string[] = isAmend && headCommit
    ? [...headCommit.parentIds]
    : mergingNow && headCommit && next.mergeState
      ? [headCommit.id, next.mergeState.sourceCommitId]
      : headCommit
        ? [headCommit.id]
        : [];

  next.commitCounter += 1;
  const commitId = hashCommit(
    message,
    parentIds,
    next.commitCounter,
    Object.keys(effectiveTree).sort(),
  );

  const authorName = next.config.userName ?? 'Alex Learner';
  const authorEmail = next.config.userEmail ?? 'alex@example.com';

  const newCommit: CommitNode = {
    id: commitId,
    message,
    author: `${authorName} <${authorEmail}>`,
    timestamp: 1730000000000 + next.commitCounter * 3600000,
    parentIds,
    tree: effectiveTree,
  };

  next.commits[commitId] = newCommit;
  const activeBranch = getActiveBranchName(next);
  if (activeBranch) {
    next.branches[activeBranch] = commitId;
  } else {
    next.head = { type: 'detached', commitId };
  }

  next.staging = {};
  if (mergingNow) {
    next.mergeState = null;
  }
  recomputeWorkingStatuses(next);

  const output: OutputSegment[] = [
    {
      kind: 'stdout',
      text: `[${activeBranch ?? 'detached HEAD'} ${commitId}] ${message}`,
    },
    {
      kind: 'info',
      text: `${stagedChanges.length} file(s) changed in commit snapshot`,
    },
  ];

  if (!activeBranch) {
    output.push({
      kind: 'warning',
      text: 'Warning: You committed in detached HEAD state. Run "git switch -c <branch>" to save this work on a branch.',
    });
  }

  const events = mergingNow && activeBranch && parentIds.length === 2
    ? [
        {
          type: 'MERGE_COMMIT_CREATED' as const,
          branch: activeBranch,
          mergeCommitId: commitId,
          parentIds: [parentIds[0], parentIds[1]] as [string, string],
        },
      ]
    : [
        {
          type: 'COMMIT_CREATED' as const,
          commitId,
          parentIds,
          message,
          branch: activeBranch,
          isAmend,
        },
      ];

  return {
    ok: true,
    nextState: next,
    output,
    events,
    recognizedCommandId: rawMsg !== undefined ? 'git-commit-m' : 'git-commit',
  };
}

export function handleLog(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-log',
    };
  }

  const headId = getHeadCommitId(state);
  if (!headId) {
    const branch = getActiveBranchName(state) ?? 'HEAD';
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: your current branch '${branch}' does not have any commits yet` }],
      events: [],
      recognizedCommandId: 'git-log',
    };
  }

  const oneline = Boolean(parsed.flags.oneline);
  const graph = Boolean(parsed.flags.graph);

  // BFS/topological walk ordered by timestamp descending
  const visited = new Set<string>();
  const queue = [headId];
  const collected: CommitNode[] = [];

  while (queue.length > 0) {
    const cid = queue.shift()!;
    if (visited.has(cid)) continue;
    visited.add(cid);
    const node = state.commits[cid];
    if (!node) continue;
    collected.push(node);
    for (const pid of node.parentIds) {
      if (!visited.has(pid)) queue.push(pid);
    }
  }

  collected.sort((a, b) => b.timestamp - a.timestamp);

  const refsForCommit = (cid: string): string => {
    const labels: string[] = [];
    if (state.head.type === 'detached' && state.head.commitId === cid) {
      labels.push('HEAD');
    }
    for (const [bName, bTip] of Object.entries(state.branches)) {
      if (bTip === cid) {
        if (state.head.type === 'symbolic' && state.head.ref === bName) {
          labels.push(`HEAD -> ${bName}`);
        } else {
          labels.push(bName);
        }
      }
    }
    for (const [rName, rTip] of Object.entries(state.remoteTracking)) {
      if (rTip === cid) {
        labels.push(rName);
      }
    }
    return labels.length > 0 ? ` (${labels.join(', ')})` : '';
  };

  const output: OutputSegment[] = [];
  for (const commit of collected) {
    const refs = refsForCommit(commit.id);
    if (oneline || graph) {
      const prefix = graph ? (commit.parentIds.length > 1 ? '*─╮ ' : '* ') : '';
      output.push({
        kind: 'stdout',
        text: `${prefix}${commit.id}${refs} ${commit.message}`,
      });
    } else {
      output.push({ kind: 'warning', text: `commit ${commit.id}${refs}` });
      output.push({ kind: 'stdout', text: `Author: ${commit.author}` });
      output.push({ kind: 'stdout', text: `\n    ${commit.message}\n` });
    }
  }

  return {
    ok: true,
    nextState: state,
    output,
    events: [],
    recognizedCommandId: 'git-log',
  };
}

export function handleShow(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-show',
    };
  }

  const ref = parsed.args[0] ?? 'HEAD';
  const targetId = resolveRef(state, ref);
  if (!targetId || !state.commits[targetId]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: bad revision '${ref}'` }],
      events: [],
      recognizedCommandId: 'git-show',
    };
  }

  const commit = state.commits[targetId];
  const parentTree = commit.parentIds[0] ? state.commits[commit.parentIds[0]]?.tree ?? {} : {};
  const allPaths = Array.from(
    new Set([...Object.keys(parentTree), ...Object.keys(commit.tree)]),
  ).sort();

  const output: OutputSegment[] = [
    { kind: 'warning', text: `commit ${commit.id}` },
    { kind: 'stdout', text: `Author: ${commit.author}` },
    { kind: 'stdout', text: `Message: ${commit.message}\n` },
  ];

  for (const path of allPaths) {
    const prev = parentTree[path]?.content ?? null;
    const curr = commit.tree[path]?.content ?? null;
    if (prev !== curr) {
      output.push({ kind: 'stdout', text: formatUnifiedDiff(path, prev, curr) });
    }
  }

  return {
    ok: true,
    nextState: state,
    output,
    events: [],
    recognizedCommandId: 'git-show',
  };
}

export function handleDiff(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-diff',
    };
  }

  const stagedMode = Boolean(parsed.flags.staged || parsed.flags.cached);
  const output: OutputSegment[] = [];

  if (stagedMode) {
    const headTree = getHeadTree(state);
    const indexTree = getEffectiveStagingTree(state);
    const paths = Array.from(new Set([...Object.keys(headTree), ...Object.keys(indexTree)])).sort();

    for (const path of paths) {
      const oldText = headTree[path]?.content ?? null;
      const newText = indexTree[path]?.content ?? null;
      if (oldText !== newText) {
        output.push({ kind: 'stdout', text: formatUnifiedDiff(path, oldText, newText) });
      }
    }
  } else {
    const indexTree = getEffectiveStagingTree(state);
    const paths = Array.from(
      new Set([...Object.keys(indexTree), ...Object.keys(state.workingTree)]),
    ).sort();

    for (const path of paths) {
      const wf = state.workingTree[path];
      const idx = indexTree[path];
      if (!idx) continue; // Untracked files do not appear in plain `git diff`
      if (wf?.status === 'deleted') {
        output.push({ kind: 'stdout', text: formatUnifiedDiff(path, idx.content, null) });
      } else if (wf && wf.content !== idx.content) {
        output.push({ kind: 'stdout', text: formatUnifiedDiff(path, idx.content, wf.content) });
      }
    }
  }

  if (output.length === 0) {
    output.push({
      kind: 'info',
      text: stagedMode ? 'No staged differences vs HEAD.' : 'No unstaged differences vs Staging Area.',
    });
  }

  return {
    ok: true,
    nextState: state,
    output,
    events: [],
    recognizedCommandId: 'git-diff',
  };
}
