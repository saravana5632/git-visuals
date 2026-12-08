import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, FastForward } from 'lucide-react';
import {
  getActiveBranchName,
  getStagedChanges,
  getUnstagedFiles,
} from '../../engine/helpers';
import type { GitRepoState } from '../../engine/types';
import { useGitLabStore } from '../../store/useGitLabStore';
import { GitHubSimulatorPanel } from '../github/GitHubSimulatorPanel';
import { LocalRepoZone } from './LocalRepoZone';
import { StagingZone } from './StagingZone';
import { WorkingZone } from './WorkingZone';

const CRAFT_EASE = [0.22, 1, 0.36, 1] as const;

type NextCue =
  | { kind: 'run'; command: string }
  | { kind: 'conflict'; label: string; conflictPath: string };

function getNextCue(repoState: GitRepoState): NextCue {
  if (!repoState.initialized) {
    return { kind: 'run', command: 'git init' };
  }
  const firstConflict = repoState.mergeState?.conflictedPaths[0];
  if (firstConflict) {
    return { kind: 'conflict', label: `Resolve ${firstConflict}`, conflictPath: firstConflict };
  }
  if (getStagedChanges(repoState).length > 0) {
    return { kind: 'run', command: 'git commit -m "Update files"' };
  }
  if (getUnstagedFiles(repoState).length > 0) {
    return { kind: 'run', command: 'git add .' };
  }
  const branch = getActiveBranchName(repoState);
  const origin = repoState.remotes.origin;
  if (branch && origin) {
    const localTip = repoState.branches[branch];
    const remoteTip = origin.branches[branch];
    if (localTip && localTip !== remoteTip) {
      return { kind: 'run', command: `git push -u origin ${branch}` };
    }
  }
  return { kind: 'run', command: 'git status' };
}

export function PipelineCanvas() {
  const mode = useGitLabStore((s) => s.mode);
  const repoState = useGitLabStore((s) => s.repoState);
  const runCommand = useGitLabStore((s) => s.runCommand);
  const setConflictModalPath = useGitLabStore((s) => s.setConflictModalPath);
  const activeAnimation = useGitLabStore((s) => s.activeAnimation);
  const animationSpeed = useGitLabStore((s) => s.animationSpeed);
  const advanceAnimation = useGitLabStore((s) => s.advanceAnimation);
  const flushAnimations = useGitLabStore((s) => s.flushAnimations);

  const nextCue = mode === 'learn' ? getNextCue(repoState) : null;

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
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">
            4-zone Git pipeline
          </h2>

          {nextCue && (
            <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <span>Next:</span>
              <button
                type="button"
                onClick={() => {
                  if (nextCue.kind === 'conflict') {
                    setConflictModalPath(nextCue.conflictPath);
                  } else {
                    runCommand(nextCue.command);
                  }
                }}
                className="inline-flex h-7 items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 font-mono text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
              >
                {nextCue.kind === 'conflict' ? nextCue.label : nextCue.command}
              </button>
            </div>
          )}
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
