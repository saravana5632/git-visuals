import { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  FileText,
  GitBranch,
  GitCommit,
  GitPullRequest,
  History,
  Search,
  Terminal,
} from 'lucide-react';
import { getCommandsForCategory } from '../../curriculum/commands';
import { CATEGORY_LIST } from '../../curriculum/glossary';
import type { CategoryId } from '../../curriculum/types';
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

export function CommandLibrarySidebar({ onCloseMobile }: CommandLibrarySidebarProps) {
  const [query, setQuery] = useState('');
  const [beginnerOnly, setBeginnerOnly] = useState(false);

  const selectedCommandId = useGitLabStore((s) => s.selectedCommandId);
  const selectCommand = useGitLabStore((s) => s.selectCommand);
  const completedCommands = useGitLabStore((s) => s.completedCommands);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return CATEGORY_LIST.map((cat) => {
      const commands = getCommandsForCategory(cat.id).filter((cmd) => {
        const matchesDifficulty = !beginnerOnly || cmd.difficulty === 'beginner';
        const matchesSearch =
          !normalizedQuery ||
          cmd.command.toLowerCase().includes(normalizedQuery) ||
          cmd.label.toLowerCase().includes(normalizedQuery) ||
          cmd.plainEnglish.toLowerCase().includes(normalizedQuery);
        return matchesDifficulty && matchesSearch;
      });
      return { cat, commands };
    }).filter((entry) => entry.commands.length > 0);
  }, [beginnerOnly, normalizedQuery]);

  return (
    <aside
      aria-label="Command library"
      className="flex h-full w-60 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)]"
    >
      <div className="border-b border-[var(--border-hairline)] p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">Commands</h2>
        </div>

        <div className="relative mt-3">
          <Search
            size={16}
            strokeWidth={1.5}
            className="pointer-events-none absolute top-2 left-2 text-[var(--text-muted)]"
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

        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setBeginnerOnly((value) => !value)}
            aria-pressed={beginnerOnly}
            className={`inline-flex h-6 items-center rounded-full border px-3 text-xs transition-colors duration-150 ease-craft ${
              beginnerOnly
                ? 'border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'border-[var(--border-hairline)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            Beginner only
          </button>

          {(normalizedQuery || beginnerOnly) && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setBeginnerOnly(false);
              }}
              className="text-xs text-[var(--text-muted)] transition-colors duration-150 ease-craft hover:text-[var(--text-primary)]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {filteredCategories.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[var(--text-muted)]">
            No matches
          </p>
        ) : (
          <div className="space-y-4">
            {filteredCategories.map(({ cat, commands }) => (
              <section key={cat.id} aria-label={`Category: ${cat.title}`}>
                <h3 className="flex h-7 items-center gap-2 px-2 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="flex w-4 justify-center text-[var(--text-muted)]">
                    <CategoryIcon id={cat.id} />
                  </span>
                  <span>{cat.title}</span>
                </h3>

                <ul className="mt-1 space-y-1 pl-2">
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
                          aria-current={isSelected ? 'true' : undefined}
                          className={`flex h-8 w-full items-center justify-between gap-2 rounded-lg px-3 text-left transition-colors duration-150 ease-craft ${
                            isSelected
                              ? 'border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-primary)] shadow-[var(--top-highlight)]'
                              : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="truncate font-mono text-xs">{cmd.label}</span>
                          {isDone && (
                            <Check
                              size={16}
                              strokeWidth={1.5}
                              className="shrink-0 text-[var(--semantic-positive)]"
                              aria-label="Tried in simulator"
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
