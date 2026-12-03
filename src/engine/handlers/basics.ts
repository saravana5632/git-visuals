import { cloneRepoState } from '../initialState';
import {
  getActiveBranchName,
  getHeadCommitId,
  getStagedChanges,
  getUnstagedFiles,
  mapStatusBadge,
} from '../helpers';
import type { ParsedCommand } from '../../parser/parser';
import type { CommandExecutionResult, GitRepoState, OutputSegment } from '../types';

export function handleVersion(state: GitRepoState): CommandExecutionResult {
  return {
    ok: true,
    nextState: state,
    output: [{ kind: 'stdout', text: 'git version 2.48.0 (GitVisuals Simulated Engine)' }],
    events: [],
    recognizedCommandId: 'git-version',
  };
}

export function handleConfig(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const next = cloneRepoState(state);

  if (parsed.flags.list || parsed.flags.l) {
    const lines = [
      `user.name=${next.config.userName ?? '(unset)'}`,
      `user.email=${next.config.userEmail ?? '(unset)'}`,
      `init.defaultbranch=${next.config.defaultBranch}`,
    ];
    return {
      ok: true,
      nextState: next,
      output: lines.map((text) => ({ kind: 'stdout', text })),
      events: [],
      recognizedCommandId: 'git-config',
    };
  }

  const key = parsed.args[0];
  const value = parsed.args[1];

  if (!key) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'usage: git config [--global] <key> [<value>] | --list' },
        { kind: 'hint', text: 'Example: git config --global user.name "Ada Lovelace"' },
      ],
      events: [],
      recognizedCommandId: 'git-config',
    };
  }

  const normalizedKey = key.toLowerCase();
  if (value === undefined) {
    let current = '';
    if (normalizedKey === 'user.name') current = next.config.userName ?? '';
    else if (normalizedKey === 'user.email') current = next.config.userEmail ?? '';
    else if (normalizedKey === 'init.defaultbranch') current = next.config.defaultBranch;
    else {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `error: key '${key}' is not configured` }],
        events: [],
        recognizedCommandId: 'git-config',
      };
    }

    return {
      ok: true,
      nextState: next,
      output: current ? [{ kind: 'stdout', text: current }] : [],
      events: [],
      recognizedCommandId: 'git-config',
    };
  }

  if (normalizedKey === 'user.name') {
    next.config.userName = value;
  } else if (normalizedKey === 'user.email') {
    next.config.userEmail = value;
  } else if (normalizedKey === 'init.defaultbranch') {
    next.config.defaultBranch = value;
  } else {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: `warning: unsupported config key '${key}' in simulator` },
        { kind: 'hint', text: 'Supported keys: user.name, user.email, init.defaultBranch' },
      ],
      events: [],
      recognizedCommandId: 'git-config',
    };
  }

  return {
    ok: true,
    nextState: next,
    output: [{ kind: 'info', text: `Updated ${key} = "${value}"` }],
    events: [{ type: 'CONFIG_UPDATED', key, value }],
    recognizedCommandId: 'git-config',
  };
}

export function handleInit(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const next = cloneRepoState(state);
  const branchFlag =
    typeof parsed.flags.b === 'string'
      ? parsed.flags.b
      : typeof parsed.flags['initial-branch'] === 'string'
        ? parsed.flags['initial-branch']
        : undefined;

  if (next.initialized) {
    return {
      ok: true,
      nextState: next,
      output: [
        {
          kind: 'stdout',
          text: `Reinitialized existing Git repository in /workspace/${next.repoName}/.git/`,
        },
      ],
      events: [{ type: 'REPO_INITIALIZED', defaultBranch: next.config.defaultBranch }],
      recognizedCommandId: 'git-init',
    };
  }

  const defaultBranch = branchFlag || next.config.defaultBranch || 'main';
  next.initialized = true;
  next.config.defaultBranch = defaultBranch;
  next.head = { type: 'symbolic', ref: defaultBranch };

  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'stdout',
        text: `Initialized empty Git repository in /workspace/${next.repoName}/.git/ (branch: ${defaultBranch})`,
      },
    ],
    events: [{ type: 'REPO_INITIALIZED', defaultBranch }],
    recognizedCommandId: 'git-init',
  };
}

export function handleStatus(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [
        {
          kind: 'stderr',
          text: 'fatal: not a git repository (or any of the parent directories): .git',
        },
        { kind: 'hint', text: 'Run "git init" first to start tracking this folder with Git.' },
      ],
      events: [],
      recognizedCommandId: 'git-status',
    };
  }

  const staged = getStagedChanges(state);
  const unstaged = getUnstagedFiles(state);
  const conflicted = unstaged.filter((f) => f.status === 'conflicted');
  const modifiedOrDeleted = unstaged.filter((f) => f.status === 'modified' || f.status === 'deleted');
  const untracked = unstaged.filter((f) => f.status === 'untracked');
  const short = Boolean(parsed.flags.s || parsed.flags.short);

  if (short) {
    const lines: OutputSegment[] = [];
    for (const s of staged) {
      const code = s.change === 'added' ? 'A ' : s.change === 'deleted' ? 'D ' : 'M ';
      lines.push({ kind: 'stdout', text: `${code} ${s.path}` });
    }
    for (const u of unstaged) {
      if (u.status === 'conflicted') lines.push({ kind: 'warning', text: `UU ${u.path}` });
      else if (u.status === 'untracked') lines.push({ kind: 'stdout', text: `?? ${u.path}` });
      else lines.push({ kind: 'stdout', text: ` ${mapStatusBadge(u.status).replace(/\[|\]/g, '')} ${u.path}` });
    }
    if (lines.length === 0) {
      lines.push({ kind: 'info', text: 'Working tree clean' });
    }
    return {
      ok: true,
      nextState: state,
      output: lines,
      events: [],
      recognizedCommandId: 'git-status',
    };
  }

  const output: OutputSegment[] = [];
  const activeBranch = getActiveBranchName(state);
  const headCommit = getHeadCommitId(state);

  if (activeBranch) {
    output.push({ kind: 'stdout', text: `On branch ${activeBranch}` });
  } else if (headCommit) {
    output.push({ kind: 'warning', text: `HEAD detached at ${headCommit}` });
  }

  if (!headCommit) {
    output.push({ kind: 'info', text: 'No commits yet' });
  }

  if (state.mergeState?.inProgress) {
    if (conflicted.length > 0) {
      output.push({ kind: 'warning', text: 'You have unmerged paths. Fix conflicts and run "git commit".' });
    } else {
      output.push({ kind: 'info', text: 'All conflicts fixed but you are still merging. Run "git commit" to conclude merge.' });
    }
  }

  if (staged.length > 0) {
    output.push({ kind: 'stdout', text: '\nChanges to be committed:' });
    for (const item of staged) {
      const label = item.change === 'added' ? 'new file' : item.change;
      output.push({ kind: 'info', text: `  ${label}:   ${item.path}` });
    }
  }

  if (conflicted.length > 0) {
    output.push({ kind: 'warning', text: '\nUnmerged paths (both modified):' });
    for (const item of conflicted) {
      output.push({ kind: 'stderr', text: `  both modified:   ${item.path}` });
    }
  }

  if (modifiedOrDeleted.length > 0) {
    output.push({ kind: 'stdout', text: '\nChanges not staged for commit:' });
    for (const item of modifiedOrDeleted) {
      output.push({ kind: 'warning', text: `  ${item.status}:   ${item.path}` });
    }
  }

  if (untracked.length > 0) {
    output.push({ kind: 'stdout', text: '\nUntracked files:' });
    for (const item of untracked) {
      output.push({ kind: 'warning', text: `  ${item.path}` });
    }
  }

  if (staged.length === 0 && unstaged.length === 0) {
    output.push({ kind: 'info', text: 'nothing to commit, working tree clean' });
  }

  return {
    ok: true,
    nextState: state,
    output,
    events: [],
    recognizedCommandId: 'git-status',
  };
}

const HELP_INDEX: Record<string, string> = {
  init: 'git init [-b <branch>] — Create a new Git repository in the current folder.',
  status: 'git status [-s] — Inspect untracked, modified, and staged files.',
  add: 'git add <file|.> — Move file changes from Working Directory into Staging Area.',
  commit: 'git commit -m "<msg>" — Save staged changes as a permanent commit snapshot.',
  log: 'git log [--oneline] [--graph] — View commit history reachable from HEAD.',
  diff: 'git diff [--staged] — Compare line-by-line changes between trees.',
  show: 'git show [<ref>] — Inspect metadata and diff for a specific commit.',
  branch: 'git branch [<name>|-d <name>] — List, create, or delete branches.',
  switch: 'git switch [-c] <branch> — Switch active branch (optionally creating it with -c).',
  checkout: 'git checkout [-b] <branch|sha> — Switch branch or inspect an older commit.',
  merge: 'git merge <branch> — Combine another branch into the current branch.',
  rebase: 'git rebase <branch> — Replay current branch commits onto another base commit.',
  remote: 'git remote [-v|add <name> <url>] — Manage connections to remote repositories.',
  clone: 'git clone <url> — Copy a remote repository and its history locally.',
  fetch: 'git fetch [<remote>] — Download remote commits into origin/* without merging.',
  pull: 'git pull [<remote> <branch>] — Fetch remote commits and integrate into current branch.',
  push: 'git push [-u] [<remote> <branch>] — Upload local commits to the remote repository.',
  reset: 'git reset [--soft|--mixed|--hard] <ref> — Move branch pointer backward.',
  revert: 'git revert <commit> — Create a new commit that safely undoes an older commit.',
  restore: 'git restore [--staged] <file> — Discard working changes or unstage a file.',
  stash: 'git stash [push -m|list|pop|apply|drop] — Temporarily shelve uncommitted work.',
  rm: 'git rm [--cached] <file> — Remove a file and stage its deletion.',
  mv: 'git mv <old> <new> — Rename or move a tracked file and stage the rename.',
  config: 'git config [--global] <key> <value> — Set author identity or defaults.',
};

export function handleHelp(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const topic = parsed.args[0];
  if (topic) {
    const detail = HELP_INDEX[topic];
    if (detail) {
      return {
        ok: true,
        nextState: state,
        output: [{ kind: 'stdout', text: detail }],
        events: [],
        recognizedCommandId: 'git-help',
      };
    }
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `No help entry found for '${topic}'.` }],
      events: [],
      recognizedCommandId: 'git-help',
    };
  }

  return {
    ok: true,
    nextState: state,
    output: [
      { kind: 'info', text: 'Common beginner Git commands in GitVisuals:' },
      { kind: 'stdout', text: '  Basics:    git init, git status, git config, git --version, git help <cmd>' },
      { kind: 'stdout', text: '  Files:     git add <file|.>, git rm, git mv, git restore' },
      { kind: 'stdout', text: '  Commits:   git commit -m "<msg>", git log, git show, git diff' },
      { kind: 'stdout', text: '  Branches:  git branch, git switch, git checkout, git merge, git rebase' },
      { kind: 'stdout', text: '  Remotes:   git remote, git clone, git fetch, git pull, git push' },
      { kind: 'stdout', text: '  Recovery:  git reset, git revert, git stash, git stash pop' },
      { kind: 'stdout', text: '  Shell:     touch <file>, echo "text" > <file>, ls, cat <file>, rm <file>, clear' },
    ],
    events: [],
    recognizedCommandId: 'git-help',
  };
}
