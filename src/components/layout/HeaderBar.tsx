import { memo, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  GitBranch,
  HelpCircle,
  Menu,
  Moon,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import type { StarterPresetId } from '../../engine/initialState';
import { useGitLabStore, type AnimationSpeed, type AppMode } from '../../store/useGitLabStore';

interface HeaderBarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const PRESET_OPTIONS: Array<{ id: StarterPresetId; label: string }> = [
  { id: 'empty-uninitialized', label: 'Empty folder (uninitialized)' },
  { id: 'starter-untracked', label: 'New repo (untracked files)' },
  { id: 'basic-history', label: '2-commit history' },
  { id: 'branch-merge-ready', label: 'Branched feature ready' },
  { id: 'conflict-ready', label: 'Merge conflict scenario' },
  { id: 'stash-ready', label: 'Uncommitted edits (stash)' },
  { id: 'remote-sync-ready', label: 'Remote ahead (fetch/pull)' },
  { id: 'github-collab-ready', label: 'GitHub fork & PR lab' },
];

export const HeaderBar = memo(function HeaderBar({ isSidebarOpen, onToggleSidebar }: HeaderBarProps) {
  const mode = useGitLabStore((s) => s.mode);
  const setMode = useGitLabStore((s) => s.setMode);
  const theme = useGitLabStore((s) => s.theme);
  const toggleTheme = useGitLabStore((s) => s.toggleTheme);
  const animationSpeed = useGitLabStore((s) => s.animationSpeed);
  const setAnimationSpeed = useGitLabStore((s) => s.setAnimationSpeed);
  const requireDangerConfirm = useGitLabStore((s) => s.requireDangerConfirm);
  const setRequireDangerConfirm = useGitLabStore((s) => s.setRequireDangerConfirm);
  const initialized = useGitLabStore((s) => s.repoState.initialized);
  const headType = useGitLabStore((s) => s.repoState.head.type);
  const headRef = useGitLabStore((s) =>
    s.repoState.head.type === 'symbolic' ? s.repoState.head.ref : s.repoState.head.commitId,
  );
  const undoCount = useGitLabStore((s) => s.undoStack.length);
  const undoLastStep = useGitLabStore((s) => s.undoLastStep);
  const resetRepository = useGitLabStore((s) => s.resetRepository);
  const activePresetId = useGitLabStore((s) => s.activePresetId);
  const loadPreset = useGitLabStore((s) => s.loadPreset);
  const setGlossaryOpen = useGitLabStore((s) => s.setGlossaryOpen);
  const setGitVsGithubOpen = useGitLabStore((s) => s.setGitVsGithubOpen);

  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsContainerRef = useRef<HTMLDivElement>(null);
  const optionsButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!optionsOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        optionsContainerRef.current &&
        !optionsContainerRef.current.contains(event.target as Node)
      ) {
        setOptionsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOptionsOpen(false);
        optionsButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen]);

  const headText = !initialized
    ? 'No repository'
    : headType === 'symbolic'
      ? `HEAD -> ${headRef}`
      : `DETACHED @ ${headRef}`;

  const modes: Array<{ id: AppMode; label: string }> = [
    { id: 'learn', label: 'Learn' },
    { id: 'practice', label: 'Practice' },
    { id: 'challenge', label: 'Challenge' },
  ];

  return (
    <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-3 py-2 sm:h-14 sm:flex-nowrap sm:gap-3 sm:px-4 sm:py-0">
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] lg:hidden"
          aria-label={isSidebarOpen ? 'Close command library' : 'Open command library'}
          aria-expanded={isSidebarOpen}
        >
          {isSidebarOpen ? (
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Menu size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--accent)]">
            <GitBranch size={16} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h1 className="text-base font-medium tracking-tight text-[var(--text-primary)]">
            GitVisuals
          </h1>
        </div>

        <span
          className={`hidden items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs md:inline-flex ${
            headType === 'detached'
              ? 'border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
          }`}
          title="Current HEAD pointer state"
        >
          {headText}
        </span>
      </div>

      <nav
        aria-label="Learning modes"
        className="order-3 flex w-full items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-1 sm:order-none sm:w-auto"
      >
        {modes.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-7 flex-1 rounded-md px-3 text-xs font-medium transition-colors duration-150 ease-craft sm:flex-initial ${
                active
                  ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] shadow-[var(--top-highlight)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={undoLastStep}
          disabled={undoCount === 0}
          aria-label="Undo"
          title="Undo last step"
          className="inline-flex h-8 w-8 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:px-3"
        >
          <Undo2 size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="hidden sm:inline">Undo</span>
        </button>

        <button
          type="button"
          onClick={resetRepository}
          aria-label="Reset"
          title="Reset repository to scenario start"
          className="inline-flex h-8 w-8 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] sm:w-auto sm:px-3"
        >
          <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <div ref={optionsContainerRef} className="relative">
          <button
            ref={optionsButtonRef}
            type="button"
            onClick={() => setOptionsOpen((open) => !open)}
            aria-label="Options"
            aria-expanded={optionsOpen}
            aria-controls="header-options-popover"
            title="Workspace options and guides"
            className={`inline-flex h-8 w-8 items-center justify-center gap-2 rounded-lg border text-xs transition-colors duration-150 ease-craft sm:w-auto sm:px-3 ${
              optionsOpen
                ? 'border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden sm:inline">Options</span>
          </button>

          {optionsOpen && (
            <div
              id="header-options-popover"
              role="region"
              aria-label="Workspace options"
              className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-floating)]"
            >
              <div className="space-y-3">
                {mode === 'learn' && (
                  <div>
                    <label
                      htmlFor="starter-scenario-select"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Starter scenario
                    </label>
                    <select
                      id="starter-scenario-select"
                      aria-label="Starter scenario"
                      value={activePresetId}
                      onChange={(e) => {
                        loadPreset(e.target.value as StarterPresetId);
                        setOptionsOpen(false);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-xs text-[var(--text-primary)] transition-colors duration-150 ease-craft hover:border-[var(--border-strong)]"
                    >
                      {PRESET_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="animation-speed-select"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Animation speed
                  </label>
                  <select
                    id="animation-speed-select"
                    aria-label="Animation speed"
                    value={animationSpeed}
                    onChange={(e) => setAnimationSpeed(Number(e.target.value) as AnimationSpeed)}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 font-mono text-xs text-[var(--text-primary)] transition-colors duration-150 ease-craft hover:border-[var(--border-strong)]"
                  >
                    <option value={0.5}>0.5x (Slow)</option>
                    <option value={1}>1x (Normal)</option>
                    <option value={2}>2x (Fast)</option>
                    <option value={0}>Instant</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setRequireDangerConfirm(!requireDangerConfirm)}
                  aria-pressed={requireDangerConfirm}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-left transition-colors duration-150 ease-craft hover:border-[var(--border-strong)]"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className={
                        requireDangerConfirm
                          ? 'text-[var(--semantic-positive)]'
                          : 'text-[var(--text-muted)]'
                      }
                    />
                    <span className="text-xs text-[var(--text-primary)]">Safety prompts</span>
                  </span>
                  <span
                    className={`rounded px-2 py-1 font-mono text-[11px] ${
                      requireDangerConfirm
                        ? 'bg-[var(--zone-staging-bg)] text-[var(--semantic-positive)]'
                        : 'bg-[var(--bg-raised)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {requireDangerConfirm ? 'On' : 'Off'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setGitVsGithubOpen(true);
                      setOptionsOpen(false);
                    }}
                    className="inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  >
                    <HelpCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Git vs GitHub</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setGlossaryOpen(true);
                      setOptionsOpen(false);
                    }}
                    className="inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  >
                    <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Glossary</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          {theme === 'dark' ? (
            <Sun size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Moon size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
});
