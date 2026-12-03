import type { GitDomainEvent } from '../engine/types';

export type ZoneId = 'working' | 'staging' | 'local' | 'remote';

export type AnimationKind =
  | 'init-repo'
  | 'working-edit'
  | 'fly-working-to-staging'
  | 'fly-staging-to-working'
  | 'restore-working'
  | 'rename-and-stage'
  | 'remove-file'
  | 'converge-staging-to-commit'
  | 'bud-branch-pointer'
  | 'delete-branch-pointer'
  | 'glide-head-pointer'
  | 'slide-fast-forward'
  | 'converge-two-parents'
  | 'conflict-alert'
  | 'ghost-and-replay'
  | 'bridge-local-to-remote'
  | 'bridge-remote-to-tracking'
  | 'integrate-local-branch'
  | 'rollback-reset'
  | 'spawn-inverse-commit'
  | 'fold-to-stash'
  | 'unfold-from-stash'
  | 'github-collab-beat';

export interface AnimationStep {
  id: string;
  kind: AnimationKind;
  title: string;
  description: string;
  durationMs: number;
  activeZones: ZoneId[];
  fromZone?: ZoneId;
  toZone?: ZoneId;
  files?: string[];
  commitId?: string;
  replayedFromId?: string;
  branchName?: string;
  modeTag?: string;
}

/**
 * Translates pure domain events from the Git simulator into bespoke, command-specific
 * visual choreography steps with explicit source/destination zones.
 */
export function choreographEvents(events: GitDomainEvent[]): AnimationStep[] {
  const steps: AnimationStep[] = [];
  let seq = 0;

  for (const ev of events) {
    seq += 1;
    const id = `anim-${seq}-${ev.type}`;

    switch (ev.type) {
      case 'REPO_INITIALIZED':
        steps.push({
          id,
          kind: 'init-repo',
          title: 'Initialize .git directory',
          description: `Created Local repository metadata with default branch ${ev.defaultBranch}.`,
          durationMs: 360,
          activeZones: ['local'],
          branchName: ev.defaultBranch,
        });
        break;

      case 'FILES_CHANGED_IN_WORKING':
        steps.push({
          id,
          kind: 'working-edit',
          title: `Working directory ${ev.action}`,
          description: `Updated ${ev.paths.join(', ')} inside Working directory.`,
          durationMs: 320,
          activeZones: ['working'],
          files: ev.paths,
        });
        break;

      case 'FILES_STAGED':
        steps.push({
          id,
          kind: 'fly-working-to-staging',
          title: 'Stage file snapshots',
          description: `Moved ${ev.paths.join(', ')} from Working directory to Staging area.`,
          durationMs: 420,
          activeZones: ['working', 'staging'],
          fromZone: 'working',
          toZone: 'staging',
          files: ev.paths,
        });
        break;

      case 'FILES_UNSTAGED':
        steps.push({
          id,
          kind: 'fly-staging-to-working',
          title: 'Unstage from Index',
          description: `Moved ${ev.paths.join(', ')} out of Staging area back to Working directory.`,
          durationMs: 380,
          activeZones: ['staging', 'working'],
          fromZone: 'staging',
          toZone: 'working',
          files: ev.paths,
        });
        break;

      case 'FILES_RESTORED':
        if (ev.target === 'working') {
          steps.push({
            id,
            kind: 'restore-working',
            title: 'Restore working files',
            description: `Reverted ${ev.paths.join(', ')} back to clean Index/HEAD state.`,
            durationMs: 360,
            activeZones: ['working'],
            files: ev.paths,
          });
        }
        break;

      case 'FILE_MOVED':
        steps.push({
          id,
          kind: 'rename-and-stage',
          title: 'Rename and stage file',
          description: `Renamed ${ev.oldPath} -> ${ev.newPath} and staged move.`,
          durationMs: 400,
          activeZones: ['working', 'staging'],
          fromZone: 'working',
          toZone: 'staging',
          files: [ev.newPath],
        });
        break;

      case 'FILES_REMOVED':
        steps.push({
          id,
          kind: 'remove-file',
          title: ev.cachedOnly ? 'Untrack from Staging' : 'Delete and stage removal',
          description: `${ev.cachedOnly ? 'Removed from Index only' : 'Deleted and staged removal'}: ${ev.paths.join(', ')}.`,
          durationMs: 360,
          activeZones: ev.cachedOnly ? ['staging'] : ['working', 'staging'],
          files: ev.paths,
        });
        break;

      case 'COMMIT_CREATED':
        steps.push({
          id,
          kind: 'converge-staging-to-commit',
          title: ev.isAmend ? 'Amend commit node' : 'Create commit snapshot',
          description: `Sealed staged files into commit ${ev.commitId} (${ev.message}).`,
          durationMs: 480,
          activeZones: ['staging', 'local'],
          fromZone: 'staging',
          toZone: 'local',
          commitId: ev.commitId,
          branchName: ev.branch ?? undefined,
        });
        break;

      case 'BRANCH_CREATED':
        steps.push({
          id,
          kind: 'bud-branch-pointer',
          title: `Create branch ${ev.name}`,
          description: `Attached movable pointer '${ev.name}' to commit ${ev.commitId}.`,
          durationMs: 340,
          activeZones: ['local'],
          commitId: ev.commitId,
          branchName: ev.name,
        });
        break;

      case 'BRANCH_DELETED':
        steps.push({
          id,
          kind: 'delete-branch-pointer',
          title: `Delete branch ${ev.name}`,
          description: `Removed branch pointer '${ev.name}' from ${ev.commitId}.`,
          durationMs: 340,
          activeZones: ['local'],
          commitId: ev.commitId,
          branchName: ev.name,
        });
        break;

      case 'HEAD_MOVED':
        steps.push({
          id,
          kind: 'glide-head-pointer',
          title: 'Move HEAD pointer',
          description:
            ev.toHead.type === 'symbolic'
              ? `Switched HEAD -> ${ev.toHead.ref} and synced Working directory.`
              : `Detached HEAD directly at commit ${ev.toHead.commitId}.`,
          durationMs: 420,
          activeZones: ['local', 'working'],
          fromZone: 'local',
          toZone: 'working',
          files: ev.switchedFiles,
        });
        break;

      case 'MERGE_FAST_FORWARD':
        steps.push({
          id,
          kind: 'slide-fast-forward',
          title: 'Fast-forward merge',
          description: `Slid '${ev.branch}' straight forward from ${ev.fromId} to ${ev.toId}.`,
          durationMs: 440,
          activeZones: ['local', 'working'],
          commitId: ev.toId,
          branchName: ev.branch,
        });
        break;

      case 'MERGE_COMMIT_CREATED':
        steps.push({
          id,
          kind: 'converge-two-parents',
          title: 'Create 3-way merge commit',
          description: `Combined ${ev.parentIds[0]} and ${ev.parentIds[1]} into merge commit ${ev.mergeCommitId}.`,
          durationMs: 500,
          activeZones: ['local', 'working'],
          commitId: ev.mergeCommitId,
          branchName: ev.branch,
        });
        break;

      case 'MERGE_CONFLICT_DETECTED':
        steps.push({
          id,
          kind: 'conflict-alert',
          title: 'Merge conflict detected',
          description: `Overlapping edits collided in ${ev.conflictedPaths.join(', ')}.`,
          durationMs: 450,
          activeZones: ['working', 'local'],
          files: ev.conflictedPaths,
        });
        break;

      case 'REBASE_COMMIT_REPLAYED':
        steps.push({
          id,
          kind: 'ghost-and-replay',
          title: `Replay ${ev.oldCommitId} -> ${ev.newCommitId}`,
          description: `Copied commit onto ${ev.ontoCommitId} with new hash ${ev.newCommitId}.`,
          durationMs: 460,
          activeZones: ['local'],
          commitId: ev.newCommitId,
          replayedFromId: ev.oldCommitId,
        });
        break;

      case 'COMMITS_PUSHED':
        steps.push({
          id,
          kind: 'bridge-local-to-remote',
          title: `Push ${ev.branch} to ${ev.remote}`,
          description: `Uploaded ${ev.commitIds.length} commit(s) to ${ev.remote}/${ev.branch}.`,
          durationMs: 480,
          activeZones: ['local', 'remote'],
          fromZone: 'local',
          toZone: 'remote',
          branchName: ev.branch,
        });
        break;

      case 'COMMITS_FETCHED':
        steps.push({
          id,
          kind: 'bridge-remote-to-tracking',
          title: `Fetch from ${ev.remote}`,
          description: `Updated remote-tracking ref(s) (${ev.updatedRefs.join(', ') || 'up to date'}) without changing local branches.`,
          durationMs: 440,
          activeZones: ['remote', 'local'],
          fromZone: 'remote',
          toZone: 'local',
        });
        break;

      case 'COMMITS_PULLED':
        steps.push({
          id,
          kind: 'integrate-local-branch',
          title: `Integrate pulled commits into ${ev.branch}`,
          description: `Updated local branch '${ev.branch}' and Working directory files.`,
          durationMs: 420,
          activeZones: ['local', 'working'],
          fromZone: 'local',
          toZone: 'working',
          branchName: ev.branch,
        });
        break;

      case 'RESET_PERFORMED':
        steps.push({
          id,
          kind: 'rollback-reset',
          title: `Reset (${ev.mode}) to ${ev.toId}`,
          description:
            ev.mode === 'soft'
              ? 'Moved HEAD backward; kept changes in Staging area.'
              : ev.mode === 'mixed'
                ? 'Moved HEAD backward; dropped changes into Working directory.'
                : 'Moved HEAD backward and discarded Staging + Working edits.',
          durationMs: 460,
          activeZones:
            ev.mode === 'soft'
              ? ['local', 'staging']
              : ['local', 'staging', 'working'],
          commitId: ev.toId,
          modeTag: ev.mode,
        });
        break;

      case 'REVERT_COMMIT_CREATED':
        steps.push({
          id,
          kind: 'spawn-inverse-commit',
          title: `Revert ${ev.revertedCommitId}`,
          description: `Added safe inverse commit ${ev.newCommitId} without erasing history.`,
          durationMs: 460,
          activeZones: ['local', 'working'],
          commitId: ev.newCommitId,
        });
        break;

      case 'STASH_PUSHED':
        steps.push({
          id,
          kind: 'fold-to-stash',
          title: 'Stash uncommitted edits',
          description: `Shelved ${ev.paths.join(', ')} into stash@{${ev.stashIndex}}.`,
          durationMs: 400,
          activeZones: ['working', 'staging', 'local'],
          fromZone: 'working',
          toZone: 'local',
          files: ev.paths,
        });
        break;

      case 'STASH_POPPED':
        steps.push({
          id,
          kind: 'unfold-from-stash',
          title: ev.dropped ? 'Pop stash@{0}' : 'Apply stash@{0}',
          description: `Restored ${ev.paths.join(', ')} back into Working directory.`,
          durationMs: 400,
          activeZones: ['local', 'working'],
          fromZone: 'local',
          toZone: 'working',
          files: ev.paths,
        });
        break;

      case 'REPO_FORKED':
      case 'PR_CREATED':
      case 'PR_REVIEWED':
      case 'PR_MERGED':
        steps.push({
          id,
          kind: 'github-collab-beat',
          title:
            ev.type === 'REPO_FORKED'
              ? 'Forked repository on GitHub'
              : ev.type === 'PR_CREATED'
                ? `Opened PR #${ev.prId}`
                : ev.type === 'PR_REVIEWED'
                  ? `Reviewed PR #${ev.prId}`
                  : `Merged PR #${ev.prId}`,
          description: 'Updated simulated GitHub repository state.',
          durationMs: 420,
          activeZones: ['remote'],
        });
        break;

      default:
        break;
    }
  }

  return steps;
}
