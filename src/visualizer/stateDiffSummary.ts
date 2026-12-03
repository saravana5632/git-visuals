import { getActiveBranchName, getHeadCommitId, getStagedChanges, getUnstagedFiles } from '../engine/helpers';
import type { GitRepoState } from '../engine/types';

export interface RepoStateSnapshotSummary {
  initialized: boolean;
  headLabel: string;
  workingDirtyCount: number;
  stagedCount: number;
  commitCount: number;
  branchNames: string[];
  stashCount: number;
  remoteNames: string[];
  hasConflict: boolean;
}

export function summarizeRepoState(state: GitRepoState): RepoStateSnapshotSummary {
  const active = getActiveBranchName(state);
  const headId = getHeadCommitId(state);
  const headLabel = !state.initialized
    ? 'Uninitialized'
    : active
      ? `${active}${headId ? ` (${headId})` : ' (unborn)'}`
      : `detached (${headId ?? 'none'})`;

  return {
    initialized: state.initialized,
    headLabel,
    workingDirtyCount: getUnstagedFiles(state).length,
    stagedCount: getStagedChanges(state).length,
    commitCount: Object.keys(state.commits).length,
    branchNames: Object.keys(state.branches).sort(),
    stashCount: state.stashes.length,
    remoteNames: Object.keys(state.remotes).sort(),
    hasConflict: Boolean(state.mergeState?.conflictedPaths.length),
  };
}
