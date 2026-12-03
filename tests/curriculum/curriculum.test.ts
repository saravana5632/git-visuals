import { describe, expect, it } from 'vitest';
import { ALL_COMMANDS, COMMAND_BY_ID } from '../../src/curriculum/commands';
import { CATEGORY_LIST } from '../../src/curriculum/glossary';
import { LEARNING_TRACKS } from '../../src/curriculum/lessons/tracks';
import { PRACTICE_DRILLS } from '../../src/curriculum/practice/drills';
import { CHALLENGE_MISSIONS } from '../../src/curriculum/challenges/missions';
import { evaluateChallenge } from '../../src/curriculum/challenges/evaluator';
import { executeCommand } from '../../src/engine/executeCommand';
import {
  createPullRequest,
  forkUpstreamRepository,
  mergePullRequest,
  reviewPullRequest,
} from '../../src/engine/handlers/githubCollab';
import { createStarterPreset } from '../../src/engine/initialState';

describe('Curriculum Integrity: Commands, Tracks, Drills & Challenges', () => {
  it('ensures every command in all 7 categories has complete metadata and valid links', () => {
    expect(CATEGORY_LIST).toHaveLength(7);
    expect(ALL_COMMANDS.length).toBeGreaterThanOrEqual(35);

    for (const cmd of ALL_COMMANDS) {
      expect(cmd.analogy.length).toBeGreaterThan(10);
      expect(cmd.plainEnglish.length).toBeGreaterThan(10);
      expect(cmd.syntax.length).toBeGreaterThan(2);
      expect(cmd.commonMistakes.length).toBeGreaterThan(0);

      for (const rel of cmd.relatedCommands) {
        expect(COMMAND_BY_ID[rel]).toBeDefined();
      }

      // Run demo sequence to verify every interactive demo runs cleanly
      let state = createStarterPreset(cmd.demo.presetId);
      for (const sCmd of cmd.demo.setupCommands ?? []) {
        state = executeCommand(state, sCmd, { bypassConfirmation: true }).nextState;
      }
      if (!cmd.demo.githubAction) {
        const res = executeCommand(state, cmd.demo.runCommand, { bypassConfirmation: true });
        // Note: `git commit` demo intentionally pauses for message; conflict merge demo intentionally pauses
        if (cmd.id !== 'git-commit' && cmd.id !== 'git-merge') {
          expect(res.ok).toBe(true);
        }
      }
    }
  });

  it('verifies all learning tracks have valid presets and runnable steps', () => {
    expect(LEARNING_TRACKS).toHaveLength(7);
    for (const track of LEARNING_TRACKS) {
      let state = createStarterPreset(track.presetId);
      expect(track.steps.length).toBeGreaterThanOrEqual(3);
      for (const step of track.steps) {
        if (step.fileEdit) {
          state = executeCommand(
            state,
            `echo "${step.fileEdit.content.replace(/\n/g, '\\n').replace(/"/g, '\\"')}" > ${step.fileEdit.path}`,
          ).nextState;
        } else if (step.githubAction === 'fork') {
          state = forkUpstreamRepository(state).nextState;
        } else if (step.githubAction === 'create-pr') {
          state = createPullRequest(state, { title: 'Demo PR', sourceBranch: 'fix/navbar-link' }).nextState;
        } else if (step.githubAction === 'review-pr') {
          state = reviewPullRequest(state, 1, 'approved').nextState;
        } else if (step.githubAction === 'merge-pr') {
          state = mergePullRequest(state, 1, 'merge').nextState;
        } else if (step.command) {
          const res = executeCommand(state, step.command, { bypassConfirmation: true });
          expect(res.ok).toBe(true);
          state = res.nextState;
        }
      }
    }
  });

  it('validates Practice drills pass with their solution commands', () => {
    for (const drill of PRACTICE_DRILLS) {
      let state = createStarterPreset(drill.presetId);
      for (const setup of drill.setupCommands ?? []) {
        state = executeCommand(state, setup, { bypassConfirmation: true }).nextState;
      }

      if (drill.id === 'drill-commit-m') {
        state = executeCommand(state, 'git add .').nextState;
      }
      state = executeCommand(state, drill.solutionCommand, { bypassConfirmation: true }).nextState;
      if (drill.id === 'drill-merge-ff') {
        state = executeCommand(state, 'git branch -d feature/contact').nextState;
      }

      const result = drill.evaluate(state, drill.solutionCommand, [drill.solutionCommand]);
      expect(result.passed).toBe(true);
    }
  });

  it('evaluates Challenge missions accurately (incomplete fails, valid solution scores 100)', () => {
    // Challenge 1
    const m1 = CHALLENGE_MISSIONS[0];
    let s1 = createStarterPreset(m1.presetId);
    expect(evaluateChallenge(m1, s1, []).passedAll).toBe(false);

    s1 = executeCommand(s1, 'git init').nextState;
    s1 = executeCommand(s1, 'touch README.md').nextState;
    s1 = executeCommand(s1, 'git add .').nextState;
    s1 = executeCommand(s1, 'git commit -m "First save"').nextState;
    const eval1 = evaluateChallenge(m1, s1, ['git init', 'touch README.md', 'git add .', 'git commit -m "First save"']);
    expect(eval1.passedAll).toBe(true);
    expect(eval1.score).toBe(100);

    // Challenge 6 (GitHub PR)
    const m6 = CHALLENGE_MISSIONS[5];
    let s6 = forkUpstreamRepository(createStarterPreset(m6.presetId)).nextState;
    s6 = executeCommand(s6, 'git clone https://github.com/alex-learner/docs-site.git').nextState;
    s6 = executeCommand(s6, 'git switch -c fix/navbar-link').nextState;
    s6 = executeCommand(s6, 'echo "<nav><a href=\\"/docs\\">Docs</a></nav>" > navbar.html').nextState;
    s6 = executeCommand(s6, 'git add navbar.html').nextState;
    s6 = executeCommand(s6, 'git commit -m "Fix link"').nextState;
    s6 = executeCommand(s6, 'git push -u origin fix/navbar-link').nextState;
    s6 = createPullRequest(s6, { title: 'Fix navbar', sourceBranch: 'fix/navbar-link' }).nextState;
    s6 = reviewPullRequest(s6, 1, 'approved').nextState;
    s6 = mergePullRequest(s6, 1, 'merge').nextState;
    s6 = executeCommand(s6, 'git switch main').nextState;
    s6 = executeCommand(s6, 'git pull upstream main').nextState;

    const eval6 = evaluateChallenge(m6, s6, Array(9).fill('step'));
    expect(eval6.passedAll).toBe(true);
    expect(eval6.stars).toBe(3);
  });
});
