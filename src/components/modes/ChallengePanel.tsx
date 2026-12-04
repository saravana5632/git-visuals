import { CheckCircle2, Circle, RotateCcw, Star } from 'lucide-react';
import { CHALLENGE_MISSIONS } from '../../curriculum/challenges/missions';
import { useGitLabStore } from '../../store/useGitLabStore';

export function ChallengePanel() {
  const activeChallengeId = useGitLabStore((s) => s.activeChallengeId);
  const selectChallenge = useGitLabStore((s) => s.selectChallenge);
  const evaluateActiveChallenge = useGitLabStore((s) => s.evaluateActiveChallenge);
  const challengeEvaluation = useGitLabStore((s) => s.challengeEvaluation);
  const challengeScores = useGitLabStore((s) => s.challengeScores);
  const commandHistory = useGitLabStore((s) => s.commandHistory);
  const repoState = useGitLabStore((s) => s.repoState);

  const mission =
    CHALLENGE_MISSIONS.find((m) => m.id === activeChallengeId) ?? CHALLENGE_MISSIONS[0];
  const best = challengeScores[mission.id];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Challenge missions</h2>
        <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {Object.keys(challengeScores).length}/{CHALLENGE_MISSIONS.length} passed
        </span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div>
          <label htmlFor="challenge-select" className="block text-xs font-medium text-[var(--text-secondary)]">
            Mission
          </label>
          <select
            id="challenge-select"
            value={mission.id}
            onChange={(e) => selectChallenge(e.target.value)}
            className="mt-1.5 h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            {CHALLENGE_MISSIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} {challengeScores[m.id] ? `(${challengeScores[m.id].score}/100)` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
              {mission.difficulty}
            </span>
            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              {commandHistory.length} cmds (par {mission.parCommands})
            </span>
          </div>
          <h3 className="mt-2 text-sm font-medium text-[var(--text-primary)]">{mission.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{mission.brief}</p>
        </div>

        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">Goal checklist</p>
          <ul className="mt-1.5 space-y-1.5">
            {mission.assertions.map((a) => {
              const livePass = a.check(repoState);
              return (
                <li
                  key={a.id}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    livePass
                      ? 'border-[var(--zone-staging-border)] bg-[var(--zone-staging-bg)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-page)]'
                  }`}
                >
                  {livePass ? (
                    <CheckCircle2
                      size={16}
                      strokeWidth={1.5}
                      className="mt-0.5 shrink-0 text-[var(--semantic-positive)]"
                    />
                  ) : (
                    <Circle
                      size={16}
                      strokeWidth={1.5}
                      className="mt-0.5 shrink-0 text-[var(--text-muted)]"
                    />
                  )}
                  <span className={livePass ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}>
                    {a.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {challengeEvaluation && (
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              challengeEvaluation.passedAll
                ? 'border-[var(--zone-staging-border)] bg-[var(--zone-staging-bg)]'
                : 'border-[var(--zone-working-border)] bg-[var(--zone-working-bg)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--text-primary)]">
                {challengeEvaluation.passedAll ? 'Mission passed' : 'Keep iterating'}
              </span>
              <span className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
                {challengeEvaluation.score} / 100
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-1" aria-label={`Earned ${challengeEvaluation.stars} out of 3 stars`}>
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  size={16}
                  strokeWidth={1.5}
                  className={
                    idx <= challengeEvaluation.stars
                      ? 'fill-[var(--zone-working)] text-[var(--zone-working)]'
                      : 'text-[var(--text-muted)]'
                  }
                />
              ))}
            </div>

            {challengeEvaluation.forbiddenViolations.map((v) => (
              <p key={v} className="mt-2 text-[var(--semantic-danger)]">
                {v}
              </p>
            ))}

            {challengeEvaluation.hygieneNotes.map((n) => (
              <p key={n} className="mt-1 text-[var(--text-secondary)]">
                {n}
              </p>
            ))}

            {challengeEvaluation.passedAll && (
              <p className="mt-2 leading-relaxed text-[var(--text-secondary)]">
                {mission.explanationAfterPass}
              </p>
            )}
          </div>
        )}

        {best && !challengeEvaluation && (
          <p className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            Personal best: {best.score} / 100 ({best.stars} stars)
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-[var(--border-hairline)] p-4">
        <button
          type="button"
          onClick={evaluateActiveChallenge}
          className="h-9 flex-1 rounded-lg bg-[var(--primary-btn-bg)] px-3 text-xs font-medium text-[var(--primary-btn-ink)] transition-opacity duration-150 ease-craft hover:opacity-90"
        >
          Evaluate repository state
        </button>
        <button
          type="button"
          onClick={() => selectChallenge(mission.id)}
          aria-label="Restart challenge mission"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw size={16} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
