import { describe, expect, it } from 'vitest';
import { executeCommand } from '../../src/engine/executeCommand';
import { getHeadCommitId, getStagedChanges } from '../../src/engine/helpers';
import { createStarterPreset } from '../../src/engine/initialState';

describe('Engine Phase 4: Reset, Revert, Restore & Stash', () => {
  it('differentiates git reset --soft, --mixed, and --hard cleanly', () => {
    const base = createStarterPreset('basic-history');
    const c2Id = getHeadCommitId(base)!;
    const c1Id = base.commits[c2Id].parentIds[0];

    // --soft moves HEAD back and leaves changes staged
    const soft = executeCommand(base, 'git reset --soft HEAD~1');
    expect(soft.ok).toBe(true);
    expect(getHeadCommitId(soft.nextState)).toBe(c1Id);
    expect(getStagedChanges(soft.nextState).length).toBeGreaterThan(0);
    expect(soft.nextState.orphanedCommitIds).toContain(c2Id);

    // --mixed moves HEAD back, clears staging, keeps working changes unstaged
    const mixed = executeCommand(base, 'git reset --mixed HEAD~1');
    expect(mixed.ok).toBe(true);
    expect(getHeadCommitId(mixed.nextState)).toBe(c1Id);
    expect(getStagedChanges(mixed.nextState)).toHaveLength(0);
    expect(mixed.nextState.workingTree['styles.css'].status).toBe('untracked');
    expect(mixed.nextState.workingTree['index.html'].status).toBe('modified');

    // --hard requests danger confirmation unless bypassed, then resets everything
    const hardConfirm = executeCommand(base, 'git reset --hard HEAD~1');
    expect(hardConfirm.ok).toBe(false);
    expect(hardConfirm.requiresConfirmation).toBeDefined();

    const hard = executeCommand(base, 'git reset --hard HEAD~1', { bypassConfirmation: true });
    expect(hard.ok).toBe(true);
    expect(getHeadCommitId(hard.nextState)).toBe(c1Id);
    expect(hard.nextState.workingTree['styles.css']).toBeUndefined();
    expect(hard.nextState.workingTree['index.html'].status).toBe('clean');
  });

  it('safely reverses a commit via git revert without rewriting history', () => {
    const base = createStarterPreset('basic-history');
    const c2Id = getHeadCommitId(base)!;

    const reverted = executeCommand(base, `git revert ${c2Id}`);
    expect(reverted.ok).toBe(true);
    expect(reverted.events[0]).toMatchObject({
      type: 'REVERT_COMMIT_CREATED',
      revertedCommitId: c2Id,
    });
    const newTip = getHeadCommitId(reverted.nextState)!;
    expect(reverted.nextState.commits[newTip].parentIds).toEqual([c2Id]);
    expect(reverted.nextState.commits[newTip].tree['styles.css']).toBeUndefined();
    expect(reverted.nextState.workingTree['styles.css']).toBeUndefined();
  });

  it('saves and pops WIP edits through the stash stack', () => {
    let state = createStarterPreset('stash-ready');
    expect(state.workingTree['styles.css'].status).toBe('modified');

    const pushed = executeCommand(state, 'git stash push -m "WIP styles"');
    expect(pushed.ok).toBe(true);
    state = pushed.nextState;
    expect(state.stashes).toHaveLength(1);
    expect(state.workingTree['styles.css'].status).toBe('clean');
    // Untracked file remains untouched unless -u was passed
    expect(state.workingTree['notes.txt'].status).toBe('untracked');

    const list = executeCommand(state, 'git stash list');
    expect(list.output[0].text).toContain('stash@{0}: WIP on main');

    const popped = executeCommand(state, 'git stash pop');
    expect(popped.ok).toBe(true);
    state = popped.nextState;
    expect(state.stashes).toHaveLength(0);
    expect(state.workingTree['styles.css'].status).toBe('modified');
  });
});
