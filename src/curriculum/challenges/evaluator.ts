import { getActiveBranchName, getStagedChanges, getUnstagedFiles } from '../../engine/helpers';
import type { GitRepoState } from '../../engine/types';
import type { ChallengeMission } from '../types';

export interface ChallengeEvaluation {
  passedAll: boolean;
  score: number;
  stars: 0 | 1 | 2 | 3;
  assertionResults: Array<{ id: string; label: string; passed: boolean }>;
  hygieneNotes: string[];
  forbiddenViolations: string[];
}

export function evaluateChallenge(
  mission: ChallengeMission,
  state: GitRepoState,
  commandHistory: string[],
  hintsUsed = 0,
): ChallengeEvaluation {
  const assertionResults = mission.assertions.map((a) => ({
    id: a.id,
    label: a.label,
    passed: a.check(state),
  }));

  const passedCount = assertionResults.filter((r) => r.passed).length;
  const passedAll = passedCount === assertionResults.length;

  const forbiddenViolations: string[] = [];
  if (mission.forbiddenPatterns) {
    for (const rule of mission.forbiddenPatterns) {
      if (commandHistory.some((cmd) => rule.pattern.test(cmd))) {
        forbiddenViolations.push(rule.reason);
      }
    }
  }

  const hygieneNotes: string[] = [];
  let hygienePoints = 20;
  if (state.head.type === 'detached') {
    hygienePoints -= 10;
    hygieneNotes.push('HEAD was left in detached state (-10 pts).');
  }
  if (mission.id !== 'challenge-stash-hotfix' && (getStagedChanges(state).length > 0 || getUnstagedFiles(state).length > 0)) {
    hygienePoints -= 5;
    hygieneNotes.push('Uncommitted leftover changes remain in workspace (-5 pts).');
  }
  if (!getActiveBranchName(state)) {
    hygienePoints -= 5;
  }
  if (forbiddenViolations.length > 0) {
    hygienePoints = Math.max(0, hygienePoints - 15);
  }

  const goalPoints = Math.round((passedCount / Math.max(1, assertionResults.length)) * 70);
  const efficiencyBonus =
    passedAll && commandHistory.length <= mission.parCommands + 2 && hintsUsed === 0 ? 10 : passedAll ? 5 : 0;

  const rawScore = goalPoints + (passedAll ? Math.max(0, hygienePoints) : 0) + efficiencyBonus;
  const score = forbiddenViolations.length > 0 && passedAll ? Math.min(rawScore, 75) : Math.min(100, rawScore);

  const stars: 0 | 1 | 2 | 3 = !passedAll ? 0 : score >= 90 ? 3 : score >= 75 ? 2 : 1;

  return {
    passedAll: passedAll && forbiddenViolations.length === 0,
    score,
    stars,
    assertionResults,
    hygieneNotes,
    forbiddenViolations,
  };
}
