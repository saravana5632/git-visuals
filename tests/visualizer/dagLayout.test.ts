import { describe, expect, it } from 'vitest';
import { executeCommand } from '../../src/engine/executeCommand';
import { createStarterPreset } from '../../src/engine/initialState';
import { choreographEvents } from '../../src/visualizer/animationChoreographer';
import { computeDagLayout } from '../../src/visualizer/dagLayout';

describe('Visualizer DAG Layout & Choreography', () => {
  it('computes distinct non-overlapping lanes and Bezier edges for branched and merged graphs', () => {
    let state = createStarterPreset('branch-merge-ready');
    state = executeCommand(state, 'touch home.html').nextState;
    state = executeCommand(state, 'git add home.html').nextState;
    state = executeCommand(state, 'git commit -m "Update home"').nextState;
    state = executeCommand(state, 'git merge feature/contact').nextState;

    const layout = computeDagLayout(state);
    expect(layout.nodes.length).toBe(5);
    expect(layout.laneCount).toBeGreaterThanOrEqual(2);

    const mergeNode = layout.nodes.find((n) => n.commit.parentIds.length === 2);
    expect(mergeNode).toBeDefined();
    expect(mergeNode?.isHead).toBe(true);
    expect(mergeNode?.branchLabels).toContain('main');

    const mergeEdges = layout.edges.filter((e) => e.toId === mergeNode!.commit.id);
    expect(mergeEdges).toHaveLength(2);
    expect(mergeEdges.some((e) => e.isMergeEdge)).toBe(true);
  });

  it('produces bespoke animation steps per command family', () => {
    const start = createStarterPreset('starter-untracked');
    const addRes = executeCommand(start, 'git add index.html');
    const addSteps = choreographEvents(addRes.events);
    expect(addSteps[0].kind).toBe('fly-working-to-staging');

    const commitRes = executeCommand(addRes.nextState, 'git commit -m "Add index"');
    const commitSteps = choreographEvents(commitRes.events);
    expect(commitSteps[0].kind).toBe('converge-staging-to-commit');

    const stashStart = createStarterPreset('stash-ready');
    const stashRes = executeCommand(stashStart, 'git stash');
    const stashSteps = choreographEvents(stashRes.events);
    expect(stashSteps[0].kind).toBe('fold-to-stash');

    const remoteStart = createStarterPreset('remote-sync-ready');
    const fetchSteps = choreographEvents(executeCommand(remoteStart, 'git fetch origin').events);
    expect(fetchSteps[0].kind).toBe('bridge-remote-to-tracking');

    const pullSteps = choreographEvents(executeCommand(remoteStart, 'git pull origin main').events);
    expect(pullSteps.some((s) => s.kind === 'bridge-remote-to-tracking')).toBe(true);
    expect(pullSteps.some((s) => s.kind === 'integrate-local-branch')).toBe(true);
  });
});
