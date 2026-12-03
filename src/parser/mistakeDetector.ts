const KNOWN_GIT_SUBCOMMANDS = [
  '--version',
  'init',
  'config',
  'status',
  'help',
  'add',
  'rm',
  'mv',
  'restore',
  'commit',
  'log',
  'show',
  'diff',
  'branch',
  'switch',
  'checkout',
  'merge',
  'rebase',
  'remote',
  'clone',
  'fetch',
  'pull',
  'push',
  'reset',
  'revert',
  'stash',
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function suggestGitSubcommand(typo: string): string | undefined {
  let bestCmd: string | undefined;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const cmd of KNOWN_GIT_SUBCOMMANDS) {
    const d = levenshtein(typo.toLowerCase(), cmd.toLowerCase());
    if (d < bestDist) {
      bestDist = d;
      bestCmd = cmd;
    }
  }

  if (bestCmd && bestDist <= 3) {
    return bestCmd;
  }
  return undefined;
}

export function getUnknownBinaryHint(binary: string): string {
  if (KNOWN_GIT_SUBCOMMANDS.includes(binary)) {
    return `Hint: Git commands start with "git". Try "git ${binary}".`;
  }
  return 'Hint: Try a Git command (such as "git status" or "git help") or simulated file helper ("touch", "ls", "cat", "echo", "clear").';
}
