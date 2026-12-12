import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Terminal as TerminalIcon, Trash2 } from 'lucide-react';
import { useGitLabStore, type TerminalEntry } from '../../store/useGitLabStore';

const COMMAND_SUGGESTIONS = [
  'git init',
  'git status',
  'git add .',
  'git add ',
  'git commit -m ""',
  'git log --oneline',
  'git diff',
  'git diff --staged',
  'git branch',
  'git switch ',
  'git switch -c ',
  'git checkout ',
  'git merge ',
  'git rebase ',
  'git restore ',
  'git restore --staged ',
  'git reset --mixed HEAD~1',
  'git revert HEAD',
  'git stash',
  'git stash pop',
  'git remote -v',
  'git fetch origin',
  'git pull origin main',
  'git push -u origin ',
  'touch ',
  'ls',
  'clear',
];

const QUICK_CHIPS = [
  'git status',
  'git add .',
  'git commit -m "Update"',
];

const TerminalLogEntries = memo(function TerminalLogEntries({
  entries,
}: {
  entries: TerminalEntry[];
}) {
  return (
    <>
      {entries.map((entry) => {
        if (entry.kind === 'command') {
          return (
            <div key={entry.id} className="flex gap-2 text-[#ededed]">
              <span className="shrink-0 text-[#4cc38a]">{entry.prompt}</span>
              <span>{entry.text}</span>
            </div>
          );
        }

        const colorClass =
          entry.kind === 'stderr'
            ? 'text-[#f87171]'
            : entry.kind === 'warning'
              ? 'text-[#fbbf24]'
              : entry.kind === 'hint'
                ? 'text-[#60a5fa]'
                : entry.kind === 'info'
                  ? 'text-[#4cc38a]'
                  : 'text-[#d4d4d8]';

        return (
          <pre key={entry.id} className={`whitespace-pre-wrap break-words font-mono ${colorClass}`}>
            {entry.text}
          </pre>
        );
      })}
    </>
  );
});

export function InteractiveTerminal() {
  const initialized = useGitLabStore((s) => s.repoState.initialized);
  const repoName = useGitLabStore((s) => s.repoState.repoName);
  const head = useGitLabStore((s) => s.repoState.head);
  const workingTree = useGitLabStore((s) => s.repoState.workingTree);
  const branches = useGitLabStore((s) => s.repoState.branches);
  const terminalEntries = useGitLabStore((s) => s.terminalEntries);
  const commandHistory = useGitLabStore((s) => s.commandHistory);
  const awaitingCommitMessage = useGitLabStore((s) => s.awaitingCommitMessage);
  const runCommand = useGitLabStore((s) => s.runCommand);
  const submitCommitPromptMessage = useGitLabStore((s) => s.submitCommitPromptMessage);
  const cancelCommitPrompt = useGitLabStore((s) => s.cancelCommitPrompt);

  const [input, setInput] = useState('');
  const [commitMsgDraft, setCommitMsgDraft] = useState('');
  const [historyCursor, setHistoryCursor] = useState(-1);
  const [heightPx, setHeightPx] = useState(210);

  const sectionRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const branchLabel = !initialized
    ? 'no-git'
    : head.type === 'symbolic'
      ? head.ref
      : `detached@${head.commitId}`;
  const promptPrefix = `~/${repoName || 'repo'} (${branchLabel})$`;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [terminalEntries, awaitingCommitMessage]);

  const autocompletePool = useMemo(() => {
    const fileCandidates = Object.keys(workingTree).map((f) => `git add ${f}`);
    const branchCandidates = Object.keys(branches).map((b) => `git switch ${b}`);
    return Array.from(new Set([...COMMAND_SUGGESTIONS, ...fileCandidates, ...branchCandidates]));
  }, [workingTree, branches]);

  const matchingAutocomplete = useMemo(() => {
    const trimmed = input.trimStart().toLowerCase();
    if (!trimmed) return [];
    return autocompletePool
      .filter((item) => item.toLowerCase().startsWith(trimmed) && item !== trimmed)
      .slice(0, 3);
  }, [input, autocompletePool]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    runCommand(input);
    setInput('');
    setHistoryCursor(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' && matchingAutocomplete.length > 0) {
      e.preventDefault();
      setInput(matchingAutocomplete[0]);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length === 0) return;
      const nextCursor =
        historyCursor === -1
          ? commandHistory.length - 1
          : Math.max(0, historyCursor - 1);
      setHistoryCursor(nextCursor);
      setInput(commandHistory[nextCursor] ?? '');
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyCursor === -1) return;
      if (historyCursor >= commandHistory.length - 1) {
        setHistoryCursor(-1);
        setInput('');
      } else {
        const nextCursor = historyCursor + 1;
        setHistoryCursor(nextCursor);
        setInput(commandHistory[nextCursor] ?? '');
      }
    }
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = heightPx;
    let latestH = startH;
    let rafId = 0;

    const onMove = (ev: MouseEvent) => {
      latestH = Math.max(150, Math.min(380, startH + (startY - ev.clientY)));
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (sectionRef.current) {
            sectionRef.current.style.height = `${latestH}px`;
          }
        });
      }
    };
    const onUp = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      setHeightPx(latestH);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <section
      ref={sectionRef}
      role="region"
      aria-label="Simulated Git shell"
      style={{ height: `${heightPx}px` }}
      className="flex shrink-0 flex-col border-t border-[var(--border-hairline)] bg-[var(--bg-terminal)] text-[#ededed]"
    >
      {/* Drag Handle */}
      <div
        onMouseDown={startResize}
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize terminal height"
        className="flex h-2 cursor-ns-resize items-center justify-center border-b border-white/10 hover:bg-white/5"
      >
        <span className="h-0.5 w-8 rounded-full bg-white/20" />
      </div>

      {/* Terminal Header */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <TerminalIcon size={16} strokeWidth={1.5} className="text-[#a1a1a6]" aria-hidden="true" />
          <span className="text-xs font-medium text-[#ededed]">Terminal</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 md:flex">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setInput(chip);
                  inputRef.current?.focus();
                }}
                className="h-6 whitespace-nowrap rounded-md border border-white/10 bg-white/[0.04] px-2 font-mono text-[11px] text-[#b4b4ba] transition-colors duration-150 ease-craft hover:border-white/25 hover:text-white"
              >
                {chip}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => runCommand('clear')}
            aria-label="Clear terminal output"
            title="Clear terminal"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#a1a1a6] transition-colors duration-150 ease-craft hover:bg-white/10 hover:text-white"
          >
            <Trash2 size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Scrollback Log */}
      <div
        ref={scrollRef}
        tabIndex={0}
        role="log"
        aria-label="Terminal output history"
        onClick={() => inputRef.current?.focus()}
        className="flex-1 space-y-1 overflow-y-auto px-4 py-2 font-mono text-xs leading-relaxed"
      >
        <TerminalLogEntries entries={terminalEntries} />

        {awaitingCommitMessage && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCommitPromptMessage(commitMsgDraft);
              setCommitMsgDraft('');
            }}
            className="my-2 flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-white/5 p-2"
          >
            <span className="text-[#fbbf24]">Commit message:</span>
            <input
              type="text"
              value={commitMsgDraft}
              onChange={(e) => setCommitMsgDraft(e.target.value)}
              placeholder="Describe your snapshot"
              aria-label="Commit message"
              className="h-7 min-w-48 flex-1 rounded border border-white/15 bg-black/40 px-2 font-mono text-xs text-white placeholder:text-[#9898a0] focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="h-7 rounded-md bg-[#ededed] px-2.5 text-xs font-medium text-[#141415]"
            >
              Commit
            </button>
            <button
              type="button"
              onClick={cancelCommitPrompt}
              className="h-7 rounded-md px-2 text-xs text-[#b4b4ba] hover:text-white"
            >
              Abort
            </button>
          </form>
        )}
      </div>

      {/* Autocomplete pills */}
      {matchingAutocomplete.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/10 bg-white/[0.03] px-4 py-1.5">
          <span className="shrink-0 font-mono text-[10px] text-[#9898a0]">
            Tab
          </span>
          {matchingAutocomplete.map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => {
                setInput(sug);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-[#d4d4d8] transition-colors duration-150 hover:border-white/25 hover:text-white"
            >
              {sug}
            </button>
          ))}
        </div>
      )}

      {/* Command Input Line */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 px-4 py-2">
        <span className="shrink-0 font-mono text-xs text-[#4cc38a]">{promptPrefix}</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="git status"
          aria-label="Git terminal command input"
          spellCheck={false}
          autoComplete="off"
          className="h-7 min-w-0 flex-1 bg-transparent font-mono text-xs text-white placeholder:text-[#9898a0] focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Execute command"
          className="inline-flex h-7 items-center gap-1 rounded-md bg-white/10 px-2.5 text-xs font-medium text-[#ededed] transition-colors duration-150 ease-craft hover:bg-white/20"
        >
          <span>Run</span>
          <CornerDownLeft size={16} strokeWidth={1.5} />
        </button>
      </form>
    </section>
  );
}
