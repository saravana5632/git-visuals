import { threeWayMergeText } from '../diff';
import { hashBlob, hashCommit } from '../hash';
import {
  findLCA,
  getActiveBranchName,
  getHeadCommitId,
  getHeadTree,
  getLinearRangeExclusive,
  getStagedChanges,
  getUnstagedFiles,
  isAncestor,
  recomputeWorkingStatuses,
  resetWorkingToTree,
  resolveRef,
} from '../helpers';
import { cloneRepoState } from '../initialState';
import type { ParsedCommand } from '../../parser/parser';
import type {
  CommandExecutionResult,
  CommitNode,
  FileEntry,
  GitRepoState,
  OutputSegment,
} from '../types';
import type { ExecuteOptions } from '../executeCommand';

function findConflictingDirtyPaths(
  state: GitRepoState,
  prevHeadTree: Record<string, FileEntry>,
  targetTree: Record<string, FileEntry>,
): string[] {
  const dirtyPaths = new Set<string>([
    ...getStagedChanges(state).map((s) => s.path),
    ...getUnstagedFiles(state).map((u) => u.path),
  ]);

  const conflicts: string[] = [];
  for (const path of dirtyPaths) {
    const hHash = prevHeadTree[path]?.hash;
    const tHash = targetTree[path]?.hash;
    if (hHash !== tHash) {
      conflicts.push(path);
    }
  }
  return conflicts;
}

function applyCleanTreePreservingUnrelatedDirty(
  state: GitRepoState,
  prevHeadTree: Record<string, FileEntry>,
  targetTree: Record<string, FileEntry>,
): string[] {
  const dirtyPaths = new Set<string>([
    ...getStagedChanges(state).map((s) => s.path),
    ...getUnstagedFiles(state).map((u) => u.path),
  ]);

  const switchedFiles: string[] = [];
  const nextWorking = cloneRepoState(state).workingTree;

  // Remove clean files from the previous HEAD that are absent in targetTree
  for (const path of Object.keys(prevHeadTree)) {
    if (!targetTree[path] && !dirtyPaths.has(path)) {
      delete nextWorking[path];
      switchedFiles.push(path);
    }
  }

  // Update clean files to targetTree
  for (const [path, entry] of Object.entries(targetTree)) {
    if (!dirtyPaths.has(path)) {
      if (nextWorking[path]?.content !== entry.content) {
        switchedFiles.push(path);
      }
      nextWorking[path] = {
        path,
        content: entry.content,
        status: 'clean',
      };
    }
  }

  state.workingTree = nextWorking;
  return switchedFiles;
}

export function handleBranch(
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
      recognizedCommandId: 'git-branch',
    };
  }

  const deleteForce = Boolean(parsed.flags.D);
  const deleteSafe = Boolean(parsed.flags.d || parsed.flags.delete);

  if (deleteSafe || deleteForce) {
    const target = parsed.args[0];
    if (!target) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'fatal: branch name required' }],
        events: [],
        recognizedCommandId: 'git-branch-delete',
      };
    }

    const activeBranch = getActiveBranchName(state);
    if (target === activeBranch) {
      return {
        ok: false,
        nextState: state,
        output: [
          {
            kind: 'stderr',
            text: `error: Cannot delete branch '${target}' checked out at current workspace.`,
          },
          { kind: 'hint', text: 'Switch to another branch first (e.g., "git switch main").' },
        ],
        events: [],
        recognizedCommandId: 'git-branch-delete',
      };
    }

    const branchTip = state.branches[target];
    if (!branchTip) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `error: branch '${target}' not found.` }],
        events: [],
        recognizedCommandId: 'git-branch-delete',
      };
    }

    const headId = getHeadCommitId(state);
    const fullyMerged = Boolean(headId && isAncestor(state.commits, branchTip, headId));

    if (!fullyMerged && !deleteForce) {
      return {
        ok: false,
        nextState: state,
        output: [
          { kind: 'stderr', text: `error: The branch '${target}' is not fully merged.` },
          {
            kind: 'hint',
            text: `Merge '${target}' first, or run "git branch -D ${target}" if you intentionally want to discard its commits.`,
          },
        ],
        events: [],
        recognizedCommandId: 'git-branch-delete',
      };
    }

    if (deleteForce && !fullyMerged && !options.bypassConfirmation) {
      return {
        ok: false,
        nextState: state,
        output: [
          {
            kind: 'warning',
            text: `Confirmation needed: deleting unmerged branch '${target}' with -D.`,
          },
        ],
        events: [],
        requiresConfirmation: {
          command: parsed.raw,
          title: `Force delete unmerged branch '${target}'?`,
          message: `Branch '${target}' contains commits that have not been merged into ${activeBranch ?? 'HEAD'}.`,
          consequences: [
            `Pointer '${target}' (${branchTip}) will be removed immediately.`,
            'Unmerged commits on this branch will become unreachable in real Git.',
          ],
        },
        recognizedCommandId: 'git-branch-delete',
      };
    }

    const next = cloneRepoState(state);
    delete next.branches[target];
    if (!fullyMerged) {
      next.orphanedCommitIds = Array.from(new Set([...next.orphanedCommitIds, branchTip]));
    }

    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'stdout', text: `Deleted branch ${target} (was ${branchTip}).` }],
      events: [{ type: 'BRANCH_DELETED', name: target, commitId: branchTip, forced: deleteForce }],
      recognizedCommandId: 'git-branch-delete',
    };
  }

  // Create new branch if positional argument provided
  if (parsed.args.length > 0) {
    const newBranch = parsed.args[0];
    const headId = getHeadCommitId(state);
    if (!headId) {
      return {
        ok: false,
        nextState: state,
        output: [
          { kind: 'stderr', text: `fatal: not a valid object name: '${getActiveBranchName(state) ?? 'main'}'` },
          { kind: 'hint', text: 'Create your first commit before creating branches with "git branch <name>".' },
        ],
        events: [],
        recognizedCommandId: 'git-branch-create',
      };
    }
    if (state.branches[newBranch]) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `fatal: a branch named '${newBranch}' already exists` }],
        events: [],
        recognizedCommandId: 'git-branch-create',
      };
    }

    const next = cloneRepoState(state);
    next.branches[newBranch] = headId;
    return {
      ok: true,
      nextState: next,
      output: [
        { kind: 'info', text: `Created branch '${newBranch}' at ${headId} (HEAD remains on ${getActiveBranchName(state) ?? headId})` },
      ],
      events: [{ type: 'BRANCH_CREATED', name: newBranch, commitId: headId }],
      recognizedCommandId: 'git-branch-create',
    };
  }

  // List branches
  const branchNames = Object.keys(state.branches).sort();
  const active = getActiveBranchName(state);
  const output: OutputSegment[] = [];
  if (branchNames.length === 0) {
    output.push({ kind: 'info', text: `(no commits yet on branch ${active ?? 'main'})` });
  } else {
    for (const b of branchNames) {
      output.push({
        kind: b === active ? 'info' : 'stdout',
        text: `${b === active ? '* ' : '  '}${b}`,
      });
    }
  }

  if (parsed.flags.a || parsed.flags.all) {
    for (const r of Object.keys(state.remoteTracking).sort()) {
      output.push({ kind: 'warning', text: `  remotes/${r}` });
    }
  }

  return {
    ok: true,
    nextState: state,
    output,
    events: [],
    recognizedCommandId: 'git-branch',
  };
}

function switchOrCheckout(
  state: GitRepoState,
  targetRef: string | undefined,
  createBranch: boolean,
  allowDetached: boolean,
  commandId: string,
): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: commandId,
    };
  }

  if (state.mergeState?.inProgress) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'error: cannot switch branches while a merge or rebase is in progress.' },
        { kind: 'hint', text: 'Resolve conflicts or abort first ("git merge --abort").' },
      ],
      events: [],
      recognizedCommandId: commandId,
    };
  }

  if (!targetRef) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'error: missing target branch or commit name' }],
      events: [],
      recognizedCommandId: commandId,
    };
  }

  const next = cloneRepoState(state);
  const fromHead = cloneRepoState(state).head;

  if (createBranch) {
    if (next.branches[targetRef]) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `fatal: a branch named '${targetRef}' already exists` }],
        events: [],
        recognizedCommandId: commandId,
      };
    }

    const headId = getHeadCommitId(next);
    next.head = { type: 'symbolic', ref: targetRef };
    if (headId) {
      next.branches[targetRef] = headId;
    }

    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'stdout', text: `Switched to a new branch '${targetRef}'` }],
      events: [
        ...(headId ? [{ type: 'BRANCH_CREATED' as const, name: targetRef, commitId: headId }] : []),
        { type: 'HEAD_MOVED', fromHead, toHead: next.head, switchedFiles: [] },
      ],
      recognizedCommandId: commandId,
    };
  }

  // Existing branch
  if (next.branches[targetRef]) {
    const prevHeadTree = getHeadTree(next);
    const targetCommitId = next.branches[targetRef];
    const targetTree = next.commits[targetCommitId]?.tree ?? {};
    const blockers = findConflictingDirtyPaths(next, prevHeadTree, targetTree);
    if (blockers.length > 0) {
      return {
        ok: false,
        nextState: state,
        output: [
          {
            kind: 'stderr',
            text: `error: Your local changes to the following files would be overwritten by checkout: ${blockers.join(', ')}`,
          },
          { kind: 'hint', text: 'Commit or run "git stash" before switching branches.' },
        ],
        events: [],
        recognizedCommandId: commandId,
      };
    }

    next.head = { type: 'symbolic', ref: targetRef };
    const switchedFiles = applyCleanTreePreservingUnrelatedDirty(next, prevHeadTree, targetTree);
    recomputeWorkingStatuses(next);

    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'stdout', text: `Switched to branch '${targetRef}'` }],
      events: [{ type: 'HEAD_MOVED', fromHead, toHead: next.head, switchedFiles }],
      recognizedCommandId: commandId,
    };
  }

  // Commit / detached ref
  if (allowDetached) {
    const resolvedId = resolveRef(next, targetRef);
    if (resolvedId && next.commits[resolvedId]) {
      const prevHeadTree = getHeadTree(next);
      const targetTree = next.commits[resolvedId].tree;
      const blockers = findConflictingDirtyPaths(next, prevHeadTree, targetTree);
      if (blockers.length > 0) {
        return {
          ok: false,
          nextState: state,
          output: [
            {
              kind: 'stderr',
              text: `error: Local changes in ${blockers.join(', ')} would be overwritten.`,
            },
          ],
          events: [],
          recognizedCommandId: commandId,
        };
      }

      next.head = { type: 'detached', commitId: resolvedId };
      const switchedFiles = applyCleanTreePreservingUnrelatedDirty(next, prevHeadTree, targetTree);
      recomputeWorkingStatuses(next);

      return {
        ok: true,
        nextState: next,
        output: [
          { kind: 'warning', text: `Note: switching to '${targetRef}'. You are in 'detached HEAD' state.` },
          { kind: 'stdout', text: `HEAD is now at ${resolvedId} ${next.commits[resolvedId].message}` },
        ],
        events: [{ type: 'HEAD_MOVED', fromHead, toHead: next.head, switchedFiles }],
        recognizedCommandId: commandId,
      };
    }
  }

  return {
    ok: false,
    nextState: state,
    output: [
      { kind: 'stderr', text: `error: pathspec '${targetRef}' did not match any branch or commit` },
      { kind: 'hint', text: 'Run "git branch" to see existing branches, or pass "-c" / "-b" to create a new branch.' },
    ],
    events: [],
    recognizedCommandId: commandId,
  };
}

export function handleSwitch(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const create = Boolean(parsed.flags.c || parsed.flags.create);
  const detach = Boolean(parsed.flags.detach || parsed.flags.d);
  return switchOrCheckout(state, parsed.args[0], create, detach, 'git-switch');
}

export function handleCheckout(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const create = Boolean(parsed.flags.b);
  return switchOrCheckout(state, parsed.args[0], create, true, 'git-checkout');
}

export function handleMerge(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-merge',
    };
  }

  if (parsed.flags.abort) {
    if (!state.mergeState?.inProgress || state.mergeState.mode !== 'merge') {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'fatal: There is no merge to abort.' }],
        events: [],
        recognizedCommandId: 'git-merge',
      };
    }
    const next = cloneRepoState(state);
    const active = getActiveBranchName(next) ?? 'HEAD';
    resetWorkingToTree(next, getHeadTree(next));
    next.mergeState = null;
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Aborted merge on '${active}' and restored working files.` }],
      events: [{ type: 'MERGE_ABORTED', branch: active }],
      recognizedCommandId: 'git-merge',
    };
  }

  if (state.mergeState?.inProgress) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'error: Merging is not possible because you have unmerged files.' },
        { kind: 'hint', text: 'Fix conflicts and commit, or run "git merge --abort".' },
      ],
      events: [],
      recognizedCommandId: 'git-merge',
    };
  }

  const targetBranch = parsed.args[0];
  if (!targetBranch) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'usage: git merge <branch>' }],
      events: [],
      recognizedCommandId: 'git-merge',
    };
  }

  const headId = getHeadCommitId(state);
  const targetId = resolveRef(state, targetBranch);
  if (!headId || !targetId || !state.commits[targetId]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `merge: ${targetBranch} - not something we can merge` }],
      events: [],
      recognizedCommandId: 'git-merge',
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
        { kind: 'stderr', text: 'error: Your local changes would be overwritten by merge.' },
        { kind: 'hint', text: 'Commit or stash your uncommitted edits before running "git merge".' },
      ],
      events: [],
      recognizedCommandId: 'git-merge',
    };
  }

  const next = cloneRepoState(state);
  const activeBranch = getActiveBranchName(next) ?? 'HEAD';
  const lca = findLCA(next.commits, headId, targetId);

  if (lca === targetId) {
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'stdout', text: 'Already up to date.' }],
      events: [],
      recognizedCommandId: 'git-merge',
    };
  }

  const noFf = Boolean(parsed.flags['no-ff']);
  if (lca === headId && !noFf) {
    if (next.head.type === 'symbolic') {
      next.branches[next.head.ref] = targetId;
    } else {
      next.head = { type: 'detached', commitId: targetId };
    }
    resetWorkingToTree(next, next.commits[targetId].tree);

    return {
      ok: true,
      nextState: next,
      output: [
        { kind: 'stdout', text: `Updating ${headId}..${targetId}` },
        { kind: 'info', text: 'Fast-forward' },
      ],
      events: [{ type: 'MERGE_FAST_FORWARD', branch: activeBranch, fromId: headId, toId: targetId }],
      recognizedCommandId: 'git-merge',
    };
  }

  // 3-Way Merge
  const baseTree = lca ? next.commits[lca]?.tree ?? {} : {};
  const oursTree = next.commits[headId].tree;
  const theirsTree = next.commits[targetId].tree;
  const allPaths = Array.from(
    new Set([...Object.keys(baseTree), ...Object.keys(oursTree), ...Object.keys(theirsTree)]),
  ).sort();

  const mergedTree: Record<string, FileEntry> = {};
  const conflictedPaths: string[] = [];

  for (const path of allPaths) {
    const baseContent = baseTree[path]?.content ?? '';
    const oursEntry = oursTree[path];
    const theirsEntry = theirsTree[path];
    const oursContent = oursEntry?.content ?? '';
    const theirsContent = theirsEntry?.content ?? '';

    if (oursEntry && !theirsEntry && baseTree[path] && oursEntry.hash === baseTree[path].hash) {
      continue; // Deleted cleanly on theirs
    }
    if (!oursEntry && theirsEntry && baseTree[path] && theirsEntry.hash === baseTree[path].hash) {
      continue; // Deleted cleanly on ours
    }

    const merged = threeWayMergeText(
      baseContent,
      oursContent,
      theirsContent,
      `HEAD (${activeBranch})`,
      targetBranch,
    );

    if (merged.hasConflict) {
      conflictedPaths.push(path);
      next.workingTree[path] = {
        path,
        content: merged.mergedContent,
        status: 'conflicted',
        conflict: {
          baseContent,
          oursContent,
          theirsContent,
          oursLabel: `HEAD (${activeBranch})`,
          theirsLabel: targetBranch,
        },
      };
    } else if (merged.mergedContent !== '' || oursEntry || theirsEntry) {
      mergedTree[path] = {
        path,
        content: merged.mergedContent,
        hash: hashBlob(path, merged.mergedContent),
      };
      next.workingTree[path] = {
        path,
        content: merged.mergedContent,
        status: 'clean',
      };
      if (oursEntry?.content !== merged.mergedContent) {
        next.staging[path] = mergedTree[path];
      }
    }
  }

  if (conflictedPaths.length > 0) {
    next.mergeState = {
      inProgress: true,
      mode: 'merge',
      sourceBranch: targetBranch,
      sourceCommitId: targetId,
      targetBranch: activeBranch,
      conflictedPaths,
    };
    recomputeWorkingStatuses(next);

    return {
      ok: false,
      nextState: next,
      output: [
        ...conflictedPaths.map((p) => ({
          kind: 'stderr' as const,
          text: `CONFLICT (content): Merge conflict in ${p}`,
        })),
        {
          kind: 'warning',
          text: 'Automatic merge failed; fix conflicts and then commit the result.',
        },
        {
          kind: 'hint',
          text: 'Click the conflicted file in Working directory to resolve lines, run "git add <file>", then "git commit -m \\"Resolve merge\\"".',
        },
      ],
      events: [{ type: 'MERGE_CONFLICT_DETECTED', sourceBranch: targetBranch, conflictedPaths }],
      recognizedCommandId: 'git-merge',
    };
  }

  // Clean 3-way merge commit
  next.commitCounter += 1;
  const message = `Merge branch '${targetBranch}' into ${activeBranch}`;
  const mergeCommitId = hashCommit(
    message,
    [headId, targetId],
    next.commitCounter,
    Object.keys(mergedTree).sort(),
  );
  const authorName = next.config.userName ?? 'Alex Learner';
  const authorEmail = next.config.userEmail ?? 'alex@example.com';

  next.commits[mergeCommitId] = {
    id: mergeCommitId,
    message,
    author: `${authorName} <${authorEmail}>`,
    timestamp: 1730000000000 + next.commitCounter * 3600000,
    parentIds: [headId, targetId],
    tree: mergedTree,
  };

  if (next.head.type === 'symbolic') {
    next.branches[next.head.ref] = mergeCommitId;
  } else {
    next.head = { type: 'detached', commitId: mergeCommitId };
  }
  resetWorkingToTree(next, mergedTree);

  return {
    ok: true,
    nextState: next,
    output: [
      { kind: 'stdout', text: `Merge made by the 'ort' strategy.` },
      { kind: 'info', text: `[${activeBranch} ${mergeCommitId}] ${message}` },
    ],
    events: [
      {
        type: 'MERGE_COMMIT_CREATED',
        branch: activeBranch,
        mergeCommitId,
        parentIds: [headId, targetId],
      },
    ],
    recognizedCommandId: 'git-merge',
  };
}

function replayCommitList(
  next: GitRepoState,
  activeBranch: string,
  ontoStartId: string,
  commitIds: string[],
): {
  completed: boolean;
  finalTipId: string;
  events: CommandExecutionResult['events'];
  conflictedPaths: string[];
} {
  let currentOntoId = ontoStartId;
  const events: CommandExecutionResult['events'] = [];

  for (let idx = 0; idx < commitIds.length; idx++) {
    const oldId = commitIds[idx];
    const oldCommit = next.commits[oldId];
    if (!oldCommit) continue;

    const baseTree = oldCommit.parentIds[0] ? next.commits[oldCommit.parentIds[0]]?.tree ?? {} : {};
    const oursTree = next.commits[currentOntoId].tree;
    const theirsTree = oldCommit.tree;
    const allPaths = Array.from(
      new Set([...Object.keys(baseTree), ...Object.keys(oursTree), ...Object.keys(theirsTree)]),
    ).sort();

    const newTree: Record<string, FileEntry> = {};
    const conflictedPaths: string[] = [];

    for (const path of allPaths) {
      const merged = threeWayMergeText(
        baseTree[path]?.content ?? '',
        oursTree[path]?.content ?? '',
        theirsTree[path]?.content ?? '',
        `HEAD (${currentOntoId})`,
        `${oldId} (${oldCommit.message})`,
      );
      if (merged.hasConflict) {
        conflictedPaths.push(path);
        next.workingTree[path] = {
          path,
          content: merged.mergedContent,
          status: 'conflicted',
          conflict: {
            baseContent: baseTree[path]?.content ?? '',
            oursContent: oursTree[path]?.content ?? '',
            theirsContent: theirsTree[path]?.content ?? '',
            oursLabel: `HEAD (${currentOntoId})`,
            theirsLabel: oldCommit.message,
          },
        };
      } else if (merged.mergedContent !== '' || oursTree[path] || theirsTree[path]) {
        newTree[path] = {
          path,
          content: merged.mergedContent,
          hash: hashBlob(path, merged.mergedContent),
        };
      }
    }

    if (conflictedPaths.length > 0) {
      next.branches[activeBranch] = currentOntoId;
      next.mergeState = {
        inProgress: true,
        mode: 'rebase',
        sourceBranch: oldCommit.message,
        sourceCommitId: oldId,
        targetBranch: activeBranch,
        conflictedPaths,
        rebaseRemainingIds: commitIds.slice(idx + 1),
        rebaseOriginalHeadId: next.mergeState?.rebaseOriginalHeadId,
        rebaseOntoId: currentOntoId,
      };
      recomputeWorkingStatuses(next);
      return { completed: false, finalTipId: currentOntoId, events, conflictedPaths };
    }

    next.commitCounter += 1;
    const newId = hashCommit(
      oldCommit.message,
      [currentOntoId],
      next.commitCounter,
      Object.keys(newTree).sort(),
    );
    const replayed: CommitNode = {
      id: newId,
      message: oldCommit.message,
      author: oldCommit.author,
      timestamp: 1730000000000 + next.commitCounter * 3600000,
      parentIds: [currentOntoId],
      tree: newTree,
      rebasedFromId: oldId,
    };
    next.commits[newId] = replayed;
    events.push({
      type: 'REBASE_COMMIT_REPLAYED',
      oldCommitId: oldId,
      newCommitId: newId,
      ontoCommitId: currentOntoId,
    });
    currentOntoId = newId;
  }

  return { completed: true, finalTipId: currentOntoId, events, conflictedPaths: [] };
}

export function handleRebase(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-rebase',
    };
  }

  const activeBranch = getActiveBranchName(state);
  if (!activeBranch) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: rebase requires a checked-out branch (not detached HEAD)' }],
      events: [],
      recognizedCommandId: 'git-rebase',
    };
  }

  if (parsed.flags.abort) {
    if (!state.mergeState?.inProgress || state.mergeState.mode !== 'rebase') {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'fatal: No rebase in progress?' }],
        events: [],
        recognizedCommandId: 'git-rebase',
      };
    }
    const next = cloneRepoState(state);
    if (next.mergeState?.rebaseOriginalHeadId) {
      next.branches[activeBranch] = next.mergeState.rebaseOriginalHeadId;
    }
    next.mergeState = null;
    resetWorkingToTree(next, getHeadTree(next));
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Aborted rebase on '${activeBranch}'.` }],
      events: [{ type: 'REBASE_ABORTED', branch: activeBranch }],
      recognizedCommandId: 'git-rebase',
    };
  }

  if (parsed.flags.continue) {
    if (!state.mergeState?.inProgress || state.mergeState.mode !== 'rebase') {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'fatal: No rebase in progress?' }],
        events: [],
        recognizedCommandId: 'git-rebase',
      };
    }
    if (state.mergeState.conflictedPaths.length > 0) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'error: you must resolve conflicts and run "git add" first.' }],
        events: [],
        recognizedCommandId: 'git-rebase',
      };
    }

    const next = cloneRepoState(state);
    const oldCommit = next.commits[next.mergeState!.sourceCommitId];
    const ontoId = next.mergeState!.rebaseOntoId!;
    const remaining = next.mergeState!.rebaseRemainingIds ?? [];

    const resolvedTree: Record<string, FileEntry> = {};
    for (const [p, entry] of Object.entries(next.commits[ontoId].tree)) {
      resolvedTree[p] = { ...entry };
    }
    for (const [p, sEntry] of Object.entries(next.staging)) {
      if (sEntry === null) delete resolvedTree[p];
      else resolvedTree[p] = { ...sEntry };
    }

    next.commitCounter += 1;
    const newId = hashCommit(
      oldCommit.message,
      [ontoId],
      next.commitCounter,
      Object.keys(resolvedTree).sort(),
    );
    next.commits[newId] = {
      id: newId,
      message: oldCommit.message,
      author: oldCommit.author,
      timestamp: 1730000000000 + next.commitCounter * 3600000,
      parentIds: [ontoId],
      tree: resolvedTree,
      rebasedFromId: oldCommit.id,
    };

    next.staging = {};
    const replayRes = replayCommitList(next, activeBranch, newId, remaining);
    if (!replayRes.completed) {
      return {
        ok: false,
        nextState: next,
        output: [
          { kind: 'stderr', text: `CONFLICT during rebase in ${replayRes.conflictedPaths.join(', ')}` },
        ],
        events: replayRes.events,
        recognizedCommandId: 'git-rebase',
      };
    }

    next.branches[activeBranch] = replayRes.finalTipId;
    next.mergeState = null;
    resetWorkingToTree(next, next.commits[replayRes.finalTipId].tree);

    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Successfully rebased and updated refs/heads/${activeBranch}.` }],
      events: [
        {
          type: 'REBASE_COMMIT_REPLAYED',
          oldCommitId: oldCommit.id,
          newCommitId: newId,
          ontoCommitId: ontoId,
        },
        ...replayRes.events,
        {
          type: 'REBASE_COMPLETED',
          branch: activeBranch,
          newTipId: replayRes.finalTipId,
          orphanedIds: [],
        },
      ],
      recognizedCommandId: 'git-rebase',
    };
  }

  const targetRef = parsed.args[0];
  if (!targetRef) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'usage: git rebase <upstream-branch>' }],
      events: [],
      recognizedCommandId: 'git-rebase',
    };
  }

  const headId = getHeadCommitId(state);
  const targetId = resolveRef(state, targetRef);
  if (!headId || !targetId || !state.commits[targetId]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: invalid upstream '${targetRef}'` }],
      events: [],
      recognizedCommandId: 'git-rebase',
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
        { kind: 'stderr', text: 'error: cannot rebase: You have unstaged or uncommitted changes.' },
        { kind: 'hint', text: 'Commit or run "git stash" before rebasing.' },
      ],
      events: [],
      recognizedCommandId: 'git-rebase',
    };
  }

  const lca = findLCA(state.commits, headId, targetId);
  const toReplay = getLinearRangeExclusive(state.commits, lca, headId);
  if (toReplay.length === 0) {
    if (lca === headId) {
      const next = cloneRepoState(state);
      next.branches[activeBranch] = targetId;
      resetWorkingToTree(next, next.commits[targetId].tree);
      return {
        ok: true,
        nextState: next,
        output: [{ kind: 'info', text: `Fast-forwarded ${activeBranch} to ${targetRef}.` }],
        events: [{ type: 'MERGE_FAST_FORWARD', branch: activeBranch, fromId: headId, toId: targetId }],
        recognizedCommandId: 'git-rebase',
      };
    }
    return {
      ok: true,
      nextState: state,
      output: [{ kind: 'stdout', text: `Current branch ${activeBranch} is up to date.` }],
      events: [],
      recognizedCommandId: 'git-rebase',
    };
  }

  const next = cloneRepoState(state);
  next.mergeState = {
    inProgress: true,
    mode: 'rebase',
    sourceBranch: targetRef,
    sourceCommitId: headId,
    targetBranch: activeBranch,
    conflictedPaths: [],
    rebaseOriginalHeadId: headId,
    rebaseOntoId: targetId,
  };

  const replayRes = replayCommitList(next, activeBranch, targetId, toReplay);
  if (!replayRes.completed) {
    return {
      ok: false,
      nextState: next,
      output: [
        {
          kind: 'stderr',
          text: `CONFLICT (content): Merge conflict during rebase in ${replayRes.conflictedPaths.join(', ')}`,
        },
        {
          kind: 'hint',
          text: 'Resolve the conflict, run "git add <file>", then run "git rebase --continue" (or "git rebase --abort").',
        },
      ],
      events: [{ type: 'REBASE_STARTED', branch: activeBranch, ontoCommitId: targetId }, ...replayRes.events],
      recognizedCommandId: 'git-rebase',
    };
  }

  next.branches[activeBranch] = replayRes.finalTipId;
  next.mergeState = null;
  next.orphanedCommitIds = Array.from(new Set([...next.orphanedCommitIds, ...toReplay]));
  resetWorkingToTree(next, next.commits[replayRes.finalTipId].tree);

  return {
    ok: true,
    nextState: next,
    output: [
      { kind: 'info', text: `Successfully rebased and updated refs/heads/${activeBranch} onto ${targetRef}.` },
    ],
    events: [
      { type: 'REBASE_STARTED', branch: activeBranch, ontoCommitId: targetId },
      ...replayRes.events,
      {
        type: 'REBASE_COMPLETED',
        branch: activeBranch,
        newTipId: replayRes.finalTipId,
        orphanedIds: toReplay,
      },
    ],
    recognizedCommandId: 'git-rebase',
  };
}
