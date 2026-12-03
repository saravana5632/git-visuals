import { useEffect, useState } from 'react';
import { BookOpen, GitBranch, Search, X } from 'lucide-react';
import { GIT_VS_GITHUB_COMPARISON, GLOSSARY_TERMS } from '../../curriculum/glossary';
import { useGitLabStore } from '../../store/useGitLabStore';

export function GitVsGithubModal() {
  const isGitVsGithubOpen = useGitLabStore((s) => s.isGitVsGithubOpen);
  const setGitVsGithubOpen = useGitLabStore((s) => s.setGitVsGithubOpen);
  const isGlossaryOpen = useGitLabStore((s) => s.isGlossaryOpen);
  const setGlossaryOpen = useGitLabStore((s) => s.setGlossaryOpen);
  const selectCommand = useGitLabStore((s) => s.selectCommand);
  const [termQuery, setTermQuery] = useState('');

  const open = isGitVsGithubOpen || isGlossaryOpen;
  const close = () => {
    setGitVsGithubOpen(false);
    setGlossaryOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  const filteredTerms = GLOSSARY_TERMS.filter(
    (t) =>
      !termQuery.trim() ||
      t.term.toLowerCase().includes(termQuery.toLowerCase()) ||
      t.plainEnglish.toLowerCase().includes(termQuery.toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reference-modal-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-floating)]">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
          <div className="flex items-center gap-2">
            {isGitVsGithubOpen ? (
              <GitBranch size={16} strokeWidth={1.5} className="text-[var(--accent)]" />
            ) : (
              <BookOpen size={16} strokeWidth={1.5} className="text-[var(--accent)]" />
            )}
            <h2 id="reference-modal-title" className="text-base font-medium text-[var(--text-primary)]">
              {isGitVsGithubOpen ? 'Git vs GitHub' : 'Beginner Git glossary'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setGitVsGithubOpen(true);
                setGlossaryOpen(false);
              }}
              className={`h-7 rounded-md px-2.5 text-xs ${
                isGitVsGithubOpen
                  ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Git vs GitHub
            </button>
            <button
              type="button"
              onClick={() => {
                setGlossaryOpen(true);
                setGitVsGithubOpen(false);
              }}
              className={`h-7 rounded-md px-2.5 text-xs ${
                isGlossaryOpen
                  ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Glossary
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="Close reference dialog"
              className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isGitVsGithubOpen ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Beginners often mix up Git and GitHub. Git runs locally on your machine to track project history, while GitHub hosts copies of your Git repositories online for backup and teamwork.
              </p>
              <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[var(--bg-raised)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="border-b border-[var(--border-hairline)] px-4 py-2.5 font-medium">
                        Aspect
                      </th>
                      <th className="border-b border-[var(--border-hairline)] px-4 py-2.5 font-medium text-[var(--zone-local)]">
                        Git (Local)
                      </th>
                      <th className="border-b border-[var(--border-hairline)] px-4 py-2.5 font-medium text-[var(--zone-remote)]">
                        GitHub (Remote)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {GIT_VS_GITHUB_COMPARISON.map((row) => (
                      <tr key={row.aspect}>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {row.aspect}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{row.git}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{row.github}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <Search
                  size={16}
                  strokeWidth={1.5}
                  className="pointer-events-none absolute top-2 left-2.5 text-[var(--text-muted)]"
                />
                <input
                  type="search"
                  value={termQuery}
                  onChange={(e) => setTermQuery(e.target.value)}
                  placeholder="Filter glossary terms"
                  aria-label="Filter glossary terms"
                  className="h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] pr-3 pl-8 text-xs text-[var(--text-primary)] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {filteredTerms.map((item) => (
                  <div
                    key={item.term}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-[var(--text-primary)]">{item.term}</h3>
                      {item.relatedCommand && (
                        <button
                          type="button"
                          onClick={() => {
                            selectCommand(item.relatedCommand!);
                            close();
                          }}
                          className="rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          {item.relatedCommand.replace('github-', '')}
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{item.plainEnglish}</p>
                    <p className="mt-2 text-xs text-[var(--text-muted)]">{item.analogy}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
