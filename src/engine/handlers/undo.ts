import { threeWayMergeText } from '../diff';
import { hashBlob, hashCommit } from '../hash';
import {
  getActiveBranchName,
  getEffectiveStagingTree,
  getHeadCommitId,
  getHeadTree,
  getReachableCommitSet,
  getStagedChanges,
  getUnstagedFiles,
  recomputeWorkingStatuses,
  resetWorkingToTree,
  resolveRef,
} from '../helpers';
import { cloneRepoState } from '../initialState';
import type { ParsedCommand } from '../../parser/parser';
import type { ExecuteOptions } from '../executeCommand';
import type {
  CommandExecutionResult,
  FileEntry,
  GitRepoState,
  StashEntry,
  WorkingFile,
} from '../types';

export function handleReset(
  state: GitRepoState,
  parsed: ParsedCommand,
  options: ExecuteOptions = {},
): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-reset',
    };
  }

  const mode: 'soft' | 'mixed' | 'hard' = parsed.flags.soft
    ? 'soft'
    : parsed.flags.hard
      ? 'hard'
      : 'mixed';

  const targetRef = parsed.args[0] ?? 'HEAD';
  const headId = getHeadCommitId(state);

  if (!headId) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: cannot reset before creating your first commit' }],
      events: [],
      recognizedCommandId: 'git-reset',
    };
  }

  const targetId = resolveRef(state, targetRef);
  if (!targetId || !state.commits[targetId]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: ambiguous argument '${targetRef}': unknown revision` }],
      events: [],
      recognizedCommandId: 'git-reset',
    };
  }

  if (mode === 'hard' && !options.bypassConfirmation) {
    return {
      ok: false,
      nextState: state,
      output: [
        {
          kind: 'warning',
          text: `Confirmation needed before running "git reset --hard ${targetRef}".`,
        },
      ],
      events: [],
      requiresConfirmation: {
        command: parsed.raw,
        title: `Confirm hard reset to ${targetRef} (${targetId})?`,
        message: 'Hard reset permanently discards uncommitted changes in both Staging and Working directory.',
        consequences: [
          'All unstaged edits and staged files will be overwritten to match the target commit.',
          targetId !== headId
            ? `Commits between ${targetId} and ${headId} will become unreachable on this branch.`
            : 'All working tree edits since HEAD will be lost.',
        ],
      },
      recognizedCommandId: 'git-reset',
    };
  }

  const next = cloneRepoState(state);
  const oldHeadTree = getHeadTree(next);
  const oldStagingTree = getEffectiveStagingTree(next);

  if (next.head.type === 'symbolic') {
    next.branches[next.head.ref] = targetId;
  } else {
    next.head = { type: 'detached', commitId: targetId };
  }
  next.mergeState = null;

  const targetTree = next.commits[targetId].tree;

  if (mode === 'soft') {
    // Preserve working tree & keep difference between targetTree and oldStagingTree staged
    next.staging = {};
    const paths = Array.from(new Set([...Object.keys(targetTree), ...Object.keys(oldStagingTree)]));
    for (const p of paths) {
      const tEntry = targetTree[p];
      const sEntry = oldStagingTree[p];
      if (!sEntry && tEntry) {
        next.staging[p] = null;
      } else if (sEntry && (!tEntry || tEntry.hash !== sEntry.hash)) {
        next.staging[p] = { ...sEntry };
      }
    }
    recomputeWorkingStatuses(next);
  } else if (mode === 'mixed') {
    // Reset index to targetTree, preserve working tree edits
    next.staging = {};
    for (const path of Object.keys(oldHeadTree)) {
      if (!targetTree[path] && next.workingTree[path]?.status === 'clean') {
        next.workingTree[path] = {
          path,
          content: oldHeadTree[path].content,
          status: 'untracked',
        };
      }
    }
    recomputeWorkingStatuses(next);
  } else {
    // Hard reset clears staging and overwrites working directory cleanly
    resetWorkingToTree(next, targetTree);
  }

  const reachable = getReachableCommitSet(next);
  const newlyOrphaned = Object.keys(next.commits).filter((id) => !reachable.has(id));
  next.orphanedCommitIds = Array.from(new Set([...next.orphanedCommitIds, ...newlyOrphaned]));

  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'info',
        text: `HEAD is now at ${targetId} ${next.commits[targetId].message} (mode: --${mode})`,
      },
    ],
    events: [
      {
        type: 'RESET_PERFORMED',
        mode,
        fromId: headId,
        toId: targetId,
        orphanedIds: newlyOrphaned,
      },
    ],
    recognizedCommandId: 'git-reset',
  };
}

export function handleRevert(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-revert',
    };
  }

  if (
    getStagedChanges(state).length > 0 ||
    getUnstagedFiles(state).some((f) => f.status !== 'untracked')
  ) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'error: your local changes would be overwritten by revert.' },
        { kind: 'hint', text: 'Commit or stash your local changes before running "git revert".' },
      ],
      events: [],
      recognizedCommandId: 'git-revert',
    };
  }

  const targetRef = parsed.args[0];
  if (!targetRef) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'usage: git revert <commit>' }],
      events: [],
      recognizedCommandId: 'git-revert',
    };
  }

  const headId = getHeadCommitId(state);
  const targetId = resolveRef(state, targetRef);
  if (!headId || !targetId || !state.commits[targetId]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: bad revision '${targetRef}'` }],
      events: [],
      recognizedCommandId: 'git-revert',
    };
  }

  const next = cloneRepoState(state);
  const targetCommit = next.commits[targetId];
  const parentTree = targetCommit.parentIds[0] ? next.commits[targetCommit.parentIds[0]]?.tree ?? {} : {};
  const headTree = next.commits[headId].tree;
  const allPaths = Array.from(
    new Set([...Object.keys(targetCommit.tree), ...Object.keys(parentTree), ...Object.keys(headTree)]),
  ).sort();

  const revertedTree: Record<string, FileEntry> = {};
  const conflictedPaths: string[] = [];

  for (const path of allPaths) {
    const baseText = targetCommit.tree[path]?.content ?? '';
    const oursText = headTree[path]?.content ?? '';
    const theirsText = parentTree[path]?.content ?? '';

    const merged = threeWayMergeText(
      baseText,
      oursText,
      theirsText,
      `HEAD (${headId})`,
      `parent of ${targetId}`,
    );

    if (merged.hasConflict) {
      conflictedPaths.push(path);
      next.workingTree[path] = {
        path,
        content: merged.mergedContent,
        status: 'conflicted',
        conflict: {
          baseContent: baseText,
          oursContent: oursText,
          theirsContent: theirsText,
          oursLabel: `HEAD (${headId})`,
          theirsLabel: `parent of ${targetId}`,
        },
      };
    } else if (merged.mergedContent !== '' || parentTree[path] || headTree[path]) {
      if (merged.mergedContent === '' && !parentTree[path] && targetCommit.tree[path]) {
        continue; // File was newly added by targetCommit -> revert removes it cleanly
      }
      revertedTree[path] = {
        path,
        content: merged.mergedContent,
        hash: hashBlob(path, merged.mergedContent),
      };
    }
  }

  if (conflictedPaths.length > 0) {
    next.mergeState = {
      inProgress: true,
      mode: 'merge',
      sourceBranch: `revert-${targetId}`,
      sourceCommitId: headId,
      targetBranch: getActiveBranchName(next) ?? 'HEAD',
      conflictedPaths,
    };
    recomputeWorkingStatuses(next);
    return {
      ok: false,
      nextState: next,
      output: [
        { kind: 'stderr', text: `CONFLICT: could not cleanly revert ${targetId} in ${conflictedPaths.join(', ')}` },
        { kind: 'hint', text: 'Resolve conflict markers, run "git add", then "git commit".' },
      ],
      events: [{ type: 'MERGE_CONFLICT_DETECTED', sourceBranch: `revert-${targetId}`, conflictedPaths }],
      recognizedCommandId: 'git-revert',
    };
  }

  next.commitCounter += 1;
  const message = `Revert "${targetCommit.message}"`;
  const newCommitId = hashCommit(
    message,
    [headId],
    next.commitCounter,
    Object.keys(revertedTree).sort(),
  );
  const authorName = next.config.userName ?? 'Alex Learner';
  const authorEmail = next.config.userEmail ?? 'alex@example.com';

  next.commits[newCommitId] = {
    id: newCommitId,
    message,
    author: `${authorName} <${authorEmail}>`,
    timestamp: 1730000000000 + next.commitCounter * 3600000,
    parentIds: [headId],
    tree: revertedTree,
    isRevertOf: targetId,
  };

  const active = getActiveBranchName(next);
  if (active) {
    next.branches[active] = newCommitId;
  } else {
    next.head = { type: 'detached', commitId: newCommitId };
  }
  resetWorkingToTree(next, revertedTree);

  return {
    ok: true,
    nextState: next,
    output: [{ kind: 'stdout', text: `[${active ?? 'detached HEAD'} ${newCommitId}] ${message}` }],
    events: [{ type: 'REVERT_COMMIT_CREATED', revertedCommitId: targetId, newCommitId }],
    recognizedCommandId: 'git-revert',
  };
}

export function handleStash(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-stash',
    };
  }

  const sub = parsed.args[0];

  if (sub === 'list') {
    if (state.stashes.length === 0) {
      return {
        ok: true,
        nextState: state,
        output: [{ kind: 'info', text: '(stash stack is empty)' }],
        events: [],
        recognizedCommandId: 'git-stash',
      };
    }
    return {
      ok: true,
      nextState: state,
      output: state.stashes.map((s) => ({
        kind: 'stdout',
        text: `stash@{${s.index}}: WIP on ${s.branchName}: ${s.baseCommitId} ${s.message}`,
      })),
      events: [],
      recognizedCommandId: 'git-stash',
    };
  }

  if (sub === 'drop') {
    if (state.stashes.length === 0) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'error: No stash entries found.' }],
        events: [],
        recognizedCommandId: 'git-stash',
      };
    }
    const next = cloneRepoState(state);
    next.stashes.shift();
    next.stashes.forEach((s, idx) => {
      s.index = idx;
    });
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: 'Dropped stash@{0}' }],
      events: [{ type: 'STASH_DROPPED', stashIndex: 0 }],
      recognizedCommandId: 'git-stash',
    };
  }

  if (sub === 'pop' || sub === 'apply') {
    const dropAfter = sub === 'pop';
    if (state.stashes.length === 0) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'error: No stash entries found.' }],
        events: [],
        recognizedCommandId: sub === 'pop' ? 'git-stash-pop' : 'git-stash',
      };
    }

    const next = cloneRepoState(state);
    const entry = next.stashes[0];
    const restoredPaths: string[] = [];

    for (const [path, wf] of Object.entries(entry.workingTree)) {
      const existing = next.workingTree[path];
      if (existing && existing.status === 'modified' && existing.content !== wf.content) {
        return {
          ok: false,
          nextState: state,
          output: [
            {
              kind: 'stderr',
              text: `error: Your local changes to '${path}' would be overwritten by ${sub}.`,
            },
            { kind: 'hint', text: 'Commit or restore your current edits before popping the stash.' },
          ],
          events: [],
          recognizedCommandId: sub === 'pop' ? 'git-stash-pop' : 'git-stash',
        };
      }
      next.workingTree[path] = structuredClone(wf);
      restoredPaths.push(path);
    }

    for (const [path, sEntry] of Object.entries(entry.staging)) {
      next.staging[path] = sEntry ? { ...sEntry } : null;
      if (!restoredPaths.includes(path)) restoredPaths.push(path);
    }

    if (dropAfter) {
      next.stashes.shift();
      next.stashes.forEach((s, idx) => {
        s.index = idx;
      });
    }

    recomputeWorkingStatuses(next);
    return {
      ok: true,
      nextState: next,
      output: [
        {
          kind: 'info',
          text: `${dropAfter ? 'Applied and dropped' : 'Applied'} stash@{0} (${restoredPaths.length} file(s) restored)`,
        },
      ],
      events: [{ type: 'STASH_POPPED', stashIndex: 0, dropped: dropAfter, paths: restoredPaths }],
      recognizedCommandId: sub === 'pop' ? 'git-stash-pop' : 'git-stash',
    };
  }

  // Push / default `git stash`
  const headId = getHeadCommitId(state);
  if (!headId) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'error: You do not have the initial commit yet' }],
      events: [],
      recognizedCommandId: 'git-stash',
    };
  }

  const includeUntracked = Boolean(parsed.flags.u || parsed.flags['include-untracked']);
  const staged = getStagedChanges(state);
  const unstaged = getUnstagedFiles(state);
  const trackedChanges = unstaged.filter((f) => f.status !== 'untracked');
  const untrackedChanges = unstaged.filter((f) => f.status === 'untracked');

  if (staged.length === 0 && trackedChanges.length === 0 && (!includeUntracked || untrackedChanges.length === 0)) {
    if (untrackedChanges.length > 0 && !includeUntracked) {
      return {
        ok: false,
        nextState: state,
        output: [
          { kind: 'info', text: 'No local tracked changes to save.' },
          {
            kind: 'hint',
            text: 'Only untracked files exist. Run "git stash -u" to stash untracked files too, or stage them with "git add .".',
          },
        ],
        events: [],
        recognizedCommandId: 'git-stash',
      };
    }
    return {
      ok: true,
      nextState: state,
      output: [{ kind: 'stdout', text: 'No local changes to save' }],
      events: [],
      recognizedCommandId: 'git-stash',
    };
  }

  const next = cloneRepoState(state);
  const stashedWorking: Record<string, WorkingFile> = {};
  const stashedPaths: string[] = [];

  for (const [path, wf] of Object.entries(next.workingTree)) {
    if (wf.status === 'modified' || wf.status === 'deleted' || (includeUntracked && wf.status === 'untracked')) {
      stashedWorking[path] = structuredClone(wf);
      stashedPaths.push(path);
    }
  }
  for (const path of Object.keys(next.staging)) {
    if (!stashedPaths.includes(path)) stashedPaths.push(path);
  }

  const headCommit = next.commits[headId];
  const branchName = getActiveBranchName(next) ?? 'detached';
  const customMsg =
    typeof parsed.flags.m === 'string'
      ? parsed.flags.m
      : typeof parsed.flags.message === 'string'
        ? parsed.flags.message
        : headCommit.message;

  const newEntry: StashEntry = {
    index: 0,
    message: customMsg,
    branchName,
    baseCommitId: headId,
    workingTree: stashedWorking,
    staging: structuredClone(next.staging),
  };

  next.stashes.unshift(newEntry);
  next.stashes.forEach((s, idx) => {
    s.index = idx;
  });

  // Restore tracked files cleanly to HEAD while preserving untracked unless -u
  const preservedUntracked: Record<string, WorkingFile> = {};
  if (!includeUntracked) {
    for (const [p, wf] of Object.entries(next.workingTree)) {
      if (wf.status === 'untracked') preservedUntracked[p] = wf;
    }
  }
  resetWorkingToTree(next, headCommit.tree);
  for (const [p, wf] of Object.entries(preservedUntracked)) {
    next.workingTree[p] = wf;
  }

  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'info',
        text: `Saved working directory and index state WIP on ${branchName}: ${headId} ${customMsg}`,
      },
    ],
    events: [{ type: 'STASH_PUSHED', stashIndex: 0, message: customMsg, paths: stashedPaths }],
    recognizedCommandId: 'git-stash',
  };
}
