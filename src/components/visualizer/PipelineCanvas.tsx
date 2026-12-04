import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, FastForward } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';
import { GitHubSimulatorPanel } from '../github/GitHubSimulatorPanel';
import { LocalRepoZone } from './LocalRepoZone';
import { StagingZone } from './StagingZone';
import { WorkingZone } from './WorkingZone';

const CRAFT_EASE = [0.22, 1, 0.36, 1] as const;

const PIPELINE_STEPS = [
  { id: 'working', num: '1', label: 'Working', colorVar: 'var(--zone-working)' },
  { id: 'staging', num: '2', label: 'Staging', colorVar: 'var(--zone-staging)' },
  { id: 'local', num: '3', label: 'Local', colorVar: 'var(--zone-local)' },
  { id: 'remote', num: '4', label: 'Remote', colorVar: 'var(--zone-remote)' },
] as const;

export function PipelineCanvas() {
  const activeAnimation = useGitLabStore((s) => s.activeAnimation);
  const animationSpeed = useGitLabStore((s) => s.animationSpeed);
  const advanceAnimation = useGitLabStore((s) => s.advanceAnimation);
  const flushAnimations = useGitLabStore((s) => s.flushAnimations);

  useEffect(() => {
    if (!activeAnimation) return;
    if (animationSpeed === 0) {
      flushAnimations();
      return;
    }
    const ms = Math.max(160, Math.round(activeAnimation.durationMs / animationSpeed));
    const timer = window.setTimeout(() => {
      advanceAnimation();
    }, ms + 900);
    return () => window.clearTimeout(timer);
  }, [activeAnimation, animationSpeed, advanceAnimation, flushAnimations]);

  return (
    <div className="graph-paper-bg flex flex-1 flex-col overflow-y-auto p-3 sm:p-4">
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">
            4-zone Git pipeline
          </h2>

          <nav
            aria-label="Pipeline flow order"
            className="hidden items-center gap-1.5 text-xs text-[var(--text-secondary)] min-[1400px]:inline-flex"
          >
            {PIPELINE_STEPS.map((step, idx) => {
              const isStepActive = activeAnimation?.activeZones.includes(step.id);
              return (
                <span key={step.id} className="inline-flex items-center gap-1.5">
                  {idx > 0 && (
                    <ArrowRight
                      size={16}
                      strokeWidth={1.5}
                      className="text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors duration-150 ${
                      isStepActive
                        ? 'bg-[var(--bg-card)] font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <span
                      className="font-mono text-[11px] tabular-nums"
                      style={{ color: step.colorVar }}
                    >
                      {step.num}
                    </span>
                    <span>{step.label}</span>
                  </span>
                </span>
              );
            })}
          </nav>
        </div>

        <AnimatePresence mode="wait">
          {activeAnimation && (
            <motion.div
              key={activeAnimation.id}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: CRAFT_EASE }}
              className="ml-auto flex h-7 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] pr-0.5 pl-2.5"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {activeAnimation.title}
              </span>
              {activeAnimation.fromZone && activeAnimation.toZone && (
                <span className="hidden items-center gap-1 font-mono text-[11px] text-[var(--text-secondary)] sm:inline-flex">
                  <span>{activeAnimation.fromZone}</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{activeAnimation.toZone}</span>
                </span>
              )}
              <button
                type="button"
                onClick={flushAnimations}
                aria-label="Skip animation step"
                className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <FastForward size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Next</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2 min-[1400px]:grid-cols-[1fr_0.95fr_1.5fr_1.15fr]">
        <WorkingZone />
        <StagingZone />
        <LocalRepoZone />
        <GitHubSimulatorPanel />
      </div>
    </div>
  );
}
