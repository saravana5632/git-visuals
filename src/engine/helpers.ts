import { hashBlob } from './hash';
import type { CommitNode, FileEntry, FileStatus, GitRepoState, WorkingFile } from './types';

export function getActiveBranchName(state: GitRepoState): string | null {
  return state.head.type === 'symbolic' ? state.head.ref : null;
}

export function getHeadCommitId(state: GitRepoState): string | undefined {
  if (state.head.type === 'detached') {
    return state.head.commitId;
  }
  return state.branches[state.head.ref];
}

export function getHeadCommit(state: GitRepoState): CommitNode | undefined {
  const id = getHeadCommitId(state);
  return id ? state.commits[id] : undefined;
}

export function getHeadTree(state: GitRepoState): Record<string, FileEntry> {
  return getHeadCommit(state)?.tree ?? {};
}

/**
 * Computes the effective tree represented by HEAD + staged additions/edits/deletions.
 */
export function getEffectiveStagingTree(state: GitRepoState): Record<string, FileEntry> {
  const result: Record<string, FileEntry> = {};
  const headTree = getHeadTree(state);
  for (const [path, entry] of Object.entries(headTree)) {
    result[path] = { ...entry };
  }

  for (const [path, stagedEntry] of Object.entries(state.staging)) {
    if (stagedEntry === null) {
      delete result[path];
    } else {
      result[path] = { ...stagedEntry };
    }
  }
  return result;
}

/**
 * Returns the staged delta keys compared against HEAD.
 */
export function getStagedChanges(state: GitRepoState): Array<{
  path: string;
  change: 'added' | 'modified' | 'deleted';
}> {
  const headTree = getHeadTree(state);
  const out: Array<{ path: string; change: 'added' | 'modified' | 'deleted' }> = [];

  for (const [path, entry] of Object.entries(state.staging)) {
    if (entry === null) {
      if (headTree[path]) {
        out.push({ path, change: 'deleted' });
      }
    } else if (!headTree[path]) {
      out.push({ path, change: 'added' });
    } else if (headTree[path].hash !== entry.hash) {
      out.push({ path, change: 'modified' });
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Recomputes workingTree file status against the effective Index (HEAD + staging).
 */
export function recomputeWorkingStatuses(state: GitRepoState): void {
  const indexTree = getEffectiveStagingTree(state);

  // Preserve conflict markers explicitly
  for (const [path, wf] of Object.entries(state.workingTree)) {
    if (wf.status === 'conflicted') continue;
    const idxEntry = indexTree[path];
    if (wf.status === 'deleted') {
      if (!idxEntry) {
        delete state.workingTree[path];
      }
      continue;
    }

    if (!idxEntry) {
      wf.status = 'untracked';
    } else if (hashBlob(path, wf.content) !== idxEntry.hash) {
      wf.status = 'modified';
    } else {
      wf.status = 'clean';
      delete wf.renamedFrom;
    }
  }

  // Ensure any file present in Index but missing from workingTree appears as unstaged deletion
  for (const path of Object.keys(indexTree)) {
    if (!state.workingTree[path]) {
      state.workingTree[path] = {
        path,
        content: indexTree[path].content,
        status: 'deleted',
      };
    }
  }
}

/**
 * Applies a committed tree snapshot cleanly to the working tree and clears staging.
 */
export function resetWorkingToTree(state: GitRepoState, tree: Record<string, FileEntry>): void {
  const nextWorking: Record<string, WorkingFile> = {};
  for (const [path, entry] of Object.entries(tree)) {
    nextWorking[path] = {
      path,
      content: entry.content,
      status: 'clean',
    };
  }
  state.workingTree = nextWorking;
  state.staging = {};
}

export function getUnstagedFiles(state: GitRepoState): WorkingFile[] {
  return Object.values(state.workingTree)
    .filter((f) => f.status !== 'clean')
    .sort((a, b) => a.path.localeCompare(b.path));
}

export function hasDirtyChanges(state: GitRepoState): boolean {
  return getStagedChanges(state).length > 0 || getUnstagedFiles(state).length > 0;
}

/**
 * Resolves references such as HEAD, HEAD~1, HEAD^, branch names, origin/main, or SHA prefixes.
 */
export function resolveRef(state: GitRepoState, rawRef: string): string | undefined {
  const ref = rawRef.trim();
  if (!ref) return undefined;

  // Handle ancestor suffixes like HEAD~2 or main~1 or HEAD^
  const tildeMatch = ref.match(/^(.+?)~(\d+)$/);
  if (tildeMatch) {
    const baseId = resolveRef(state, tildeMatch[1]);
    const steps = Number(tildeMatch[2]);
    let cur = baseId;
    for (let i = 0; i < steps && cur; i++) {
      cur = state.commits[cur]?.parentIds[0];
    }
    return cur;
  }

  if (ref.endsWith('^')) {
    const baseId = resolveRef(state, ref.slice(0, -1));
    return baseId ? state.commits[baseId]?.parentIds[0] : undefined;
  }

  if (ref === 'HEAD') {
    return getHeadCommitId(state);
  }

  if (state.branches[ref]) {
    return state.branches[ref];
  }

  if (state.remoteTracking[ref]) {
    return state.remoteTracking[ref];
  }

  if (state.commits[ref]) {
    return ref;
  }

  if (ref.length >= 4) {
    const matches = Object.keys(state.commits).filter((id) => id.startsWith(ref));
    if (matches.length === 1) {
      return matches[0];
    }
  }

  return undefined;
}

export function getAncestors(
  commits: Record<string, CommitNode>,
  startId: string,
): Map<string, number> {
  const distances = new Map<string, number>();
  const queue: Array<{ id: string; dist: number }> = [{ id: startId, dist: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (distances.has(current.id)) continue;
    distances.set(current.id, current.dist);
    const node = commits[current.id];
    if (!node) continue;
    for (const parentId of node.parentIds) {
      if (!distances.has(parentId)) {
        queue.push({ id: parentId, dist: current.dist + 1 });
      }
    }
  }
  return distances;
}

export function isAncestor(
  commits: Record<string, CommitNode>,
  potentialAncestorId: string,
  descendantId: string,
): boolean {
  return getAncestors(commits, descendantId).has(potentialAncestorId);
}

export function findLCA(
  commits: Record<string, CommitNode>,
  commitA: string,
  commitB: string,
): string | undefined {
  const ancA = getAncestors(commits, commitA);
  const ancB = getAncestors(commits, commitB);

  let bestId: string | undefined;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const [id, distA] of ancA.entries()) {
    const distB = ancB.get(id);
    if (distB !== undefined) {
      const score = distA + distB;
      if (score < bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
  }
  return bestId;
}

export function getLinearRangeExclusive(
  commits: Record<string, CommitNode>,
  baseCommitId: string | undefined,
  tipCommitId: string,
): string[] {
  const baseAncestors = baseCommitId ? getAncestors(commits, baseCommitId) : new Map<string, number>();
  const chain: string[] = [];
  let cur: string | undefined = tipCommitId;
  const visited = new Set<string>();

  while (cur && !baseAncestors.has(cur) && !visited.has(cur)) {
    visited.add(cur);
    chain.push(cur);
    cur = commits[cur]?.parentIds[0];
  }
  return chain.reverse();
}

export function getReachableCommitSet(state: GitRepoState): Set<string> {
  const reachable = new Set<string>();
  const seeds: string[] = [];

  for (const cid of Object.values(state.branches)) {
    seeds.push(cid);
  }
  for (const cid of Object.values(state.remoteTracking)) {
    seeds.push(cid);
  }
  const headId = getHeadCommitId(state);
  if (headId) seeds.push(headId);

  const stack = [...seeds];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    const node = state.commits[id];
    if (node) {
      for (const p of node.parentIds) {
        if (!reachable.has(p)) stack.push(p);
      }
    }
  }
  return reachable;
}

export function mapStatusBadge(status: FileStatus): string {
  switch (status) {
    case 'untracked':
      return '[U]';
    case 'modified':
      return '[M]';
    case 'deleted':
      return '[D]';
    case 'renamed':
      return '[R]';
    case 'conflicted':
      return '[!]';
    default:
      return '';
  }
}
