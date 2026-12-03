import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  FileText,
  GitBranch,
  GitCommit,
  GitPullRequest,
  History,
  Search,
  Terminal,
} from 'lucide-react';
import { ALL_COMMANDS, getCommandsForCategory } from '../../curriculum/commands';
import { CATEGORY_LIST } from '../../curriculum/glossary';
import type { CategoryId, DifficultyLevel } from '../../curriculum/types';
import { useGitLabStore } from '../../store/useGitLabStore';

interface CommandLibrarySidebarProps {
  onCloseMobile?: () => void;
}

function CategoryIcon({ id }: { id: CategoryId }) {
  switch (id) {
    case 'basics':
      return <Terminal size={16} strokeWidth={1.5} aria-hidden="true" />;
    case 'files':
      return <FileText size={16} strokeWidth={1.5} aria-hidden="true" />;
    case 'commits':
      return <GitCommit size={16} strokeWidth={1.5} aria-hidden="true" />;
    case 'branching':
      return <GitBranch size={16} strokeWidth={1.5} aria-hidden="true" />;
    case 'remote':
      return <Cloud size={16} strokeWidth={1.5} aria-hidden="true" />;
    case 'undo':
      return <History size={16} strokeWidth={1.5} aria-hidden="true" />;
    case 'collaboration':
      return <GitPullRequest size={16} strokeWidth={1.5} aria-hidden="true" />;
  }
}

function difficultyDotClass(level: DifficultyLevel): string {
  if (level === 'caution') return 'bg-[var(--semantic-danger)]';
  if (level === 'intermediate') return 'bg-[var(--zone-local)]';
  return 'bg-[var(--zone-staging)]';
}

export function CommandLibrarySidebar({ onCloseMobile }: CommandLibrarySidebarProps) {
  const [query, setQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyLevel | 'all'>('all');
  const [openCategories, setOpenCategories] = useState<Record<CategoryId, boolean>>({
    basics: true,
    files: true,
    commits: false,
    branching: false,
    remote: false,
    undo: false,
    collaboration: false,
  });

  const selectedCommandId = useGitLabStore((s) => s.selectedCommandId);
  const selectCommand = useGitLabStore((s) => s.selectCommand);
  const completedCommands = useGitLabStore((s) => s.completedCommands);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return CATEGORY_LIST.map((cat) => {
      const commands = getCommandsForCategory(cat.id).filter((cmd) => {
        const matchesDifficulty =
          difficultyFilter === 'all' || cmd.difficulty === difficultyFilter;
        const matchesSearch =
          !normalizedQuery ||
          cmd.command.toLowerCase().includes(normalizedQuery) ||
          cmd.label.toLowerCase().includes(normalizedQuery) ||
          cmd.plainEnglish.toLowerCase().includes(normalizedQuery);
        return matchesDifficulty && matchesSearch;
      });
      return { cat, commands };
    }).filter((entry) => entry.commands.length > 0);
  }, [difficultyFilter, normalizedQuery]);

  const toggleCategory = (id: CategoryId) => {
    setOpenCategories((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside
      aria-label="Command library"
      className="flex h-full w-60 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)]"
    >
      <div className="border-b border-[var(--border-hairline)] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">Commands</h2>
          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {completedCommands.length}/{ALL_COMMANDS.length} tried
          </span>
        </div>

        <div className="relative mt-3">
          <Search
            size={16}
            strokeWidth={1.5}
            className="pointer-events-none absolute top-2 left-2.5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands"
            aria-label="Search commands"
            className="h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
          />
        </div>

        <div className="mt-2 flex items-center gap-1" role="group" aria-label="Filter by difficulty">
          {(['all', 'beginner', 'intermediate', 'caution'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficultyFilter(lvl)}
              className={`h-6 flex-1 rounded-md text-[11px] font-medium capitalize transition-colors duration-150 ease-craft ${
                difficultyFilter === lvl
                  ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              {lvl === 'all' ? 'All' : lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {filteredCategories.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[var(--text-muted)]">
            No matching commands found.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredCategories.map(({ cat, commands }) => {
              const isOpen = Boolean(normalizedQuery || difficultyFilter !== 'all' || openCategories[cat.id]);
              return (
                <section key={cat.id} aria-label={`Category: ${cat.title}`}>
                  <button
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    aria-expanded={isOpen}
                    className="flex h-8 w-full items-center justify-between rounded-lg px-2 text-left text-xs font-medium text-[var(--text-secondary)] transition-colors duration-150 ease-craft hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex w-4 justify-center text-[var(--text-muted)]">
                        <CategoryIcon id={cat.id} />
                      </span>
                      <span>{cat.title}</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                      <span className="font-mono text-[11px] tabular-nums">{commands.length}</span>
                      {isOpen ? (
                        <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <ul className="mt-1 space-y-0.5 pl-2">
                      {commands.map((cmd) => {
                        const isSelected = selectedCommandId === cmd.id;
                        const isDone = completedCommands.includes(cmd.id);
                        return (
                          <li key={cmd.id}>
                            <button
                              type="button"
                              onClick={() => {
                                selectCommand(cmd.id);
                                onCloseMobile?.();
                              }}
                              className={`flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-left transition-colors duration-150 ease-craft ${
                                isSelected
                                  ? 'border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)] shadow-[var(--top-highlight)]'
                                  : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate font-mono text-xs">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${difficultyDotClass(cmd.difficulty)}`}
                                  title={`Difficulty: ${cmd.difficulty}`}
                                />
                                <span className="truncate">{cmd.label}</span>
                              </span>
                              {isDone && (
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--semantic-positive)]"
                                  title="Tried in simulator"
                                />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
