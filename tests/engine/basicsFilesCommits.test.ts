import { describe, expect, it } from 'vitest';
import { executeCommand } from '../../src/engine/executeCommand';
import { getHeadCommitId, getStagedChanges } from '../../src/engine/helpers';
import { createEmptyRepoState, createStarterPreset } from '../../src/engine/initialState';

describe('Engine Phase 1: Basics, File Management & Commits', () => {
  it('handles git --version, git config, and git init from empty folder', () => {
    let state = createStarterPreset('empty-uninitialized');

    const ver = executeCommand(state, 'git --version');
    expect(ver.ok).toBe(true);
    expect(ver.output[0].text).toContain('git version');

    const beforeInit = executeCommand(state, 'git status');
    expect(beforeInit.ok).toBe(false);
    expect(beforeInit.output[0].text).toContain('not a git repository');

    const cfg = executeCommand(state, 'git config --global user.name "Ada Lovelace"');
    expect(cfg.ok).toBe(true);
    state = cfg.nextState;
    expect(state.config.userName).toBe('Ada Lovelace');

    const init = executeCommand(state, 'git init');
    expect(init.ok).toBe(true);
    expect(init.events).toEqual([{ type: 'REPO_INITIALIZED', defaultBranch: 'main' }]);
    state = init.nextState;
    expect(state.initialized).toBe(true);

    // Unborn HEAD log fails cleanly
    const unbornLog = executeCommand(state, 'git log');
    expect(unbornLog.ok).toBe(false);
    expect(unbornLog.output[0].text).toContain('does not have any commits yet');
  });

  it('stages, diffs, unstages, and commits files through 3 trees', () => {
    let state = createStarterPreset('starter-untracked');

    // Commit with nothing staged warns about unstaged files
    const earlyCommit = executeCommand(state, 'git commit -m "Oops"');
    expect(earlyCommit.ok).toBe(false);
    expect(earlyCommit.output.some((o) => o.text.includes('git add .'))).toBe(true);

    // Stage single file
    const addOne = executeCommand(state, 'git add index.html');
    expect(addOne.ok).toBe(true);
    expect(addOne.events[0]).toMatchObject({ type: 'FILES_STAGED', paths: ['index.html'] });
    state = addOne.nextState;
    expect(getStagedChanges(state).map((s) => s.path)).toEqual(['index.html']);

    // Staged diff shows added lines
    const diffStaged = executeCommand(state, 'git diff --staged');
    expect(diffStaged.ok).toBe(true);
    expect(diffStaged.output[0].text).toContain('+<!doctype html>');

    // Restore --staged unstages without deleting working file
    const unstage = executeCommand(state, 'git restore --staged index.html');
    expect(unstage.ok).toBe(true);
    state = unstage.nextState;
    expect(getStagedChanges(state)).toHaveLength(0);
    expect(state.workingTree['index.html'].status).toBe('untracked');

    // Stage all and omit -m triggers simulated message prompt
    state = executeCommand(state, 'git add .').nextState;
    const missingMsg = executeCommand(state, 'git commit');
    expect(missingMsg.ok).toBe(false);
    expect(missingMsg.needsCommitMessage).toBe(true);

    // Commit with -m creates root commit and binds main
    const commitRes = executeCommand(state, 'git commit -m "Initial portfolio commit"');
    expect(commitRes.ok).toBe(true);
    expect(commitRes.events[0]).toMatchObject({
      type: 'COMMIT_CREATED',
      branch: 'main',
      message: 'Initial portfolio commit',
    });
    state = commitRes.nextState;
    const headId = getHeadCommitId(state)!;
    expect(headId).toBeTruthy();
    expect(state.commits[headId].author).toContain('Alex Learner');
    expect(getStagedChanges(state)).toHaveLength(0);
  });

  it('supports git mv, git rm (--cached and full), git restore, --amend, show, and shell helpers', () => {
    let state = createEmptyRepoState('demo', true);
    state = executeCommand(state, 'touch app.js').nextState;
    state = executeCommand(state, 'echo "console.log(1);" > app.js').nextState;
    state = executeCommand(state, 'git add app.js').nextState;
    state = executeCommand(state, 'git commit -m "Add app"').nextState;

    // Modify and check git diff + restore
    state = executeCommand(state, 'echo "console.log(2);" > app.js').nextState;
    const diffRes = executeCommand(state, 'git diff');
    expect(diffRes.output[0].text).toContain('-console.log(1);');
    expect(diffRes.output[0].text).toContain('+console.log(2);');

    const restoreRes = executeCommand(state, 'git restore app.js');
    expect(restoreRes.ok).toBe(true);
    state = restoreRes.nextState;
    expect(state.workingTree['app.js'].content).toBe('console.log(1);');
    expect(state.workingTree['app.js'].status).toBe('clean');

    // git mv
    const mvRes = executeCommand(state, 'git mv app.js main.js');
    expect(mvRes.ok).toBe(true);
    expect(mvRes.events[0]).toEqual({ type: 'FILE_MOVED', oldPath: 'app.js', newPath: 'main.js' });
    state = executeCommand(mvRes.nextState, 'git commit -m "Rename app to main"').nextState;
    expect(state.workingTree['app.js']).toBeUndefined();
    expect(state.workingTree['main.js'].status).toBe('clean');

    // git rm --cached keeps file untracked in working tree
    const rmCached = executeCommand(state, 'git rm --cached main.js');
    expect(rmCached.ok).toBe(true);
    state = rmCached.nextState;
    expect(state.workingTree['main.js'].status).toBe('untracked');
    state = executeCommand(state, 'git commit -m "Stop tracking main.js"').nextState;
    expect(Object.keys(state.commits[getHeadCommitId(state)!].tree)).not.toContain('main.js');

    // git commit --amend updates previous commit message
    const amend = executeCommand(state, 'git commit --amend -m "Untrack main.js"');
    expect(amend.ok).toBe(true);
    state = amend.nextState;
    const log = executeCommand(state, 'git log --oneline');
    expect(log.output[0].text).toContain('Untrack main.js');

    const show = executeCommand(state, 'git show HEAD');
    expect(show.ok).toBe(true);
    expect(show.output[0].text).toContain('commit ');
  });
});
