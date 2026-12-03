import { describe, expect, it } from 'vitest';
import { executeCommand } from '../../src/engine/executeCommand';
import { getActiveBranchName, getHeadCommitId } from '../../src/engine/helpers';
import { createStarterPreset } from '../../src/engine/initialState';

describe('Engine Phase 3: Branching, Merge, Rebase & Conflict Resolution', () => {
  it('creates branches, switches cleanly, handles detached HEAD, and deletes branches safely', () => {
    let state = createStarterPreset('basic-history');
    const initialTip = getHeadCommitId(state)!;

    // Create branch without moving HEAD
    const brCreate = executeCommand(state, 'git branch feature/nav');
    expect(brCreate.ok).toBe(true);
    expect(brCreate.events[0]).toEqual({
      type: 'BRANCH_CREATED',
      name: 'feature/nav',
      commitId: initialTip,
    });
    state = brCreate.nextState;
    expect(getActiveBranchName(state)).toBe('main');

    // Switch and make an unmerged commit
    state = executeCommand(state, 'git switch feature/nav').nextState;
    expect(getActiveBranchName(state)).toBe('feature/nav');
    state = executeCommand(state, 'touch nav.js').nextState;
    state = executeCommand(state, 'git add nav.js').nextState;
    state = executeCommand(state, 'git commit -m "Add nav"').nextState;

    // Switch back to main -> nav.js disappears from working tree
    state = executeCommand(state, 'git switch main').nextState;
    expect(state.workingTree['nav.js']).toBeUndefined();

    // Safe delete (-d) refuses unmerged branch
    const safeDel = executeCommand(state, 'git branch -d feature/nav');
    expect(safeDel.ok).toBe(false);
    expect(safeDel.output[0].text).toContain('not fully merged');

    // Force delete (-D) asks confirmation unless bypassed
    const forcePrompt = executeCommand(state, 'git branch -D feature/nav');
    expect(forcePrompt.ok).toBe(false);
    expect(forcePrompt.requiresConfirmation).toBeDefined();

    const forceConfirmed = executeCommand(state, 'git branch -D feature/nav', {
      bypassConfirmation: true,
    });
    expect(forceConfirmed.ok).toBe(true);
    expect(forceConfirmed.nextState.branches['feature/nav']).toBeUndefined();

    // Detached HEAD via checkout SHA
    const detach = executeCommand(state, `git checkout ${initialTip.slice(0, 5)}`);
    expect(detach.ok).toBe(true);
    expect(detach.nextState.head.type).toBe('detached');
    expect(getActiveBranchName(detach.nextState)).toBeNull();
  });

  it('performs fast-forward merge and 3-way merge cleanly', () => {
    let state = createStarterPreset('branch-merge-ready');
    const ffMerge = executeCommand(state, 'git merge feature/contact');
    expect(ffMerge.ok).toBe(true);
    expect(ffMerge.events[0].type).toBe('MERGE_FAST_FORWARD');
    expect(ffMerge.nextState.workingTree['contact.html']).toBeDefined();

    // Diverge branches cleanly on separate files for 3-way merge commit
    state = executeCommand(state, 'touch about.html').nextState;
    state = executeCommand(state, 'git add about.html').nextState;
    state = executeCommand(state, 'git commit -m "Add about page on main"').nextState;

    const threeWay = executeCommand(state, 'git merge feature/contact');
    expect(threeWay.ok).toBe(true);
    expect(threeWay.events[0].type).toBe('MERGE_COMMIT_CREATED');
    const mergeCommit = threeWay.nextState.commits[getHeadCommitId(threeWay.nextState)!];
    expect(mergeCommit.parentIds).toHaveLength(2);
    expect(mergeCommit.tree['about.html']).toBeDefined();
    expect(mergeCommit.tree['contact.html']).toBeDefined();
  });

  it('detects overlapping merge conflicts, blocks unsafe actions, and allows resolution or abort', () => {
    const start = createStarterPreset('conflict-ready');
    const conflicted = executeCommand(start, 'git merge feature/pricing');

    expect(conflicted.ok).toBe(false);
    expect(conflicted.events[0]).toEqual({
      type: 'MERGE_CONFLICT_DETECTED',
      sourceBranch: 'feature/pricing',
      conflictedPaths: ['pricing.txt'],
    });
    let state = conflicted.nextState;
    expect(state.mergeState?.inProgress).toBe(true);
    expect(state.workingTree['pricing.txt'].status).toBe('conflicted');
    expect(state.workingTree['pricing.txt'].content).toContain('<<<<<<<');

    // Cannot commit or switch while conflicted
    expect(executeCommand(state, 'git commit -m "Try early"').ok).toBe(false);
    expect(executeCommand(state, 'git switch feature/pricing').ok).toBe(false);
    expect(executeCommand(state, 'git add pricing.txt').ok).toBe(false);

    // Abort restores clean state
    const aborted = executeCommand(state, 'git merge --abort');
    expect(aborted.ok).toBe(true);
    expect(aborted.nextState.mergeState).toBeNull();
    expect(aborted.nextState.workingTree['pricing.txt'].status).toBe('clean');

    // Re-trigger and resolve manually
    state = executeCommand(start, 'git merge feature/pricing').nextState;
    state.workingTree['pricing.txt'].content = '[plan]\ntier = "pro"\ncurrency = "USD"\nprice = "$34/mo"\nbilling = "monthly"';
    const staged = executeCommand(state, 'git add pricing.txt');
    expect(staged.ok).toBe(true);
    state = staged.nextState;

    const mergedCommit = executeCommand(state, 'git commit -m "Resolve pricing to $34"');
    expect(mergedCommit.ok).toBe(true);
    expect(mergedCommit.events[0].type).toBe('MERGE_COMMIT_CREATED');
    expect(mergedCommit.nextState.mergeState).toBeNull();
  });

  it('replays commits onto new base with new hashes during git rebase', () => {
    let state = createStarterPreset('branch-merge-ready');
    const oldFeatTip = state.branches['feature/contact'];

    // Advance main with a disjoint file
    state = executeCommand(state, 'touch blog.html').nextState;
    state = executeCommand(state, 'git add blog.html').nextState;
    state = executeCommand(state, 'git commit -m "Add blog on main"').nextState;
    const mainTip = getHeadCommitId(state)!;

    // Switch to feature/contact and rebase onto main
    state = executeCommand(state, 'git switch feature/contact').nextState;
    const rebased = executeCommand(state, 'git rebase main');
    expect(rebased.ok).toBe(true);
    expect(rebased.events.some((e) => e.type === 'REBASE_COMPLETED')).toBe(true);

    const nextState = rebased.nextState;
    const newFeatTip = nextState.branches['feature/contact'];
    expect(newFeatTip).not.toBe(oldFeatTip);
    expect(nextState.commits[newFeatTip].parentIds).toEqual([mainTip]);
    expect(nextState.commits[newFeatTip].rebasedFromId).toBe(oldFeatTip);
    expect(nextState.orphanedCommitIds).toContain(oldFeatTip);
  });
});
