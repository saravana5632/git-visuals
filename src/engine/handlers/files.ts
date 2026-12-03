import { hashBlob } from '../hash';
import {
  getEffectiveStagingTree,
  getHeadTree,
  recomputeWorkingStatuses,
} from '../helpers';
import { cloneRepoState } from '../initialState';
import type { ParsedCommand } from '../../parser/parser';
import type { CommandExecutionResult, FileStatus, GitRepoState } from '../types';

export function handleAdd(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'fatal: not a git repository (or any of the parent directories): .git' },
        { kind: 'hint', text: 'Run "git init" before staging files with "git add".' },
      ],
      events: [],
      recognizedCommandId: 'git-add',
    };
  }

  const stageAll = Boolean(parsed.flags.A || parsed.flags.all || parsed.args.includes('.'));
  if (!stageAll && parsed.args.length === 0) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'Nothing specified, nothing added.' },
        { kind: 'hint', text: 'Try "git add <filename>" or "git add ." to stage all changes.' },
      ],
      events: [],
      recognizedCommandId: 'git-add',
    };
  }

  const next = cloneRepoState(state);
  const headTree = getHeadTree(next);
  const targetPaths = stageAll ? Object.keys(next.workingTree) : parsed.args;
  const stagedPaths: string[] = [];
  const fromStatus: Record<string, FileStatus> = {};

  for (const path of targetPaths) {
    const wf = next.workingTree[path];
    if (!wf) {
      if (!stageAll) {
        return {
          ok: false,
          nextState: state,
          output: [
            { kind: 'stderr', text: `fatal: pathspec '${path}' did not match any files` },
            { kind: 'hint', text: 'Run "ls" or check the Working directory panel for exact file names.' },
          ],
          events: [],
          recognizedCommandId: 'git-add',
        };
      }
      continue;
    }

    if (wf.status === 'clean') continue;

    fromStatus[path] = wf.status;
    if (wf.status === 'deleted') {
      if (headTree[path]) {
        next.staging[path] = null;
      } else {
        delete next.staging[path];
      }
      delete next.workingTree[path];
      stagedPaths.push(path);
      continue;
    }

    if (wf.status === 'conflicted') {
      if (
        wf.content.includes('<<<<<<<') ||
        wf.content.includes('=======') ||
        wf.content.includes('>>>>>>>')
      ) {
        return {
          ok: false,
          nextState: state,
          output: [
            {
              kind: 'stderr',
              text: `error: '${path}' still contains conflict markers (<<<<<<< / ======= / >>>>>>>).`,
            },
            {
              kind: 'hint',
              text: 'Open the Conflict Resolver or edit out conflict markers before running "git add".',
            },
          ],
          events: [],
          recognizedCommandId: 'git-add',
        };
      }
      delete wf.conflict;
      wf.status = 'modified';
      if (next.mergeState) {
        next.mergeState.conflictedPaths = next.mergeState.conflictedPaths.filter((p) => p !== path);
      }
    }

    next.staging[path] = {
      path,
      content: wf.content,
      hash: hashBlob(path, wf.content),
    };
    stagedPaths.push(path);
  }

  recomputeWorkingStatuses(next);

  if (stagedPaths.length === 0) {
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: 'No modified or untracked files to stage.' }],
      events: [],
      recognizedCommandId: stageAll ? 'git-add-all' : 'git-add',
    };
  }

  return {
    ok: true,
    nextState: next,
    output: [{ kind: 'info', text: `Staged ${stagedPaths.length} file(s): ${stagedPaths.join(', ')}` }],
    events: [{ type: 'FILES_STAGED', paths: stagedPaths, fromStatus }],
    recognizedCommandId: stageAll ? 'git-add-all' : 'git-add',
  };
}

export function handleRm(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-rm',
    };
  }

  const target = parsed.args[0];
  if (!target) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'usage: git rm [--cached] <file>' }],
      events: [],
      recognizedCommandId: 'git-rm',
    };
  }

  const next = cloneRepoState(state);
  const headTree = getHeadTree(next);
  const indexTree = getEffectiveStagingTree(next);
  const cachedOnly = Boolean(parsed.flags.cached);

  if (!indexTree[target] && !next.workingTree[target]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: pathspec '${target}' did not match any files` }],
      events: [],
      recognizedCommandId: 'git-rm',
    };
  }

  if (headTree[target]) {
    next.staging[target] = null;
  } else {
    delete next.staging[target];
  }

  if (!cachedOnly) {
    delete next.workingTree[target];
  }

  recomputeWorkingStatuses(next);

  return {
    ok: true,
    nextState: next,
    output: [{ kind: 'stdout', text: `rm '${target}'` }],
    events: [{ type: 'FILES_REMOVED', paths: [target], cachedOnly }],
    recognizedCommandId: 'git-rm',
  };
}

export function handleMv(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-mv',
    };
  }

  const [oldPath, newPath] = parsed.args;
  if (!oldPath || !newPath) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'usage: git mv <source> <destination>' }],
      events: [],
      recognizedCommandId: 'git-mv',
    };
  }

  const next = cloneRepoState(state);
  const sourceFile = next.workingTree[oldPath];
  if (!sourceFile || sourceFile.status === 'deleted') {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: bad source, source=${oldPath}, destination=${newPath}` }],
      events: [],
      recognizedCommandId: 'git-mv',
    };
  }

  if (next.workingTree[newPath] && next.workingTree[newPath].status !== 'deleted') {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: destination exists, source=${oldPath}, destination=${newPath}` }],
      events: [],
      recognizedCommandId: 'git-mv',
    };
  }

  const headTree = getHeadTree(next);
  if (headTree[oldPath]) {
    next.staging[oldPath] = null;
  } else {
    delete next.staging[oldPath];
  }

  const content = sourceFile.content;
  delete next.workingTree[oldPath];
  next.workingTree[newPath] = {
    path: newPath,
    content,
    status: 'renamed',
    renamedFrom: oldPath,
  };
  next.staging[newPath] = {
    path: newPath,
    content,
    hash: hashBlob(newPath, content),
  };

  recomputeWorkingStatuses(next);

  return {
    ok: true,
    nextState: next,
    output: [{ kind: 'info', text: `Renamed ${oldPath} -> ${newPath} and staged change` }],
    events: [{ type: 'FILE_MOVED', oldPath, newPath }],
    recognizedCommandId: 'git-mv',
  };
}

export function handleRestore(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-restore',
    };
  }

  const isStaged = Boolean(parsed.flags.staged);
  const targets = parsed.args;
  if (targets.length === 0) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'error: specify a file path or "." to restore' },
        { kind: 'hint', text: 'Use "git restore <file>" to undo working changes, or "git restore --staged <file>" to unstage.' },
      ],
      events: [],
      recognizedCommandId: 'git-restore',
    };
  }

  const next = cloneRepoState(state);
  const headTree = getHeadTree(next);
  const restoredPaths: string[] = [];

  if (isStaged) {
    const keys = targets.includes('.') ? Object.keys(next.staging) : targets;
    for (const path of keys) {
      if (!(path in next.staging)) {
        if (!targets.includes('.')) {
          return {
            ok: false,
            nextState: state,
            output: [{ kind: 'stderr', text: `error: pathspec '${path}' is not staged` }],
            events: [],
            recognizedCommandId: 'git-restore',
          };
        }
        continue;
      }
      delete next.staging[path];
      restoredPaths.push(path);
    }

    recomputeWorkingStatuses(next);
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Unstaged: ${restoredPaths.join(', ') || 'none'}` }],
      events:
        restoredPaths.length > 0
          ? [
              { type: 'FILES_UNSTAGED', paths: restoredPaths },
              { type: 'FILES_RESTORED', paths: restoredPaths, target: 'staged' },
            ]
          : [],
      recognizedCommandId: 'git-restore',
    };
  }

  // Restore working directory from index (HEAD + staging)
  const indexTree = getEffectiveStagingTree(next);
  const keys = targets.includes('.')
    ? Array.from(new Set([...Object.keys(indexTree), ...Object.keys(next.workingTree)]))
    : targets;

  for (const path of keys) {
    const indexFile = indexTree[path];
    const wf = next.workingTree[path];

    if (!indexFile && wf && wf.status === 'untracked') {
      continue;
    }

    if (!indexFile && !wf) {
      if (!targets.includes('.')) {
        return {
          ok: false,
          nextState: state,
          output: [{ kind: 'stderr', text: `error: pathspec '${path}' did not match any file(s) known to git` }],
          events: [],
          recognizedCommandId: 'git-restore',
        };
      }
      continue;
    }

    if (indexFile && (!wf || wf.content !== indexFile.content || wf.status === 'deleted' || wf.status === 'conflicted')) {
      next.workingTree[path] = {
        path,
        content: indexFile.content,
        status: 'clean',
      };
      restoredPaths.push(path);
    } else if (!indexFile && headTree[path] === undefined && wf && wf.status !== 'untracked') {
      delete next.workingTree[path];
      restoredPaths.push(path);
    }
  }

  recomputeWorkingStatuses(next);
  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'info',
        text:
          restoredPaths.length > 0
            ? `Restored working file(s): ${restoredPaths.join(', ')}`
            : 'No tracked changes needed restoration.',
      },
    ],
    events:
      restoredPaths.length > 0
        ? [{ type: 'FILES_RESTORED', paths: restoredPaths, target: 'working' }]
        : [],
    recognizedCommandId: 'git-restore',
  };
}

export function handleShellHelper(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const next = cloneRepoState(state);

  if (parsed.subcommand === 'clear') {
    return {
      ok: true,
      nextState: state,
      output: [],
      events: [],
      clearTerminal: true,
    };
  }

  if (parsed.subcommand === 'help') {
    return {
      ok: true,
      nextState: state,
      output: [
        {
          kind: 'info',
          text: 'Simulated shell helpers: touch <file>, echo "text" > <file>, ls, cat <file>, rm <file>, clear',
        },
        { kind: 'hint', text: 'Run "git help" for the list of Git commands.' },
      ],
      events: [],
    };
  }

  if (parsed.subcommand === 'ls') {
    const names = Object.values(next.workingTree)
      .filter((f) => f.status !== 'deleted')
      .map((f) => f.path)
      .sort();
    return {
      ok: true,
      nextState: state,
      output: [{ kind: 'stdout', text: names.length > 0 ? names.join('  ') : '(empty directory)' }],
      events: [],
    };
  }

  if (parsed.subcommand === 'cat') {
    const path = parsed.args[0];
    const wf = path ? next.workingTree[path] : undefined;
    if (!wf || wf.status === 'deleted') {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `cat: ${path ?? ''}: No such file` }],
        events: [],
      };
    }
    return {
      ok: true,
      nextState: state,
      output: [{ kind: 'stdout', text: wf.content || '(empty file)' }],
      events: [],
    };
  }

  if (parsed.subcommand === 'touch') {
    const path = parsed.args[0];
    if (!path) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'usage: touch <filename>' }],
        events: [],
      };
    }
    const exists = Boolean(next.workingTree[path] && next.workingTree[path].status !== 'deleted');
    if (!exists) {
      next.workingTree[path] = {
        path,
        content: `// ${path}\n`,
        status: 'untracked',
      };
    }
    recomputeWorkingStatuses(next);
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `${exists ? 'Touched' : 'Created'} ${path} in Working directory` }],
      events: [{ type: 'FILES_CHANGED_IN_WORKING', paths: [path], action: exists ? 'edited' : 'created' }],
    };
  }

  if (parsed.subcommand === 'echo') {
    const redirectIdx = parsed.args.findIndex((a) => a === '>' || a === '>>');
    if (redirectIdx === -1) {
      return {
        ok: true,
        nextState: state,
        output: [{ kind: 'stdout', text: parsed.args.join(' ') }],
        events: [],
      };
    }
    const mode = parsed.args[redirectIdx];
    const text = parsed.args.slice(0, redirectIdx).join(' ');
    const targetPath = parsed.args[redirectIdx + 1];
    if (!targetPath) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: 'syntax error: expected filename after >' }],
        events: [],
      };
    }

    const existing = next.workingTree[targetPath];
    const isNew = !existing || existing.status === 'deleted';
    const nextContent =
      mode === '>>' && existing && existing.status !== 'deleted'
        ? `${existing.content}${existing.content.endsWith('\n') || !existing.content ? '' : '\n'}${text}`
        : text;

    next.workingTree[targetPath] = {
      path: targetPath,
      content: nextContent,
      status: existing?.status === 'conflicted' ? 'conflicted' : 'modified',
    };
    recomputeWorkingStatuses(next);
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Wrote to ${targetPath} in Working directory` }],
      events: [
        {
          type: 'FILES_CHANGED_IN_WORKING',
          paths: [targetPath],
          action: isNew ? 'created' : 'edited',
        },
      ],
    };
  }

  if (parsed.subcommand === 'rm') {
    const path = parsed.args[0];
    if (!path || !next.workingTree[path] || next.workingTree[path].status === 'deleted') {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `rm: cannot remove '${path ?? ''}': No such file` }],
        events: [],
      };
    }
    const indexTree = getEffectiveStagingTree(next);
    if (indexTree[path]) {
      next.workingTree[path] = {
        path,
        content: indexTree[path].content,
        status: 'deleted',
      };
    } else {
      delete next.workingTree[path];
    }
    recomputeWorkingStatuses(next);
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Deleted ${path} from Working directory` }],
      events: [{ type: 'FILES_CHANGED_IN_WORKING', paths: [path], action: 'deleted' }],
    };
  }

  return {
    ok: false,
    nextState: state,
    output: [{ kind: 'stderr', text: `Unsupported shell command '${parsed.subcommand}'` }],
    events: [],
  };
}
