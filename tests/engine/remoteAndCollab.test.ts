import { describe, expect, it } from 'vitest';
import { executeCommand } from '../../src/engine/executeCommand';
import {
  createPullRequest,
  forkUpstreamRepository,
  mergePullRequest,
  reviewPullRequest,
} from '../../src/engine/handlers/githubCollab';
import { getHeadCommitId } from '../../src/engine/helpers';
import { createStarterPreset } from '../../src/engine/initialState';

describe('Engine Phase 5: Remotes & GitHub Collaboration Workflow', () => {
  it('separates git fetch from git pull and rejects non-fast-forward git push', () => {
    let state = createStarterPreset('remote-sync-ready');
    const localBefore = getHeadCommitId(state)!;
    const remoteTip = state.remotes.origin.branches.main;
    expect(localBefore).not.toBe(remoteTip);

    // Fetch updates origin/main without moving local main
    const fetched = executeCommand(state, 'git fetch origin');
    expect(fetched.ok).toBe(true);
    state = fetched.nextState;
    expect(state.remoteTracking['origin/main']).toBe(remoteTip);
    expect(state.branches.main).toBe(localBefore);

    // Pushing before integrating remote changes is rejected cleanly
    state = executeCommand(state, 'touch local.txt').nextState;
    state = executeCommand(state, 'git add local.txt').nextState;
    state = executeCommand(state, 'git commit -m "Local diverge"').nextState;

    const rejected = executeCommand(state, 'git push origin main');
    expect(rejected.ok).toBe(false);
    expect(rejected.output[0].text).toContain('[rejected]');

    // Pull integrates remote commit, then push succeeds
    const pulled = executeCommand(state, 'git pull origin main');
    expect(pulled.ok).toBe(true);
    state = pulled.nextState;
    const pushed = executeCommand(state, 'git push origin main');
    expect(pushed.ok).toBe(true);
    expect(pushed.nextState.remotes.origin.branches.main).toBe(getHeadCommitId(state));
  });

  it('completes end-to-end Fork -> Clone -> Branch -> Commit -> Push -> PR -> Review -> Merge -> Pull', () => {
    let state = createStarterPreset('github-collab-ready');

    // 1. Fork upstream
    const forked = forkUpstreamRepository(state, 'alex-learner');
    expect(forked.ok).toBe(true);
    state = forked.nextState;
    const forkUrl = state.remotes.origin.url;

    // 2. Clone fork
    const cloned = executeCommand(state, `git clone ${forkUrl}`);
    expect(cloned.ok).toBe(true);
    state = cloned.nextState;
    expect(state.initialized).toBe(true);

    // 3. Branch, edit, commit, push
    state = executeCommand(state, 'git switch -c fix/navbar-link').nextState;
    state = executeCommand(state, 'echo "<nav><a href=\\"/docs\\">Docs</a></nav>" > navbar.html').nextState;
    state = executeCommand(state, 'git add navbar.html').nextState;
    state = executeCommand(state, 'git commit -m "Fix docs navbar href"').nextState;
    const pushed = executeCommand(state, 'git push -u origin fix/navbar-link');
    expect(pushed.ok).toBe(true);
    state = pushed.nextState;

    // 4. Open PR, Review PR, Merge PR
    const prCreated = createPullRequest(state, {
      title: 'Fix broken docs header link',
      sourceBranch: 'fix/navbar-link',
      targetBranch: 'main',
    });
    expect(prCreated.ok).toBe(true);
    state = prCreated.nextState;

    const prReviewed = reviewPullRequest(state, 1, 'approved');
    expect(prReviewed.ok).toBe(true);
    state = prReviewed.nextState;

    const prMerged = mergePullRequest(state, 1, 'merge');
    expect(prMerged.ok).toBe(true);
    state = prMerged.nextState;
    expect(state.remotes.upstream.pullRequests[0].status).toBe('merged');

    // 5. Switch to main & pull from upstream
    state = executeCommand(state, 'git switch main').nextState;
    const synced = executeCommand(state, 'git pull upstream main');
    expect(synced.ok).toBe(true);
    state = synced.nextState;
    expect(state.branches.main).toBe(state.remotes.upstream.branches.main);
    expect(state.workingTree['navbar.html'].content).toContain('/docs');
  });
});
