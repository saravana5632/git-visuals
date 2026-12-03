import { getUnknownBinaryHint, suggestGitSubcommand } from '../parser/mistakeDetector';
import { parseCommand } from '../parser/parser';
import { handleConfig, handleHelp, handleInit, handleStatus, handleVersion } from './handlers/basics';
import {
  handleBranch,
  handleCheckout,
  handleMerge,
  handleRebase,
  handleSwitch,
} from './handlers/branching';
import { handleCommit, handleDiff, handleLog, handleShow } from './handlers/commits';
import { handleAdd, handleMv, handleRestore, handleRm, handleShellHelper } from './handlers/files';
import {
  handleClone,
  handleFetch,
  handlePull,
  handlePush,
  handleRemote,
} from './handlers/remote';
import { handleReset, handleRevert, handleStash } from './handlers/undo';
import type { CommandExecutionResult, GitRepoState } from './types';

export interface ExecuteOptions {
  bypassConfirmation?: boolean;
}

export function executeCommand(
  state: GitRepoState,
  rawInput: string,
  options: ExecuteOptions = {},
): CommandExecutionResult {
  const parsed = parseCommand(rawInput);

  if (!parsed.raw) {
    return { ok: true, nextState: state, output: [], events: [] };
  }

  if (parsed.parseError) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: parsed.parseError },
        { kind: 'hint', text: 'Check for matching quotes around commit messages or names.' },
      ],
      events: [],
    };
  }

  if (parsed.binary === 'shell') {
    return handleShellHelper(state, parsed);
  }

  if (parsed.binary !== 'git') {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: `${parsed.subcommand}: command not found in simulated shell` },
        { kind: 'hint', text: getUnknownBinaryHint(parsed.subcommand) },
      ],
      events: [],
    };
  }

  switch (parsed.subcommand) {
    case '--version':
      return handleVersion(state);
    case 'config':
      return handleConfig(state, parsed);
    case 'init':
      return handleInit(state, parsed);
    case 'status':
      return handleStatus(state, parsed);
    case 'help':
      return handleHelp(state, parsed);
    case 'add':
      return handleAdd(state, parsed);
    case 'rm':
      return handleRm(state, parsed);
    case 'mv':
      return handleMv(state, parsed);
    case 'restore':
      return handleRestore(state, parsed);
    case 'commit':
      return handleCommit(state, parsed);
    case 'log':
      return handleLog(state, parsed);
    case 'show':
      return handleShow(state, parsed);
    case 'diff':
      return handleDiff(state, parsed);
    case 'branch':
      return handleBranch(state, parsed, options);
    case 'switch':
      return handleSwitch(state, parsed);
    case 'checkout':
      return handleCheckout(state, parsed);
    case 'merge':
      return handleMerge(state, parsed);
    case 'rebase':
      return handleRebase(state, parsed);
    case 'remote':
      return handleRemote(state, parsed);
    case 'clone':
      return handleClone(state, parsed);
    case 'fetch':
      return handleFetch(state, parsed);
    case 'pull':
      return handlePull(state, parsed);
    case 'push':
      return handlePush(state, parsed, options);
    case 'reset':
      return handleReset(state, parsed, options);
    case 'revert':
      return handleRevert(state, parsed);
    case 'stash':
      return handleStash(state, parsed);
    default: {
      const suggestion = suggestGitSubcommand(parsed.subcommand);
      const output = [
        { kind: 'stderr' as const, text: `git: '${parsed.subcommand}' is not a supported git command.` },
      ];
      if (suggestion) {
        output.push({
          kind: 'stderr' as const,
          text: `Did you mean 'git ${suggestion}'?`,
        });
      }
      return {
        ok: false,
        nextState: state,
        output,
        events: [],
      };
    }
  }
}
