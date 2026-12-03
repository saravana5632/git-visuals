import { tokenizeCommand } from './lexer';

export type FlagValue = string | boolean;

export interface ParsedCommand {
  raw: string;
  binary: 'git' | 'shell' | 'unknown';
  subcommand: string;
  flags: Record<string, FlagValue>;
  args: string[];
  tokens: string[];
  parseError?: string;
}

const VALUE_FLAGS = new Set(['m', 'message']);

const SHELL_HELPERS = new Set(['touch', 'echo', 'ls', 'cat', 'rm', 'clear', 'help']);

export function parseCommand(rawInput: string): ParsedCommand {
  const raw = rawInput.trim();
  if (!raw) {
    return {
      raw,
      binary: 'unknown',
      subcommand: '',
      flags: {},
      args: [],
      tokens: [],
      parseError: undefined,
    };
  }

  const lex = tokenizeCommand(raw);
  if (!lex.ok) {
    return {
      raw,
      binary: 'unknown',
      subcommand: '',
      flags: {},
      args: [],
      tokens: [],
      parseError: lex.error,
    };
  }

  const tokens = lex.tokens;
  const head = tokens[0];

  if (SHELL_HELPERS.has(head)) {
    return {
      raw,
      binary: 'shell',
      subcommand: head,
      flags: {},
      args: tokens.slice(1),
      tokens,
    };
  }

  if (head !== 'git') {
    return {
      raw,
      binary: 'unknown',
      subcommand: head,
      flags: {},
      args: tokens.slice(1),
      tokens,
    };
  }

  if (tokens.length === 1) {
    return {
      raw,
      binary: 'git',
      subcommand: 'help',
      flags: {},
      args: [],
      tokens,
    };
  }

  // Handle top-level flags like `git --version` or `git --help`
  let subcommand = '';
  const startIndex = 2;
  if (tokens[1] === '--version' || tokens[1] === '-v') {
    subcommand = '--version';
  } else if (tokens[1] === '--help' || tokens[1] === '-h') {
    subcommand = 'help';
  } else {
    subcommand = tokens[1];
  }

  const flags: Record<string, FlagValue> = {};
  const args: string[] = [];

  for (let i = startIndex; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === '--') {
      args.push(...tokens.slice(i + 1));
      break;
    }

    if (tok.startsWith('--')) {
      const body = tok.slice(2);
      const eqIdx = body.indexOf('=');
      if (eqIdx !== -1) {
        const key = body.slice(0, eqIdx);
        const val = body.slice(eqIdx + 1);
        flags[key] = val;
      } else if (VALUE_FLAGS.has(body)) {
        const nextVal = tokens[i + 1];
        if (nextVal !== undefined && !nextVal.startsWith('-')) {
          flags[body] = nextVal;
          i++;
        } else {
          flags[body] = '';
        }
      } else {
        flags[body] = true;
      }
      continue;
    }

    if (tok.startsWith('-') && tok.length > 1) {
      const chars = tok.slice(1);
      // Allow bundled short flags such as `-am "message"`
      for (let c = 0; c < chars.length; c++) {
        const flagName = chars[c];
        if (VALUE_FLAGS.has(flagName)) {
          const restInline = chars.slice(c + 1);
          if (restInline.length > 0) {
            flags[flagName] = restInline;
          } else {
            const nextVal = tokens[i + 1];
            if (nextVal !== undefined) {
              flags[flagName] = nextVal;
              i++;
            } else {
              flags[flagName] = '';
            }
          }
          break;
        } else {
          flags[flagName] = true;
        }
      }
      continue;
    }

    args.push(tok);
  }

  // Handle `git <cmd> --help`
  if (flags.help || flags.h) {
    return {
      raw,
      binary: 'git',
      subcommand: 'help',
      flags: {},
      args: subcommand && subcommand !== 'help' ? [subcommand] : [],
      tokens,
    };
  }

  return {
    raw,
    binary: 'git',
    subcommand,
    flags,
    args,
    tokens,
  };
}
