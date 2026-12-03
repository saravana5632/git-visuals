import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, FastForward } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';
import { GitHubSimulatorPanel } from '../github/GitHubSimulatorPanel';
import { LocalRepoZone } from './LocalRepoZone';
import { StagingZone } from './StagingZone';
import { WorkingZone } from './WorkingZone';

const CRAFT_EASE = [0.22, 1, 0.36, 1] as const;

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
    <div className="graph-paper-bg flex flex-1 flex-col overflow-y-auto p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">
          4-Zone Git pipeline
        </h2>

        <AnimatePresence mode="wait">
          {activeAnimation && (
            <motion.div
              key={activeAnimation.id}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: CRAFT_EASE }}
              className="flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {activeAnimation.title}
              </span>
              {activeAnimation.fromZone && activeAnimation.toZone && (
                <span className="hidden items-center gap-1 font-mono text-[11px] text-[var(--text-muted)] sm:inline-flex">
                  <span>{activeAnimation.fromZone}</span>
                  <ArrowRight size={12} strokeWidth={1.5} />
                  <span>{activeAnimation.toZone}</span>
                </span>
              )}
              <button
                type="button"
                onClick={flushAnimations}
                aria-label="Skip animation step"
                className="ml-1 inline-flex h-5 items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <FastForward size={11} strokeWidth={1.5} />
                <span>Next</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2 min-[1400px]:grid-cols-[1fr_0.95fr_1.45fr_1.2fr]">
        <WorkingZone />
        <StagingZone />
        <LocalRepoZone />
        <GitHubSimulatorPanel />
      </div>
    </div>
  );
}
