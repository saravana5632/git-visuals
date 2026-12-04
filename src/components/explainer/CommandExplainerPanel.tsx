import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { COMMAND_BY_ID } from '../../curriculum/commands';
import { LEARNING_TRACKS } from '../../curriculum/lessons/tracks';
import { useGitLabStore } from '../../store/useGitLabStore';

export function CommandExplainerPanel() {
  const selectedCommandId = useGitLabStore((s) => s.selectedCommandId);
  const selectCommand = useGitLabStore((s) => s.selectCommand);
  const playCommandDemo = useGitLabStore((s) => s.playCommandDemo);
  const activeTrackId = useGitLabStore((s) => s.activeTrackId);
  const activeTrackStepIndex = useGitLabStore((s) => s.activeTrackStepIndex);
  const selectTrack = useGitLabStore((s) => s.selectTrack);
  const stepTrackForward = useGitLabStore((s) => s.stepTrackForward);
  const resetTrack = useGitLabStore((s) => s.resetTrack);
  const beforeSummary = useGitLabStore((s) => s.beforeSummary);
  const afterSummary = useGitLabStore((s) => s.afterSummary);

  const [tab, setTab] = useState<'guide' | 'tracks'>('guide');

  const guide = COMMAND_BY_ID[selectedCommandId] ?? COMMAND_BY_ID['git-add'];
  const activeTrack = LEARNING_TRACKS.find((t) => t.id === activeTrackId) ?? LEARNING_TRACKS[0];
  const trackDone = activeTrackStepIndex >= activeTrack.steps.length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-2.5">
        <div className="grid w-full grid-cols-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
          <button
            type="button"
            onClick={() => setTab('guide')}
            className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ease-craft ${
              tab === 'guide'
                ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Command explainer
          </button>
          <button
            type="button"
            onClick={() => setTab('tracks')}
            className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ease-craft ${
              tab === 'tracks'
                ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Guided tracks
          </button>
        </div>
      </div>

      {tab === 'tracks' ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <div>
            <label htmlFor="track-select" className="block text-xs font-medium text-[var(--text-secondary)]">
              Workflow track
            </label>
            <select
              id="track-select"
              value={activeTrack.id}
              onChange={(e) => selectTrack(e.target.value)}
              className="mt-1.5 h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              {LEARNING_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{activeTrack.summary}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={trackDone}
              onClick={stepTrackForward}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-btn-bg)] px-3 text-xs font-medium text-[var(--primary-btn-ink)] transition-opacity duration-150 ease-craft hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <StepForward size={16} strokeWidth={1.5} />
              <span>{trackDone ? 'Track complete' : `Run step ${activeTrackStepIndex + 1}`}</span>
            </button>
            <button
              type="button"
              onClick={resetTrack}
              aria-label="Restart guided track"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw size={16} strokeWidth={1.5} />
              <span>Restart</span>
            </button>
          </div>

          <ol className="space-y-2">
            {activeTrack.steps.map((step, idx) => {
              const isCompleted = idx < activeTrackStepIndex;
              const isCurrent = idx === activeTrackStepIndex;
              return (
                <li
                  key={step.title}
                  className={`rounded-xl border p-3 ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent-muted)]'
                      : isCompleted
                        ? 'border-[var(--zone-staging-border)] bg-[var(--zone-staging-bg)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-page)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      {idx + 1}. {step.title}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {isCompleted ? 'Done' : isCurrent ? 'Next' : 'Pending'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{step.explanation}</p>
                  {step.command && (
                    <code className="mt-2 inline-block rounded border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
                      {step.command}
                    </code>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* Top Essential View: Command title + Play demo */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate font-mono text-base font-medium text-[var(--text-primary)]">
                {guide.command}
              </h2>
              <span className="mt-1 inline-block rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
                {guide.difficulty}
              </span>
            </div>

            <button
              type="button"
              onClick={() => playCommandDemo(guide.id)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--primary-btn-bg)] px-3 text-xs font-medium text-[var(--primary-btn-ink)] transition-opacity duration-150 ease-craft hover:opacity-90"
            >
              <Play size={16} strokeWidth={1.5} />
              <span>Play demo</span>
            </button>
          </div>

          {/* Danger Warning (when applicable) */}
          {guide.dangerWarning && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
              <AlertTriangle
                size={16}
                strokeWidth={1.5}
                className="mt-0.5 shrink-0 text-[var(--semantic-danger)]"
              />
              <span>{guide.dangerWarning}</span>
            </div>
          )}

          {/* Beginner Mental Model (always visible by default) */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
            <p className="text-xs font-medium text-[var(--text-primary)]">Beginner mental model</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{guide.analogy}</p>
          </div>

          {/* Syntax Box */}
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">Syntax</p>
            <pre className="mt-1.5 overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]">
              {guide.syntax}
            </pre>
          </div>

          {/* Compact Before -> After Strip */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2.5 text-xs">
            <div className="flex items-start gap-2">
              <span className="shrink-0 font-medium text-[var(--text-muted)]">Before</span>
              <span className="text-[var(--text-secondary)]">{guide.beforeState}</span>
            </div>
            <div className="mt-1.5 flex items-start gap-2 border-t border-[var(--border-hairline)] pt-1.5">
              <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--zone-staging)]">
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>After</span>
              </span>
              <span className="text-[var(--text-primary)]">{guide.afterState}</span>
            </div>
          </div>

          {/* Progressive Disclosure: Secondary Details */}
          <div className="space-y-2 pt-1">
            <details className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-[var(--text-primary)] select-none hover:text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
                <span>Purpose and when to use</span>
                <ChevronRight
                  size={16}
                  strokeWidth={1.5}
                  className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 ease-craft group-open:rotate-90"
                />
              </summary>
              <div className="space-y-2 border-t border-[var(--border-hairline)] px-3 py-2.5 text-xs">
                <div>
                  <p className="font-medium text-[var(--text-primary)]">Purpose</p>
                  <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">{guide.plainEnglish}</p>
                </div>
                <div>
                  <p className="font-medium text-[var(--text-primary)]">When to use</p>
                  <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">{guide.whenToUse}</p>
                </div>
              </div>
            </details>

            <details className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-[var(--text-primary)] select-none [&::-webkit-details-marker]:hidden">
                <span>Example output</span>
                <ChevronRight
                  size={16}
                  strokeWidth={1.5}
                  className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 ease-craft group-open:rotate-90"
                />
              </summary>
              <div className="border-t border-[var(--border-hairline)] px-3 py-2.5 text-xs">
                <p className="leading-relaxed text-[var(--text-secondary)]">{guide.exampleScenario}</p>
                <pre className="mt-2 overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-terminal)] p-2.5 font-mono text-[11px] text-[#ededed]">
                  {guide.expectedOutput}
                </pre>
              </div>
            </details>

            {guide.commonMistakes.length > 0 && (
              <details className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-[var(--text-primary)] select-none [&::-webkit-details-marker]:hidden">
                  <span>Common mistakes ({guide.commonMistakes.length})</span>
                  <ChevronRight
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 ease-craft group-open:rotate-90"
                  />
                </summary>
                <ul className="space-y-2 border-t border-[var(--border-hairline)] px-3 py-2.5">
                  {guide.commonMistakes.map((m) => (
                    <li
                      key={m.mistake}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 text-xs"
                    >
                      <p className="font-medium text-[var(--zone-working)]">{m.mistake}</p>
                      <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">{m.explanation}</p>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {guide.relatedCommands.length > 0 && (
              <details className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-[var(--text-primary)] select-none [&::-webkit-details-marker]:hidden">
                  <span>Related commands</span>
                  <ChevronRight
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 ease-craft group-open:rotate-90"
                  />
                </summary>
                <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-hairline)] px-3 py-2.5">
                  {guide.relatedCommands.map((relId) => {
                    const rel = COMMAND_BY_ID[relId];
                    if (!rel) return null;
                    return (
                      <button
                        key={relId}
                        type="button"
                        onClick={() => selectCommand(relId)}
                        className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      >
                        {rel.command}
                      </button>
                    );
                  })}
                </div>
              </details>
            )}

            {beforeSummary && afterSummary && (
              <details className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium text-[var(--text-primary)] select-none [&::-webkit-details-marker]:hidden">
                  <span>Latest live state delta</span>
                  <ChevronRight
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 ease-craft group-open:rotate-90"
                  />
                </summary>
                <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] px-3 py-2.5 font-mono text-[11px] tabular-nums">
                  <div className="space-y-0.5 text-[var(--text-muted)]">
                    <div className="font-sans text-[11px] font-medium text-[var(--text-secondary)]">Before</div>
                    <div>Working dirty: {beforeSummary.workingDirtyCount}</div>
                    <div>Staged: {beforeSummary.stagedCount}</div>
                    <div>Commits: {beforeSummary.commitCount}</div>
                  </div>
                  <div className="space-y-0.5 text-[var(--text-primary)]">
                    <div className="font-sans text-[11px] font-medium text-[var(--text-secondary)]">After</div>
                    <div>Working dirty: {afterSummary.workingDirtyCount}</div>
                    <div>Staged: {afterSummary.stagedCount}</div>
                    <div>Commits: {afterSummary.commitCount}</div>
                  </div>
                </div>
              </details>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
