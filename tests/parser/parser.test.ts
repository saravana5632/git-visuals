import { describe, expect, it } from 'vitest';
import { tokenizeCommand } from '../../src/parser/lexer';
import { suggestGitSubcommand } from '../../src/parser/mistakeDetector';
import { parseCommand } from '../../src/parser/parser';

describe('Lexer and Command Parser', () => {
  it('tokenizes single quotes, double quotes, and redirects cleanly', () => {
    const res1 = tokenizeCommand('git commit -m "Initial commit: add header & nav"');
    expect(res1.ok).toBe(true);
    expect(res1.tokens).toEqual(['git', 'commit', '-m', 'Initial commit: add header & nav']);

    const res2 = tokenizeCommand("echo 'hello world'>notes.txt");
    expect(res2.ok).toBe(true);
    expect(res2.tokens).toEqual(['echo', 'hello world', '>', 'notes.txt']);
  });

  it('reports syntax errors on unclosed quotes', () => {
    const parsed = parseCommand('git commit -m "unclosed message');
    expect(parsed.parseError).toContain('unclosed double quote');
  });

  it('handles bundled short flags like -am and --flag=value syntax', () => {
    const p1 = parseCommand('git commit -am "Quick fix"');
    expect(p1.binary).toBe('git');
    expect(p1.subcommand).toBe('commit');
    expect(p1.flags.a).toBe(true);
    expect(p1.flags.m).toBe('Quick fix');

    const p2 = parseCommand('git init --initial-branch=develop');
    expect(p2.subcommand).toBe('init');
    expect(p2.flags['initial-branch']).toBe('develop');
  });

  it('normalizes top-level --version and --help flags', () => {
    const pVer = parseCommand('git --version');
    expect(pVer.subcommand).toBe('--version');

    const pHelp = parseCommand('git status --help');
    expect(pHelp.subcommand).toBe('help');
    expect(pHelp.args).toEqual(['status']);
  });

  it('suggests closest Git subcommand for beginner typos', () => {
    expect(suggestGitSubcommand('statsu')).toBe('status');
    expect(suggestGitSubcommand('comit')).toBe('commit');
    expect(suggestGitSubcommand('chekout')).toBe('checkout');
    expect(suggestGitSubcommand('totallyinvalidxyz')).toBeUndefined();
  });
});
