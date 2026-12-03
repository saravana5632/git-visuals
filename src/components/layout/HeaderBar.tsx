import {
  BookOpen,
  GitBranch,
  HelpCircle,
  Menu,
  Moon,
  RotateCcw,
  ShieldCheck,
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

export function HeaderBar({ isSidebarOpen, onToggleSidebar }: HeaderBarProps) {
  const mode = useGitLabStore((s) => s.mode);
  const setMode = useGitLabStore((s) => s.setMode);
  const theme = useGitLabStore((s) => s.theme);
  const toggleTheme = useGitLabStore((s) => s.toggleTheme);
  const animationSpeed = useGitLabStore((s) => s.animationSpeed);
  const setAnimationSpeed = useGitLabStore((s) => s.setAnimationSpeed);
  const requireDangerConfirm = useGitLabStore((s) => s.requireDangerConfirm);
  const setRequireDangerConfirm = useGitLabStore((s) => s.setRequireDangerConfirm);
  const repoState = useGitLabStore((s) => s.repoState);
  const undoStack = useGitLabStore((s) => s.undoStack);
  const undoLastStep = useGitLabStore((s) => s.undoLastStep);
  const resetRepository = useGitLabStore((s) => s.resetRepository);
  const activePresetId = useGitLabStore((s) => s.activePresetId);
  const loadPreset = useGitLabStore((s) => s.loadPreset);
  const setGlossaryOpen = useGitLabStore((s) => s.setGlossaryOpen);
  const setGitVsGithubOpen = useGitLabStore((s) => s.setGitVsGithubOpen);

  const headText = !repoState.initialized
    ? 'No repository'
    : repoState.head.type === 'symbolic'
      ? `HEAD -> ${repoState.head.ref}`
      : `DETACHED @ ${repoState.head.commitId}`;

  const modes: Array<{ id: AppMode; label: string }> = [
    { id: 'learn', label: 'Learn' },
    { id: 'practice', label: 'Practice' },
    { id: 'challenge', label: 'Challenge' },
  ];

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] lg:hidden"
          aria-label={isSidebarOpen ? 'Close command library' : 'Open command library'}
          aria-expanded={isSidebarOpen}
        >
          {isSidebarOpen ? <X size={16} strokeWidth={1.5} /> : <Menu size={16} strokeWidth={1.5} />}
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
          className={`hidden items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs sm:inline-flex ${
            repoState.head.type === 'detached'
              ? 'border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
          }`}
          title="Current HEAD pointer state"
        >
          {headText}
        </span>

        {mode === 'learn' && (
          <label className="hidden items-center gap-2 xl:flex">
            <span className="sr-only">Starter scenario</span>
            <select
              aria-label="Starter scenario"
              value={activePresetId}
              onChange={(e) => loadPreset(e.target.value as StarterPresetId)}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {PRESET_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <nav aria-label="Learning modes" className="flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-0.5">
        {modes.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-7 rounded-md px-3 text-xs font-medium transition-colors duration-150 ease-craft ${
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

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setGitVsGithubOpen(true)}
          className="hidden h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] md:inline-flex"
        >
          <HelpCircle size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Git vs GitHub</span>
        </button>

        <button
          type="button"
          onClick={() => setGlossaryOpen(true)}
          className="hidden h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] xl:inline-flex"
        >
          <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Glossary</span>
        </button>

        <button
          type="button"
          onClick={undoLastStep}
          disabled={undoStack.length === 0}
          title="Undo last step"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Undo2 size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="hidden sm:inline">Undo</span>
        </button>

        <button
          type="button"
          onClick={resetRepository}
          title="Reset repository to scenario start"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <select
          aria-label="Animation speed"
          value={animationSpeed}
          onChange={(e) => setAnimationSpeed(Number(e.target.value) as AnimationSpeed)}
          className="hidden h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 font-mono text-xs text-[var(--text-secondary)] sm:block"
          title="Animation speed"
        >
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
          <option value={0}>Instant</option>
        </select>

        <button
          type="button"
          onClick={() => setRequireDangerConfirm(!requireDangerConfirm)}
          title={
            requireDangerConfirm
              ? 'Safety prompts on for destructive commands'
              : 'Safety prompts off'
          }
          aria-pressed={requireDangerConfirm}
          className={`hidden h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-150 ease-craft md:inline-flex ${
            requireDangerConfirm
              ? 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--semantic-positive)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)]'
          }`}
        >
          <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>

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
}
