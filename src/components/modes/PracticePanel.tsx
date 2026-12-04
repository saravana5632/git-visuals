import { ArrowRight, CheckCircle2, HelpCircle, RotateCcw } from 'lucide-react';
import { PRACTICE_DRILLS } from '../../curriculum/practice/drills';
import { useGitLabStore } from '../../store/useGitLabStore';

export function PracticePanel() {
  const activeDrillId = useGitLabStore((s) => s.activeDrillId);
  const selectDrill = useGitLabStore((s) => s.selectDrill);
  const completedDrills = useGitLabStore((s) => s.completedDrills);
  const practiceHintIndex = useGitLabStore((s) => s.practiceHintIndex);
  const revealNextPracticeHint = useGitLabStore((s) => s.revealNextPracticeHint);
  const practiceFeedback = useGitLabStore((s) => s.practiceFeedback);
  const runCommand = useGitLabStore((s) => s.runCommand);

  const currentIdx = PRACTICE_DRILLS.findIndex((d) => d.id === activeDrillId);
  const drill = PRACTICE_DRILLS[currentIdx >= 0 ? currentIdx : 0];
  const nextDrill = PRACTICE_DRILLS[(currentIdx + 1) % PRACTICE_DRILLS.length];
  const isCompleted = completedDrills.includes(drill.id);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Practice drills</h2>
        <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {completedDrills.length}/{PRACTICE_DRILLS.length} solved
        </span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div>
          <label htmlFor="practice-drill-select" className="block text-xs font-medium text-[var(--text-secondary)]">
            Select drill
          </label>
          <select
            id="practice-drill-select"
            value={drill.id}
            onChange={(e) => selectDrill(e.target.value)}
            className="mt-1.5 h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            {PRACTICE_DRILLS.map((d, idx) => (
              <option key={d.id} value={d.id}>
                {idx + 1}. {d.title} {completedDrills.includes(d.id) ? '(Solved)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
              {drill.difficulty}
            </span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--semantic-positive)]">
                <CheckCircle2 size={16} strokeWidth={1.5} />
                <span>Solved</span>
              </span>
            )}
          </div>
          <h3 className="mt-2 text-sm font-medium text-[var(--text-primary)]">{drill.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{drill.prompt}</p>
        </div>

        {practiceFeedback && (
          <div
            className={`rounded-xl border p-3 text-xs ${
              practiceFeedback.passed
                ? 'border-[var(--zone-staging-border)] bg-[var(--zone-staging-bg)] text-[var(--text-primary)]'
                : 'border-[var(--zone-working-border)] bg-[var(--zone-working-bg)] text-[var(--text-primary)]'
            }`}
          >
            <p className="font-medium">
              {practiceFeedback.passed ? 'Correct' : 'Feedback'}
            </p>
            <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">{practiceFeedback.message}</p>
            {practiceFeedback.passed && (
              <button
                type="button"
                onClick={() => selectDrill(nextDrill.id)}
                className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--primary-btn-bg)] px-3 text-xs font-medium text-[var(--primary-btn-ink)] transition-opacity duration-150 ease-craft hover:opacity-90"
              >
                <span>Next drill</span>
                <ArrowRight size={16} strokeWidth={1.5} />
              </button>
            )}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={revealNextPracticeHint}
              disabled={practiceHintIndex >= 2}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <HelpCircle size={16} strokeWidth={1.5} />
              <span>{practiceHintIndex === 0 ? 'Show hint' : 'Next hint'}</span>
            </button>
            <button
              type="button"
              onClick={() => selectDrill(drill.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw size={16} strokeWidth={1.5} />
              <span>Reset drill</span>
            </button>
          </div>

          {practiceHintIndex >= 1 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">Hint 1: </span>
              {drill.hints[0]}
            </div>
          )}

          {practiceHintIndex >= 2 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">Hint 2: </span>
              {drill.hints[1]}
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => runCommand(drill.solutionCommand)}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  Run {drill.solutionCommand}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
